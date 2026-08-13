'use client';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type Props = {
  value: string;
  onChange: (v: string) => void;
  center?: [number, number];
  zoom?: number;
};

export default function MapPicker({
  value,
  onChange,
  center = [4.8146, -75.6946],
  zoom = 12,
}: Props) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!mapRef.current) return;
    // create map once
    if (!leafletMap.current) {
      leafletMap.current = L.map(mapRef.current).setView(center, zoom);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
      }).addTo(leafletMap.current);

      leafletMap.current.on('click', (e: L.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng;
        const txt = `Lat ${lat.toFixed(5)}, Lon ${lng.toFixed(5)}`;
        if (markerRef.current) markerRef.current.setLatLng(e.latlng);
        else markerRef.current = L.marker(e.latlng).addTo(leafletMap.current!);
        onChange(txt);
      });
    }
    return () => {
      // don't remove map to keep dev HMR stable
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef.current]);

  // if value contains coords, show marker
  useEffect(() => {
    if (!leafletMap.current) return;
    const coords = parseCoordsFromValue(value);
    if (coords) {
      const latlng = L.latLng(coords[0], coords[1]);
      if (markerRef.current) markerRef.current.setLatLng(latlng);
      else markerRef.current = L.marker(latlng).addTo(leafletMap.current);
      leafletMap.current.setView(latlng, leafletMap.current.getZoom());
    }
  }, [value]);

  async function useMyLocation() {
    if (!navigator.geolocation) return alert('Geolocalización no soportada');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const txt = `Lat ${lat.toFixed(5)}, Lon ${lon.toFixed(5)}`;
        onChange(txt);
      },
      () => alert('No se pudo obtener la ubicación; revisá permisos')
    );
  }

  return (
    <div>
      <div style={{ height: 220, borderRadius: 6, overflow: 'hidden' }} ref={mapRef} />
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <button type="button" onClick={useMyLocation} className="btn">
          Usar mi ubicación
        </button>
        <button
          type="button"
          onClick={() => {
            onChange('');
            if (markerRef.current && leafletMap.current) {
              leafletMap.current.removeLayer(markerRef.current);
              markerRef.current = null;
            }
          }}
          className="btn muted"
        >
          Borrar marcador
        </button>
      </div>
    </div>
  );
}

function parseCoordsFromValue(v: string): [number, number] | null {
  if (!v) return null;
  const m = v.match(/(-?\d+\.?\d*).*?(-?\d+\.?\d*)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (Number.isFinite(lat) && Number.isFinite(lon)) return [lat, lon];
  return null;
}
