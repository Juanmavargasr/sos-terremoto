"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  HelpRequest,
  RequestType,
  REQUEST_TYPES,
  TYPE_LABELS,
  CITY_LABELS,
  whatsappNumber,
} from "@/lib/types";
import { getCategoryMarkerIcon } from "@/lib/mapIcon";

type Filter = "all" | RequestType;

interface Props {
  requests: HelpRequest[];
  onClose: () => void;
  initialCoords?: [number, number];
}

export function parseCoords(v?: string | null): [number, number] | null {
  if (!v) return null;
  const m = v.match(/(-?\d+\.?\d*)[^0-9\-\.]+(-?\d+\.?\d*)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (Number.isFinite(lat) && Number.isFinite(lon)) return [lat, lon];
  return null;
}

export default function FullMapModal({ requests, onClose, initialCoords }: Props) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const markersGroup = useRef<L.LayerGroup | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedRequest, setSelectedRequest] = useState<HelpRequest | null>(null);

  // Requests that have valid coordinates
  const mappedRequests = useMemo(() => {
    return requests.filter((r) => {
      const coords = parseCoords(r.location);
      if (!coords) return false;
      return filter === "all" || r.type === filter;
    });
  }, [requests, filter]);

  // Center map on initialCoords, or average of points, or Pereira default
  const defaultCenter: [number, number] = useMemo(() => {
    if (initialCoords) return initialCoords;
    const points = requests
      .map((r) => parseCoords(r.location))
      .filter((c): c is [number, number] => c !== null);
    if (points.length > 0) {
      const sumLat = points.reduce((acc, p) => acc + p[0], 0);
      const sumLon = points.reduce((acc, p) => acc + p[1], 0);
      return [sumLat / points.length, sumLon / points.length];
    }
    return [4.8146, -75.6946];
  }, [initialCoords, requests]);

  useEffect(() => {
    if (!mapRef.current) return;

    if (!leafletMap.current) {
      const map = L.map(mapRef.current).setView(defaultCenter, initialCoords ? 15 : 12);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
      }).addTo(map);

      leafletMap.current = map;
      markersGroup.current = L.layerGroup().addTo(map);
    }

    const t = setTimeout(() => {
      leafletMap.current?.invalidateSize();
    }, 150);

    return () => clearTimeout(t);
  }, [defaultCenter, initialCoords]);

  // Update markers when filtered requests change
  useEffect(() => {
    if (!leafletMap.current || !markersGroup.current) return;

    markersGroup.current.clearLayers();

    mappedRequests.forEach((r) => {
      const coords = parseCoords(r.location);
      if (!coords) return;

      const marker = L.marker(coords, { icon: getCategoryMarkerIcon(r.type) });

      marker.on("click", () => {
        setSelectedRequest(r);
      });

      markersGroup.current?.addLayer(marker);
    });
  }, [mappedRequests]);

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 9999 }}>
      <div
        className="modal full-map-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Mapa interactivo"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="full-map-header">
          <div className="full-map-title">
            <span style={{ fontSize: 20 }}>🗺️</span>
            <div>
              <h3>Mapa de solicitudes activas</h3>
              <p>{mappedRequests.length} ubicaciones registradas</p>
            </div>
          </div>
          <button className="full-map-close" onClick={onClose} title="Cerrar mapa">
            ✕
          </button>
        </div>

        {/* Category filter chips inside map modal */}
        <div className="full-map-filters">
          <span
            className={`chip ${filter === "all" ? "active" : ""}`}
            onClick={() => setFilter("all")}
          >
            Todas ({requests.filter((r) => parseCoords(r.location) !== null).length})
          </span>
          {REQUEST_TYPES.map((t) => {
            const count = requests.filter(
              (r) => r.type === t && parseCoords(r.location) !== null
            ).length;
            if (count === 0) return null;

            return (
              <span
                key={t}
                className={`chip ${filter === t ? "active" : ""}`}
                onClick={() => setFilter(t)}
              >
                {TYPE_LABELS[t]} ({count})
              </span>
            );
          })}
        </div>

        <div className="full-map-canvas" ref={mapRef} />

        {/* Detailed Modal view when clicking a pin */}
        {selectedRequest && (
          <RequestDetailModal
            request={selectedRequest}
            onClose={() => setSelectedRequest(null)}
          />
        )}
      </div>
    </div>
  );
}

function RequestDetailModal({
  request: r,
  onClose,
}: {
  request: HelpRequest;
  onClose: () => void;
}) {
  const waLink = `https://wa.me/${whatsappNumber(r.contactPhone)}`;

  const isVolunteer =
    r.type === "voluntarios" &&
    r.volunteersNeeded != null &&
    r.volunteersNeeded > 0;
  const got = r.applicants.length;
  const need = r.volunteersNeeded ?? 0;
  const pct = need > 0 ? Math.min(100, Math.round((got / need) * 100)) : 0;

  return (
    <div className="map-detail-overlay" onClick={onClose}>
      <div
        className="map-detail-card card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="map-detail-header">
          <span className="badge">{TYPE_LABELS[r.type]}</span>
          {r.status === "claimed" && <span className="badge claimed">En proceso</span>}
          {r.status === "resolved" && <span className="badge resolved">✓ Completada</span>}
          <button className="how-btn" onClick={onClose} style={{ marginLeft: "auto" }}>
            ✕
          </button>
        </div>

        <h4 className="map-detail-desc">{r.description}</h4>

        <div className="meta" style={{ fontSize: 14, margin: "6px 0" }}>
          📍 <strong>{CITY_LABELS[r.city]}</strong> · {r.location}
        </div>

        <div className="meta" style={{ fontSize: 14, margin: "4px 0" }}>
          👤 <strong>{r.contactName}</strong> · {r.contactPhone}
        </div>

        {isVolunteer && (
          <div className="vol" style={{ marginTop: 8 }}>
            <div className="vol-head">
              <span>
                👥 Voluntarios: <strong>{got}</strong> / {need} conseguidos
              </span>
              {got >= need && <span className="vol-full">✓ Cupo completo</span>}
            </div>
            <div className="vol-bar">
              <div className="vol-bar-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        <div className="actions" style={{ marginTop: 14 }}>
          <a className="btn-wa" href={waLink} target="_blank" rel="noreferrer" style={{ width: "100%", justifyContent: "center" }}>
            💬 Contactar por WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
