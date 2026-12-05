import { createServerFn } from "@tanstack/react-start";
import type { CreateParcelResult } from "./ecom-server";

/**
 * Client-callable E-com Delivery actions.
 *
 * Same shape as `guepex-actions.ts`: no `server-only` marker here (a client
 * component imports this), and the secret-touching module is pulled in with a
 * dynamic import *inside* each handler so it never lands on a path from the
 * browser bundle.
 */

/** Whether ECOM_API_KEY and ECOM_API_TOKEN are set, so the button can say so. */
export const ecomAvailable = createServerFn({ method: "GET" }).handler(
  async (): Promise<boolean> => {
    const { ecomConfigured } = await import("./ecom-server");
    return ecomConfigured();
  },
);

export const createEcomParcelForOrder = createServerFn({ method: "POST" })
  .validator((input: { orderId: string; accessToken: string }) => input)
  .handler(async ({ data }): Promise<CreateParcelResult> => {
    const { runCreateEcomParcel } = await import("./ecom-server");
    return runCreateEcomParcel(data);
  });
