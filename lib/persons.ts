export type PersonStatus = "missing" | "found";

export interface PersonTip {
  id: number;
  name: string;
  phone: string;
  info: string;
  createdAt: string;
}

export interface MissingPerson {
  id: number;
  name: string;
  age: number | null;
  description: string;
  lastSeenLocation: string;
  lastSeenAt: string | null;
  reporterName: string;
  reporterPhone: string;
  photo: string | null;
  status: PersonStatus;
  foundNote: string | null;
  foundAt: string | null;
  createdAt: string;
  updatedAt: string;
  tips: PersonTip[];
}

function toIso(v: unknown): string | null {
  if (v == null) return null;
  if (v instanceof Date) return v.toISOString();
  return String(v);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function rowToPerson(row: any): MissingPerson {
  return {
    id: row.id,
    name: row.name,
    age: row.age == null ? null : Number(row.age),
    description: row.description,
    lastSeenLocation: row.last_seen_location,
    lastSeenAt: row.last_seen_at ?? null,
    reporterName: row.reporter_name,
    reporterPhone: row.reporter_phone,
    // List queries select `has_photo` (a boolean) instead of the heavy base64
    // and we expose a URL to the streaming photo endpoint. Single-row returns
    // (create/patch) may carry the full data URL, which is fine as-is.
    photo:
      row.has_photo !== undefined
        ? row.has_photo
          ? `/api/persons/${row.id}/photo`
          : null
        : row.photo ?? null,
    status: row.status === "found" ? "found" : "missing",
    foundNote: row.found_note ?? null,
    foundAt: toIso(row.found_at),
    createdAt: toIso(row.created_at) as string,
    updatedAt: toIso(row.updated_at) as string,
    tips: Array.isArray(row.tips)
      ? row.tips.map((t: Record<string, unknown>) => ({
          id: Number(t.id),
          name: String(t.name),
          phone: String(t.phone),
          info: String(t.info),
          createdAt: String(t.createdAt ?? t.created_at ?? ""),
        }))
      : [],
  };
}

// Max base64 photo size accepted server-side (~2.7M chars ≈ 2 MB binary).
export const MAX_PHOTO_CHARS = 2_700_000;
