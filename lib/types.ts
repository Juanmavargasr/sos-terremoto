export type RequestType =
  | "transporte"
  | "voluntarios"
  | "rescatistas"
  | "insumo"
  | "agua"
  | "comida"
  | "medicamentos"
  | "alojamiento"
  | "escombros"
  | "volqueta"
  | "maquinaria"
  | "medico"
  | "infraestructura"
  | "psicologico"
  | "otro";
export type RequestStatus = "open" | "claimed" | "resolved";
// 'need' = alguien necesita ayuda · 'offer' = alguien ofrece recursos.
export type RequestKind = "need" | "offer";
export const REQUEST_KINDS: RequestKind[] = ["need", "offer"];

export interface HelpRequest {
  id: number;
  kind: RequestKind;
  type: RequestType;
  description: string;
  location: string;
  contactName: string;
  contactPhone: string;
  status: RequestStatus;
  helperName: string | null;
  helperPhone: string | null;
  claimedAt: string | null;
  resolvedBy: string | null;
  resolvedPhone: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const REQUEST_TYPES: RequestType[] = [
  "transporte",
  "voluntarios",
  "rescatistas",
  "insumo",
  "agua",
  "comida",
  "medicamentos",
  "alojamiento",
  "escombros",
  "volqueta",
  "maquinaria",
  "medico",
  "infraestructura",
  "psicologico",
  "otro",
];

export const TYPE_LABELS: Record<RequestType, string> = {
  transporte: "Transporte",
  voluntarios: "Voluntarios",
  rescatistas: "Rescatistas",
  insumo: "Insumo",
  agua: "Agua",
  comida: "Comida",
  medicamentos: "Medicamentos",
  alojamiento: "Alojamiento",
  escombros: "Remover escombros",
  volqueta: "Volquetas",
  maquinaria: "Maquinaria pesada",
  medico: "Atención médica",
  infraestructura: "Evaluación de infraestructura",
  psicologico: "Atención psicológica",
  otro: "Otro",
};

// The pg driver returns TIMESTAMPTZ columns as JS Date objects. Normalize them
// to ISO strings so the HelpRequest contract holds on both the server (direct
// query) and the client (JSON-serialized API response).
function toIso(v: unknown): string | null {
  if (v == null) return null;
  if (v instanceof Date) return v.toISOString();
  return String(v);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function rowToRequest(row: any): HelpRequest {
  return {
    id: row.id,
    kind: row.kind === "offer" ? "offer" : "need",
    type: row.type,
    description: row.description,
    location: row.location,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    status: row.status,
    helperName: row.helper_name,
    helperPhone: row.helper_phone,
    claimedAt: toIso(row.claimed_at),
    resolvedBy: row.resolved_by ?? null,
    resolvedPhone: row.resolved_phone ?? null,
    resolvedAt: toIso(row.resolved_at),
    createdAt: toIso(row.created_at) as string,
    updatedAt: toIso(row.updated_at) as string,
  };
}

// Strip everything but digits so we can build a wa.me/<number> link.
export function whatsappNumber(phone: string): string {
  return phone.replace(/\D/g, "");
}
