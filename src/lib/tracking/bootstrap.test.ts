import { describe, expect, it } from "vitest";
import { trackingHeadScripts } from "./bootstrap";
import { readTrackingConfig } from "./config";

function env(values: Record<string, string>): ImportMetaEnv {
  return values as ImportMetaEnv;
}

const GTM = readTrackingConfig(env({ VITE_GTM_ID: "GTM-ABC1234" }));
const GTM_WITH_CONSENT = readTrackingConfig(
  env({ VITE_GTM_ID: "GTM-ABC1234", VITE_TRACKING_CONSENT_DEFAULT: "denied" }),
);
const ADS = readTrackingConfig(
  env({
    VITE_GOOGLE_ADS_ID: "AW-1234567890",
    VITE_GOOGLE_ADS_CREATED_LABEL: "created_label",
    VITE_GOOGLE_ADS_CONFIRMED_LABEL: "confirmed_label",
  }),
);

describe("trackingHeadScripts", () => {
  it("injects nothing when tracking is off", () => {
    expect(trackingHeadScripts(readTrackingConfig(env({})))).toEqual([]);
  });

  it("loads the container once, and only once", () => {
    const [script] = trackingHeadScripts(GTM);
    expect(script.children).toContain("googletagmanager.com/gtm.js?id=GTM-ABC1234");
    // Re-rendering the root must not append a second container.
    expect(script.children).toContain("data-dz-gtm");
    expect(script.children).toContain("if(document.querySelector");
  });

  it("emits the consent default before the container loads", () => {
    const [script] = trackingHeadScripts(GTM_WITH_CONSENT);
    const consentAt = script.children.indexOf("['consent','default'");
    const containerAt = script.children.indexOf("gtm.js?id=");
    expect(consentAt).toBeGreaterThan(-1);
    expect(consentAt).toBeLessThan(containerAt);
    expect(script.children).toContain("ad_user_data:'denied'");
    expect(script.children).toContain("ad_personalization:'denied'");
  });

  it("loads gtag.js directly when GTM is not configured", () => {
    const [script] = trackingHeadScripts(ADS);
    expect(script.children).toContain("gtag/js?id=AW-1234567890");
    expect(script.children).toContain("window.gtag('config','AW-1234567890')");
    expect(script.children).toContain("data-dz-gtag");
  });

  it("does not emit a consent signal unless one is configured", () => {
    const [script] = trackingHeadScripts(ADS);
    expect(script.children).not.toContain("'consent','default'");
  });
});
