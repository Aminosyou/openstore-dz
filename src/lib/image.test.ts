import { describe, expect, it } from "vitest";
import {
  LOGO_EDGE,
  MIN_LOGO_EDGE,
  PRODUCT_ASPECT,
  cropRect,
  logoCropRect,
  logoSizeError,
} from "./image";

describe("upload crop", () => {
  it("keeps the whole photo without a frame", () => {
    expect(cropRect(1080, 1920)).toEqual({ sx: 0, sy: 0, cw: 1080, ch: 1920 });
  });

  it("cuts a tall phone photo to 4:5 at the chosen part", () => {
    const frame = (focus: number) => cropRect(1080, 1920, { aspect: PRODUCT_ASPECT, focus });
    expect(frame(0)).toEqual({ sx: 0, sy: 0, cw: 1080, ch: 1350 });
    expect(frame(0.5)).toEqual({ sx: 0, sy: 285, cw: 1080, ch: 1350 });
    expect(frame(1)).toEqual({ sx: 0, sy: 570, cw: 1080, ch: 1350 });
  });

  it("trims a wide photo evenly on both sides", () => {
    expect(cropRect(4000, 3000, { aspect: 1, focus: 0 })).toEqual({
      sx: 500,
      sy: 0,
      cw: 3000,
      ch: 3000,
    });
  });
});

describe("brand logo", () => {
  it("uploads at a size Google will actually use", () => {
    expect(LOGO_EDGE).toBe(512);
    expect(MIN_LOGO_EDGE).toBe(112);
  });

  it("takes the centre square of a wide logo", () => {
    expect(logoCropRect(1024, 768)).toEqual({ sx: 128, sy: 0, cw: 768, ch: 768 });
  });

  it("takes the centre square of a tall logo", () => {
    expect(logoCropRect(64, 160)).toEqual({ sx: 0, sy: 48, cw: 64, ch: 64 });
  });

  it("refuses a logo smaller than Google's floor", () => {
    // 49x64 is the logo that was live: it cropped to 49x49, under 112.
    expect(logoSizeError(49, 64)).toContain("112");
    expect(logoSizeError(111, 500)).not.toBeNull();
    expect(logoSizeError(112, 112)).toBeNull();
    expect(logoSizeError(512, 512)).toBeNull();
  });
});
