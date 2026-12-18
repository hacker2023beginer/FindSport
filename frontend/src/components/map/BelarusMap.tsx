import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { MapMarkerResponse } from '@/types/api';
import { formatDateTime, formatPrice } from '@/lib/format';

const BELARUS_CENTER: [number, number] = [53.7098, 27.9534];
const DEFAULT_ZOOM = 7;

export interface MapBounds {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

interface BelarusMapProps {
  markers: MapMarkerResponse[];
  lang: 'RU' | 'EN';
  selectedId?: number | null;
  onSelectMarker?: (marker: MapMarkerResponse) => void;
  onBoundsChange?: (bounds: MapBounds) => void;
  onOpenEvent?: (id: number) => void;
  openLabel: string;
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

export function BelarusMap({
  markers,
  lang,
  selectedId,
  onSelectMarker,
  onBoundsChange,
  onOpenEvent,
  openLabel,
}: BelarusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: BELARUS_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 6,
      maxZoom: 18,
      // Подпись OpenStreetMap выводится под картой, без плашки в нижнем правом углу.
      attributionControl: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    const emitBounds = () => {
      if (!onBoundsChange) return;
      const b = map.getBounds();
      onBoundsChange({
        minLat: Number(b.getSouth().toFixed(5)),
        maxLat: Number(b.getNorth().toFixed(5)),
        minLon: Number(b.getWest().toFixed(5)),
        maxLon: Number(b.getEast().toFixed(5)),
      });
    };
    map.on('moveend', emitBounds);

    return () => {
      map.off('moveend', emitBounds);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, [onBoundsChange]);

  // Render clustered markers based on current zoom & coordinates
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    const renderClusters = () => {
      layer.clearLayers();
      const zoom = map.getZoom();
      const precision = zoom >= 13 ? 4 : zoom >= 10 ? 2 : 1;
      const groups = new Map<string, MapMarkerResponse[]>();

      for (const m of markers) {
        if (m.latitude == null || m.longitude == null) continue;
        const key = `${m.latitude.toFixed(precision)}:${m.longitude.toFixed(precision)}`;
        const bucket = groups.get(key) || [];
        bucket.push(m);
        groups.set(key, bucket);
      }

      groups.forEach((group) => {
        const lat = group.reduce((s, x) => s + x.latitude, 0) / group.length;
        const lon = group.reduce((s, x) => s + x.longitude, 0) / group.length;

        if (group.length > 1 && zoom < 14) {
          const icon = L.divIcon({
            className: '',
            html: `<div class="fs-marker-cluster" style="width:36px;height:36px">${group.length}</div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 18],
          });
          const clusterMarker = L.marker([lat, lon], { icon });
          clusterMarker.on('click', () => {
            map.setView([lat, lon], Math.min(zoom + 3, 15), { animate: true });
          });
          clusterMarker.addTo(layer);
        } else {
          group.forEach((item, idx) => {
            // Slight spiral offset when multiple events share exact coordinates at high zoom
            const offset = group.length > 1 ? 0.0004 * (idx + 1) : 0;
            const angle = idx * 1.4;
            const mLat = item.latitude + Math.sin(angle) * offset;
            const mLon = item.longitude + Math.cos(angle) * offset;

            const isSelected = selectedId === item.id;
            const icon = L.divIcon({
              className: '',
              html: `<div class="fs-marker-pin" style="width:${isSelected ? 34 : 28}px;height:${isSelected ? 34 : 28}px;${isSelected ? 'background:#0f172a;border-color:#34d399;' : ''}">●</div>`,
              iconSize: isSelected ? [34, 34] : [28, 28],
              iconAnchor: isSelected ? [17, 17] : [14, 14],
            });

            const marker = L.marker([mLat, mLon], { icon });
            const price = formatPrice(item.price, item.currency, lang);
            const dateStr = formatDateTime(item.startsAt, lang);
            const popupHtml = `
              <div style="padding:12px 14px;max-width:260px;">
                <div style="font-size:11px;font-weight:700;color:#059669;text-transform:uppercase;letter-spacing:0.04em;">
                  ${escapeHtml(item.sports.join(', '))}
                </div>
                <div style="margin-top:4px;font-size:14px;font-weight:700;color:#0f172a;line-height:1.3;">
                  ${escapeHtml(item.title)}
                </div>
                <div style="margin-top:6px;font-size:12px;color:#475569;">
                  ${escapeHtml(dateStr)}<br/>
                  ${escapeHtml(item.address || `${item.locality}, ${item.region}`)}
                </div>
                <div style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:13px;font-weight:700;color:#0f172a;">${escapeHtml(price)}</span>
                  <a href="/events/${item.id}" data-event-link="${item.id}"
                     style="display:inline-block;background:#059669;color:#fff;font-size:12px;font-weight:600;padding:5px 10px;border-radius:8px;text-decoration:none;">
                    ${escapeHtml(openLabel)}
                  </a>
                </div>
              </div>
            `;
            marker.bindPopup(popupHtml);
            marker.on('click', () => onSelectMarker?.(item));
            marker.on('popupopen', (e) => {
              const el = e.popup.getElement()?.querySelector('[data-event-link]');
              if (el && onOpenEvent) {
                el.addEventListener('click', (evt) => {
                  evt.preventDefault();
                  onOpenEvent(item.id);
                });
              }
            });
            marker.addTo(layer);
          });
        }
      });
    };

    renderClusters();
    map.on('zoomend', renderClusters);
    return () => {
      map.off('zoomend', renderClusters);
    };
  }, [markers, lang, selectedId, onSelectMarker, onOpenEvent, openLabel]);

  // Smoothly pan to selected marker
  useEffect(() => {
    if (!selectedId || !mapRef.current) return;
    const found = markers.find((m) => m.id === selectedId);
    if (found && found.latitude != null && found.longitude != null) {
      mapRef.current.flyTo([found.latitude, found.longitude], Math.max(mapRef.current.getZoom(), 12), {
        duration: 0.5,
      });
    }
  }, [selectedId, markers]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full min-h-[420px] rounded-2xl overflow-hidden border border-slate-200"
      aria-label="OpenStreetMap Belarus"
    />
  );
}
