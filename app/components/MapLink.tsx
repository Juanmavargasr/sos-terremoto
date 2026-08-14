'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { customMarkerIcon } from '@/lib/mapIcon';
import FullMapModal, { parseCoords } from './FullMapModal';
import { HelpRequest } from '@/lib/types';

type Props = {
  value: string | null | undefined;
  request?: HelpRequest;
  size?: number;
};

export default function MapLink({ value, request, size = 160 }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [showModal, setShowModal] = useState(false);

  if (!value) return null;

  const coords = parseCoords(value);
  const googleHref = coords
    ? `https://www.google.com/maps/search/?api=1&query=${coords[0]},${coords[1]}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`;

  useEffect(() => {
    if (!coords) return;
    if (!containerRef.current) return;
    if (!mapRef.current) {
      // Create non-interactive preview map (locked)
      const map = L.map(containerRef.current, {
        attributionControl: false,
        zoomControl: false,
        dragging: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
        touchZoom: false,
      }).setView([coords[0], coords[1]], 14);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
      markerRef.current = L.marker([coords[0], coords[1]], {
        icon: customMarkerIcon,
      }).addTo(map);

      mapRef.current = map;
    } else {
      mapRef.current.setView([coords[0], coords[1]], 14);
      if (markerRef.current) {
        markerRef.current.setLatLng([coords[0], coords[1]]);
      } else {
        markerRef.current = L.marker([coords[0], coords[1]], {
          icon: customMarkerIcon,
        }).addTo(mapRef.current);
      }
    }
  }, [coords]);

  return (
    <div className="map-link-container">
      {coords ? (
        <div
          className="map-link-thumbnail"
          onClick={() => setShowModal(true)}
          title="Tocar para ampliar mapa"
          style={{ width: size, height: size }}
        >
          <div className="map-link-canvas" ref={containerRef} />
          <div className="map-link-overlay">
            <span>🔍 Ver mapa</span>
          </div>
        </div>
      ) : null}

      <div className="map-link-info">
        <a
          href={googleHref}
          target="_blank"
          rel="noreferrer"
          className="btn-google-maps"
        >
          <span>📍 Abrir en Google Maps ↗</span>
        </a>

        <div className="map-link-coords-text">{value}</div>
      </div>

      {showModal && coords && (
        <FullMapModal
          requests={request ? [request] : []}
          initialCoords={coords}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  );
}
