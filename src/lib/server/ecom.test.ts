import { describe, expect, it } from "vitest";
import { ecomPhone, ecomWilayaId } from "./ecom";

/**
 * The two pure conversions the E-com client depends on. Everything else in
 * that module is an HTTP call and is checked live, not here.
 */

describe("ecomPhone", () => {
  it("keeps a local number and drops the separators", () => {
    expect(ecomPhone("0770 12 34 56")).toBe("0770123456");
    expect(ecomPhone("0770-12-34-56")).toBe("0770123456");
  });

  it("turns both international prefixes into a local number", () => {
    expect(ecomPhone("+213 770 12 34 56")).toBe("0770123456");
    expect(ecomPhone("00213 770 12 34 56")).toBe("0770123456");
  });

  it("leaves an already clean number alone", () => {
    expect(ecomPhone("0550123456")).toBe("0550123456");
  });
});

describe("ecomWilayaId", () => {
  it("finds the carrier id behind the name the order stores", () => {
    expect(ecomWilayaId("Alger")).toBe(16);
    expect(ecomWilayaId("الجزائر")).toBe(16);
    expect(ecomWilayaId("El Meniaa")).toBe(58);
  });

  it("refuses the wilayas E-com does not number", () => {
    // 59..69 were created in 2026; the carrier grid stops at 58.
    expect(ecomWilayaId("Aflou")).toBeNull();
    expect(ecomWilayaId("Bou Saada")).toBeNull();
  });

  it("refuses a name it does not know", () => {
    expect(ecomWilayaId("Marseille")).toBeNull();
  });
});
