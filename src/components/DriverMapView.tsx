import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Minus, Plus, RefreshCw } from 'lucide-react';
import { Coordinates, DriverTripStep, SimulatedDriverOrder } from '../types';
import {
  attachMapTileController,
  MapTileController,
  MapTileStatus,
} from '../utils/osmTiles';

interface DriverMapViewProps {
  cityCenter: Coordinates;
  driverName: string;
  vehicleKind: 'motor' | 'mobil';
  online: boolean;
  focusedOrder: SimulatedDriverOrder | null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function DriverMapView({
  cityCenter,
  driverName,
  vehicleKind,
  online,
  focusedOrder,
}: DriverMapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileControllerRef = useRef<MapTileController | null>(null);
  const driverMarkerRef = useRef<L.Marker | null>(null);
  const driverIconKeyRef = useRef<string>('');
  const pickupMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routeHaloRef = useRef<L.Polyline | null>(null);
  const routeCasingRef = useRef<L.Polyline | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const approachLineRef = useRef<L.Polyline | null>(null);
  const lastFitKeyRef = useRef<string>('');

  const [tileStatus, setTileStatus] = useState<MapTileStatus>('loading');

  // Initialize Leaflet map once with bright Esri World Street Map tiles
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [cityCenter.lat, cityCenter.lng],
      zoom: 15,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: false,
    });

    map.attributionControl.setPrefix(false);
    tileControllerRef.current = attachMapTileController(map, 19, setTileStatus);
    mapRef.current = map;

    const invalidate = () => {
      mapRef.current?.invalidateSize({ animate: false });
    };
    const t1 = window.setTimeout(invalidate, 100);
    const t2 = window.setTimeout(invalidate, 400);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(invalidate);
      observer.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      observer?.disconnect();
      tileControllerRef.current?.cleanup();
      tileControllerRef.current = null;
      map.remove();
      mapRef.current = null;
      driverMarkerRef.current = null;
      pickupMarkerRef.current = null;
      destMarkerRef.current = null;
      routeHaloRef.current = null;
      routeCasingRef.current = null;
      routeLineRef.current = null;
      approachLineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync pickup, destination, and high-contrast route lines
  const orderId = focusedOrder?.id || '';
  const orderStatus = focusedOrder?.status || '';
  const tripStep: DriverTripStep | '' = focusedOrder?.tripStep || '';
  const pLat = focusedOrder?.pickup.lat ?? cityCenter.lat;
  const pLng = focusedOrder?.pickup.lng ?? cityCenter.lng;
  const dLat = focusedOrder?.destination.lat ?? cityCenter.lat;
  const dLng = focusedOrder?.destination.lng ?? cityCenter.lng;
  const pName = focusedOrder?.pickup.name || '';
  const dName = focusedOrder?.destination.name || '';

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!orderId) {
      pickupMarkerRef.current?.remove();
      pickupMarkerRef.current = null;
      destMarkerRef.current?.remove();
      destMarkerRef.current = null;
      routeHaloRef.current?.remove();
      routeHaloRef.current = null;
      routeCasingRef.current?.remove();
      routeCasingRef.current = null;
      routeLineRef.current?.remove();
      routeLineRef.current = null;
      approachLineRef.current?.remove();
      approachLineRef.current = null;

      const idleKey = `idle|${cityCenter.lat.toFixed(4)},${cityCenter.lng.toFixed(4)}`;
      if (lastFitKeyRef.current !== idleKey) {
        lastFitKeyRef.current = idleKey;
        map.setView([cityCenter.lat, cityCenter.lng], 15, { animate: true });
      }
      return;
    }

    const pickupIcon = L.divIcon({
      className: 'kamoj-pickup-pin',
      iconSize: [28, 36],
      iconAnchor: [14, 34],
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;width:28px;height:36px;">
          <div style="width:22px;height:22px;border-radius:999px;background:#E51E2B;padding:2.5px;box-shadow:0 0 0 1.5px rgba(15,23,42,0.58), 0 5px 14px rgba(15,23,42,0.42);display:flex;align-items:center;justify-content:center;border:1.5px solid #FFFFFF;">
            <div style="width:100%;height:100%;border-radius:999px;background:#2563EB;display:flex;align-items:center;justify-content:center;">
              <div style="width:6px;height:6px;border-radius:999px;background:#FFFFFF;"></div>
            </div>
          </div>
          <div style="width:2.5px;height:9px;background:#0F172A;border-radius:999px;margin-top:-1px;"></div>
          <div style="width:9px;height:3.5px;border-radius:999px;background:rgba(15,23,42,0.38);"></div>
        </div>
      `,
    });

    if (!pickupMarkerRef.current) {
      pickupMarkerRef.current = L.marker([pLat, pLng], {
        icon: pickupIcon,
        zIndexOffset: 540,
        title: `Jemput: ${pName}`,
      }).addTo(map);
    } else {
      pickupMarkerRef.current.setLatLng([pLat, pLng]);
      pickupMarkerRef.current.setIcon(pickupIcon);
    }

    const destIcon = L.divIcon({
      className: 'kamoj-dest-pin',
      iconSize: [38, 46],
      iconAnchor: [19, 43],
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;width:38px;height:46px;">
          <div style="width:32px;height:32px;border-radius:999px;background:#E51E2B;border:2.5px solid #FFFFFF;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 1.5px rgba(15,23,42,0.48), 0 6px 16px rgba(229,30,43,0.45);">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M5 3v18h2v-7h12l-2.5-4L19 6H7V3H5z"/></svg>
          </div>
          <div style="width:3px;height:8px;background:#0F172A;border-radius:2px;margin-top:-1px;"></div>
          <div style="width:11px;height:3.5px;border-radius:999px;background:rgba(15,23,42,0.34);"></div>
        </div>
      `,
    });

    if (!destMarkerRef.current) {
      destMarkerRef.current = L.marker([dLat, dLng], {
        icon: destIcon,
        zIndexOffset: 550,
        title: `Tujuan: ${dName}`,
      }).addTo(map);
    } else {
      destMarkerRef.current.setLatLng([dLat, dLng]);
      destMarkerRef.current.setIcon(destIcon);
    }

    const linePoints: [number, number][] = [
      [pLat, pLng],
      [(pLat + dLat) / 2 + 0.0018, (pLng + dLng) / 2 - 0.0015],
      [dLat, dLng],
    ];

    if (routeHaloRef.current) {
      routeHaloRef.current.setLatLngs(linePoints);
    } else {
      routeHaloRef.current = L.polyline(linePoints, {
        color: '#0F172A',
        weight: 11,
        opacity: 0.34,
        lineJoin: 'round',
        lineCap: 'round',
        interactive: false,
      }).addTo(map);
    }

    if (routeCasingRef.current) {
      routeCasingRef.current.setLatLngs(linePoints);
    } else {
      routeCasingRef.current = L.polyline(linePoints, {
        color: '#FFFFFF',
        weight: 8,
        opacity: 0.98,
        lineJoin: 'round',
        lineCap: 'round',
        interactive: false,
      }).addTo(map);
    }

    if (routeLineRef.current) {
      routeLineRef.current.setLatLngs(linePoints);
    } else {
      routeLineRef.current = L.polyline(linePoints, {
        color: '#E51E2B',
        weight: 4.5,
        opacity: 1,
        lineJoin: 'round',
        lineCap: 'round',
        interactive: false,
      }).addTo(map);
    }

    const approachStart: [number, number] = [pLat + 0.0044, pLng - 0.0038];
    if (orderStatus === 'diterima' && tripStep === 'menuju_jemput') {
      if (approachLineRef.current) {
        approachLineRef.current.setLatLngs([approachStart, [pLat, pLng]]);
      } else {
        approachLineRef.current = L.polyline([approachStart, [pLat, pLng]], {
          color: '#2563EB',
          weight: 4,
          opacity: 0.9,
          dashArray: '7 7',
          interactive: false,
        }).addTo(map);
      }
    } else {
      approachLineRef.current?.remove();
      approachLineRef.current = null;
    }

    const fitKey = `${orderId}|${pLat.toFixed(4)},${pLng.toFixed(4)}|${dLat.toFixed(4)},${dLng.toFixed(4)}`;
    if (lastFitKeyRef.current !== fitKey) {
      lastFitKeyRef.current = fitKey;
      const bounds = L.latLngBounds([approachStart, [pLat, pLng], [dLat, dLng]]);
      if (bounds.isValid()) {
        map.fitBounds(bounds, {
          padding: [42, 42],
          maxZoom: 15,
          animate: true,
        });
      }
    }
  }, [
    cityCenter.lat,
    cityCenter.lng,
    orderId,
    orderStatus,
    tripStep,
    pLat,
    pLng,
    dLat,
    dLng,
    pName,
    dName,
  ]);

  // Persistent, non-blinking driver marker with name label always visible on top
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cleanName = (driverName || 'Driver KamOjek').trim();
    const safeName = escapeHtml(cleanName);
    const isCar = vehicleKind === 'mobil';
    const iconKey = `${cleanName}|${isCar ? 'car' : 'moto'}|${online ? 'on' : 'off'}`;

    const badgeBg = online ? '#111111' : '#334155';
    const ringColor = online ? '#E51E2B' : '#94A3B8';

    const icon = L.divIcon({
      className: 'kamoj-active-driver-pin',
      iconSize: [210, 68],
      iconAnchor: [105, 50],
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;width:210px;pointer-events:none;">
          <div style="background:${badgeBg};color:#FFFFFF;font-size:11px;font-weight:800;line-height:1.25;padding:3px 10px;border-radius:999px;border:2px solid #FFFFFF;white-space:nowrap;max-width:200px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 4px 12px rgba(0,0,0,0.45);margin-bottom:4px;">
            ${safeName}
          </div>
          <div style="width:36px;height:36px;border-radius:999px;background:${badgeBg};border:3px solid ${ringColor};display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(15,23,42,0.5);">
            ${
              isCar
                ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`
                : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3"/><circle cx="18.5" cy="17.5" r="3"/><path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 11.5V14l-3-3 4-3 2 3h2"/></svg>`
            }
          </div>
        </div>
      `,
    });

    const standbyLat = orderId ? pLat + 0.0044 : cityCenter.lat;
    const standbyLng = orderId ? pLng - 0.0038 : cityCenter.lng;

    if (!driverMarkerRef.current) {
      driverMarkerRef.current = L.marker([standbyLat, standbyLng], {
        icon,
        interactive: false,
        zIndexOffset: 980,
      }).addTo(map);
      driverIconKeyRef.current = iconKey;
    } else if (driverIconKeyRef.current !== iconKey) {
      driverMarkerRef.current.setIcon(icon);
      driverIconKeyRef.current = iconKey;
    }

    if (!orderId || orderStatus === 'menunggu' || !tripStep) {
      driverMarkerRef.current.setLatLng([standbyLat, standbyLng]);
      return;
    }

    if (tripStep === 'tiba_di_jemput') {
      driverMarkerRef.current.setLatLng([pLat, pLng]);
      return;
    }

    if (tripStep === 'selesai') {
      driverMarkerRef.current.setLatLng([dLat, dLng]);
      return;
    }

    // Smooth movement for menuju_jemput (standby -> pickup) or menuju_tujuan (pickup -> destination)
    const fromLat = tripStep === 'menuju_jemput' ? pLat + 0.0044 : pLat;
    const fromLng = tripStep === 'menuju_jemput' ? pLng - 0.0038 : pLng;
    const toLat = tripStep === 'menuju_jemput' ? pLat : dLat;
    const toLng = tripStep === 'menuju_jemput' ? pLng : dLng;

    driverMarkerRef.current.setLatLng([fromLat, fromLng]);
    let step = 0;
    const totalSteps = 28;
    const timer = window.setInterval(() => {
      if (!driverMarkerRef.current) return;
      step = Math.min(totalSteps - 1, step + 1);
      const t = step / totalSteps;
      driverMarkerRef.current.setLatLng([
        fromLat + (toLat - fromLat) * t,
        fromLng + (toLng - fromLng) * t,
      ]);
    }, 380);

    return () => {
      window.clearInterval(timer);
    };
  }, [
    driverName,
    vehicleKind,
    online,
    cityCenter.lat,
    cityCenter.lng,
    orderId,
    orderStatus,
    tripStep,
    pLat,
    pLng,
    dLat,
    dLng,
  ]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (orderId) {
      const bounds = L.latLngBounds([
        [pLat, pLng],
        [dLat, dLng],
      ]);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [42, 42], maxZoom: 15, animate: true });
        return;
      }
    }
    map.setView([cityCenter.lat, cityCenter.lng], 15, { animate: true });
  };

  return (
    <div className="relative w-full h-full bg-[#e9edf0] overflow-hidden">
      <div
        ref={containerRef}
        className="w-full h-full z-0"
        aria-label="Peta simulasi driver KamOjek"
      />

      {tileStatus === 'error' && (
        <div className="pointer-events-auto absolute bottom-3 left-3 z-[460] flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 text-[#111111] border border-black/10 shadow-md text-[11px] font-semibold">
          <span>Peta gagal dimuat</span>
          <button
            type="button"
            onClick={() => tileControllerRef.current?.retry()}
            className="inline-flex items-center gap-1 text-[#E51E2B] font-bold hover:underline"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Muat ulang</span>
          </button>
        </div>
      )}

      {/* Map status chip (top-left) */}
      <div className="pointer-events-none absolute top-3 left-3 z-[450] inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#181818]/92 text-white border border-white/15 shadow-md text-xs font-bold backdrop-blur-md">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            online ? 'bg-[#22C55E]' : 'bg-white/45'
          }`}
        />
        <span>{online ? 'GPS Driver Online · Simulasi' : 'Driver Offline · Simulasi'}</span>
      </div>

      {/* Zoom & Recenter Controls */}
      <div className="absolute right-3 bottom-3 z-[455] flex flex-col items-center gap-1.5">
        <div className="flex flex-col rounded-2xl overflow-hidden bg-white/95 backdrop-blur-md border border-black/10 shadow-md">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Perbesar peta driver"
            className="w-9 h-9 flex items-center justify-center text-[#111111] hover:bg-black/5 border-b border-black/10 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Perkecil peta driver"
            className="w-9 h-9 flex items-center justify-center text-[#111111] hover:bg-black/5 transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Pusatkan peta driver"
          className="w-9 h-9 rounded-full bg-white/95 backdrop-blur-md text-[#111111] border border-black/10 shadow-md flex items-center justify-center hover:bg-white transition-colors"
        >
          <LocateFixed className="w-4 h-4 text-[#E51E2B]" />
        </button>
      </div>
    </div>
  );
}
