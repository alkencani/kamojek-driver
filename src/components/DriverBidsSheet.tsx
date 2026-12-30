import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, Star, ThumbsUp, ChevronRight, AlertTriangle, Navigation, Banknote, Search, Ban, Car } from 'lucide-react';
import { CANCEL_REASONS } from '../data/indonesia';
import { DriverOffer } from '../types';
import { formatRupiah } from '../utils/format';

interface DriverBidsSheetProps {
  offers: DriverOffer[];
  fareOffered: number;
  activeCityLabel: string;
  onAcceptOffer: (offer: DriverOffer) => void;
  onDeclineOffer: (offerId: string) => void;
  onCancelRequest: (reason: string) => void;
  onAdjustFare: (delta: number) => void;
}

const REASON_ICONS = [
  <Navigation key="0" className="w-5 h-5 text-white/75" />,
  <Banknote key="1" className="w-5 h-5 text-white/75" />,
  <AlertTriangle key="2" className="w-5 h-5 text-white/75" />,
  <Ban key="3" className="w-5 h-5 text-white/75" />,
  <Search key="4" className="w-5 h-5 text-white/75" />,
  <Car key="5" className="w-5 h-5 text-white/75" />,
];

export function DriverBidsSheet({
  offers,
  fareOffered,
  activeCityLabel,
  onAcceptOffer,
  onDeclineOffer,
  onCancelRequest,
  onAdjustFare,
}: DriverBidsSheetProps) {
  const [now, setNow] = useState(Date.now());
  const [showCancelModal, setShowCancelModal] = useState(false);

  // Smooth tick for live countdown fill inside "Terima" button
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);

  const visibleOffers = offers.filter((o) => o.status === 'active' && o.expiresAt > now);

  return (
    <>
      <div className="fixed inset-0 z-[780] pointer-events-none flex flex-col justify-between lg:items-start">
        <div className="w-full lg:w-[430px] h-full flex flex-col justify-between bg-gradient-to-b from-black/75 via-black/45 to-[#141414]/95 pointer-events-auto lg:border-r lg:border-white/10">
          {/* Top Cancel Pill + Heading (matches screenshots 14 & 16) */}
          <div className="px-4 pt-5 pb-3">
            <button
              type="button"
              onClick={() => setShowCancelModal(true)}
              className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#4A1C1C]/95 hover:bg-[#5E2424] text-[#FCA5A5] text-sm font-bold shadow-lg transition-colors"
            >
              <X className="w-4 h-4" />
              <span>Batalkan permintaan</span>
            </button>

            <h2 className="mt-4 text-[26px] font-extrabold text-white tracking-tight">
              Pilih pengemudi
            </h2>
            <div className="mt-1 flex items-center gap-2 text-sm text-white/85">
              <ShieldCheck className="w-4 h-4 text-[#3B82F6] shrink-0" />
              <span>Semua driver terverifikasi</span>
            </div>
            <p className="mt-1 text-xs text-white/50">
              Simulasi tawaran driver di {activeCityLabel} untuk mencoba alur tawar harga
            </p>
          </div>

          {/* Driver offer cards */}
          <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3">
            {visibleOffers.length === 0 ? (
              <div className="rounded-3xl bg-[#1F1F1F]/95 border border-white/10 p-6 text-center mt-8">
                <div className="w-12 h-12 rounded-full border-[3px] border-white/15 border-t-[#E51E2B] animate-spin mx-auto mb-4" />
                <div className="text-base font-bold text-white">
                  Mencari pengemudi terdekat di {activeCityLabel}...
                </div>
                <p className="text-sm text-white/60 mt-1.5 tabular-nums">
                  Penawaran Anda saat ini {formatRupiah(fareOffered)}
                </p>
                <div className="flex items-center justify-center gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => onAdjustFare(-1000)}
                    className="px-4 py-2 rounded-xl bg-[#2A2A2A] text-sm font-bold text-white hover:bg-[#363636] tabular-nums"
                  >
                    − Rp1.000
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjustFare(1000)}
                    className="px-4 py-2 rounded-xl bg-[#E51E2B] text-sm font-bold text-white hover:bg-[#C81823] tabular-nums"
                  >
                    + Rp1.000
                  </button>
                </div>
              </div>
            ) : (
              visibleOffers.map((offer) => {
                const remaining = Math.max(0, offer.expiresAt - now);
                const progress = Math.min(1, remaining / offer.durationMs);

                return (
                  <article
                    key={offer.id}
                    className="rounded-3xl bg-[#212121]/95 backdrop-blur-md border border-white/[0.08] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.45)] animate-slide-up"
                  >
                    {/* Price + ETA */}
                    <div className="flex items-baseline gap-3">
                      <span className="text-[28px] font-extrabold text-white tracking-tight tabular-nums">
                        {formatRupiah(offer.price)}
                      </span>
                      <span className="text-lg font-bold text-white/55 tabular-nums">
                        {offer.etaMin} mnt
                      </span>
                    </div>

                    {/* Optional "Tarif Anda" badge */}
                    {offer.badge === 'Tarif Anda' && (
                      <div className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-lg bg-[#3A191C] text-[#FF6B74] text-xs font-bold">
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>Tarif Anda</span>
                      </div>
                    )}

                    {/* Driver Profile */}
                    <div className="flex items-center gap-3.5 mt-3">
                      <div
                        className="w-12 h-12 rounded-full flex items-center justify-center font-extrabold text-base text-white shrink-0 border-2 border-white/20"
                        style={{ backgroundColor: offer.avatarColor }}
                      >
                        {offer.avatarInitials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-white flex-wrap">
                          <span className="truncate">{offer.driverName}</span>
                          <Star className="w-3.5 h-3.5 fill-white text-white shrink-0" />
                          <span className="tabular-nums">{offer.rating.toFixed(2)}</span>
                          <span className="text-white/50 font-medium tabular-nums">
                            {offer.trips} perjalanan
                          </span>
                        </div>
                        <div className="text-xs text-white/75 mt-0.5 truncate">
                          {offer.vehicleModel} · {offer.plateNumber}
                        </div>
                        {offer.badge === 'Pengemudi Platinum' && (
                          <div className="text-xs font-semibold text-[#C4B5FD] mt-0.5">
                            Pengemudi Platinum
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Tolak / Terima buttons with animated countdown fill */}
                    <div className="grid grid-cols-2 gap-3 mt-4">
                      <button
                        type="button"
                        onClick={() => onDeclineOffer(offer.id)}
                        className="min-h-[48px] rounded-2xl bg-[#303030] hover:bg-[#3C3C3C] text-white font-bold text-[15px] transition-colors active:scale-[0.98]"
                      >
                        Tolak
                      </button>

                      <button
                        type="button"
                        onClick={() => onAcceptOffer(offer)}
                        className="relative overflow-hidden min-h-[48px] rounded-2xl bg-[#8C141C] text-white font-extrabold text-[15px] transition-transform active:scale-[0.98]"
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-[#E51E2B] transition-[width] duration-200 ease-linear"
                          style={{ width: `${Math.round(progress * 100)}%` }}
                          aria-hidden="true"
                        />
                        <span className="relative z-10">Terima</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Bottom spacer for clean framing */}
          <div className="px-4 py-3 text-center text-xs text-white/50 tabular-nums border-t border-white/[0.06] bg-[#161616]/90">
            Tarif yang ditawarkan: <strong className="text-white">{formatRupiah(fareOffered)}</strong>
          </div>
        </div>
      </div>

      {/* Cancel Reason Bottom Sheet (matches screenshot 15) */}
      {showCancelModal && (
        <div className="fixed inset-0 z-[1050] bg-black/65 backdrop-blur-xs flex items-end lg:items-center justify-center p-0 lg:p-6 animate-fade-in">
          <div className="w-full max-w-[460px] bg-[#1E1E1E] rounded-t-3xl lg:rounded-3xl px-5 pt-5 pb-6 shadow-2xl border-t lg:border border-white/10 animate-slide-up">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="text-xl font-extrabold text-white truncate">
                Mengapa Anda ingin membatalkan?
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowCancelModal(false)}
                className="w-10 h-10 rounded-full bg-[#2E2E2E] hover:bg-[#3A3A3A] flex items-center justify-center text-white shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {CANCEL_REASONS.map((reason, idx) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => {
                    setShowCancelModal(false);
                    onCancelRequest(reason);
                  }}
                  className="w-full flex items-center gap-4 py-3.5 text-left hover:bg-white/[0.04] rounded-xl px-1 transition-colors"
                >
                  <span className="shrink-0">{REASON_ICONS[idx]}</span>
                  <span className="flex-1 text-[15px] font-medium text-white leading-snug">
                    {reason}
                  </span>
                  <ChevronRight className="w-4 h-4 text-white/40 shrink-0" />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowCancelModal(false)}
              className="w-full min-h-[52px] mt-4 rounded-2xl bg-[#2E2E2E] hover:bg-[#3A3A3A] text-white font-bold text-[15px] transition-colors"
            >
              Lewati
            </button>
          </div>
        </div>
      )}
    </>
  );
}
