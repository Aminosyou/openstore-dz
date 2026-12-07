import { isTokenShaped, trackOrder, type TrackedOrder } from "../order";
import { readTrackingConfig } from "./config";

/**
 * Purchase events, in the two levels cash on delivery needs.
 *
 *   - `dz_purchase_created` — the order row exists. This is the primary
 *     conversion: it is the moment the buyer actually committed, and the only
 *     number that is complete on day one.
 *   - `dz_purchase_confirmed` — the owner reached the buyer on the phone and the
 *     parcel is worth shipping. Secondary at first, because there is not enough
 *     history for Ads to optimise on it, but it is the number that resembles
 *     revenue. A refused parcel costs the outbound and the return.
 *
 * Both events fire from this module and nowhere else, so the payload shape, the
 * value and the duplicate guard cannot drift between the two order paths.
 *
 * The payload carries no personal data. Name, phone and address stay in
 * Supabase; Google gets a transaction id, the value in DZD, and product lines.
 * Enhanced conversions are deliberately not implemented: they send hashed
 * contact data and require a consent setup this shop does not have.
 */

export const PURCHASE_CREATED = "dz_purchase_created";
export const PURCHASE_CONFIRMED = "dz_purchase_confirmed";

export type PurchaseKind = "created" | "confirmed";

type TrackingItem = {
  item_name: string;
  item_variant?: string;
  quantity: number;
  price: number;
};

export type PurchasePayload = {
  /** The order's `public_token`; unique per order, so Google can deduplicate. */
  transaction_id: string;
  /** The order's real total from Supabase, in whole dinars. */
  value: number;
  currency: "DZD";
  items: TrackingItem[];
};

/** Structural shape shared by `TrackedOrder` (buyer) and `AdminOrder` (owner). */
export type TrackableOrder = {
  token: string;
  total: number;
  items: ReadonlyArray<{
    product_name: string;
    variant_label: string | null;
    quantity: number;
    unit_price: number;
  }>;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Duplicate guard, so one order is one conversion.
 *
 * `localStorage` is the surviving layer: a reload, a second tab or a revisit
 * from history all see the same ledger. The in-memory set covers a browser that
 * refuses storage (Safari private mode, a blocked origin), where the event would
 * otherwise fire again on every mount in the same tab.
 *
 * The key includes the event name, because a single order legitimately produces
 * both a created and a confirmed conversion.
 */
const LEDGER_KEY = "dz-tracking-sent-v1";
const LEDGER_LIMIT = 100;
const claimed = new Set<string>();

function readLedger(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LEDGER_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is string => typeof entry === "string");
  } catch {
    return [];
  }
}

function claim(key: string): boolean {
  if (typeof window === "undefined" || claimed.has(key)) return false;
  claimed.add(key);
  try {
    const ledger = readLedger();
    if (ledger.includes(key)) return false;
    window.localStorage.setItem(LEDGER_KEY, JSON.stringify([...ledger, key].slice(-LEDGER_LIMIT)));
  } catch {
    // Storage full or blocked: the in-memory set still guards this tab.
  }
  return true;
}

function isTrackable(payload: PurchasePayload): boolean {
  return (
    isTokenShaped(payload.transaction_id) && Number.isFinite(payload.value) && payload.value >= 0
  );
}

/**
 * Map an order to the GA4 ecommerce shape GTM expects. The variant label is
 * omitted rather than sent as `null`, which GA4 reads as the string "null".
 */
export function buildPurchasePayload(order: TrackableOrder): PurchasePayload {
  return {
    transaction_id: order.token,
    value: order.total,
    currency: "DZD",
    items: order.items.map((item) => ({
      item_name: item.product_name,
      ...(item.variant_label ? { item_variant: item.variant_label } : {}),
      quantity: item.quantity,
      price: item.unit_price,
    })),
  };
}

function pushEvent(event: string, payload: PurchasePayload): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer ?? [];
  // GA4 merges the previous ecommerce object into the next event when it is not
  // cleared first.
  window.dataLayer.push({ ecommerce: null });
  window.dataLayer.push({ event, ecommerce: payload });
}

/**
 * Direct Google Ads mode only. In GTM mode the container's conversion tag reads
 * the dataLayer, and calling gtag here as well would double every conversion.
 */
function sendAdsConversion(kind: PurchaseKind, payload: PurchasePayload): void {
  if (typeof window === "undefined") return;
  const config = readTrackingConfig();
  if (config.mode !== "ads" || !config.adsId) return;
  const label = kind === "created" ? config.createdLabel : config.confirmedLabel;
  if (!label) return;
  window.gtag?.("event", "conversion", {
    send_to: `${config.adsId}/${label}`,
    transaction_id: payload.transaction_id,
    value: payload.value,
    currency: payload.currency,
  });
}

/**
 * Send one purchase event. Returns false when it was a duplicate or when the
 * payload was not usable — never throws, because a marketing script is not
 * worth interrupting a confirmation screen.
 */
export function trackPurchase(kind: PurchaseKind, payload: PurchasePayload): boolean {
  if (!isTrackable(payload)) return false;
  const event = kind === "created" ? PURCHASE_CREATED : PURCHASE_CONFIRMED;
  if (!claim(`${event}:${payload.transaction_id}`)) return false;
  pushEvent(event, payload);
  sendAdsConversion(kind, payload);
  return true;
}

/**
 * Read the order back from Supabase before reporting it.
 *
 * `place_order()` returns only the token, so the browser does not know the
 * stored total — the delivery fee is recomputed server-side from the wilaya's
 * zone and the free-delivery threshold. Reporting the cart's display subtotal
 * would send Ads a number the courier never collects. One retry covers a dropped
 * connection; a second failure drops the event rather than invent a value.
 */
async function readPlacedOrder(token: string): Promise<TrackedOrder | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const order = await trackOrder(token);
      // A null is an unknown token, not a transient failure: retrying cannot help.
      return order;
    } catch {
      // Retry once below.
    }
  }
  return null;
}

/** Fire the primary conversion for a freshly placed order. */
export async function trackPurchaseCreated(token: string): Promise<boolean> {
  if (!isTokenShaped(token)) return false;
  const order = await readPlacedOrder(token);
  if (!order) {
    console.warn("[tracking] Order placed but not readable; purchase event not sent.");
    return false;
  }
  return trackPurchase(
    "created",
    buildPurchasePayload({ token: order.token, total: order.total, items: order.items }),
  );
}

/**
 * Fire the secondary conversion when the owner confirms the order in the
 * dashboard. The dashboard row already carries the stored total and lines, so
 * this needs no extra request.
 */
export function trackPurchaseConfirmed(order: {
  public_token: string;
  total: number;
  order_items: TrackableOrder["items"];
}): boolean {
  return trackPurchase(
    "confirmed",
    buildPurchasePayload({
      token: order.public_token,
      total: order.total,
      items: order.order_items,
    }),
  );
}
