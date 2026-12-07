/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_SUPABASE_PROJECT_ID?: string;
  readonly VITE_SITE_URL?: string;
  /** "true" only on the public reference shop. */
  readonly VITE_DEMO_MODE?: string;
  /** GTM container (`GTM-XXXXXXX`). Preferred over a direct Google Ads tag. */
  readonly VITE_GTM_ID?: string;
  /** Google Ads conversion ID (`AW-XXXXXXXXXX`), used when GTM is not set. */
  readonly VITE_GOOGLE_ADS_ID?: string;
  /** "Commande créée" conversion label, direct Ads mode only. */
  readonly VITE_GOOGLE_ADS_CREATED_LABEL?: string;
  /** "Commande confirmée" conversion label, direct Ads mode only. */
  readonly VITE_GOOGLE_ADS_CONFIRMED_LABEL?: string;
  /** Consent Mode v2 default: "granted" or "denied". Unset = no signal. */
  readonly VITE_TRACKING_CONSENT_DEFAULT?: string;
}

/** OpenStore's version from package.json, set in vite.config.ts. */
declare const __APP_VERSION__: string;

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
