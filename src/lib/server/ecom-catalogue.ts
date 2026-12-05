import "@tanstack/react-start/server-only";
import {
  createEcomClient,
  ecomWilayaId,
  readEcomConfig,
  type EcomClient,
  type EcomStopDesk,
} from "./ecom";
import { assertAdmin, serviceClient } from "./admin-guard";
import { WILAYAS } from "../wilayas";

/**
 * E-com's catalogue: pickup offices and the rate grid.
 *
 * Read-only carrier data, plus the one write it feeds (the shop's delivery
 * zones). The office list is public information a buyer needs at checkout, so
 * it is not behind the admin check; the rate import is.
 */

export type PickupOffice = {
  id: number;
  name: string;
  address: string;
  commune: string;
  phone?: string | null;
};

// Offices change rarely and every lookup spends carrier quota, so each server
// instance keeps a wilaya's list for an hour.
const deskCache = new Map<number, { at: number; desks: EcomStopDesk[] }>();

export async function desksOf(client: EcomClient, wilayaId: number): Promise<EcomStopDesk[]> {
  const cached = deskCache.get(wilayaId);
  if (cached && Date.now() - cached.at < 3_600_000) return cached.desks;
  const desks = await client.listStopDesks(wilayaId);
  deskCache.set(wilayaId, { at: Date.now(), desks });
  return desks;
}

/** The office code E-com wants, from the numeric id the order stores. */
export async function resolveDeskCode(
  client: EcomClient,
  wilayaId: number,
  stopdeskId: number | null,
  stopdeskName: string | null,
): Promise<string | null> {
  const desks = await desksOf(client, wilayaId);
  if (stopdeskId) {
    const match = desks.find((desk) => desk.id === Number(stopdeskId));
    if (match?.code) return match.code;
  }
  // Older pickup orders may carry the code itself in the free-text name.
  const asCode = (stopdeskName ?? "").trim();
  return /^\d{1,2}[A-Za-z]$/.test(asCode) ? asCode.toUpperCase() : null;
}

/**
 * The carrier's pickup offices in a wilaya. Empty when E-com is not connected,
 * and checkout then says the shop will confirm the office by phone.
 */
export async function runListEcomOffices(wilaya: string): Promise<PickupOffice[]> {
  const config = readEcomConfig();
  if (!config || !wilaya) return [];
  const wilayaId = ecomWilayaId(wilaya);
  if (!wilayaId) return [];
  try {
    const desks = await desksOf(createEcomClient(config), wilayaId);
    return desks.map((desk) => ({
      id: desk.id,
      name: desk.name,
      address: desk.address,
      commune: desk.commune,
      phone: desk.phone,
    }));
  } catch {
    // A carrier outage must not block checkout; the buyer can still order.
    return [];
  }
}

export type RateImport = { updated: number; skipped: number };

const communeCache = new Map<number, { at: number; names: string[] }>();

async function communeNames(client: EcomClient, wilayaId: number): Promise<string[]> {
  const cached = communeCache.get(wilayaId);
  if (cached && Date.now() - cached.at < 3_600_000) return cached.names;
  const communes = await client.listCommunes(wilayaId);
  const names = communes.map((commune) => commune.name);
  communeCache.set(wilayaId, { at: Date.now(), names });
  return names;
}

/** Case, accents, hyphens and apostrophes are what makes two spellings differ. */
function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function distance(a: string, b: string): number {
  const rows = b.length + 1;
  const cols = a.length + 1;
  const grid: number[] = Array.from({ length: rows * cols }, (_, index) =>
    index % cols === 0 ? Math.floor(index / cols) : index < cols ? index : 0,
  );
  for (let y = 1; y < rows; y += 1) {
    for (let x = 1; x < cols; x += 1) {
      const same = b[y - 1] === a[x - 1];
      const above = grid[(y - 1) * cols + x] + 1;
      const left = grid[y * cols + x - 1] + 1;
      const diagonal = grid[(y - 1) * cols + x - 1] + (same ? 0 : 1);
      grid[y * cols + x] = Math.min(above, left, diagonal);
    }
  }
  return grid[rows * cols - 1];
}

export type CommuneMatch = { commune: string | null; suggestions: string[] };

/**
 * The commune name E-com knows, from what the buyer typed.
 *
 * Only an exact match once accents and punctuation are folded: "Bab Ezzouar"
 * and "Bab Azzouar" are two different places in Algiers, and a near miss here
 * sends a parcel, and a COD payment, to the wrong commune. When there is no
 * exact match the carrier's closest spellings come back as suggestions and the
 * owner picks one on the order.
 */
export async function resolveCommune(
  client: EcomClient,
  wilayaId: number,
  raw: string,
): Promise<CommuneMatch> {
  const wanted = fold(raw);
  if (!wanted) return { commune: null, suggestions: [] };
  const names = await communeNames(client, wilayaId);

  const exact = names.find((name) => fold(name) === wanted);
  if (exact) return { commune: exact, suggestions: [] };

  const suggestions = names
    .map((name) => ({ name, score: distance(wanted, fold(name)) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((entry) => entry.name);
  return { commune: null, suggestions };
}

/**
 * Copy E-com's own grid into `delivery_zones`, so the fee the buyer is shown is
 * the one the carrier charges. The owner's ETA is kept; only the two prices move.
 */
export async function runImportEcomRates(accessToken: string): Promise<RateImport> {
  const denied = await assertAdmin(accessToken);
  if (denied) throw new Error(denied);

  const config = readEcomConfig();
  if (!config) throw new Error("E-com Delivery is not configured.");

  const admin = serviceClient();
  if (!admin) {
    throw new Error(
      "Importing the carrier rates needs SUPABASE_SERVICE_ROLE_KEY on this deployment.",
    );
  }

  const rates = await createEcomClient(config).getRates();
  const { data: existing, error } = await admin.from("delivery_zones").select("wilaya, eta_days");
  if (error) throw new Error(error.message);

  const byWilaya = new Map((existing ?? []).map((row) => [String(row.wilaya), row]));
  let updated = 0;
  let skipped = 0;

  for (const rate of rates) {
    const wilaya = WILAYAS.find((entry) => entry.code === rate.wilayaId);
    if (!wilaya || rate.home <= 0) {
      skipped += 1;
      continue;
    }
    const previous = byWilaya.get(wilaya.fr);
    const { error: upsertError } = await admin.from("delivery_zones").upsert(
      {
        wilaya: wilaya.fr,
        fee: rate.home,
        stopdesk_fee: rate.stopdesk && rate.stopdesk > 0 ? rate.stopdesk : null,
        eta_days: previous?.eta_days ?? 3,
        is_active: true,
      },
      { onConflict: "wilaya" },
    );
    if (upsertError) throw new Error(upsertError.message);
    updated += 1;
  }

  return { updated, skipped };
}
