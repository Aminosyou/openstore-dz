import { describe, expect, it, vi } from "vitest";
import { readTrackingConfig } from "./config";

function env(values: Record<string, string>): ImportMetaEnv {
  return values as ImportMetaEnv;
}

describe("readTrackingConfig", () => {
  it("stays off when nothing is configured", () => {
    const config = readTrackingConfig(env({}));
    expect(config.mode).toBe("off");
    expect(config.gtmId).toBeNull();
    expect(config.adsId).toBeNull();
    expect(config.consentDefault).toBeNull();
  });

  it("prefers GTM over a direct Google Ads tag", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = readTrackingConfig(
      env({
        VITE_GTM_ID: "GTM-ABC1234",
        VITE_GOOGLE_ADS_ID: "AW-1234567890",
        VITE_GOOGLE_ADS_CREATED_LABEL: "created_label",
        VITE_GOOGLE_ADS_CONFIRMED_LABEL: "confirmed_label",
      }),
    );
    expect(config.mode).toBe("gtm");
    expect(config.gtmId).toBe("GTM-ABC1234");
    // Loading both would inject two conversion linkers and double every click.
    expect(config.adsId).toBeNull();
    vi.restoreAllMocks();
  });

  it("refuses a malformed container instead of injecting it", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const id of ["<script>alert(1)</script>", "GTM-", "gtm-abc1234", "AW-1"]) {
      expect(readTrackingConfig(env({ VITE_GTM_ID: id })).mode, id).toBe("off");
    }
    expect(warn).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("needs both conversion labels in direct Ads mode", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(
      readTrackingConfig(
        env({
          VITE_GOOGLE_ADS_ID: "AW-1234567890",
          VITE_GOOGLE_ADS_CREATED_LABEL: "created_label",
        }),
      ).mode,
    ).toBe("off");
    expect(warn).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("reads both labels in direct Ads mode", () => {
    const config = readTrackingConfig(
      env({
        VITE_GOOGLE_ADS_ID: "AW-1234567890",
        VITE_GOOGLE_ADS_CREATED_LABEL: "created_label",
        VITE_GOOGLE_ADS_CONFIRMED_LABEL: "confirmed_label",
      }),
    );
    expect(config.mode).toBe("ads");
    expect(config.adsId).toBe("AW-1234567890");
    expect(config.createdLabel).toBe("created_label");
    expect(config.confirmedLabel).toBe("confirmed_label");
  });

  it("only accepts a known consent default", () => {
    expect(
      readTrackingConfig(env({ VITE_TRACKING_CONSENT_DEFAULT: "denied" })).consentDefault,
    ).toBe("denied");
    expect(
      readTrackingConfig(env({ VITE_TRACKING_CONSENT_DEFAULT: "granted" })).consentDefault,
    ).toBe("granted");
    expect(
      readTrackingConfig(env({ VITE_TRACKING_CONSENT_DEFAULT: "yes" })).consentDefault,
    ).toBeNull();
  });
});
