import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ChevronRight,
  LocateFixed,
  Footprints,
  Plus,
  Minus,
  Move,
  RefreshCw,
} from 'lucide-react';
import { AMBIENT_DRIVERS } from '../data/indonesia';
import { BookingStage, Place, RideOrder, VehicleId } from '../types';
import {
  attachMapTileController,
  MapTileController,
  MapTileStatus,
} from '../utils/osmTiles';

interface MapViewProps {
  pickup: Place;
  destination: Place | null;
  locationEnabled: boolean;
  citySelected: boolean;
  activeCityLabel: string;
  stage: BookingStage;
  selectedVehicle: VehicleId;
  activeOrder: RideOrder | null;
  routeCoords: [number, number][];
  isFallbackRoute?: boolean;
  onPickupChange: (place: Place) => void;
  onPickupCardClick: () => void;
  onRecenter: () => void;
  onDraggingChange?: (dragging: boolean) => void;
  walkingDistanceM?: number;
}

const ROUTE_STAGES: BookingStage[] = [
  'fare_offer',
  'driver_bids',
  'active_trip',
  'courier_details',
];

const PICKUP_EDITABLE_STAGES: BookingStage[] = [
  'home',
  'courier_map',
  'fare_offer',
];

export function MapView({
  pickup,
  destination,
  locationEnabled,
  citySelected,
  activeCityLabel,
  stage,
  selectedVehicle,
  activeOrder,
  routeCoords,
  isFallbackRoute = false,
  onPickupChange,
  onPickupCardClick,
  onRecenter,
  onDraggingChange,
  walkingDistanceM,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pickupMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const activeDriverMarkerRef = useRef<L.Marker | null>(null);
  const userDotRef = useRef<L.CircleMarker | null>(null);
  const userRadiusRef = useRef<L.Circle | null>(null);
  const routeCasingRef = useRef<L.Polyline | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const driverMarkersRef = useRef<L.Marker[]>([]);
  const tileControllerRef = useRef<MapTileController | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const dragGeocodeTimerRef = useRef<number | null>(null);
  const dragReverseAbortRef = useRef<AbortController | null>(null);

  // Track user-initiated pin moves so we don't snap/zoom the map unexpectedly
  const userMovedPinRef = useRef<{ lat: number; lng: number; at: number } | null>(null);
  const lastStageRef = useRef<BookingStage>(stage);
  const lastExternalFitKeyRef = useRef<string>('');
  const latestPropsRef = useRef({
    stage,
    activeCityLabel,
    pickupName: pickup.name,
    onPickupChange,
    onDraggingChange,
  });

  latestPropsRef.current = {
    stage,
    activeCityLabel,
    pickupName: pickup.name,
    onPickupChange,
    onDraggingChange,
  };

  const [reverseBusy, setReverseBusy] = useState(false);
  const [isDraggingPin, setIsDraggingPin] = useState(false);
  const [dragPinPoint, setDragPinPoint] = useState<{ x: number; y: number } | null>(null);
  const [dragStreetLabel, setDragStreetLabel] = useState<string>('');
  const [dragCoordsLabel, setDragCoordsLabel] = useState<string>('');
  const [dragLookupBusy, setDragLookupBusy] = useState(false);
  const [tileStatus, setTileStatus] = useState<MapTileStatus>('loading');

  // Live debounced street lookup while dragging the pickup pin (Nominatim, Indonesia)
  const scheduleDragLookup = (lat: number, lng: number) => {
    setDragCoordsLabel(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    if (dragGeocodeTimerRef.current !== null) {
      window.clearTimeout(dragGeocodeTimerRef.current);
    }
    dragGeocodeTimerRef.current = window.setTimeout(async () => {
      if (dragReverseAbortRef.current) {
        dragReverseAbortRef.current.abort();
      }
      const controller = new AbortController();
      dragReverseAbortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 4500);
      setDragLookupBusy(true);
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&accept-language=id&countrycodes=id`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error('Reverse geocode failed');
        const data = await res.json();
        const addr = data?.address || {};
        const street =
          addr.road ||
          addr.pedestrian ||
          addr.footway ||
          addr.neighbourhood ||
          addr.suburb ||
          addr.village ||
          addr.amenity ||
          data?.name ||
          '';
        const sub = addr.suburb || addr.city_district || addr.city || addr.town || '';
        const label =
          street && sub && !street.toLowerCase().includes(sub.toLowerCase())
            ? `${street}, ${sub}`
            : street || sub || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        if (dragReverseAbortRef.current === controller) {
          setDragStreetLabel(label);
        }
      } catch {
        if (dragReverseAbortRef.current === controller) {
          setDragStreetLabel(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (dragReverseAbortRef.current === controller) {
          setDragLookupBusy(false);
          dragReverseAbortRef.current = null;
        }
      }
    }, 320);
  };

  // Update pickup coordinates immediately, then reverse geocode via Nominatim (countrycodes=id)
  const commitPickupCoords = async (lat: number, lng: number) => {
    userMovedPinRef.current = { lat, lng, at: Date.now() };
    const { onPickupChange: emitPickup, activeCityLabel: cityLabel } = latestPropsRef.current;

    const fallbackCity = cityLabel && cityLabel !== 'Indonesia' ? cityLabel : 'Indonesia';
    const instantId = `pin-${Date.now()}`;

    // Emit coords immediately so distance & fare recalculate without waiting for network
    emitPickup({
      id: instantId,
      name: 'Memuat alamat...',
      address: `${lat.toFixed(4)}, ${lng.toFixed(4)} · ${fallbackCity}`,
      lat,
      lng,
      category: 'Titik Pin',
    });

    if (reverseAbortRef.current) {
      reverseAbortRef.current.abort();
    }
    const controller = new AbortController();
    reverseAbortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 6000);

    setReverseBusy(true);
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=17&accept-language=id&countrycodes=id`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('Reverse geocode failed');
      const data = await res.json();
      const addr = data?.address || {};
      const street =
        addr.road ||
        addr.pedestrian ||
        addr.neighbourhood ||
        addr.suburb ||
        addr.village ||
        addr.amenity ||
        data?.name ||
        '';
      const city =
        addr.city || addr.town || addr.county || addr.state_district || fallbackCity;
      const area = [addr.suburb || addr.city_district, city, addr.state]
        .filter((v, i, arr) => v && arr.indexOf(v) === i)
        .slice(0, 2)
        .join(', ');

      // Only update if user hasn't moved the pin to a newer spot while fetching
      if (reverseAbortRef.current === controller) {
        emitPickup({
          id: instantId,
          name: street || `Titik Jemput (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          address: area || `${lat.toFixed(4)}, ${lng.toFixed(4)} · ${fallbackCity}`,
          lat,
          lng,
          category: 'Titik Pin',
        });
      }
    } catch {
      if (reverseAbortRef.current === controller) {
        emitPickup({
          id: instantId,
          name: `Titik Jemput (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          address: fallbackCity,
          lat,
          lng,
          category: 'Titik Pin',
        });
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (reverseAbortRef.current === controller) {
        setReverseBusy(false);
        reverseAbortRef.current = null;
      }
    }
  };

  // Initialize Leaflet map once with bright CARTO basemap tiles (zero API key)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [pickup.lat, pickup.lng],
      zoom: locationEnabled ? 15 : 13,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: false,
    });

    map.attributionControl.setPrefix(false);
    tileControllerRef.current = attachMapTileController(map, 20, setTileStatus);

    mapRef.current = map;

    // Allow tap/click anywhere on the map to move the pickup pin
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!PICKUP_EDITABLE_STAGES.includes(latestPropsRef.current.stage)) return;
      const { lat, lng } = e.latlng;
      if (pickupMarkerRef.current) {
        pickupMarkerRef.current.setLatLng([lat, lng]);
      }
      commitPickupCoords(lat, lng);
    });

    // Ambient nearby scooter markers (subtle & crisp on light OSM map)
    driverMarkersRef.current = AMBIENT_DRIVERS.map((drv) => {
      const icon = L.divIcon({
        className: 'kamoj-drv-icon',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="transform: rotate(${drv.heading}deg); filter: drop-shadow(0 2px 4px rgba(15,23,42,0.35));">
          <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
            <rect x="8" y="3" width="12" height="22" rx="6" fill="#E51E2B" stroke="#FFFFFF" stroke-width="2"/>
            <rect x="10.5" y="6" width="7" height="5" rx="2.5" fill="#111111"/>
            <rect x="10" y="15" width="8" height="7" rx="3" fill="#111111"/>
            <line x1="5" y1="9" x2="23" y2="9" stroke="#111111" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
        </div>`,
      });
      return L.marker([pickup.lat + drv.dLat, pickup.lng + drv.dLng], {
        icon,
        interactive: false,
      }).addTo(map);
    });

    // Guarantee valid container dimensions after layout/animations settle
    const invalidate = () => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false });
      }
    };
    const t1 = window.setTimeout(invalidate, 120);
    const t2 = window.setTimeout(invalidate, 450);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(invalidate);
      observer.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      observer?.disconnect();
      if (dragGeocodeTimerRef.current !== null) {
        window.clearTimeout(dragGeocodeTimerRef.current);
      }
      dragReverseAbortRef.current?.abort();
      reverseAbortRef.current?.abort();
      tileControllerRef.current?.cleanup();
      tileControllerRef.current = null;
      map.remove();
      mapRef.current = null;
      pickupMarkerRef.current = null;
      destMarkerRef.current = null;
      activeDriverMarkerRef.current = null;
      userDotRef.current = null;
      userRadiusRef.current = null;
      routeCasingRef.current = null;
      routeLineRef.current = null;
      driverMarkersRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-invalidate map size whenever stage changes
  useEffect(() => {
    const t = window.setTimeout(() => {
      mapRef.current?.invalidateSize({ animate: false });
    }, 150);
    return () => window.clearTimeout(t);
  }, [stage]);

  // Gentle ambient movement for nearby driver scooters
  useEffect(() => {
    const id = window.setInterval(() => {
      if (stage === 'active_trip') return;
      driverMarkersRef.current.forEach((m, idx) => {
        const ll = m.getLatLng();
        const driftLat = Math.sin(Date.now() / 4000 + idx * 1.9) * 0.00004;
        const driftLng = Math.cos(Date.now() / 4500 + idx * 2.3) * 0.00004;
        m.setLatLng([ll.lat + driftLat, ll.lng + driftLng]);
      });
    }, 1800);
    return () => window.clearInterval(id);
  }, [stage]);

  // Keep ambient driver markers clustered around active pickup point
  useEffect(() => {
    if (stage === 'active_trip') {
      driverMarkersRef.current.forEach((m) => m.setOpacity(0));
      return;
    }
    driverMarkersRef.current.forEach((m, idx) => {
      const drv = AMBIENT_DRIVERS[idx];
      if (!drv) return;
      m.setLatLng([pickup.lat + drv.dLat, pickup.lng + drv.dLng]);
      m.setOpacity(0.95);
    });
  }, [pickup.lat, pickup.lng, stage]);

  // Sync draggable blue-red KamOj pickup pin & user location circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const isEditable = PICKUP_EDITABLE_STAGES.includes(stage);

    // Compact plain blue-red KamOj pickup pin (no car/vehicle/box icon inside)
    const pinHtml = `
      <div class="kamoj-pin-body" style="display:flex;flex-direction:column;align-items:center;position:relative;width:28px;height:36px;transition:transform 180ms cubic-bezier(0.22,1,0.36,1);">
        <div style="width:22px;height:22px;border-radius:999px;background:#E51E2B;padding:2.5px;box-shadow:0 4px 12px rgba(15,23,42,0.36);display:flex;align-items:center;justify-content:center;border:1.5px solid #FFFFFF;">
          <div style="width:100%;height:100%;border-radius:999px;background:#2563EB;display:flex;align-items:center;justify-content:center;">
            <div style="width:6px;height:6px;border-radius:999px;background:#FFFFFF;"></div>
          </div>
        </div>
        <div style="width:2.5px;height:9px;background:#111111;border-radius:999px;margin-top:-1px;box-shadow:0 1px 3px rgba(0,0,0,0.3);"></div>
        <div style="width:9px;height:3.5px;border-radius:999px;background:rgba(15,23,42,0.32);margin-top:-0.5px;"></div>
      </div>
    `;

    const icon = L.divIcon({
      className: 'kamoj-pickup-pin',
      iconSize: [28, 36],
      iconAnchor: [14, 34],
      html: pinHtml,
    });

    const syncDragScreenPos = (marker: L.Marker) => {
      const pt = map.latLngToContainerPoint(marker.getLatLng());
      setDragPinPoint({ x: pt.x, y: pt.y });
    };

    if (!pickupMarkerRef.current) {
      const marker = L.marker([pickup.lat, pickup.lng], {
        icon,
        draggable: isEditable,
        zIndexOffset: 600,
        title: 'Geser untuk mengubah titik jemput',
      }).addTo(map);

      marker.on('dragstart', () => {
        const ll = marker.getLatLng();
        setIsDraggingPin(true);
        latestPropsRef.current.onDraggingChange?.(true);
        const freshName = latestPropsRef.current.pickupName;
        setDragStreetLabel(freshName && freshName !== 'Memuat alamat...' ? freshName : '');
        setDragCoordsLabel(`${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}`);
        syncDragScreenPos(marker);
        const el = marker.getElement()?.querySelector('.kamoj-pin-body') as HTMLElement | null;
        if (el) el.style.transform = 'translateY(-4px) scale(1.12)';
      });

      marker.on('drag', () => {
        const ll = marker.getLatLng();
        syncDragScreenPos(marker);
        scheduleDragLookup(ll.lat, ll.lng);
      });

      marker.on('dragend', () => {
        if (dragGeocodeTimerRef.current !== null) {
          window.clearTimeout(dragGeocodeTimerRef.current);
          dragGeocodeTimerRef.current = null;
        }
        dragReverseAbortRef.current?.abort();
        dragReverseAbortRef.current = null;
        setDragLookupBusy(false);
        setIsDraggingPin(false);
        setDragPinPoint(null);
        latestPropsRef.current.onDraggingChange?.(false);
        const el = marker.getElement()?.querySelector('.kamoj-pin-body') as HTMLElement | null;
        if (el) el.style.transform = '';
        const ll = marker.getLatLng();
        commitPickupCoords(ll.lat, ll.lng);
      });

      pickupMarkerRef.current = marker;
    } else {
      pickupMarkerRef.current.setLatLng([pickup.lat, pickup.lng]);
      pickupMarkerRef.current.setIcon(icon);
      if (pickupMarkerRef.current.dragging) {
        if (isEditable) {
          pickupMarkerRef.current.dragging.enable();
        } else {
          pickupMarkerRef.current.dragging.disable();
        }
      }
    }

    // Blue GPS accuracy circle when location enabled
    if (locationEnabled) {
      if (!userRadiusRef.current) {
        userRadiusRef.current = L.circle([pickup.lat, pickup.lng], {
          radius: 220,
          color: '#2563EB',
          weight: 1.5,
          fillColor: '#2563EB',
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(map);
      } else {
        userRadiusRef.current.setLatLng([pickup.lat, pickup.lng]);
      }

      if (!userDotRef.current) {
        userDotRef.current = L.circleMarker([pickup.lat, pickup.lng], {
          radius: 6,
          color: '#FFFFFF',
          weight: 2,
          fillColor: '#2563EB',
          fillOpacity: 1,
          interactive: false,
        }).addTo(map);
      } else {
        userDotRef.current.setLatLng([pickup.lat, pickup.lng]);
      }
    } else {
      userRadiusRef.current?.remove();
      userRadiusRef.current = null;
      userDotRef.current?.remove();
      userDotRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup.lat, pickup.lng, locationEnabled, stage]);

  // Sync destination pin, high-contrast route polyline, and map viewport
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const showRoute = Boolean(destination && ROUTE_STAGES.includes(stage));
    const stageChanged = lastStageRef.current !== stage;
    lastStageRef.current = stage;

    if (showRoute && destination) {
      const destIcon = L.divIcon({
        className: 'kamoj-dest-pin',
        iconSize: [40, 48],
        iconAnchor: [20, 45],
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;width:40px;height:48px;">
            <div style="width:36px;height:36px;border-radius:999px;background:#E51E2B;border:3px solid #FFFFFF;display:flex;align-items:center;justify-content:center;box-shadow:0 7px 18px rgba(229,30,43,0.48);">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M5 3v18h2v-7h12l-2.5-4L19 6H7V3H5z"/></svg>
            </div>
            <div style="width:3px;height:9px;background:#E51E2B;border-radius:2px;margin-top:-1px;"></div>
            <div style="width:12px;height:4px;border-radius:999px;background:rgba(15,23,42,0.28);"></div>
          </div>
        `,
      });

      if (!destMarkerRef.current) {
        destMarkerRef.current = L.marker([destination.lat, destination.lng], {
          icon: destIcon,
          zIndexOffset: 550,
          title: destination.name,
        }).addTo(map);
      } else {
        destMarkerRef.current.setLatLng([destination.lat, destination.lng]);
        destMarkerRef.current.setIcon(destIcon);
      }

      const linePoints: [number, number][] =
        routeCoords.length >= 2
          ? routeCoords
          : [
              [pickup.lat, pickup.lng],
              [destination.lat, destination.lng],
            ];

      const isDashed = isFallbackRoute || routeCoords.length < 2;

      // White casing underneath makes KamOj red route pop sharply on bright OpenStreetMap tiles
      if (routeCasingRef.current) {
        routeCasingRef.current.setLatLngs(linePoints);
      } else {
        routeCasingRef.current = L.polyline(linePoints, {
          color: '#FFFFFF',
          weight: 9,
          opacity: 0.95,
          lineJoin: 'round',
          lineCap: 'round',
          interactive: false,
        }).addTo(map);
      }

      if (routeLineRef.current) {
        routeLineRef.current.setLatLngs(linePoints);
        routeLineRef.current.setStyle({
          dashArray: isDashed ? '8 8' : undefined,
        });
      } else {
        routeLineRef.current = L.polyline(linePoints, {
          color: '#E51E2B',
          weight: 5,
          opacity: 0.96,
          lineJoin: 'round',
          lineCap: 'round',
          dashArray: isDashed ? '8 8' : undefined,
          interactive: false,
        }).addTo(map);
      }

      // Only fitBounds when route/destination/stage changed (avoid fighting user zoom/pan)
      const fitKey = `${stage}|${pickup.lat.toFixed(4)},${pickup.lng.toFixed(4)}|${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}|${routeCoords.length}`;
      if (lastExternalFitKeyRef.current !== fitKey || stageChanged) {
        lastExternalFitKeyRef.current = fitKey;
        const isDesktop = window.innerWidth >= 1024;
        const bounds = L.latLngBounds(linePoints);
        if (bounds.isValid()) {
          map.fitBounds(bounds, {
            paddingTopLeft: isDesktop ? [450, 88] : [44, 108],
            paddingBottomRight: isDesktop ? [80, 80] : [44, stage === 'fare_offer' ? 370 : 350],
            maxZoom: 15,
            animate: true,
          });
        }
      }
    } else {
      destMarkerRef.current?.remove();
      destMarkerRef.current = null;
      routeCasingRef.current?.remove();
      routeCasingRef.current = null;
      routeLineRef.current?.remove();
      routeLineRef.current = null;
      lastExternalFitKeyRef.current = '';

      // Avoid snapping back when the user just dragged or tapped the pickup pin
      const moved = userMovedPinRef.current;
      const recentlyMovedThisPoint =
        moved &&
        Date.now() - moved.at < 8000 &&
        Math.abs(moved.lat - pickup.lat) < 0.0005 &&
        Math.abs(moved.lng - pickup.lng) < 0.0005;

      if (!recentlyMovedThisPoint || stageChanged) {
        const targetZoom = locationEnabled ? 15 : Math.max(map.getZoom(), 13);
        map.setView([pickup.lat, pickup.lng], stageChanged ? (locationEnabled ? 15 : 13) : targetZoom, {
          animate: true,
        });
      }
    }
  }, [
    destination,
    routeCoords,
    isFallbackRoute,
    stage,
    locationEnabled,
    citySelected,
    pickup.lat,
    pickup.lng,
  ]);

  // Prominent live tracking driver pin during active_trip
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (stage !== 'active_trip' || !activeOrder) {
      activeDriverMarkerRef.current?.remove();
      activeDriverMarkerRef.current = null;
      return;
    }

    const isCar = selectedVehicle === 'mobil';
    const startLat = pickup.lat + 0.0042;
    const startLng = pickup.lng - 0.0036;
    const driverLabel = (activeOrder.driverName || 'Driver KamOj').split(' ')[0];

    const icon = L.divIcon({
      className: 'kamoj-active-driver-pin',
      iconSize: [96, 56],
      iconAnchor: [48, 28],
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;">
          <div style="background:#111111;color:#FFFFFF;font-size:10px;font-weight:800;padding:2px 7px;border-radius:999px;border:1.5px solid #FFFFFF;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.3);margin-bottom:3px;">
            ${driverLabel} · ±3 mnt
          </div>
          <div style="width:34px;height:34px;border-radius:999px;background:#111111;border:3px solid #E51E2B;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(15,23,42,0.45);">
            ${
              isCar
                ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`
                : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3"/><circle cx="18.5" cy="17.5" r="3"/><path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 11.5V14l-3-3 4-3 2 3h2"/></svg>`
            }
          </div>
        </div>
      `,
    });

    if (!activeDriverMarkerRef.current) {
      activeDriverMarkerRef.current = L.marker([startLat, startLng], {
        icon,
        zIndexOffset: 700,
      }).addTo(map);
    } else {
      activeDriverMarkerRef.current.setLatLng([startLat, startLng]);
      activeDriverMarkerRef.current.setIcon(icon);
    }

    // Gently move driver toward pickup point while tracking
    let step = 0;
    const totalSteps = 20;
    const timer = window.setInterval(() => {
      if (!activeDriverMarkerRef.current) return;
      step = Math.min(totalSteps - 2, step + 1);
      const t = step / totalSteps;
      const lat = startLat + (pickup.lat - startLat) * t;
      const lng = startLng + (pickup.lng - startLng) * t;
      activeDriverMarkerRef.current.setLatLng([lat, lng]);
    }, 2500);

    return () => {
      window.clearInterval(timer);
    };
  }, [stage, activeOrder, selectedVehicle, pickup.lat, pickup.lng]);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();

  const showHomeOverlays = stage === 'home' || stage === 'courier_map';
  const showControls =
    stage === 'home' ||
    stage === 'courier_map' ||
    stage === 'fare_offer' ||
    stage === 'driver_bids' ||
    stage === 'active_trip' ||
    stage === 'courier_details';
  const canMovePickupHint = PICKUP_EDITABLE_STAGES.includes(stage);

  return (
    <div className="relative w-full h-full bg-[#e9edf0] overflow-hidden">
      <div
        ref={containerRef}
        className="w-full h-full z-0"
        aria-label="Peta interaktif KamOjek Indonesia"
      />

      {/* Non-intrusive fallback notice only if map tiles fail across all CARTO providers */}
      {tileStatus === 'error' && !isDraggingPin && (
        <div className="pointer-events-auto absolute bottom-20 left-3.5 lg:left-[420px] z-[460] flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 text-[#111111] border border-black/10 shadow-md text-[11px] font-semibold">
          <span>Peta latar gagal dimuat</span>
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

      {/* Very light top veil so floating pills stay crisp without darkening the map */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-white/55 via-white/15 to-transparent z-[400] transition-opacity duration-200 ease-out ${
          isDraggingPin ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Live floating street name label following the pickup pin WHILE dragging */}
      {isDraggingPin && dragPinPoint && (
        <div
          className="pointer-events-none absolute z-[800] transition-opacity duration-150 ease-out"
          style={{
            left: `${Math.min(
              Math.max(dragPinPoint.x, 108),
              Math.max(108, (containerRef.current?.clientWidth || 360) - 108)
            )}px`,
            top: `${Math.max(dragPinPoint.y - 46, 16)}px`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="max-w-[260px] px-3 py-1.5 rounded-full bg-[#111111]/95 text-white border border-white/20 shadow-[0_8px_22px_rgba(15,23,42,0.38)] flex items-center gap-2 backdrop-blur-md">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                dragLookupBusy ? 'bg-[#E51E2B] animate-pulse' : 'bg-[#2563EB] ring-1 ring-white'
              }`}
            />
            <span className="text-xs font-bold truncate leading-tight">
              {dragStreetLabel || dragCoordsLabel || 'Geser titik jemput'}
            </span>
          </div>
        </div>
      )}

      {/* Floating Pickup Tooltip Card + "Geser pin jemput" hint */}
      {showHomeOverlays && (
        <div
          className={`pointer-events-none absolute inset-x-0 ${
            stage === 'home'
              ? 'top-[124px] sm:top-[122px] lg:top-[116px]'
              : 'top-20 sm:top-24 lg:top-20'
          } flex flex-col items-center gap-1.5 z-[450] px-4 lg:pl-[420px] transition-opacity duration-200 ease-out ${
            isDraggingPin ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={onPickupCardClick}
            className={`${
              isDraggingPin ? 'pointer-events-none' : 'pointer-events-auto'
            } flex items-center gap-3 bg-[#1A1A1A]/95 backdrop-blur-md text-white px-4 py-2.5 rounded-2xl border border-white/15 shadow-[0_10px_28px_rgba(15,23,42,0.28)] hover:bg-[#262626] transition-colors max-w-[300px]`}
          >
            <span className="w-3 h-3 rounded-full bg-[#2563EB] ring-2 ring-[#E51E2B] border border-white shrink-0" />
            <div className="text-left min-w-0">
              <div className="text-[11px] text-white/65 leading-tight">
                Titik penjemputan
              </div>
              <div className="text-sm font-semibold text-white truncate">
                {reverseBusy ? 'Memuat alamat...' : pickup.name}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-white/50 shrink-0" />
          </button>

          {canMovePickupHint && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 text-[#111111] border border-black/10 shadow-[0_4px_14px_rgba(15,23,42,0.16)] text-[11px] font-bold">
              <Move className="w-3 h-3 text-[#2563EB]" />
              <span>Geser pin jemput atau ketuk peta</span>
            </div>
          )}

          {stage === 'courier_map' && (
            <div className="inline-flex items-center gap-1.5 bg-[#111111] text-white px-2.5 py-1 rounded-lg text-xs font-bold shadow-lg tabular-nums">
              <Footprints className="w-3.5 h-3.5 text-[#E51E2B]" />
              <span>{walkingDistanceM ?? 17} m</span>
            </div>
          )}
        </div>
      )}

      {/* Subtle hint badge on fare_offer screen as well */}
      {stage === 'fare_offer' && (
        <div
          className={`pointer-events-none absolute top-4 right-16 lg:right-6 z-[450] hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 text-[#111111] border border-black/10 shadow-md text-[11px] font-bold transition-opacity duration-200 ease-out ${
            isDraggingPin ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <Move className="w-3 h-3 text-[#2563EB]" />
          <span>{reverseBusy ? 'Memperbarui alamat...' : 'Geser pin jemput untuk ubah titik'}</span>
        </div>
      )}

      {/* Zoom +/- and Recenter GPS Floating Controls */}
      {showControls && (
        <div
          className={`absolute right-3.5 bottom-[380px] sm:bottom-[370px] lg:bottom-10 lg:right-5 z-[455] flex flex-col items-center gap-2 transition-opacity duration-200 ease-out ${
            isDraggingPin ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="flex flex-col rounded-2xl overflow-hidden bg-white/95 backdrop-blur-md border border-black/10 shadow-[0_6px_20px_rgba(15,23,42,0.18)]">
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label="Perbesar peta"
              className="w-10 h-10 flex items-center justify-center text-[#111111] hover:bg-black/5 active:bg-black/10 border-b border-black/10 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label="Perkecil peta"
              className="w-10 h-10 flex items-center justify-center text-[#111111] hover:bg-black/5 active:bg-black/10 transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onRecenter}
            aria-label={locationEnabled ? 'Pusatkan ke lokasi saya' : 'Aktifkan GPS lokasi saya'}
            title={locationEnabled ? 'Pusatkan ke lokasi saya' : 'Aktifkan GPS'}
            className="w-10 h-10 rounded-full bg-white/95 backdrop-blur-md text-[#111111] border border-black/10 shadow-[0_6px_20px_rgba(15,23,42,0.18)] flex items-center justify-center hover:bg-white active:scale-95 transition-all"
          >
            <LocateFixed
              className={`w-4 h-4 ${locationEnabled ? 'text-[#2563EB]' : 'text-[#E51E2B]'}`}
            />
          </button>
        </div>
      )}
    </div>
  );
}
