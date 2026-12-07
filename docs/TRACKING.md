# Conversion tracking

How DZ WEAR reports a purchase to Google Ads, and why it reports it the way it does.

The shop takes cash on delivery, so the moment that matters is not a payment. It is
the order row in Supabase: a real buyer, a real wilaya, a real total the courier will
collect. Everything below is built around that single fact.

## Why there is no confirmation URL

There is no dedicated confirmation page. Both order paths (`/checkout` and the inline
form on a product page) post to `place_order()`, receive the order's `public_token`,
and swap the form for an in-page confirmation. A page-view conversion would therefore
have to guess which render was the successful one — and a reload would fire it again.

So tracking is **event-based**. The conversion is pushed to `window.dataLayer` from the
one place that knows `place_order()` succeeded, and the token doubles as Google's
`transaction_id` for deduplication.

## Events

| Event                   | When                                                       | Google Ads conversion                                      |
| ----------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| `dz_purchase_created`   | `place_order()` returned a token and the order is readable | Primary — the number to optimise on                        |
| `dz_purchase_confirmed` | The owner sets the status to `confirmed` in the dashboard  | Secondary — closer to revenue, too little history at first |

Both carry the same GA4 ecommerce payload:

```json
{
  "event": "dz_purchase_created",
  "ecommerce": {
    "transaction_id": "3f1c…-uuid",
    "value": 7300,
    "currency": "DZD",
    "items": [
      { "item_name": "Hoodie Kuma", "item_variant": "M / Black", "quantity": 2, "price": 3500 }
    ]
  }
}
```

- `transaction_id` is the order's `public_token`, so a reload, a second tab or a
  revisit from history cannot count the same order twice.
- `value` is the **stored** total read back with `track_order(token)`. `place_order()`
  returns only the token; the delivery fee is recomputed server-side from the wilaya's
  zone and the free-delivery threshold. The cart's display subtotal is not what the
  courier collects, so it is never reported.
- `items` are the stored lines, prices included. No personal data is in the payload:
  name, phone and address stay in Supabase. Enhanced conversions are deliberately not
  implemented — they send hashed contact data and need a consent setup this shop does
  not have.

The event never fires on "Commander" (which only opens the form) or on a failed
`place_order()`. A rejected order produces no event at all.

## Duplicate guard

`src/lib/tracking/purchase.ts` keeps a ledger in `localStorage` (`dz-tracking-sent-v1`,
last 100 keys) plus an in-memory `Set` for browsers that refuse storage. The key is
`<event>:<public_token>`, so one order legitimately produces two conversions — created
and confirmed — and no more than one of each.

The submit buttons in `checkout.tsx` and `quick-order.tsx` additionally hold a
`useRef` lock, so a double click cannot reach `place_order()` twice.

## Files

| File                                        | Role                                                       |
| ------------------------------------------- | ---------------------------------------------------------- |
| `src/lib/tracking/config.ts`                | Reads the environment, validates IDs, picks the mode       |
| `src/lib/tracking/bootstrap.ts`             | Injects GTM or gtag.js into `<head>`                       |
| `src/lib/tracking/purchase.ts`              | Builds and sends both purchase events                      |
| `src/lib/tracking/click-ids.ts`             | Captures `gclid` / `gbraid` / `wbraid` for a future import |
| `src/routes/__root.tsx`                     | Loads the tag and captures click ids                       |
| `src/routes/checkout.tsx`                   | Fires the created event after a cart order                 |
| `src/components/storefront/quick-order.tsx` | Fires the created event after a direct order               |
| `src/components/admin/order-detail.tsx`     | Fires the confirmed event when the owner confirms          |

## Environment variables

Server-side rendered pages read `import.meta.env` at build time, so these must be set
in the hosting environment **before** the build.

| Variable                                                                               | Example           | Notes                                                         |
| -------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------- |
| `VITE_GTM_ID`                                                                          | `GTM-NQW88R3N`    | Preferred. Leave the Ads ones unset.                          |
| `VITE_GOOGLE_ADS_ID`                                                                   | `AW-` + 10 digits | Direct mode only, when GTM is not used                        |
| `VITE_GOOGLE_ADS_CREATED_LABEL`                                                        | conversion label  | Required in direct mode                                       |
| `VITE_GOOGLE_ADS_CONFIRMED_LABEL`                                                      | conversion label  | Required in direct mode                                       |
| `VITE_TRACKING_CONSENT_DEFAULT`                                                        | `denied`          | Optional; emits Consent Mode v2 defaults before the tag loads |
| With none of them set, tracking is off and nothing is injected. A malformed ID logs a  |
| warning and disables tracking rather than injecting a broken tag. GTM wins over direct |
| Ads when both are present, because loading both would install two conversion linkers   |
| and double every click.                                                                |

### Current deployment

The DZ WEAR container is `GTM-NQW88R3N`. It lives in the local `.env` (never
committed) and must be set in the Vercel Production environment before the next
build. The `VITE_GOOGLE_ADS_*` variables stay unset: the container names the
conversion actions, and loading both would double every conversion. The two events
below must be wired inside the container — the code only pushes them.

## Google Tag Manager setup

Container: **`GTM-NQW88R3N`**. It is loaded by `src/lib/tracking/bootstrap.ts`; nothing
below lives in this repository. The site only pushes the event — the tag, the trigger
and the conversion action are configured in Google's UI.

The purchase conversion action is:

