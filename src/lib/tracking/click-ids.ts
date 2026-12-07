import { readTrackingConfig } from "./config";

/**
 * Google click identifiers, kept for offline conversion import.
 *
 * A cash-on-delivery order is not revenue until the buyer answers the phone.
 * The honest way to report that to Google Ads is to upload the confirmed orders
 * as offline conversions, and that upload needs the click id Google appended to
 * the landing URL. Google keeps it 90 days; so does this.
 *
 * `gclid` is the classic identifier. `gbraid`/`wbraid` are what iOS and
 * consent-restricted browsers send instead, and a shop that only stores `gclid`
 * loses exactly the traffic Google is least able to attribute.
 *
 * Last touch wins: a buyer who clicks two campaigns and orders once is that
 * second campaign's conversion.
 *
 * Nothing here joins the click id to an order yet. That needs a column on
 * `orders` and an extra argument on `place_order()` — a database change the
 * owner has to review and apply (see `docs/TRACKING.md`). Capturing now means
 * the data exists on the day that migration lands, instead of starting from
 * zero.
 */

const STORAGE_KEY = "dz-click-ids-v1";
const TTL_MS = 90 * 24 * 60 * 60 * 1000;
const PARAMS = ["gclid", "gbraid", "wbraid"] as const;

export type ClickIds = {
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  captured_at: number;
  expires_at: number;
};

/**
 * Read the identifiers out of the current URL and keep them.
 *
 * Returns false when the URL has none, storage refused, or consent is denied.
 * Consent is read from the same switch that drives the tag loader: a shop that
 * declared `denied` must not persist an advertising identifier either.
 */
export function captureClickIds(
  search: string = typeof window === "undefined" ? "" : window.location.search,
  now: number = Date.now(),
): boolean {
  if (typeof window === "undefined") return false;
  if (readTrackingConfig().consentDefault === "denied") return false;

  const params = new URLSearchParams(search);
  const found: Partial<ClickIds> = {};
  for (const name of PARAMS) {
    const value = params.get(name)?.trim();
    if (value) found[name] = value;
  }
  if (Object.keys(found).length === 0) return false;

  try {
    const stored: ClickIds = { ...found, captured_at: now, expires_at: now + TTL_MS };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    return true;
  } catch {
    // Blocked or full storage: the conversion still works, only the offline
    // import loses this click.
    return false;
  }
}

/** The stored identifiers, or null once they are past Google's 90-day window. */
export function readClickIds(now: number = Date.now()): ClickIds | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ClickIds>;
    if (typeof parsed.expires_at !== "number" || parsed.expires_at <= now) return null;
    return parsed as ClickIds;
  } catch {
    return null;
  }
}
