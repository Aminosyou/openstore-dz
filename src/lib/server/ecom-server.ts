import "@tanstack/react-start/server-only";
import {
  createEcomClient,
  ecomPhone,
  ecomWilayaId,
  readEcomConfig,
  type EcomParcelInput,
} from "./ecom";
import { resolveCommune, resolveDeskCode } from "./ecom-catalogue";
import { assertAdmin, orderClient } from "./admin-guard";

/**
 * Creating an E-com parcel: the only E-com call that spends money.
 *
 * Server-only, and imported only through a dynamic import inside a
 * `createServerFn` handler, so the API key and the Supabase service-role key
 * never reach the browser bundle.
 *
 * The order is read with the service role: the address and the COD amount sent
 * to the carrier are the ones in the database, not values a client supplied.
 * E-com bills on `total`, so a tampered request here is a direct loss.
 */

export type CreateParcelResult = { ok: true; tracking: string } | { ok: false; error: string };

type OrderRow = {
  id: string;
  customer_name: string;
  phone: string;
  commune: string | null;
  address: string;
  total: number;
  note: string | null;
  order_items: { product_name: string; variant_label: string | null; quantity: number }[] | null;
};

/**
 * The documented `POST /colis` body. E-com refuses unknown fields and caps the
 * name at 60 characters and the address at 100, so every value is trimmed here.
 * `code` is set only for a pickup order.
 */
function buildParcel(
  order: OrderRow,
  wilayaId: number,
  commune: string | null,
  code: string | null,
): EcomParcelInput {
  const items = order.order_items ?? [];
  const productList = items
    .map((item) => [item.product_name, item.variant_label].filter(Boolean).join(" "))
    .join(", ");
  const units = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  return {
    nom_complet: String(order.customer_name).trim().slice(0, 60) || "Client",
    mobile_1: ecomPhone(String(order.phone)),
    adresse: String(order.address).trim().slice(0, 100) || "Adresse à confirmer",
    id_wilaya: wilayaId,
    // The carrier ignores `commune` for a stop desk: it is the one of the office.
    ...(commune ? { commune } : {}),
    article: (productList || "Commande DZ WEAR").slice(0, 120),
    quantite: Math.max(1, units),
    total: Math.min(150_000, Math.max(0, Number(order.total))),
    // The order uuid is longer than the 20 characters E-com accepts.
    id_externe: order.id.slice(0, 8),
    confirmee: 0,
    ...(code ? { stopdesk: 1 as const, code_stopdesk: code } : {}),
    ...(order.note ? { note_fournisseur: String(order.note).slice(0, 255) } : {}),
  };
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

  const db = orderClient(input.accessToken);
  if (!db) return { ok: false, error: "Server is missing the Supabase URL or keys." };

  const { data: order, error } = await db
    .from("orders")
    .select(
      "id, customer_name, phone, wilaya, commune, address, total, tracking_number, delivery_method, stopdesk_id, stopdesk_name, note, order_items ( product_name, variant_label, quantity )",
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
      error: `E-com does not deliver to "${order.wilaya}". Send this one with another carrier.`,
    };
  }

  const client = createEcomClient(config);
  const pickup = order.delivery_method === "stopdesk";

  try {
    let code: string | null = null;
    if (pickup) {
      code = await resolveDeskCode(
        client,
        wilayaId,
        order.stopdesk_id == null ? null : Number(order.stopdesk_id),
        order.stopdesk_name == null ? null : String(order.stopdesk_name),
      );
      if (!code) {
        return {
          ok: false,
          error:
            "This pickup order has no E-com office. Choose the office on the order, then send it again.",
        };
      }
    }

    // Home delivery needs a commune the carrier knows; the checkout suggests
    // from a public dataset and the buyer may type any spelling.
    let commune: string | null = null;
    if (!pickup) {
      const raw = String(order.commune ?? "").trim();
      if (!raw) {
        return {
          ok: false,
          error: "This order has no commune. E-com needs one for home delivery.",
        };
      }
      const match = await resolveCommune(client, wilayaId, raw);
      commune = match.commune;
      if (!commune) {
        const closest =
          match.suggestions.length > 0 ? ` Closest: ${match.suggestions.join(", ")}.` : "";
        return {
          ok: false,
          error: `E-com has no commune "${raw}" in ${order.wilaya}.${closest} Fix the commune on the order, then send it again.`,
        };
      }
    }

    const parcel = buildParcel(order as OrderRow, wilayaId, commune, code);

    const [result] = await client.createParcels([parcel]);

    if (!result?.ok || !result.tracking) {
      return {
        ok: false,
        error: result?.message || result?.code || "Carrier rejected the parcel.",
      };
    }

    const { error: saveError } = await db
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
