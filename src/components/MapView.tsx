import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { ChevronRight, LocateFixed, AlertCircle, Footprints } from 'lucide-react';
import { AMBIENT_DRIVERS } from '../data/indonesia';
import { BookingStage, Place } from '../types';

interface MapViewProps {
  pickup: Place;
  destination: Place | null;
  locationEnabled: boolean;
  citySelected: boolean;
  stage: BookingStage;
  routeCoords: [number, number][];
  onPickupChange: (place: Place) => void;
  onEnableLocationClick: () => void;
  onPickupCardClick: () => void;
  onRecenter: () => void;
  walkingDistanceM?: number;
}

export function MapView({
  pickup,
  destination,
  locationEnabled,
  citySelected,
  stage,
  routeCoords,
  onPickupChange,
  onEnableLocationClick,
  onPickupCardClick,
  onRecenter,
  walkingDistanceM,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pickupMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const userDotRef = useRef<L.CircleMarker | null>(null);
  const userRadiusRef = useRef<L.Circle | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const driverMarkersRef = useRef<L.Marker[]>([]);
  const [reverseBusy, setReverseBusy] = useState(false);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [pickup.lat, pickup.lng],
      zoom: locationEnabled ? 15 : citySelected ? 13 : 5,
      zoomControl: false,
      attributionControl: true,
    });

    // Dark theme street tiles (CartoDB Dark Matter - no API key needed)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    // Ambient scooter icons around pickup
    driverMarkersRef.current = AMBIENT_DRIVERS.map((drv) => {
      const icon = L.divIcon({
        className: 'kamoj-drv-icon',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="transform: rotate(${drv.heading}deg); filter: drop-shadow(0 2px 6px rgba(0,0,0,0.65));">
          <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
            <rect x="8" y="3" width="12" height="22" rx="6" fill="#E51E2B" stroke="#FFFFFF" stroke-width="1.6"/>
            <rect x="10.5" y="6" width="7" height="5" rx="2.5" fill="#111111"/>
            <rect x="10" y="15" width="8" height="7" rx="3" fill="#111111"/>
            <line x1="5" y1="9" x2="23" y2="9" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
        </div>`,
      });
      return L.marker([pickup.lat + drv.dLat, pickup.lng + drv.dLng], {
        icon,
        interactive: false,
      }).addTo(map);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      pickupMarkerRef.current = null;
      destMarkerRef.current = null;
      userDotRef.current = null;
      userRadiusRef.current = null;
      routeLineRef.current = null;
      driverMarkersRef.current = [];
    };
  }, []);

  // Gentle ambient movement for nearby driver scooters
  useEffect(() => {
    const id = window.setInterval(() => {
      driverMarkersRef.current.forEach((m, idx) => {
        const ll = m.getLatLng();
        const driftLat = Math.sin(Date.now() / 4000 + idx * 1.9) * 0.00004;
        const driftLng = Math.cos(Date.now() / 4500 + idx * 2.3) * 0.00004;
        m.setLatLng([ll.lat + driftLat, ll.lng + driftLng]);
      });
    }, 1800);
    return () => window.clearInterval(id);
  }, []);

  // Keep ambient driver markers clustered around active pickup point
  useEffect(() => {
    if (!locationEnabled && !citySelected) {
      driverMarkersRef.current.forEach((m) => m.setOpacity(0));
      return;
    }
    driverMarkersRef.current.forEach((m, idx) => {
      const drv = AMBIENT_DRIVERS[idx];
      if (!drv) return;
      m.setLatLng([pickup.lat + drv.dLat, pickup.lng + drv.dLng]);
      m.setOpacity(1);
    });
  }, [pickup.lat, pickup.lng, locationEnabled, citySelected]);

  // Reverse geocode when pickup pin is dragged (nationwide Indonesia)
  const reverseGeocode = async (lat: number, lng: number) => {
    setReverseBusy(true);
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=17&accept-language=id`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Geocoding failed');
      const data = await res.json();
      const addr = data?.address || {};
      const street =
        addr.road ||
        addr.neighbourhood ||
        addr.suburb ||
        addr.village ||
        addr.amenity ||
        'Titik Terpilih';
      const city = addr.city || addr.town || addr.county || addr.state_district || '';
      const area = [addr.suburb || addr.city_district, city, addr.state]
        .filter((v, i, arr) => v && arr.indexOf(v) === i)
        .slice(0, 2)
        .join(', ');
      onPickupChange({
        id: `pin-${Date.now()}`,
        name: street,
        address: area || 'Indonesia',
        lat,
        lng,
        category: 'Titik Pin',
      });
    } catch {
      onPickupChange({
        id: `pin-${Date.now()}`,
        name: 'Titik Jemput Terpilih',
        address: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        lat,
        lng,
        category: 'Titik Pin',
      });
    } finally {
      setReverseBusy(false);
    }
  };

  // Sync pickup pin & user location circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const showWarningPin = !locationEnabled && stage === 'home';
    const isCourier = stage === 'courier_map';

    const pinHtml = isCourier
      ? `<div style="display:flex;flex-direction:column;align-items:center;">
          <div style="width:36px;height:36px;border-radius:999px;background:#3B82F6;border:3px solid #FFFFFF;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,0.45);">
            <div style="width:10px;height:10px;border-radius:999px;background:#111111;"></div>
          </div>
          <div style="width:3px;height:10px;background:#FFFFFF;border-radius:2px;margin-top:-1px;"></div>
        </div>`
      : showWarningPin
        ? `<div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:38px;height:38px;border-radius:12px;background:#FFFFFF;color:#111111;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 20px rgba(0,0,0,0.5);font-weight:900;font-size:20px;">!</div>
            <div style="width:3px;height:10px;background:#FFFFFF;border-radius:2px;"></div>
          </div>`
        : `<div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:40px;height:40px;border-radius:12px;background:#FFFFFF;color:#111111;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 20px rgba(0,0,0,0.5);">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="5" r="2.5" fill="#111111" />
                <path d="M9 20l1.5-6.5L8 10l-3-2" />
                <path d="M15 20l-1.5-6.5L16 9l3-3" />
              </svg>
            </div>
            <div style="width:3px;height:10px;background:#FFFFFF;border-radius:2px;"></div>
          </div>`;

    const icon = L.divIcon({
      className: 'kamoj-pickup-pin',
      iconSize: [44, 52],
      iconAnchor: [22, 50],
      html: pinHtml,
    });

    if (!pickupMarkerRef.current) {
      const marker = L.marker([pickup.lat, pickup.lng], {
        icon,
        draggable: stage === 'home' || stage === 'courier_map',
      }).addTo(map);

      marker.on('dragend', () => {
        const ll = marker.getLatLng();
        reverseGeocode(ll.lat, ll.lng);
      });
      pickupMarkerRef.current = marker;
    } else {
      pickupMarkerRef.current.setLatLng([pickup.lat, pickup.lng]);
      pickupMarkerRef.current.setIcon(icon);
      if (pickupMarkerRef.current.dragging) {
        if (stage === 'home' || stage === 'courier_map') {
          pickupMarkerRef.current.dragging.enable();
        } else {
          pickupMarkerRef.current.dragging.disable();
        }
      }
    }

    // User blue accuracy ring when location enabled
    if (locationEnabled) {
      if (!userRadiusRef.current) {
        userRadiusRef.current = L.circle([pickup.lat, pickup.lng], {
          radius: 260,
          color: '#3B82F6',
          weight: 1,
          fillColor: '#3B82F6',
          fillOpacity: 0.14,
          interactive: false,
        }).addTo(map);
      } else {
        userRadiusRef.current.setLatLng([pickup.lat, pickup.lng]);
      }

      if (!userDotRef.current) {
        userDotRef.current = L.circleMarker([pickup.lat, pickup.lng], {
          radius: 7,
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: '#3B82F6',
          fillOpacity: 1,
          interactive: false,
        }).addTo(map);
      } else {
        userDotRef.current.setLatLng([pickup.lat, pickup.lng]);
      }
    } else {
      if (userRadiusRef.current) {
        userRadiusRef.current.remove();
        userRadiusRef.current = null;
      }
      if (userDotRef.current) {
        userDotRef.current.remove();
        userDotRef.current = null;
      }
    }
  }, [pickup.lat, pickup.lng, locationEnabled, stage]);

  // Sync destination marker and route polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (destination && (stage === 'fare_offer' || stage === 'driver_bids' || stage === 'active_trip' || stage === 'courier_details')) {
      const destIcon = L.divIcon({
        className: 'kamoj-dest-pin',
        iconSize: [34, 42],
        iconAnchor: [17, 40],
        html: `<div style="display:flex;flex-direction:column;align-items:center;">
          <div style="width:32px;height:32px;border-radius:999px;background:#E51E2B;border:3px solid #FFFFFF;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(229,30,43,0.45);">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M4 2v20h2v-8h13l-2-4 2-4H6V2H4z"/></svg>
          </div>
        </div>`,
      });

      if (!destMarkerRef.current) {
        destMarkerRef.current = L.marker([destination.lat, destination.lng], { icon: destIcon }).addTo(map);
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

      if (routeLineRef.current) {
        routeLineRef.current.setLatLngs(linePoints);
      } else {
        routeLineRef.current = L.polyline(linePoints, {
          color: '#FFFFFF',
          weight: 5,
          opacity: 0.92,
          lineJoin: 'round',
          lineCap: 'round',
        }).addTo(map);
      }

      // Fit bounds cleanly leaving room for bottom sheet on mobile / right panel on desktop
      const isDesktop = window.innerWidth >= 1024;
      const bounds = L.latLngBounds(linePoints);
      map.fitBounds(bounds, {
        paddingTopLeft: isDesktop ? [450, 90] : [48, 110],
        paddingBottomRight: isDesktop ? [80, 80] : [48, 360],
        maxZoom: 15,
      });
    } else {
      if (destMarkerRef.current) {
        destMarkerRef.current.remove();
        destMarkerRef.current = null;
      }
      if (routeLineRef.current) {
        routeLineRef.current.remove();
        routeLineRef.current = null;
      }
      map.setView([pickup.lat, pickup.lng], locationEnabled ? 15 : citySelected ? 13 : 5, {
        animate: true,
      });
    }
  }, [destination, routeCoords, stage, locationEnabled, citySelected, pickup.lat, pickup.lng]);

  const showHomeOverlays = stage === 'home' || stage === 'courier_map';

  return (
    <div className="relative w-full h-full bg-[#141414] overflow-hidden">
      <div ref={containerRef} className="w-full h-full z-0" aria-label="Peta interaktif KamOjek Indonesia" />

      {/* Subtle top scrim for header readability */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#141414]/80 via-[#141414]/30 to-transparent z-[400]" />

      {/* Floating Pickup Tooltip Card (matches screenshots 7, 11, 18) */}
      {showHomeOverlays && (
        <div className="pointer-events-none absolute inset-x-0 top-20 sm:top-24 lg:top-20 flex flex-col items-center z-[450] px-4 lg:pl-[420px]">
          <button
            type="button"
            onClick={onPickupCardClick}
            className="pointer-events-auto flex items-center gap-3 bg-[#1E1E1E]/95 backdrop-blur-md text-white px-4 py-2.5 rounded-2xl border border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.45)] hover:bg-[#282828] transition-colors max-w-[290px]"
          >
            <div className="text-left min-w-0">
              {locationEnabled || stage === 'courier_map' ? (
                <>
                  <div className="text-[11px] text-white/60 leading-tight">
                    Titik penjemputan
                  </div>
                  <div className="text-sm font-semibold text-white truncate">
                    {reverseBusy ? 'Memuat alamat...' : pickup.name}
                  </div>
                </>
              ) : (
                <div className="text-sm font-semibold text-white leading-snug">
                  Atur titik penjemputan
                </div>
              )}
            </div>
            <ChevronRight className="w-4 h-4 text-white/50 shrink-0" />
          </button>

          {stage === 'courier_map' && (
            <div className="mt-2 inline-flex items-center gap-1.5 bg-white text-[#111111] px-2.5 py-1 rounded-lg text-xs font-bold shadow-lg tabular-nums">
              <Footprints className="w-3.5 h-3.5" />
              <span>{walkingDistanceM ?? 17} m</span>
            </div>
          )}
        </div>
      )}

      {/* Orange Location Banner when GPS disabled */}
      {stage === 'home' && !locationEnabled && (
        <div className="absolute inset-x-4 bottom-[320px] sm:bottom-[310px] lg:bottom-8 lg:left-[440px] lg:right-auto lg:w-[340px] z-[460] animate-slide-up">
          <button
            type="button"
            onClick={onEnableLocationClick}
            className="w-full flex items-center justify-between gap-3 bg-[#F25C2A] hover:bg-[#e14f1f] text-[#111111] font-bold px-5 py-3.5 rounded-full shadow-[0_12px_30px_rgba(242,92,42,0.35)] transition-colors min-h-[48px]"
          >
            <span className="inline-flex items-center gap-2.5 text-sm sm:text-[15px]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span className="whitespace-nowrap">
                {citySelected ? 'Aktifkan GPS lokasi Anda' : 'Aktifkan lokasi / pilih kota'}
              </span>
            </span>
            <ChevronRight className="w-5 h-5 shrink-0" />
          </button>
        </div>
      )}

      {/* Recenter GPS Floating Button (matches screenshots 11, 18) */}
      {showHomeOverlays && locationEnabled && (
        <button
          type="button"
          onClick={onRecenter}
          aria-label="Pusatkan ke lokasi saya"
          className="absolute right-4 bottom-[325px] sm:bottom-[315px] lg:bottom-8 lg:right-6 z-[450] w-12 h-12 rounded-full bg-[#1E1E1E]/95 backdrop-blur-md text-white border border-white/12 shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex items-center justify-center hover:bg-[#2E2E2E] active:scale-95 transition-all"
        >
          <LocateFixed className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
