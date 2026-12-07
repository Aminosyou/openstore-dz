import { beforeEach, describe, expect, it, vi } from "vitest";
import { captureClickIds, readClickIds } from "./click-ids";

const NOW = 1_700_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  window.localStorage.clear();
  vi.unstubAllEnvs();
});

describe("captureClickIds", () => {
  it("keeps the Google click id from the landing URL", () => {
    expect(captureClickIds("?gclid=abc123&utm_source=google", NOW)).toBe(true);
    expect(readClickIds(NOW)).toMatchObject({ gclid: "abc123", captured_at: NOW });
  });

  it("keeps the iOS identifiers too", () => {
    captureClickIds("?gbraid=gbraid-1&wbraid=wbraid-1", NOW);
    expect(readClickIds(NOW)).toMatchObject({ gbraid: "gbraid-1", wbraid: "wbraid-1" });
  });

  it("does nothing when the URL carries no identifier", () => {
    expect(captureClickIds("?utm_source=newsletter", NOW)).toBe(false);
    expect(readClickIds(NOW)).toBeNull();
  });

  it("keeps the last click", () => {
    captureClickIds("?gclid=first", NOW);
    captureClickIds("?gclid=second", NOW + 1000);
    expect(readClickIds(NOW + 1000)?.gclid).toBe("second");
  });

  it("forgets an identifier once Google's 90-day window closes", () => {
    captureClickIds("?gclid=old", NOW);
    expect(readClickIds(NOW + 89 * DAY)?.gclid).toBe("old");
    expect(readClickIds(NOW + 91 * DAY)).toBeNull();
  });

  it("stores nothing when consent was denied", () => {
    vi.stubEnv("VITE_TRACKING_CONSENT_DEFAULT", "denied");
    expect(captureClickIds("?gclid=abc123", NOW)).toBe(false);
    expect(readClickIds(NOW)).toBeNull();
  });
});
