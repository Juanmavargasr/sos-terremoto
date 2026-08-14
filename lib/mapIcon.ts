import L from "leaflet";
import { RequestType } from "./types";

const TYPE_COLORS: Partial<Record<RequestType, string>> = {
  medico: "#f43f5e",
  medicamentos: "#f43f5e",
  psicologico: "#f43f5e",
  rescatistas: "#f43f5e",
  agua: "#0ea5e9",
  comida: "#0ea5e9",
  insumo: "#0ea5e9",
  transporte: "#f97316",
  escombros: "#f97316",
  volqueta: "#f97316",
  maquinaria: "#f97316",
  alojamiento: "#8b5cf6",
  infraestructura: "#8b5cf6",
  voluntarios: "#10b981",
  otro: "#64748b",
};

export function getCategoryMarkerIcon(type?: RequestType): L.DivIcon {
  const pinColor = (type && TYPE_COLORS[type]) || "#ef4444";

  return L.divIcon({
    className: `custom-category-marker type-${type || "otro"}`,
    html: `<div style="
      position: relative;
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      filter: drop-shadow(0px 4px 8px rgba(0, 0, 0, 0.5));
      cursor: pointer;
    ">
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2C8.13 2 5 5.13 5 9C5 14.25 12 22 12 22C12 22 19 14.25 19 9C19 5.13 15.87 2 12 2Z" fill="${pinColor}" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="12" cy="9" r="3.6" fill="#ffffff"/>
      </svg>
    </div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36],
  });
}

export const customMarkerIcon = getCategoryMarkerIcon("otro");
