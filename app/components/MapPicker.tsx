'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { customMarkerIcon } from '@/lib/mapIcon';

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
    if (!leafletMap.current) {
      leafletMap.current = L.map(mapRef.current).setView(center, zoom);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
      }).addTo(leafletMap.current);

      leafletMap.current.on('click', (e: L.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng;
        const txt = `Lat ${lat.toFixed(5)}, Lon ${lng.toFixed(5)}`;
        if (markerRef.current) {
          markerRef.current.setLatLng(e.latlng);
        } else {
          markerRef.current = L.marker(e.latlng, { icon: customMarkerIcon }).addTo(
            leafletMap.current!
          );
        }
        onChange(txt);
      });
    }

    // Force Leaflet container recalculation on mount/render
    const timer = setTimeout(() => {
      leafletMap.current?.invalidateSize();
    }, 200);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef.current]);

  // If value contains coords, sync marker position and center map
  useEffect(() => {
    if (!leafletMap.current) return;
    leafletMap.current.invalidateSize();
    const coords = parseCoordsFromValue(value);
    if (coords) {
      const latlng = L.latLng(coords[0], coords[1]);
      if (markerRef.current) {
        markerRef.current.setLatLng(latlng);
      } else {
        markerRef.current = L.marker(latlng, { icon: customMarkerIcon }).addTo(
          leafletMap.current
        );
      }
      leafletMap.current.setView(latlng, leafletMap.current.getZoom());
    }
  }, [value]);

  async function useMyLocation() {
    const isLocalhost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1');

    if (
      typeof window !== 'undefined' &&
      !window.isSecureContext &&
      !isLocalhost
    ) {
      alert(
        '📍 Nota sobre geolocalización:\n\nPor seguridad, los navegadores de celular exigen conexión HTTPS o localhost para consultar el GPS.\n\nComo estás conectado por IP local (http://...), podés seleccionar tu ubicación directamente haciendo toque en el mapa.'
      );
      return;
    }

    if (!navigator.geolocation) {
      alert('Tu navegador no soporta geolocalización.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const txt = `Lat ${lat.toFixed(5)}, Lon ${lon.toFixed(5)}`;
        const latlng = L.latLng(lat, lon);

        if (leafletMap.current) {
          if (markerRef.current) {
            markerRef.current.setLatLng(latlng);
          } else {
            markerRef.current = L.marker(latlng, {
              icon: customMarkerIcon,
            }).addTo(leafletMap.current);
          }
          leafletMap.current.setView(latlng, 15);
        }
        onChange(txt);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          alert(
            'Permiso de ubicación denegado en el navegador. Por favor otorgá permisos o tocá directamente en el mapa.'
          );
        } else {
          alert('No se pudo obtener la ubicación actual. Intentá de nuevo.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  return (
    <div className="map-picker-wrapper">
      <div
        className="map-picker-canvas"
        style={{ height: 230, borderRadius: 10, overflow: 'hidden' }}
        ref={mapRef}
      />

      {value ? (
        <div className="map-selected-info">
          📍 Ubicación seleccionada: <strong>{value}</strong>
        </div>
      ) : null}

      <div className="map-picker-controls">
        <button
          type="button"
          onClick={useMyLocation}
          className="btn-map-control primary"
        >
          📍 Usar mi ubicación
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
          className="btn-map-control muted"
          disabled={!value}
        >
          🗑️ Borrar marcador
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
