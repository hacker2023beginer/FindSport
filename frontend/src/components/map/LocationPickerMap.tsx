import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import { BELARUS_BOUNDS, BELARUS_OUTLINE, isInsideBelarus } from '@/lib/belarusOutline';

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
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const outlineRef = useRef<L.Polygon | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [outside, setOutside] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const center: [number, number] = latitude != null && longitude != null ? [latitude, longitude] : MINSK;
    const zoom = latitude != null && longitude != null ? 14 : 7;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      minZoom: 6,
      maxZoom: 18,
      maxBounds: [
        [BELARUS_BOUNDS[0][0] - 0.4, BELARUS_BOUNDS[0][1] - 0.4],
        [BELARUS_BOUNDS[1][0] + 0.4, BELARUS_BOUNDS[1][1] + 0.4],
      ],
      maxBoundsViscosity: 0.9,
      scrollWheelZoom: !readOnly,
      // Подпись OpenStreetMap выводится отдельно в карточке, а не плашкой в углу карты.
      attributionControl: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    // Контур Беларуси: наглядно показывает, где можно поставить точку.
    if (!readOnly) {
      outlineRef.current = L.polygon(
        BELARUS_OUTLINE.map(([lat, lng]) => [lat, lng] as [number, number]),
        { color: '#059669', weight: 1.5, fillColor: '#10b981', fillOpacity: 0.05, interactive: false },
      ).addTo(map);
    }

    if (!readOnly) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lon = Number(e.latlng.lng.toFixed(6));
        // Точка за пределами Беларуси не ставится (ТЗ п. 4.7.10).
        if (!isInsideBelarus(lat, lon)) {
          setOutside(true);
          return;
        }
        setOutside(false);
        onChangeRef.current?.(lat, lon);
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
      outlineRef.current = null;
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
    <div>
      <div
        ref={containerRef}
        className={`${heightClass} w-full rounded-xl overflow-hidden border border-slate-200`}
      />
      {outside && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
          {t('map.outsideBelarus')}
        </p>
      )}
      <p className="mt-1 text-[10px] leading-none text-slate-400">{t('map.attribution')}</p>
    </div>
  );
}
