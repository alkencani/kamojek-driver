import React, { useEffect, useMemo, useState } from 'react';
import { X, Search, MapPin, Bookmark, Loader2 } from 'lucide-react';
import { Place } from '../types';
import { formatDistance, haversineKm } from '../utils/format';

interface RouteSearchModalProps {
  pickup: Place;
  suggestedPlaces: Place[];
  activeCityLabel: string;
  initialDestination?: Place | null;
  savedPlaces: Place[];
  focusField?: 'pickup' | 'destination';
  hasCityCenter: boolean;
  onClose: () => void;
  onSelectPickup: (place: Place) => void;
  onSelectDestination: (place: Place) => void;
  onToggleSavePlace: (place: Place) => void;
  onShowOnMap: () => void;
}

export function RouteSearchModal({
  pickup,
  suggestedPlaces,
  activeCityLabel,
  initialDestination,
  savedPlaces,
  focusField = 'destination',
  hasCityCenter,
  onClose,
  onSelectPickup,
  onSelectDestination,
  onToggleSavePlace,
  onShowOnMap,
}: RouteSearchModalProps) {
  const [activeField, setActiveField] = useState<'pickup' | 'destination'>(focusField);
  const [pickupQuery, setPickupQuery] = useState(hasCityCenter ? pickup.name : '');
  const [destQuery, setDestQuery] = useState(initialDestination?.name || '');
  const [tab, setTab] = useState<'disarankan' | 'disimpan' | 'hasil'>('disarankan');
  const [remoteResults, setRemoteResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);

  const activeQuery = activeField === 'pickup' ? pickupQuery : destQuery;

  // Live OpenStreetMap Nominatim search across ALL of Indonesia (countrycodes=id)
  // Softly biased near active pickup/city via viewbox (bounded=0 so any city in Indonesia is found)
  useEffect(() => {
    const q = activeQuery.trim();
    if (q.length < 3 || (hasCityCenter && activeField === 'pickup' && q === pickup.name)) {
      setRemoteResults([]);
      if (tab === 'hasil') setTab('disarankan');
      return;
    }

    setTab('hasil');
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const params = new URLSearchParams({
          format: 'jsonv2',
          limit: '8',
          countrycodes: 'id',
          'accept-language': 'id',
          q,
        });
        if (hasCityCenter) {
          const delta = 0.25;
          params.set(
            'viewbox',
            `${pickup.lng - delta},${pickup.lat + delta},${pickup.lng + delta},${pickup.lat - delta}`
          );
          params.set('bounded', '0');
        }
        const url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('search failed');
        const data = await res.json();
        const mapped: Place[] = (Array.isArray(data) ? data : []).map((item: {
          place_id: number;
          name?: string;
          display_name: string;
          lat: string;
          lon: string;
        }) => {
          const parts = item.display_name.split(',').map((s) => s.trim());
          return {
            id: `nom-${item.place_id}`,
            name: item.name || parts[0] || q,
            address: parts.slice(1, 4).join(', ') || 'Indonesia',
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lon),
          };
        });
        setRemoteResults(mapped);
      } catch {
        setRemoteResults([]);
      } finally {
        setSearching(false);
      }
    }, 380);

    return () => window.clearTimeout(timer);
  }, [activeQuery, activeField, hasCityCenter, pickup.lat, pickup.lng, pickup.name]);

  const filteredLocal = useMemo(() => {
    const q = activeQuery.trim().toLowerCase();
    if (!q || (activeField === 'pickup' && hasCityCenter && q === pickup.name.toLowerCase())) {
      return suggestedPlaces;
    }
    return suggestedPlaces.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
    );
  }, [activeQuery, activeField, pickup.name, suggestedPlaces, hasCityCenter]);

  const displayList: Place[] = useMemo(() => {
    if (tab === 'disimpan') return savedPlaces;
    if (tab === 'hasil') {
      const seen = new Set(filteredLocal.map((p) => p.name.toLowerCase()));
      return [
        ...filteredLocal,
        ...remoteResults.filter((r) => !seen.has(r.name.toLowerCase())),
      ];
    }
    return suggestedPlaces;
  }, [tab, savedPlaces, filteredLocal, remoteResults, suggestedPlaces]);

  const isSaved = (place: Place) => savedPlaces.some((s) => s.id === place.id);

  const handleChoose = (place: Place) => {
    if (activeField === 'pickup') {
      onSelectPickup(place);
      setPickupQuery(place.name);
      setActiveField('destination');
      setTab('disarankan');
    } else {
      onSelectDestination(place);
    }
  };

  const renderHighlighted = (text: string, query: string) => {
    const q = query.trim();
    if (!q || q.length < 2 || tab !== 'hasil') return text;
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <span className="text-[#60A5FA]">{text.slice(idx, idx + q.length)}</span>
        {text.slice(idx + q.length)}
      </>
    );
  };

  return (
    <div className="fixed inset-0 z-[900] bg-[#141414] lg:bg-black/60 lg:backdrop-blur-sm flex justify-center lg:items-start lg:p-6 animate-fade-in">
      <div className="w-full max-w-[480px] h-full lg:h-auto lg:max-h-[85vh] bg-[#1A1A1A] lg:rounded-3xl lg:border lg:border-white/10 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold text-white tracking-tight">
              Masukkan rute Anda
            </h2>
            <p className="text-xs text-white/50 truncate mt-0.5">
              Pencarian seluruh Indonesia · {activeCityLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian rute"
            className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dari & Ke Inputs */}
        <div className="px-5 space-y-2.5">
          <div
            className={`flex items-center gap-3 px-4 min-h-[54px] rounded-2xl bg-[#262626] border-2 transition-colors ${
              activeField === 'pickup' ? 'border-white' : 'border-transparent'
            }`}
            onClick={() => setActiveField('pickup')}
          >
            <span className="w-4 h-4 rounded-full border-[4px] border-[#E51E2B] shrink-0" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <label htmlFor="route-from" className="block text-[11px] text-white/50 leading-none mb-0.5">
                Dari
              </label>
              <input
                id="route-from"
                type="text"
                value={pickupQuery}
                onFocus={() => setActiveField('pickup')}
                onChange={(e) => setPickupQuery(e.target.value)}
                placeholder="Cari alamat jemput di mana saja..."
                className="w-full bg-transparent text-[15px] font-medium text-white placeholder:text-white/35 focus:outline-none truncate"
              />
            </div>
            {pickupQuery && activeField === 'pickup' && (
              <button
                type="button"
                aria-label="Hapus titik jemput"
                onClick={() => setPickupQuery('')}
                className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center text-white/80 hover:bg-white/25"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            className={`flex items-center gap-3 px-4 min-h-[54px] rounded-2xl bg-[#262626] border-2 transition-colors ${
              activeField === 'destination' ? 'border-white' : 'border-transparent'
            }`}
            onClick={() => setActiveField('destination')}
          >
            <Search className="w-4 h-4 text-white/60 shrink-0" />
            <div className="flex-1 min-w-0">
              <label htmlFor="route-to" className="block text-[11px] text-white/50 leading-none mb-0.5">
                Ke
              </label>
              <input
                id="route-to"
                type="text"
                autoFocus={focusField === 'destination'}
                value={destQuery}
                onFocus={() => setActiveField('destination')}
                onChange={(e) => setDestQuery(e.target.value)}
                placeholder="Cari jalan, tempat, atau kota di Indonesia"
                className="w-full bg-transparent text-[15px] font-medium text-white placeholder:text-white/35 focus:outline-none truncate"
              />
            </div>
            {destQuery && activeField === 'destination' && (
              <button
                type="button"
                aria-label="Hapus tujuan"
                onClick={() => setDestQuery('')}
                className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center text-white/80 hover:bg-white/25"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Perlihatkan di peta */}
          <button
            type="button"
            onClick={onShowOnMap}
            className="inline-flex items-center gap-2 py-2 px-1 text-sm font-semibold text-[#60A5FA] hover:text-[#93C5FD] transition-colors"
          >
            <MapPin className="w-4 h-4" />
            <span>Perlihatkan di peta</span>
          </button>

          {/* Filter Tabs */}
          <div className="flex items-center gap-2 pb-2 overflow-x-auto no-scrollbar">
            {tab === 'hasil' && (
              <button
                type="button"
                onClick={() => setTab('hasil')}
                className="px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 bg-white text-[#111111]"
              >
                Hasil pencarian
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('disarankan')}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                tab === 'disarankan'
                  ? 'bg-white text-[#111111]'
                  : 'bg-[#2A2A2A] text-white/80 hover:bg-[#343434]'
              }`}
            >
              Disarankan
            </button>
            <button
              type="button"
              onClick={() => setTab('disimpan')}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                tab === 'disimpan'
                  ? 'bg-white text-[#111111]'
                  : 'bg-[#2A2A2A] text-white/80 hover:bg-[#343434]'
              }`}
            >
              Disimpan ({savedPlaces.length})
            </button>
          </div>
        </div>

        {/* Results list */}
        <div className="flex-1 overflow-y-auto px-2 pb-6">
          {searching && (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-white/60">
              <Loader2 className="w-4 h-4 animate-spin text-[#E51E2B]" />
              <span>Mencari alamat di seluruh Indonesia...</span>
            </div>
          )}

          {displayList.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-white/50">
              {tab === 'disimpan'
                ? 'Belum ada alamat tersimpan. Tekan ikon bookmark di samping lokasi untuk menyimpan.'
                : 'Ketik minimal 3 huruf nama jalan, stasiun, bandara, mall, atau kota mana pun di Indonesia.'}
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {displayList.map((place) => {
                const distKm = hasCityCenter ? haversineKm(pickup, place) : 0;
                const saved = isSaved(place);
                return (
                  <div
                    key={place.id}
                    className="flex items-center gap-3 px-3 py-3 hover:bg-white/[0.04] rounded-xl transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => handleChoose(place)}
                      className="flex items-center gap-3.5 flex-1 min-w-0 text-left"
                    >
                      <div className="w-9 h-9 rounded-full bg-[#262626] flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4 text-white/70" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[15px] font-semibold text-white truncate">
                          {renderHighlighted(place.name, activeQuery)}
                        </div>
                        <div className="text-xs text-white/55 truncate mt-0.5">
                          {place.address}
                        </div>
                      </div>
                      {hasCityCenter && (
                        <span className="text-xs font-medium text-white/65 tabular-nums whitespace-nowrap shrink-0 pl-2">
                          {formatDistance(distKm)}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      aria-label={saved ? 'Hapus dari tersimpan' : 'Simpan lokasi'}
                      onClick={() => onToggleSavePlace(place)}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        saved
                          ? 'bg-[#E51E2B]/15 text-[#E51E2B]'
                          : 'bg-[#262626] text-white/55 hover:text-white'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
