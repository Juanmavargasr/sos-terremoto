'use client';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type Props = {
  value: string | null | undefined;
  size?: number;
};

export default function MapLink({ value, size = 160 }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  if (!value) return null;

  const coords = parseCoordsFromValue(value);
  const googleHref = coords
    ? `https://www.google.com/maps/search/?api=1&query=${coords[0]},${coords[1]}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`;

  useEffect(() => {
    if (!coords) return;
    if (!containerRef.current) return;
    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        attributionControl: false,
        zoomControl: false,
      }).setView([coords[0], coords[1]], 14);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapRef.current);
      markerRef.current = L.marker([coords[0], coords[1]]).addTo(mapRef.current);
    } else {
      mapRef.current.setView([coords[0], coords[1]], 14);
      if (markerRef.current) markerRef.current.setLatLng([coords[0], coords[1]]);
      else markerRef.current = L.marker([coords[0], coords[1]]).addTo(mapRef.current);
    }
    return () => {};
  }, [value]);

  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      {coords ? (
        <div
          style={{ width: size, height: size, borderRadius: 6, overflow: 'hidden' }}
          ref={containerRef}
        />
      ) : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <a href={googleHref} target="_blank" rel="noreferrer" className="btn small">
          Ver en Google Maps
        </a>
        {!coords ? (
          <span style={{ fontSize: 12 }}>{value}</span>
        ) : (
          <span style={{ fontSize: 12 }}>{value}</span>
        )}
      </div>
    </div>
  );
}

function parseCoordsFromValue(v?: string | null): [number, number] | null {
  if (!v) return null;
  // Accept `Lat 4.12345, Lon -75.12345` or `4.12345, -75.12345`
  const m = v.match(/(-?\d+\.?\d*)[^0-9\-\.]+(-?\d+\.?\d*)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (Number.isFinite(lat) && Number.isFinite(lon)) return [lat, lon];
  return null;
}
