/**
 * E-com Delivery (ecom-dz.com) API v2 client — server only.
 *
 * Reference: the provider mapping in `dz-delivery/docs/PROVIDERS.md` (E-com
 * section), built from the API v2 developer documentation (v2.153) and checked
 * live. Endpoints used here: `GET /wilayas`, `GET /communes`,
 * `GET /stopdesks`, `GET /tarifs`, `POST /colis`, `GET /colis/{tracking}`,
 * `DELETE /colis/{tracking}`.
 *
 * NEVER import this into a component. The API key can create, read and cancel
 * any parcel on the account, with no RLS and no scope. Everything that calls it
 * lives behind a server function or a server route.
 *
 * E-com refuses unknown fields with a 422, so the parcel body below is exactly
 * the documented set: nothing is spread in from a caller.
 */

import { WILAYAS } from "../wilayas";

const DEFAULT_BASE_URL = "https://ecom-dz.com/api_v2";

export type EcomConfig = {
  apiKey: string;
  apiToken: string;
  baseUrl?: string;
};

/** The documented `POST /colis` body. 0/1 flags are numbers, not booleans. */
export type EcomParcelInput = {
  nom_complet: string;
  mobile_1: string;
  mobile_2?: string;
  adresse: string;
  id_wilaya: number;
  commune?: string;
  stopdesk?: 0 | 1;
  code_stopdesk?: string;
  article?: string;
  quantite?: number;
  ref_article?: string;
  total: number;
  note_fournisseur?: string;
  id_externe?: string;
  confirmee?: 0 | 1;
};

/** One line of `POST /colis`: rejected lines still come back as HTTP 201. */
export type EcomLineResult = {
  ok: boolean;
  tracking?: string;
  code?: string;
  message?: string;
};

export type EcomStopDesk = {
  /** E-com's own numeric office id, the one the shop stores on the order. */
  id: number;
  /** The code the carrier wants at creation, e.g. "16B". */
  code: string;
  name: string;
  address: string;
  commune: string;
  phone: string | null;
};

export type EcomRate = { wilayaId: number; name: string; home: number; stopdesk: number | null };

export type EcomCommune = { id: number; name: string; postal: string | null };

export class EcomError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown,
  ) {
    super(message);
    this.name = "EcomError";
  }
}

/** Config from the environment, or null when the carrier is not connected yet. */
export function readEcomConfig(): EcomConfig | null {
  const apiKey = process.env.ECOM_API_KEY;
  const apiToken = process.env.ECOM_API_TOKEN;
  if (!apiKey || !apiToken) return null;
  return {
    apiKey,
    apiToken,
    baseUrl: process.env.ECOM_BASE_URL || DEFAULT_BASE_URL,
  };
}

