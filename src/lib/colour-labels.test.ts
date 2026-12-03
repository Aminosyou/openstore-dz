import { describe, expect, it } from "vitest";
import { colourLabel, localizeVariantLabel } from "./colour-labels";

describe("colourLabel", () => {
  it("keeps the stored French name in French", () => {
    expect(colourLabel("fr", "Noir")).toBe("Noir");
    expect(colourLabel("fr", "Bleu marine")).toBe("Bleu marine");
  });

  it("translates the catalogue's colours for Arabic and English", () => {
    expect(colourLabel("ar", "Noir")).toBe("أسود");
    expect(colourLabel("ar", "Blanc")).toBe("أبيض");
    expect(colourLabel("en", "Noir")).toBe("Black");
    expect(colourLabel("en", "Blanc")).toBe("White");
  });

  it("matches however the name was typed", () => {
    expect(colourLabel("ar", "  NOIR ")).toBe("أسود");
    expect(colourLabel("ar", "bleu-marine")).toBe("أزرق كحلي");
    expect(colourLabel("ar", "Gris foncé")).toBe("رمادي داكن");
  });

  it("falls back to the stored name rather than blanking a colour", () => {
    expect(colourLabel("ar", "Fluo vert")).toBe("Fluo vert");
    expect(colourLabel("ar", "")).toBe("");
  });
});

describe("localizeVariantLabel", () => {
  it("translates the colour of a stored variant label and leaves the size", () => {
    expect(localizeVariantLabel("ar", "S / Noir")).toBe("S / أسود");
    expect(localizeVariantLabel("ar", "XL / Blanc")).toBe("XL / أبيض");
  });

  it("returns the label untouched in French", () => {
    expect(localizeVariantLabel("fr", "S / Noir")).toBe("S / Noir");
  });

  it("handles an empty label", () => {
    expect(localizeVariantLabel("ar", "")).toBe("");
  });
});
