import React from "react";
import {
  Truck,
  Users,
  LifeBuoy,
  Package,
  Droplet,
  Utensils,
  Pill,
  Home,
  Hammer,
  Wrench,
  Stethoscope,
  Building2,
  HeartPulse,
  HelpCircle,
  LucideIcon,
} from "lucide-react";
import { RequestType, TYPE_LABELS } from "./types";

export type CategoryGroup =
  | "medical"
  | "supplies"
  | "logistics"
  | "shelter"
  | "volunteers"
  | "other";

export interface CategoryMeta {
  type: RequestType;
  label: string;
  group: CategoryGroup;
  icon: LucideIcon;
}

export const CATEGORY_META: Record<RequestType, CategoryMeta> = {
  transporte: { type: "transporte", label: TYPE_LABELS.transporte, group: "logistics", icon: Truck },
  voluntarios: { type: "voluntarios", label: TYPE_LABELS.voluntarios, group: "volunteers", icon: Users },
  rescatistas: { type: "rescatistas", label: TYPE_LABELS.rescatistas, group: "medical", icon: LifeBuoy },
  insumo: { type: "insumo", label: TYPE_LABELS.insumo, group: "supplies", icon: Package },
  agua: { type: "agua", label: TYPE_LABELS.agua, group: "supplies", icon: Droplet },
  comida: { type: "comida", label: TYPE_LABELS.comida, group: "supplies", icon: Utensils },
  medicamentos: { type: "medicamentos", label: TYPE_LABELS.medicamentos, group: "medical", icon: Pill },
  alojamiento: { type: "alojamiento", label: TYPE_LABELS.alojamiento, group: "shelter", icon: Home },
  escombros: { type: "escombros", label: TYPE_LABELS.escombros, group: "logistics", icon: Hammer },
  volqueta: { type: "volqueta", label: TYPE_LABELS.volqueta, group: "logistics", icon: Truck },
  maquinaria: { type: "maquinaria", label: TYPE_LABELS.maquinaria, group: "logistics", icon: Wrench },
  medico: { type: "medico", label: TYPE_LABELS.medico, group: "medical", icon: Stethoscope },
  infraestructura: { type: "infraestructura", label: TYPE_LABELS.infraestructura, group: "shelter", icon: Building2 },
  psicologico: { type: "psicologico", label: TYPE_LABELS.psicologico, group: "medical", icon: HeartPulse },
  otro: { type: "otro", label: TYPE_LABELS.otro, group: "other", icon: HelpCircle },
};

export function CategoryBadge({ type }: { type: RequestType }) {
  const meta = CATEGORY_META[type] || CATEGORY_META.otro;
  const Icon = meta.icon;

  return (
    <span className={`badge badge-group-${meta.group}`}>
      <Icon className="badge-icon" size={13} />
      <span>{meta.label}</span>
    </span>
  );
}
