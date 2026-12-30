import React, { useEffect, useState } from 'react';
import { X, Search, MapPin, LocateFixed, Loader2, Check, CheckCircle2, Info } from 'lucide-react';
import { INDONESIA_REGIONS } from '../data/indonesia';
import { Coordinates, RegionCity } from '../types';

interface CityPickerModalProps {
  activeRegionId: string;
  activeCityLabel: string;
  autoLocationEnabled: boolean;
  autoLocationBusy?: boolean;
  autoLocationError?: string | null;
  onClose: () => void;
  onToggleAutoLocation: () => void;
  onSelectPreset: (region: RegionCity) => void;
  onSelectCustomCity: (name: string, province: string, coords: Coordinates) => void;
}

interface NominatimCityResult {
  place_id: number;
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
}

export function CityPickerModal({
  activeRegionId,
  activeCityLabel,
  autoLocationEnabled,
  autoLocationBusy = false,
  autoLocationError = null,
  onClose,
  onToggleAutoLocation,
  onSelectPreset,
  onSelectCustomCity,
}: CityPickerModalProps) {
  const [query, setQuery] = useState('');
  const [remoteCities, setRemoteCities] = useState<
    { id: string; name: string; province: string; lat: number; lng: number }[]
  >([]);
  const [searching, setSearching] = useState(false);

  // Search any Indonesian city/kabupaten/kecamatan via OpenStreetMap Nominatim
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setRemoteCities([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=id&accept-language=id&q=${encodeURIComponent(q)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('city search failed');
        const data: NominatimCityResult[] = await res.json();
        const mapped = (Array.isArray(data) ? data : []).map((item) => {
          const parts = item.display_name.split(',').map((p) => p.trim());
          return {
            id: `city-nom-${item.place_id}`,
            name: item.name || parts[0] || q,
            province: parts.slice(1, 3).join(', ') || 'Indonesia',
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lon),
          };
        });
        setRemoteCities(mapped);
      } catch {
        setRemoteCities([]);
      } finally {
        setSearching(false);
      }
    }, 420);

    return () => window.clearTimeout(timer);
  }, [query]);

  const qLower = query.trim().toLowerCase();
  const filteredPresets = qLower
    ? INDONESIA_REGIONS.filter(
        (r) =>
          r.name.toLowerCase().includes(qLower) || r.province.toLowerCase().includes(qLower)
      )
    : INDONESIA_REGIONS;

  return (
    <div className="fixed inset-0 z-[1300] bg-[#141414]/95 lg:bg-black/70 lg:backdrop-blur-sm flex justify-center lg:items-center lg:p-6 animate-fade-in">
      <div className="w-full max-w-[460px] h-full lg:h-auto lg:max-h-[85vh] bg-[#1A1A1A] lg:rounded-3xl lg:border lg:border-white/10 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3 border-b border-white/[0.06] shrink-0">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold text-white tracking-tight">
              Pilih kota / wilayah
            </h2>
            <p className="text-xs text-white/55 mt-0.5 truncate">
              Aktif saat ini: {activeCityLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pilihan kota"
            className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Auto-location orange button + Search input */}
        <div className="px-5 pt-4 pb-3 space-y-2.5 shrink-0">
          <button
            type="button"
            disabled={autoLocationBusy}
            onClick={onToggleAutoLocation}
            aria-pressed={autoLocationEnabled}
            className={`kamoj-keep-white w-full min-h-[50px] px-4 rounded-2xl text-white font-extrabold text-sm flex items-center justify-center gap-2.5 shadow-md transition-all active:scale-[0.99] disabled:opacity-75 ${
              autoLocationEnabled
                ? 'bg-[#16A34A] hover:bg-[#15803D]'
                : 'bg-[#F97316] hover:bg-[#EA580C]'
            }`}
          >
            {autoLocationBusy ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
            ) : autoLocationEnabled ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <LocateFixed className="w-4 h-4 shrink-0" />
            )}
            <span>
              {autoLocationBusy
                ? 'Mendeteksi lokasi...'
                : autoLocationEnabled
                  ? 'Pencarian lokasi otomatis aktif'
                  : 'Aktifkan pencarian lokasi otomatis'}
            </span>
          </button>

          {autoLocationEnabled && !autoLocationBusy && (
            <p className="text-[11px] text-white/55 text-center leading-tight">
              Ketuk tombol hijau di atas bila ingin mematikan pencarian lokasi otomatis.
            </p>
          )}

          {autoLocationError && (
            <div
              role="alert"
              className="rounded-xl bg-[#F97316]/12 border border-[#F97316]/45 px-3 py-2 text-xs text-white/85 flex items-start gap-2 leading-snug"
            >
              <Info className="w-3.5 h-3.5 text-[#F97316] shrink-0 mt-0.5" />
              <span>{autoLocationError}</span>
            </div>
          )}

          <div className="flex items-center gap-3 px-4 min-h-[50px] rounded-2xl bg-[#262626] border border-white/10 focus-within:border-[#E51E2B] transition-colors">
            <Search className="w-4 h-4 text-white/55 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kota atau kecamatan di Indonesia..."
              className="flex-1 bg-transparent text-sm font-medium text-white placeholder:text-white/40 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => setQuery('')}
                className="text-white/50 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* City list */}
        <div className="flex-1 overflow-y-auto px-3 pb-5 space-y-4">
          {searching && (
            <div className="flex items-center justify-center gap-2 py-3 text-xs text-white/60">
              <Loader2 className="w-4 h-4 animate-spin text-[#E51E2B]" />
              <span>Mencari wilayah di seluruh Indonesia...</span>
            </div>
          )}

          {/* Remote Nominatim city matches */}
          {remoteCities.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/45">
                Hasil pencarian Indonesia
              </div>
              <div className="space-y-1">
                {remoteCities.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCustomCity(c.name, c.province, { lat: c.lat, lng: c.lng })}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-2xl hover:bg-white/[0.05] text-left transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#2A2A2A] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4 text-[#E51E2B]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-white truncate">{c.name}</div>
                      <div className="text-xs text-white/55 truncate">{c.province}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Preset regions */}
          <div>
            <div className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/45">
              Wilayah dengan tarif preset
            </div>
            {filteredPresets.length === 0 ? (
              <p className="px-3 py-4 text-xs text-white/50">
                Tidak ada di daftar preset — ketik minimal 3 huruf untuk mencari kota mana pun di Indonesia.
              </p>
            ) : (
              <div className="space-y-1">
                {filteredPresets.map((r) => {
                  const selected = r.id === activeRegionId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onSelectPreset(r)}
                      className={`w-full flex items-center gap-3 px-3 py-3 rounded-2xl text-left transition-colors ${
                        selected ? 'bg-[#2E1417] border border-[#E51E2B]/50' : 'hover:bg-white/[0.05] border border-transparent'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-full bg-[#2A2A2A] flex items-center justify-center shrink-0">
                        <MapPin className={`w-4 h-4 ${selected ? 'text-[#E51E2B]' : 'text-white/65'}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-white truncate">{r.name}</div>
                        <div className="text-xs text-white/55 truncate">{r.province}</div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#E51E2B] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
