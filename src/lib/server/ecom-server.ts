import "@tanstack/react-start/server-only";
import { createClient } from "@supabase/supabase-js";
import { createEcomClient, readEcomConfig, type EcomParcelInput } from "./ecom";
import { WILAYAS } from "../wilayas";

/**
 * E-com Delivery work that touches secrets.
 *
 * Same rules as `guepex-server.ts`: server-only marker, imported only through a
 * dynamic import inside a `createServerFn` handler, so the API key and the
 * Supabase service-role key never reach the browser bundle.
 *
 * The order is read with the service role: the address and the COD amount sent
 * to the carrier are the ones in the database, not values a client supplied.
 * E-com bills on `total`, so a tampered request here is a direct loss.
 */

export type CreateParcelResult = { ok: true; tracking: string } | { ok: false; error: string };

function adminClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

async function assertAdmin(accessToken: string): Promise<string | null> {
  const admin = adminClient();
  if (!admin) return "Server is missing SUPABASE_SERVICE_ROLE_KEY.";

  const { data: userData, error: userError } = await admin.auth.getUser(accessToken);
  if (userError || !userData.user) return "Not signed in.";

  const { data: role } = await admin
    .from("admin_users")
    .select("role")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (!role) return "This account is not a shop administrator.";
  return null;
}

/** Whether the shop has E-com credentials configured. Read by the admin button. */
export function ecomConfigured(): boolean {
  return readEcomConfig() !== null;
}

/**
 * E-com wants a local mobile (`0XXXXXXXXX`). Buyers type spaces, dashes and
 * sometimes the international prefix; everything else is dropped.
 */
export function ecomPhone(raw: string): string {
  const digits = String(raw).replace(/[^\d+]/g, "");
  const international = digits.startsWith("+213")
    ? `0${digits.slice(4)}`
    : digits.startsWith("00213")
      ? `0${digits.slice(5)}`
      : digits;
  return international.replace(/^\+/, "0");
}

/** The E-com wilaya id (1..58) behind the name stored on the order. */
function ecomWilayaId(name: string): number | null {
  const match = WILAYAS.find((wilaya) => wilaya.fr === name || wilaya.ar === name);
  if (!match) return null;
  // 59..69 are the wilayas created in 2026; E-com numbers its grid 1..58, so a
  // piece going there is filed under the wilaya it was carved from is not
  // possible here: the carrier rejects an id it does not know, and guessing
  // would ship a parcel to the wrong place. The owner picks it by hand instead.
  return match.code >= 1 && match.code <= 58 ? match.code : null;
}

/** E-com desk codes look like "16B"; anything else is not an office code. */
function stopDeskCode(value: string | null): string | null {
  const code = (value ?? "").trim();
  return /^\d{1,2}[A-Za-z]?$/.test(code) ? code.toUpperCase() : null;
}

/**
 * Create one E-com parcel for an order and store its tracking number.
 *
 * The parcel is created unvalidated (`confirmee: 0`), so it stays "En
 * Préparation" and can still be edited or cancelled from the E-com dashboard
 * until the carrier is ready to pick it up.
 */
export async function runCreateEcomParcel(input: {
  orderId: string;
  accessToken: string;
}): Promise<CreateParcelResult> {
  const denied = await assertAdmin(input.accessToken);
  if (denied) return { ok: false, error: denied };

  const config = readEcomConfig();
  if (!config) {
    return {
      ok: false,
      error: "E-com Delivery is not configured. Set ECOM_API_KEY and ECOM_API_TOKEN.",
    };
  }

  const admin = adminClient();
  if (!admin) return { ok: false, error: "Server is missing SUPABASE_SERVICE_ROLE_KEY." };

  const { data: order, error } = await admin
    .from("orders")
    .select(
      "id, customer_name, phone, wilaya, commune, address, total, tracking_number, delivery_method, stopdesk_name, note, order_items ( product_name, variant_label, quantity )",
    )
    .eq("id", input.orderId)
    .maybeSingle();

  if (error || !order) return { ok: false, error: error?.message ?? "Order not found." };
  if (order.tracking_number) {
    return { ok: false, error: `Already has tracking ${order.tracking_number}.` };
  }

  const wilayaId = ecomWilayaId(String(order.wilaya));
  if (!wilayaId) {
    return {
      ok: false,
      error: `E-com does not deliver to "${order.wilaya}" from this shop. Send it with another carrier.`,
    };
  }

  const pickup = order.delivery_method === "stopdesk";
  const code = pickup ? stopDeskCode(order.stopdesk_name) : null;
  if (pickup && !code) {
    return {
      ok: false,
      error:
        "This pickup order has no E-com office code. Choose the office in the E-com dashboard, or send it as home delivery.",
    };
  }

  const items = (order.order_items ?? []) as {
    product_name: string;
    variant_label: string | null;
    quantity: number;
  }[];
  const productList = items
    .map((item) => [item.product_name, item.variant_label].filter(Boolean).join(" "))
    .join(", ");
  const units = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  const parcel: EcomParcelInput = {
    nom_complet: String(order.customer_name).trim().slice(0, 60) || "Client",
    mobile_1: ecomPhone(String(order.phone)),
    adresse: String(order.address).trim().slice(0, 100) || "Adresse à confirmer",
    id_wilaya: wilayaId,
    // The carrier ignores `commune` for a stop desk: it is the one of the office.
    ...(pickup ? {} : { commune: String(order.commune ?? "").trim() || undefined }),
    article: (productList || "Commande DZ WEAR").slice(0, 120),
    quantite: Math.max(1, units),
    total: Math.min(150_000, Math.max(0, Number(order.total))),
    // The order uuid is longer than the 20 characters E-com accepts.
    id_externe: order.id.slice(0, 8),
    confirmee: 0,
    ...(pickup && code ? { stopdesk: 1 as const, code_stopdesk: code } : {}),
    ...(order.note ? { note_fournisseur: String(order.note).slice(0, 255) } : {}),
  };

  try {
    const client = createEcomClient(config);
    const [result] = await client.createParcels([parcel]);

    if (!result?.ok || !result.tracking) {
      return {
        ok: false,
        error: result?.message || result?.code || "Carrier rejected the parcel.",
      };
    }

    const { error: saveError } = await admin
      .from("orders")
      .update({
        tracking_number: result.tracking,
        carrier: "Ecom Delivery",
        status: "shipped",
        shipped_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (saveError) return { ok: false, error: saveError.message };
    return { ok: true, tracking: result.tracking };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Carrier call failed." };
  }
}
