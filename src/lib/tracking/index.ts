/**
 * Google Ads conversion tracking.
 *
 * Public surface, kept to what the storefront actually calls:
 *
 *   - `trackingHeadScripts` — the GTM/gtag loader for the root route's `<head>`.
 *   - `trackPurchaseCreated` — from both order forms, after `place_order()`.
 *   - `trackPurchaseConfirmed` — from the dashboard when an order is confirmed.
 *   - `captureClickIds` — once per page load, for offline conversion import.
 *
 * Configuration lives in `config.ts`, the payload and duplicate guard in
 * `purchase.ts`. See `docs/TRACKING.md` for the Google Ads and GTM setup.
 */

export { readTrackingConfig } from "./config";
export { trackingHeadScripts } from "./bootstrap";
export { trackPurchaseCreated, trackPurchaseConfirmed } from "./purchase";
export { captureClickIds } from "./click-ids";