| Google Ads field | Value                           |
| ---------------- | ------------------------------- |
| Conversion ID    | `AW-18620059483`                |
| Conversion label | `083iCPW8k8cdENue3q5F`          |
| Currency         | `DZD`                           |
| Trigger event    | `dz_purchase_created`           |
| Transaction ID   | the order's `public_token`      |
| Value            | the order total Supabase stored |

### Data Layer Variables

Create these four in the container. The fields are **nested** under `ecommerce`, so a
variable pointing at `transaction_id` at the top level would resolve to `undefined`.

| GTM variable name      | Data layer key             | Type                   |
| ---------------------- | -------------------------- | ---------------------- |
| `DLV - Transaction ID` | `ecommerce.transaction_id` | string                 |
| `DLV - Value`          | `ecommerce.value`          | number                 |
| `DLV - Currency`       | `ecommerce.currency`       | string                 |
| `DLV - Items`          | `ecommerce.items`          | array (GA4 item shape) |

### Trigger — `Purchase (created)`

- Trigger type: **Custom Event**
- Event name: `dz_purchase_created` (exact, case-sensitive)
- Fires on: **All Custom Events**

Nothing else. No page-view trigger, no "All Pages", no click trigger: the event is
pushed only after `place_order()` returned a token and the stored order was read back.

### Tag — `Google Ads Purchase (created)`

- Tag type: **Google Ads Conversion Tracking**
- Conversion ID: `AW-18620059483`
- Conversion Label: `083iCPW8k8cdENue3q5F`
- Conversion Value: `{{DLV - Value}}`
- Currency Code: `DZD` (or `{{DLV - Currency}}`; both resolve to `DZD`)
- Transaction ID: `{{DLV - Transaction ID}}`
- Count: **One** (not "Every") — a repeat is dropped by Google as well as by the site
- Enhanced Conversions: **off** (no consent setup, and the payload carries no PII)
- Trigger: `Purchase (created)`
- Consent settings: none beyond what GTM provides; there is no CMP on this shop

The conversion action's "Count" in **Google Ads** must also be **One**, so the two
layers agree.

### What must not be configured

- No conversion tag on `dz_purchase_created` that also listens to `dz_purchase_confirmed`
  — that would count a confirmed order as a second purchase.
- No second Google tag, no hardcoded `gtag('event','conversion', …)` snippet, no
  additional `AW-…` tag in the site: the container is the only tag loader.
- No conversion value in the trigger condition: it belongs to the tag, otherwise GTM
  sends an empty value and Google records 0 DZD.

### Field mapping and mismatches

| Google Ads needs      | Event payload              | Match                                               |
| --------------------- | -------------------------- | --------------------------------------------------- |
| Conversion ID / label | not in the payload         | Tag constant, as above — by design                  |
| Transaction ID        | `ecommerce.transaction_id` | ✅ the `public_token`                               |
| Value                 | `ecommerce.value`          | ✅ integer dinars, read back from Supabase          |
| Currency              | `ecommerce.currency`       | ✅ always `"DZD"`                                   |
| Items                 | `ecommerce.items`          | ✅ GA4 shape; Google Ads ignores it, GA4 can use it |

The only deliberate gap: the tag's conversion ID and label are not in the code. In GTM
mode `readTrackingConfig()` returns `adsId: null`, so the site never sends a
`gtag('conversion')` call itself — the container does, and adding the values to the site
would risk a second tag.

### Verification

1. GTM **Preview** → open the shop → the container connects.
2. Place an order (test shop or a real order you cancel afterwards).
3. In the Preview window, the `dz_purchase_created` event must appear **once**, with
   `ecommerce.transaction_id`, `ecommerce.value` and `ecommerce.currency` populated.
4. The tag must fire once; Tag Assistant shows a single conversion request carrying
   the same transaction id.
5. Reload the confirmation screen: no second event, no second tag fire (the ledger in
   `localStorage` blocks it, and Count = One covers Google's side).
6. Do not publish the container until these checks pass.

## Direct gtag.js alternative

Set `VITE_GOOGLE_ADS_ID` and both labels instead of `VITE_GTM_ID`. The same events are
pushed to the data layer **and** sent with `gtag('event','conversion', …)`, because
there is no container to read them. Both snippets are idempotent — re-rendering the
root does not append a second one.

## Consent

Set `VITE_TRACKING_CONSENT_DEFAULT=denied` to emit Consent Mode v2 defaults
(`ad_storage`, `ad_user_data`, `ad_personalization`, `analytics_storage`) before the
tag loads; a banner then calls `gtag('consent','update', …)`. When it is `denied`,
`captureClickIds` also stores nothing.

## Offline conversion import (not implemented)

To feed Google the confirmed orders — the ones worth bidding on — the click id has to
be joined to the order. `click-ids.ts` already captures it client-side; the join needs
a migration that has **not** been applied:

```sql
alter table public.orders
  add column if not exists gclid text,
  add column if not exists gbraid text,
  add column if not exists wbraid text;

-- place_order gains three optional text parameters and copies them onto the row.
```

`place_order()` would need three extra arguments, and the checkout request would pass
`readClickIds()`. Until then, the confirmed conversion fires from the dashboard, which
imports nothing offline but needs no schema change.

## Tests

- `npx vitest run src/lib/tracking` — 30 unit tests: payload shape, DZD value, no
  personal data, one event per order, created and confirmed kept apart, consent
  defaults, click-id expiry, malformed IDs refused.
- `e2e/buyer-journey.spec.ts` — both order paths, a double submit, a rejected phone
  number and a reload, against a real database. These write rows named `E2E-TEST`.
