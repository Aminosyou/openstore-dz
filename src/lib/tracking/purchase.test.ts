import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../order", () => ({
  isTokenShaped: (token: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token.trim()),
  trackOrder: vi.fn(),
}));

import { trackOrder } from "../order";
import {
  PURCHASE_CONFIRMED,
  PURCHASE_CREATED,
  buildPurchasePayload,
  trackPurchase,
  trackPurchaseCreated,
  trackPurchaseConfirmed,
  type TrackableOrder,
} from "./purchase";

const trackOrderMock = vi.mocked(trackOrder);

/** Unique per test: the duplicate guard is module state and never reset. */
const token = (digit: number) => `0000000${digit}-1111-4111-8111-11111111111${digit}`;

type Entry = { event?: string; ecommerce?: Record<string, unknown> };

function events(): Entry[] {
  return ((window as unknown as { dataLayer?: unknown[] }).dataLayer ?? []).filter(
    (entry): entry is Entry => typeof entry === "object" && entry !== null && "event" in entry,
  );
}

function order(overrides: Partial<TrackableOrder> = {}): TrackableOrder {
  return {
    token: token(1),
    total: 7300,
    items: [
      { product_name: "Hoodie Kuma", variant_label: "M / Black", quantity: 2, unit_price: 3500 },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  delete (window as unknown as { dataLayer?: unknown[] }).dataLayer;
  delete (window as unknown as { gtag?: unknown }).gtag;
  trackOrderMock.mockReset();
});

describe("buildPurchasePayload", () => {
  it("maps the stored order, in dinars", () => {
    const payload = buildPurchasePayload(order());
    expect(payload).toEqual({
      transaction_id: token(1),
      value: 7300,
      currency: "DZD",
      items: [{ item_name: "Hoodie Kuma", item_variant: "M / Black", quantity: 2, price: 3500 }],
    });
  });

  it("omits an absent variant instead of sending null", () => {
    const payload = buildPurchasePayload(
      order({
        items: [{ product_name: "Tee", variant_label: null, quantity: 1, unit_price: 1500 }],
      }),
    );
    expect(payload.items[0]).toEqual({ item_name: "Tee", quantity: 1, price: 1500 });
    expect("item_variant" in payload.items[0]).toBe(false);
  });

  it("keeps the payload keys the GTM variables point at", () => {
    // The container reads ecommerce.transaction_id / value / currency. A rename
    // here would silently leave the Google Ads tag with an empty value.
    expect(Object.keys(buildPurchasePayload(order())).sort()).toEqual([
      "currency",
      "items",
      "transaction_id",
      "value",
    ]);
  });

  it("never carries personal data", () => {
    const withCustomer = {
      ...order(),
      customer_name: "E2E-TEST",
      phone: "0555111222",
      address: "10 rue des tests, Alger",
    } as unknown as TrackableOrder;
    const json = JSON.stringify(buildPurchasePayload(withCustomer));
    expect(json).not.toContain("E2E-TEST");
    expect(json).not.toContain("0555111222");
    expect(json).not.toContain("rue des tests");
  });
});

describe("trackPurchase", () => {
  it("pushes the GA4 ecommerce event", () => {
    expect(trackPurchase("created", buildPurchasePayload(order()))).toBe(true);
    expect(events()).toEqual([
      { event: PURCHASE_CREATED, ecommerce: buildPurchasePayload(order()) },
    ]);
  });

  it("reports one order once, however often it is called", () => {
    const payload = buildPurchasePayload(order({ token: token(2) }));
    expect(trackPurchase("created", payload)).toBe(true);
    expect(trackPurchase("created", payload)).toBe(false);
    expect(events()).toHaveLength(1);
  });

  it("keeps created and confirmed as two separate conversions", () => {
    const payload = buildPurchasePayload(order({ token: token(3) }));
    expect(trackPurchase("created", payload)).toBe(true);
    expect(trackPurchase("confirmed", payload)).toBe(true);
    expect(events().map((entry) => entry.event)).toEqual([PURCHASE_CREATED, PURCHASE_CONFIRMED]);
  });

  it("refuses a payload without a real order token or value", () => {
    expect(
      trackPurchase("created", { transaction_id: "nope", value: 100, currency: "DZD", items: [] }),
    ).toBe(false);
    expect(
      trackPurchase("created", {
        transaction_id: token(4),
        value: Number.NaN,
        currency: "DZD",
        items: [],
      }),
    ).toBe(false);
    expect(events()).toHaveLength(0);
  });

  it("calls gtag only in direct Ads mode", () => {
    const gtag = vi.fn();
    (window as unknown as { gtag: typeof gtag }).gtag = gtag;

    trackPurchase("created", buildPurchasePayload(order({ token: token(5) })));
    expect(gtag).not.toHaveBeenCalled();

    // A local `.env` may carry a real container; GTM outranks direct Ads, so
    // clear it to exercise the direct path on its own.
    vi.stubEnv("VITE_GTM_ID", "");
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "AW-1234567890");
    vi.stubEnv("VITE_GOOGLE_ADS_CREATED_LABEL", "created_label");
    vi.stubEnv("VITE_GOOGLE_ADS_CONFIRMED_LABEL", "confirmed_label");
    try {
      trackPurchase("created", buildPurchasePayload(order({ token: token(6) })));
      expect(gtag).toHaveBeenCalledWith("event", "conversion", {
        send_to: "AW-1234567890/created_label",
        transaction_id: token(6),
        value: 7300,
        currency: "DZD",
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("trackPurchaseCreated", () => {
  it("reads the stored total back from Supabase", async () => {
    trackOrderMock.mockResolvedValue({
      ...order({ token: token(7), total: 9100 }),
      items: [],
    } as never);
    await expect(trackPurchaseCreated(token(7))).resolves.toBe(true);
    expect(trackOrderMock).toHaveBeenCalledWith(token(7));
    expect(events()[0].ecommerce?.value).toBe(9100);
  });

  it("stays silent when the order is unknown", async () => {
    trackOrderMock.mockResolvedValue(null);
    await expect(trackPurchaseCreated(token(8))).resolves.toBe(false);
    expect(events()).toHaveLength(0);
  });

  it("retries once, then gives up rather than invent a value", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    trackOrderMock
      .mockRejectedValueOnce(new Error("network"))
      .mockRejectedValueOnce(new Error("network"));
    await expect(trackPurchaseCreated(token(9))).resolves.toBe(false);
    expect(trackOrderMock).toHaveBeenCalledTimes(2);
    expect(events()).toHaveLength(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("never touches the network for a malformed token", async () => {
    await expect(trackPurchaseCreated("not-a-uuid")).resolves.toBe(false);
    expect(trackOrderMock).not.toHaveBeenCalled();
  });
});

describe("GTM contract", () => {
  it("keeps the event names the container triggers are bound to", () => {
    expect(PURCHASE_CREATED).toBe("dz_purchase_created");
    expect(PURCHASE_CONFIRMED).toBe("dz_purchase_confirmed");
  });
});

describe("trackPurchaseConfirmed", () => {
  it("reports the dashboard row without another request", () => {
    const fired = trackPurchaseConfirmed({
      public_token: token(1),
      total: 7300,
      order_items: [
        { product_name: "Hoodie Kuma", variant_label: null, quantity: 2, unit_price: 3500 },
      ],
    });
    expect(fired).toBe(true);
    expect(events()[0].event).toBe(PURCHASE_CONFIRMED);
    expect(events()[0].ecommerce?.transaction_id).toBe(token(1));
    expect(trackOrderMock).not.toHaveBeenCalled();
  });
});
