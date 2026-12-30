import React, { useState } from 'react';
import { ArrowLeft, Camera, Plus, Search, Info, X } from 'lucide-react';
import { COURIER_TAGS, PARCEL_SIZES } from '../data/indonesia';
import { CourierDetails, ParcelSize, Place } from '../types';
import { IndonesiaFlag } from './Icons';
import { CourierGiftGraphic } from './BrandIllustrations';
import { formatRupiah, isValidIdPhone, normalizeIdPhone } from '../utils/format';

interface CourierDetailsSheetProps {
  pickup: Place;
  destination: Place | null;
  senderDefaultPhone: string;
  estimatedFare: number;
  initialDetails: CourierDetails;
  onBack: () => void;
  onPickDestination: () => void;
  onSubmitOrder: (details: CourierDetails) => void;
}

export function CourierDetailsSheet({
  pickup,
  destination,
  senderDefaultPhone,
  estimatedFare,
  initialDetails,
  onBack,
  onPickDestination,
  onSubmitOrder,
}: CourierDetailsSheetProps) {
  const [details, setDetails] = useState<CourierDetails>({
    ...initialDetails,
    senderPhone: initialDetails.senderPhone || normalizeIdPhone(senderDefaultPhone),
  });
  const [showStopInput, setShowStopInput] = useState(Boolean(initialDetails.extraStop));
  const [errorMsg, setErrorMsg] = useState('');

  const sizeExtra = PARCEL_SIZES.find((s) => s.id === details.parcelSize)?.extra || 0;
  const minPrice = estimatedFare + sizeExtra;

  const toggleTag = (tag: string) => {
    setDetails((prev) => ({
      ...prev,
      tags: prev.tags.includes(tag) ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag],
    }));
  };

  const handlePhotoNote = (field: 'pickupPhotoNote' | 'destPhotoNote') => {
    const label = field === 'pickupPhotoNote' ? 'Foto titik jemput dilampirkan' : 'Foto tujuan dilampirkan';
    setDetails((prev) => ({
      ...prev,
      [field]: prev[field] ? '' : label,
    }));
  };

  const handleSubmit = () => {
    if (!destination) {
      setErrorMsg('Pilih alamat tujuan pengiriman dulu.');
      return;
    }
    if (!isValidIdPhone(details.senderPhone)) {
      setErrorMsg('Nomor ponsel pengirim belum valid.');
      return;
    }
    if (!isValidIdPhone(details.receiverPhone)) {
      setErrorMsg('Isi nomor ponsel penerima yang valid (9–13 digit).');
      return;
    }
    setErrorMsg('');
    onSubmitOrder(details);
  };

  return (
    <div className="fixed inset-0 z-[850] bg-[#141414] lg:bg-black/60 lg:backdrop-blur-sm flex justify-center lg:items-center lg:p-6 animate-fade-in">
      <div className="w-full max-w-[460px] h-full lg:h-auto lg:max-h-[92vh] bg-[#1A1A1A] lg:rounded-3xl lg:border lg:border-white/10 flex flex-col overflow-hidden shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center gap-3 px-4 pt-4 pb-3 border-b border-white/[0.06] shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#363636] flex items-center justify-center text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-xl font-extrabold text-white tracking-tight">Detail order</h2>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* Segmented drop mode toggle */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#262626]">
            <button
              type="button"
              onClick={() => setDetails((d) => ({ ...d, dropMode: 'bangunan' }))}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
                details.dropMode === 'bangunan'
                  ? 'bg-white text-[#111111]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              Ke bangunan
            </button>
            <button
              type="button"
              onClick={() => setDetails((d) => ({ ...d, dropMode: 'pintu' }))}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
                details.dropMode === 'pintu'
                  ? 'bg-white text-[#111111]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              Ke depan pintu
            </button>
          </div>

          {/* Tempat penjemputan */}
          <section className="space-y-2.5">
            <h3 className="text-base font-extrabold text-white">Tempat penjemputan</h3>
            <div className="px-4 py-3 rounded-2xl bg-[#262626]">
              <div className="text-[11px] text-white/50">Jalan, bangunan</div>
              <div className="text-[15px] font-semibold text-white mt-0.5">{pickup.name}</div>
              <div className="text-xs text-white/55">{pickup.address}</div>
            </div>

            <button
              type="button"
              onClick={() => handlePhotoNote('pickupPhotoNote')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                details.pickupPhotoNote
                  ? 'bg-[#E51E2B]/15 text-[#FF6B74] border border-[#E51E2B]/40'
                  : 'bg-[#2A2A2A] text-white/90 hover:bg-[#353535]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{details.pickupPhotoNote || '+ Foto jalan masuk'}</span>
            </button>

            <div className="flex items-center gap-3 px-4 min-h-[54px] rounded-2xl bg-[#262626]">
              <IndonesiaFlag />
              <div className="flex-1 min-w-0">
                <label htmlFor="courier-sender-phone" className="block text-[11px] text-white/50 leading-none mb-0.5">
                  Nomor ponsel pengirim
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-white">+62</span>
                  <input
                    id="courier-sender-phone"
                    type="tel"
                    inputMode="tel"
                    value={details.senderPhone}
                    onChange={(e) =>
                      setDetails((d) => ({
                        ...d,
                        senderPhone: e.target.value.replace(/[^\d\s-]/g, ''),
                      }))
                    }
                    placeholder="81234567890"
                    className="w-full bg-transparent text-sm font-semibold text-white focus:outline-none tabular-nums"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Tujuan pengiriman */}
          <section className="space-y-2.5">
            <h3 className="text-base font-extrabold text-white">Tujuan pengiriman</h3>
            <button
              type="button"
              onClick={onPickDestination}
              className="w-full text-left px-4 py-3 rounded-2xl bg-[#262626] hover:bg-[#2F2F2F] transition-colors flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[11px] text-white/50">Jalan, bangunan</div>
                <div className={`text-[15px] font-semibold mt-0.5 truncate ${destination ? 'text-white' : 'text-white/40'}`}>
                  {destination ? `${destination.name} (${destination.address})` : 'Pilih alamat tujuan'}
                </div>
              </div>
              <Search className="w-4 h-4 text-white/55 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handlePhotoNote('destPhotoNote')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                details.destPhotoNote
                  ? 'bg-[#E51E2B]/15 text-[#FF6B74] border border-[#E51E2B]/40'
                  : 'bg-[#2A2A2A] text-white/90 hover:bg-[#353535]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{details.destPhotoNote || '+ Foto jalan masuk'}</span>
            </button>

            <div className="flex items-center gap-3 px-4 min-h-[54px] rounded-2xl bg-[#262626]">
              <IndonesiaFlag />
              <div className="flex-1 min-w-0">
                <label htmlFor="courier-receiver-phone" className="block text-[11px] text-white/50 leading-none mb-0.5">
                  Nomor ponsel penerima
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-white">+62</span>
                  <input
                    id="courier-receiver-phone"
                    type="tel"
                    inputMode="tel"
                    value={details.receiverPhone}
                    onChange={(e) =>
                      setDetails((d) => ({
                        ...d,
                        receiverPhone: e.target.value.replace(/[^\d\s-]/g, ''),
                      }))
                    }
                    placeholder="813xxxxxxxx"
                    className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-white/30 focus:outline-none tabular-nums"
                  />
                </div>
              </div>
            </div>

            {showStopInput ? (
              <div className="flex items-center gap-2 px-4 min-h-[48px] rounded-2xl bg-[#262626]">
                <input
                  type="text"
                  value={details.extraStop}
                  onChange={(e) => setDetails((d) => ({ ...d, extraStop: e.target.value }))}
                  placeholder="Alamat perhentian tambahan (opsional)"
                  className="flex-1 bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Hapus perhentian"
                  onClick={() => {
                    setShowStopInput(false);
                    setDetails((d) => ({ ...d, extraStop: '' }));
                  }}
                  className="text-white/55 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowStopInput(true)}
                className="w-full min-h-[46px] rounded-full bg-[#2A2A2A] hover:bg-[#353535] text-sm font-bold text-white flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Tambahkan perhentian</span>
              </button>
            )}
          </section>

          {/* Barang yang dikirimkan */}
          <section className="space-y-3">
            <div className="flex items-center gap-1.5">
              <h3 className="text-base font-extrabold text-white">Barang yang dikirimkan</h3>
              <Info className="w-4 h-4 text-white/45" />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {PARCEL_SIZES.map((sz) => {
                const active = details.parcelSize === sz.id;
                return (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => setDetails((d) => ({ ...d, parcelSize: sz.id as ParcelSize }))}
                    className={`p-3 rounded-2xl border-2 text-left transition-colors ${
                      active
                        ? 'bg-[#2E1417] border-[#E51E2B]'
                        : 'bg-[#262626] border-transparent hover:bg-[#2E2E2E]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-extrabold text-white">{sz.label}</span>
                      {sz.extra > 0 && (
                        <span className="text-[10px] font-semibold text-[#FF6B74] tabular-nums">
                          +{sz.extra / 1000}rb
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-white/65 mt-1">{sz.weight}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              {COURIER_TAGS.map((tag) => {
                const selected = details.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-[#E51E2B] text-white'
                        : 'bg-[#2A2A2A] text-white/85 hover:bg-[#353535]'
                    }`}
                  >
                    {selected ? tag : `+ ${tag}`}
                  </button>
                );
              })}
            </div>

            <div>
              <label htmlFor="courier-comment" className="sr-only">
                Komentar untuk kurir
              </label>
              <textarea
                id="courier-comment"
                rows={3}
                maxLength={200}
                value={details.comment}
                onChange={(e) => setDetails((d) => ({ ...d, comment: e.target.value }))}
                placeholder="Komentar untuk kurir"
                className="w-full px-4 py-3 rounded-2xl bg-[#262626] text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#E51E2B]/60 resize-none"
              />
              <div className="flex items-center justify-between text-[11px] text-white/45 mt-1 px-1">
                <span>Opsional</span>
                <span className="tabular-nums">{details.comment.length}/200</span>
              </div>
            </div>
          </section>

          {errorMsg && (
            <div className="px-4 py-3 rounded-xl bg-red-500/15 border border-red-500/30 text-sm text-red-300">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Sticky submit CTA */}
        <div className="p-4 border-t border-white/[0.06] bg-[#1A1A1A] shrink-0">
          <button
            type="button"
            onClick={handleSubmit}
            className="w-full min-h-[58px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white flex flex-col items-center justify-center transition-colors active:scale-[0.99]"
          >
            <span className="text-[16px] font-extrabold leading-tight">Tawarkan harga Anda</span>
            <span className="text-xs font-semibold text-white/85 tabular-nums">
              mulai {formatRupiah(minPrice)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function CourierPromoBanner({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#261416] to-[#1D1214] border border-[#E51E2B]/35 text-white text-left hover:from-[#32181B] transition-colors overflow-hidden"
    >
      <div className="min-w-0">
        <div className="text-sm font-extrabold leading-tight">Kirim hadiah & jastip hari ini!</div>
        <div className="text-xs text-white/70 mt-0.5 truncate">
          Antar cepat di kota Anda bersama kurir KamOjek
        </div>
      </div>
      <CourierGiftGraphic />
    </button>
  );
}
