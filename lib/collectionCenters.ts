export const COLLECTION_CENTER_STATUSES = [
  "open",
  "closed",
  "unconfirmed",
] as const;

export type CollectionCenterStatus =
  (typeof COLLECTION_CENTER_STATUSES)[number];

export const COLLECTION_CENTER_NEED_STATUSES = [
  "urgent",
  "low",
  "enough",
  "not_needed",
] as const;

export type CollectionCenterNeedStatus =
  (typeof COLLECTION_CENTER_NEED_STATUSES)[number];


export interface CollectionCenterNeed {
  id: number;
  centerId: number;
  category: string;
  item: string;
  status: CollectionCenterNeedStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}


export interface CollectionCenter {
  id: number;

  name: string;

  department: string;
  municipality: string;
  address: string;

  latitude: number | null;
  longitude: number | null;

  contactName: string | null;
  contactPhone: string | null;

  schedule: string | null;

  status: CollectionCenterStatus;
  verified: boolean;

  notes: string | null;

  createdAt: string;
  updatedAt: string;

  needs: CollectionCenterNeed[];
}


function toIso(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value == null) {
    return "";
  }

  return String(value);
}


function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}


// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function rowToCollectionCenterNeed(
  row: any
): CollectionCenterNeed {
  return {
    id: Number(row.id),

    centerId: Number(
      row.centerId ??
      row.center_id
    ),

    category: String(row.category ?? ""),

    item: String(row.item ?? ""),

    status:
      COLLECTION_CENTER_NEED_STATUSES.includes(
        row.status as CollectionCenterNeedStatus
      )
        ? (row.status as CollectionCenterNeedStatus)
        : "urgent",

    notes: row.notes ?? null,

    createdAt: toIso(
      row.createdAt ??
      row.created_at
    ),

    updatedAt: toIso(
      row.updatedAt ??
      row.updated_at
    ),
  };
}


// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function rowToCollectionCenter(
  row: any
): CollectionCenter {
  return {
    id: Number(row.id),

    name: String(row.name ?? ""),

    department: String(row.department ?? ""),

    municipality: String(
      row.municipality ?? ""
    ),

    address: String(row.address ?? ""),

    latitude: toNullableNumber(
      row.latitude
    ),

    longitude: toNullableNumber(
      row.longitude
    ),

    contactName:
      row.contact_name ??
      row.contactName ??
      null,

    contactPhone:
      row.contact_phone ??
      row.contactPhone ??
      null,

    schedule:
      row.schedule ??
      null,

    status:
      COLLECTION_CENTER_STATUSES.includes(
        row.status as CollectionCenterStatus
      )
        ? (row.status as CollectionCenterStatus)
        : "unconfirmed",

    verified: Boolean(row.verified),

    notes:
      row.notes ??
      null,

    createdAt: toIso(
      row.created_at ??
      row.createdAt
    ),

    updatedAt: toIso(
      row.updated_at ??
      row.updatedAt
    ),

    needs: Array.isArray(row.needs)
      ? row.needs.map(rowToCollectionCenterNeed)
      : [],
  };
}