/**
 * Google Ads conversion configuration.
 *
 * The storefront ships no identifier of its own: an unset variable means
 * "tracking off", never a placeholder that would quietly send data to somebody
 * else's container. An ID is only accepted when it matches the format Google
 * issues, so a typo leaves the shop working instead of appending a broken
 * third-party script to every page.
 *
 * Two modes, mutually exclusive:
 *
 *   - `gtm` — a Tag Manager container. The site pushes two ecommerce events
 *     (`dz_purchase_created` and `dz_purchase_confirmed`) and the container maps
 *     them to two Google Ads conversion actions.
 *   - `ads` — no GTM. gtag.js is loaded directly and both conversion labels are
 *     required, because the site names the Google Ads action itself.
 *
 * Prefer `gtm`: conversion definitions then live in Google's UI, where the
 * owner can change a label or add GA4 without a deploy.
 */

type TrackingMode = "gtm" | "ads" | "off";

export type TrackingConfig = {
  mode: TrackingMode;
  /** GTM container, when mode is `gtm`. */
  gtmId: string | null;
  /** Google Ads conversion ID (`AW-…`), when mode is `ads`. */
  adsId: string | null;
  /** "Commande créée" conversion label, `ads` mode only. */
  createdLabel: string | null;
  /** "Commande confirmée" conversion label, `ads` mode only. */
  confirmedLabel: string | null;
  /**
   * Google Consent Mode v2 default, emitted before any tag loads. `null` means
   * the site does not declare a consent state — correct for an Algeria-only
   * shop. A store that serves the EEA must set this and add a CMP.
   */
  consentDefault: "granted" | "denied" | null;
};

/** Google issues `GTM-` followed by seven alphanumerics; the floor catches typos. */
const GTM_ID = /^GTM-[A-Z0-9]{4,}$/;
/** `AW-` followed by the account's numeric conversion ID. */
const ADS_ID = /^AW-\d{9,}$/;
/** Conversion labels are opaque alphanumerics; anything shorter is a paste error. */
const ADS_LABEL = /^[A-Za-z0-9_-]{4,}$/;

const OFF: TrackingConfig = {
  mode: "off",
  gtmId: null,
  adsId: null,
  createdLabel: null,
  confirmedLabel: null,
  consentDefault: null,
};

function clean(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function readConsentDefault(value: string | undefined): "granted" | "denied" | null {
  const consent = clean(value);
  return consent === "granted" || consent === "denied" ? consent : null;
}

/**
 * Resolve the mode from the build environment.
 *
 * GTM wins over a direct Google Ads tag on purpose: loading both would inject
 * two copies of the conversion linker and double-count clicks.
 */
export function readTrackingConfig(env: ImportMetaEnv = import.meta.env): TrackingConfig {
  const consentDefault = readConsentDefault(env.VITE_TRACKING_CONSENT_DEFAULT);

  const gtmId = clean(env.VITE_GTM_ID);
  if (gtmId) {
    if (!GTM_ID.test(gtmId)) {
      console.warn(`[tracking] Ignoring malformed VITE_GTM_ID "${gtmId}".`);
      return { ...OFF, consentDefault };
    }
    return { ...OFF, mode: "gtm", gtmId, consentDefault };
  }

  const adsId = clean(env.VITE_GOOGLE_ADS_ID);
  if (!adsId) return { ...OFF, consentDefault };

  if (!ADS_ID.test(adsId)) {
    console.warn(`[tracking] Ignoring malformed VITE_GOOGLE_ADS_ID "${adsId}".`);
    return { ...OFF, consentDefault };
  }

  const createdLabel = clean(env.VITE_GOOGLE_ADS_CREATED_LABEL);
  const confirmedLabel = clean(env.VITE_GOOGLE_ADS_CONFIRMED_LABEL);
  const labelsValid =
    createdLabel !== null &&
    confirmedLabel !== null &&
    ADS_LABEL.test(createdLabel) &&
    ADS_LABEL.test(confirmedLabel);

  if (!labelsValid) {
    // Half a configuration would send "commande créée" and silently drop
    // "commande confirmée", which looks like a working setup until the owner
    // reads the numbers. Refuse both rather than send one.
    console.warn(
      "[tracking] Google Ads mode needs VITE_GOOGLE_ADS_CREATED_LABEL and " +
        "VITE_GOOGLE_ADS_CONFIRMED_LABEL; tracking disabled.",
    );
    return { ...OFF, consentDefault };
  }

  return { ...OFF, mode: "ads", adsId, createdLabel, confirmedLabel, consentDefault };
}