export function createEcomClient(config: EcomConfig) {
  // `/api_v2` with or without a trailing slash has to give the same URL: IIS
  // answers 406 for `/api_v2wilayas`, which is what a naive join produces.
  const baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const url = path.startsWith("http") ? path : `${baseUrl}/${path.replace(/^\/+/, "")}`;
    const res = await fetch(url, {
      ...init,
      headers: {
        "X-API-Key": config.apiKey,
        "X-API-Token": config.apiToken,
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });

    if (res.status === 429) {
      throw new EcomError(
        `E-com rate limit hit. Retry after ${res.headers.get("Retry-After") ?? "?"}s.`,
        429,
        await safeJson(res),
      );
    }
    if (!res.ok) {
      const body = await safeJson(res);
      throw new EcomError(describeError(res.status, body), res.status, body);
    }
    return (await res.json()) as T;
  }

  return {
    /** `GET /wilayas` doubles as the credentials check. */
    healthCheck: () => request<unknown>("wilayas"),
    listWilayas: () => request<unknown>("wilayas"),
    /** Deliverable communes only: `{ id, commune, code_postal, livrable }`. */
    listCommunes: async (wilayaId: number): Promise<EcomCommune[]> => {
      const body = await request<unknown>(`communes?id_wilaya=${wilayaId}`);
      return rowsOf(body)
        .filter((row) => row.livrable !== false)
        .map((row) => ({
          id: Number(row.id ?? 0),
          name: String(row.commune ?? ""),
          postal: row.code_postal == null ? null : String(row.code_postal),
        }))
        .filter((commune) => commune.name.length > 0);
    },
    /** Offices: `{ id, code_stopdesk, nom_bureau, adresse, commune, tel_contact }`. */
    listStopDesks: async (wilayaId: number): Promise<EcomStopDesk[]> => {
      const body = await request<unknown>(`stopdesks?id_wilaya=${wilayaId}`);
      return rowsOf(body).map((row) => ({
        id: Number(row.id ?? 0),
        code: String(row.code_stopdesk ?? ""),
        name: String(row.nom_bureau ?? row.libelle ?? row.code_stopdesk ?? ""),
        address: String(row.adresse ?? ""),
        commune: String(row.commune ?? ""),
        phone: firstPhone(row.tel_contact),
      }));
    },
    /** `GET /tarifs`: `{ wilayas: [{ wilaya, domicile, stopdesk, annuler }] }`. */
    getRates: async (): Promise<EcomRate[]> => {
      const body = await request<unknown>("tarifs");
      return rowsOf(body)
        .map((row) => ({
          wilayaId: Number(row.wilaya ?? row.id_wilaya ?? row.id ?? 0),
          name: String(row.libelle ?? ""),
          home: Number(row.domicile ?? 0),
          stopdesk: row.stopdesk == null ? null : Number(row.stopdesk),
        }))
        .filter((rate) => Number.isFinite(rate.wilayaId) && rate.wilayaId > 0);
    },
    /** `POST /colis` takes an array; one line comes back per parcel. */
    createParcels: async (parcels: EcomParcelInput[]): Promise<EcomLineResult[]> => {
      const body = await request<unknown>("colis", {
        method: "POST",
        body: JSON.stringify(parcels),
      });
      // A rejected line carries `erreur` (with `code: "validation"`), and still
      // comes back under HTTP 201.
      return rowsOf(body).map((row) => ({
        ok: row.ok === true || row.success === true,
        tracking: row.tracking == null ? undefined : String(row.tracking),
        code: row.code == null ? undefined : String(row.code),
        message:
          row.erreur != null
            ? String(row.erreur)
            : row.message == null
              ? undefined
              : String(row.message),
      }));
    },
    getParcel: (tracking: string) =>
      request<Record<string, unknown>>(`colis/${encodeURIComponent(tracking)}`),
    /** Soft delete, only while the parcel is still "En Préparation". */
    cancelParcel: (tracking: string) =>
      request<unknown>(`colis/${encodeURIComponent(tracking)}`, { method: "DELETE" }),
  };
}

export type EcomClient = ReturnType<typeof createEcomClient>;

/** Whether the shop has E-com credentials configured. */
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
export function ecomWilayaId(name: string): number | null {
  const match = WILAYAS.find((wilaya) => wilaya.fr === name || wilaya.ar === name);
  if (!match) return null;
  // 59..69 are the wilayas created in 2026; E-com numbers its grid 1..58, and a
  // wrong id ships the parcel to the wrong place, so the owner sends those by
  // hand instead of guessing.
  return match.code >= 1 && match.code <= 58 ? match.code : null;
}

/** E-com wraps lists under several keys depending on the endpoint. */
function rowsOf(body: unknown): Record<string, unknown>[] {
  if (Array.isArray(body)) return body as Record<string, unknown>[];
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["resultats", "wilayas", "communes", "stopdesks", "data", "items"]) {
      const value = record[key];
      if (Array.isArray(value)) return value as Record<string, unknown>[];
    }
  }
  return [];
}

function firstPhone(raw: unknown): string | null {
  if (raw == null) return null;
  const match = String(raw).match(/0\d{9}/);
  return match?.[0] ?? null;
}

function describeError(status: number, body: unknown): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const error = record.error as Record<string, unknown> | undefined;
    if (error && typeof error === "object") {
      const code = error.code ? String(error.code) : "";
      const message = error.message ? String(error.message) : "";
      const text = [code, message].filter(Boolean).join(": ");
      if (text) return `E-com: ${text}`;
    }
    const message = record.message ?? record.detail;
    if (typeof message === "string" && message) return `E-com: ${message}`;
  }
  return `E-com API error ${status}`;
}

async function safeJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}
