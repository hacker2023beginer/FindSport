import { useEffect, useRef } from 'react';
import L from 'leaflet';

interface LocationPickerMapProps {
  latitude: number | null;
  longitude: number | null;
  onChange?: (lat: number, lon: number) => void;
  readOnly?: boolean;
  heightClass?: string;
}

const MINSK: [number, number] = [53.9006, 27.559];

export function LocationPickerMap({
  latitude,
  longitude,
  onChange,
  readOnly = false,
  heightClass = 'h-64',
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const center: [number, number] = latitude != null && longitude != null ? [latitude, longitude] : MINSK;
    const zoom = latitude != null && longitude != null ? 14 : 7;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      minZoom: 6,
      maxZoom: 18,
      scrollWheelZoom: !readOnly,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    if (!readOnly) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lon = Number(e.latlng.lng.toFixed(6));
        if (lat >= 51 && lat <= 56.5 && lon >= 23 && lon <= 33.5 && onChangeRef.current) {
          onChangeRef.current(lat, lon);
        }
      });
    }

    mapRef.current = map;
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude != null && longitude != null) {
      const icon = L.divIcon({
        className: '',
        html: '<div class="fs-marker-pin" style="width:28px;height:28px;">●</div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      if (markerRef.current) {
        markerRef.current.setLatLng([latitude, longitude]);
      } else {
        markerRef.current = L.marker([latitude, longitude], { icon }).addTo(map);
      }
      map.setView([latitude, longitude], Math.max(map.getZoom(), 13));
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [latitude, longitude]);

  return (
    <div
      ref={containerRef}
      className={`${heightClass} w-full rounded-xl overflow-hidden border border-slate-200`}
    />
  );
}
