import { createServerFn } from "@tanstack/react-start";
import type { CreateParcelResult } from "./ecom-server";

/**
 * Client-callable E-com Delivery actions.
 *
 * Same shape as `guepex-actions.ts`: no `server-only` marker here (a client
 * component imports this), and the secret-touching modules are pulled in with a
 * dynamic import *inside* each handler so they never land on a path from the
 * browser bundle.
 */

/** Whether ECOM_API_KEY and ECOM_API_TOKEN are set, so the button can say so. */
export const ecomAvailable = createServerFn({ method: "GET" }).handler(
  async (): Promise<boolean> => {
    const { ecomConfigured } = await import("./ecom");
    return ecomConfigured();
  },
);

export const createEcomParcelForOrder = createServerFn({ method: "POST" })
  .validator((input: { orderId: string; accessToken: string }) => input)
  .handler(async ({ data }): Promise<CreateParcelResult> => {
    const { runCreateEcomParcel } = await import("./ecom-server");
    return runCreateEcomParcel(data);
  });

/** Copy the carrier's own rate grid into the shop's delivery zones. */
export const importEcomRates = createServerFn({ method: "POST" })
  .validator((input: { accessToken: string }) => input)
  .handler(async ({ data }): Promise<{ updated: number; skipped: number }> => {
    const { runImportEcomRates } = await import("./ecom-catalogue");
    return runImportEcomRates(data.accessToken);
  });
