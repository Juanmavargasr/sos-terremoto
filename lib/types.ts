export type RequestType =
  | "transporte"
  | "voluntarios"
  | "rescatistas"
  | "insumo"
  | "escombros"
  | "volqueta"
  | "maquinaria"
  | "medico"
  | "otro";
export type RequestStatus = "open" | "claimed" | "resolved";

export interface HelpRequest {
  id: number;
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
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const REQUEST_TYPES: RequestType[] = [
  "transporte",
  "voluntarios",
  "rescatistas",
  "insumo",
  "escombros",
  "volqueta",
  "maquinaria",
  "medico",
  "otro",
];

export const TYPE_LABELS: Record<RequestType, string> = {
  transporte: "Transporte",
  voluntarios: "Voluntarios",
  rescatistas: "Rescatistas",
  insumo: "Insumo",
  escombros: "Remover escombros",
  volqueta: "Volquetas",
  maquinaria: "Maquinaria pesada",
  medico: "Atención médica",
  otro: "Otro",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function rowToRequest(row: any): HelpRequest {
  return {
    id: row.id,
    type: row.type,
    description: row.description,
    location: row.location,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    status: row.status,
    helperName: row.helper_name,
    helperPhone: row.helper_phone,
    claimedAt: row.claimed_at ?? null,
    resolvedBy: row.resolved_by ?? null,
    resolvedAt: row.resolved_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Strip everything but digits so we can build a wa.me/<number> link.
export function whatsappNumber(phone: string): string {
  return phone.replace(/\D/g, "");
}
