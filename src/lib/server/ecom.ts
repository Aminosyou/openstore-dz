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
  id: string;
  name: string;
  address: string;
  commune: string;
  phone: string | null;
};

export type EcomRate = { wilayaId: number; name: string; home: number; stopdesk: number | null };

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
  const baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const url = path.startsWith("http") ? path : `${baseUrl}${path}`;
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
    listCommunes: (wilayaId: number) => request<unknown>(`communes?id_wilaya=${wilayaId}`),
    /** Offices, with `code_stopdesk` (e.g. "16B") as the code E-com expects. */
    listStopDesks: async (wilayaId: number): Promise<EcomStopDesk[]> => {
      const body = await request<unknown>(`stopdesks?id_wilaya=${wilayaId}`);
      return rowsOf(body).map((row) => ({
        id: String(row.code_stopdesk ?? row.id ?? ""),
        name: String(row.libelle ?? row.nom ?? row.name ?? row.code_stopdesk ?? ""),
        address: String(row.adresse ?? row.address ?? ""),
        commune: String(row.commune ?? row.libelle_commune ?? ""),
        phone: firstPhone(row.tel_contact),
      }));
    },
    /** `GET /tarifs`: the account's grid, per wilaya. */
    getRates: async (): Promise<EcomRate[]> => {
      const body = await request<unknown>("tarifs");
      return rowsOf(body)
        .map((row) => ({
          wilayaId: Number(row.id_wilaya ?? row.id ?? 0),
          name: String(row.libelle ?? row.wilaya ?? ""),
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
      return rowsOf(body).map((row) => ({
        ok: row.ok === true || row.success === true,
        tracking: row.tracking == null ? undefined : String(row.tracking),
        code: row.code == null ? undefined : String(row.code),
        message: row.message == null ? undefined : String(row.message),
      }));
    },
    getParcel: (tracking: string) =>
      request<Record<string, unknown>>(`colis/${encodeURIComponent(tracking)}`),
    /** Soft delete, only while the parcel is still "En Préparation". */
    cancelParcel: (tracking: string) =>
      request<unknown>(`colis/${encodeURIComponent(tracking)}`, { method: "DELETE" }),
  };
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
