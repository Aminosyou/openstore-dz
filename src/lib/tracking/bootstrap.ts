import type { TrackingConfig } from "./config";

/**
 * The tag loader, as an inline script for `<head>`.
 *
 * The storefront is a single-page app: TanStack Router changes the URL with
 * `pushState`, so GTM's "History Change" trigger — not a page reload — is what
 * keeps `page_view` honest after the first screen. The conversion events
 * themselves do not depend on that trigger; they are pushed from the success
 * handlers.
 *
 * Every snippet is idempotent. Head scripts can be re-applied when the router
 * re-renders the root, and a second GTM container would double every conversion.
 * The guards (`data-dz-gtm`, `window.gtag`) make a second run a no-op.
 *
 * No `noscript` iframe: an order cannot be placed without JavaScript, because
 * `place_order` is called from the browser. A no-JS visitor has no conversion to
 * report.
 */

export type HeadScript = { children: string };

function consentPush(config: TrackingConfig): string {
  if (!config.consentDefault) return "";
  const value = config.consentDefault;
  // Consent Mode v2 has four signals; an Algeria-only shop with no banner
  // leaves them unset, which is the legacy "granted" behaviour without
  // pretending a consent choice was made.
  return (
    "window.dataLayer=window.dataLayer||[];" +
    `window.dataLayer.push(['consent','default',{ad_storage:'${value}',` +
    `ad_user_data:'${value}',ad_personalization:'${value}',analytics_storage:'${value}'}]);`
  );
}

function gtmSnippet(id: string, config: TrackingConfig): string {
  return (
    "(function(){" +
    "if(document.querySelector('script[data-dz-gtm]'))return;" +
    "window.dataLayer=window.dataLayer||[];" +
    consentPush(config) +
    "window.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});" +
    "var s=document.createElement('script');s.async=true;s.setAttribute('data-dz-gtm','');" +
    `s.src='https://www.googletagmanager.com/gtm.js?id=${id}';` +
    "document.head.appendChild(s);" +
    "})();"
  );
}

function adsSnippet(id: string, config: TrackingConfig): string {
  return (
    "(function(){" +
    "if(window.gtag)return;" +
    "window.dataLayer=window.dataLayer||[];" +
    "window.gtag=function(){window.dataLayer.push(arguments);};" +
    "window.gtag('js',new Date());" +
    (config.consentDefault
      ? `window.gtag('consent','default',{ad_storage:'${config.consentDefault}',` +
        `ad_user_data:'${config.consentDefault}',ad_personalization:'${config.consentDefault}',` +
        `analytics_storage:'${config.consentDefault}'});`
      : "") +
    `window.gtag('config','${id}');` +
    "var s=document.createElement('script');s.async=true;s.setAttribute('data-dz-gtag','');" +
    `s.src='https://www.googletagmanager.com/gtag/js?id=${id}';` +
    "document.head.appendChild(s);" +
    "})();"
  );
}

/** Scripts for the root route's `head`. Empty when tracking is not configured. */
export function trackingHeadScripts(config: TrackingConfig): HeadScript[] {
  if (config.mode === "gtm" && config.gtmId) {
    return [{ children: gtmSnippet(config.gtmId, config) }];
  }
  if (config.mode === "ads" && config.adsId) {
    return [{ children: adsSnippet(config.adsId, config) }];
  }
  return [];
}
