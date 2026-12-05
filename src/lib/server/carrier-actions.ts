import { createServerFn } from "@tanstack/react-start";
import type { PickupOffice } from "./ecom-catalogue";

/**
 * The carrier the shop is currently using, in one place.
 *
 * E-com Delivery wins as soon as its two env vars are set; Guepex stays the
 * fallback so a shop that never connected E-com keeps its checkout working.
 * Both office lists have the same shape, so the checkout does not care which
 * one answered.
 */

export const listPickupOffices = createServerFn({ method: "GET" })
  .validator((input: { wilaya: string }) => input)
  .handler(async ({ data }): Promise<PickupOffice[]> => {
    const { ecomConfigured } = await import("./ecom");
    if (ecomConfigured()) {
      const { runListEcomOffices } = await import("./ecom-catalogue");
      return runListEcomOffices(data.wilaya);
    }
    const { runListOffices } = await import("./guepex-server");
    return runListOffices(data.wilaya);
  });
