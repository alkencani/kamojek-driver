import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldCheck,
  Star,
  ThumbsUp,
  ChevronRight,
  AlertTriangle,
  Navigation,
  Banknote,
  Search,
  Ban,
  Car,
  Radio,
} from 'lucide-react';
import { CANCEL_REASONS } from '../data/indonesia';
import { DriverOffer, PaymentMethod, PaymentStatus, Place } from '../types';
import { formatDistance, formatRupiah } from '../utils/format';
import { QrisBadge } from './Icons';

interface DriverBidsSheetProps {
  offers: DriverOffer[];
  fareOffered: number;
  distanceKm?: number;
  activeCityLabel: string;
  pickup: Place;
  destination: Place | null;
  vehicleName: string;
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  onAcceptOffer: (offer: DriverOffer) => void;
  onDeclineOffer: (offerId: string) => void;
  onCancelRequest: (reason: string) => void;
}

const REASON_ICONS = [
  <Navigation key="0" className="w-5 h-5 text-white/80" />,
  <Banknote key="1" className="w-5 h-5 text-white/80" />,
  <AlertTriangle key="2" className="w-5 h-5 text-white/80" />,
  <Ban key="3" className="w-5 h-5 text-white/80" />,
  <Search key="4" className="w-5 h-5 text-white/80" />,
  <Car key="5" className="w-5 h-5 text-white/80" />,
];

export function DriverBidsSheet({
  offers,
  fareOffered,
  distanceKm,
  activeCityLabel,
  pickup,
  destination,
  vehicleName,
  paymentMethod,
  paymentStatus,
  onAcceptOffer,
  onDeclineOffer,
  onCancelRequest,
}: DriverBidsSheetProps) {
  const [now, setNow] = useState(Date.now());
  const [showCancelModal, setShowCancelModal] = useState(false);

  // Smooth tick for live countdown fill inside "Terima" button
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);

  const visibleOffers = offers.filter((o) => o.status === 'active' && o.expiresAt > now);

  const paymentLabel =
    paymentMethod === 'qris'
      ? paymentStatus === 'paid_simulasi'
        ? 'QRIS · Lunas (Simulasi)'
        : 'Simulasi QRIS'
      : 'Tunai ke driver';

  return (
    <>
      {visibleOffers.length === 0 ? (
        /* Compact bottom search panel — Esri map & pickup radar stay completely visible */
        <section
          aria-label="Mencari pengemudi terdekat"
          className="fixed inset-x-0 bottom-0 lg:inset-x-auto lg:left-5 lg:bottom-5 lg:w-[376px] z-[780] bg-[#181818]/98 backdrop-blur-md rounded-t-[28px] lg:rounded-[28px] border-t lg:border border-white/15 shadow-[0_-12px_40px_rgba(0,0,0,0.55)] px-4 pt-2.5 pb-5 sm:p-5 space-y-3 animate-slide-up"
        >
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto lg:hidden" />

          {/* Pulsing radar header + status */}
          <div className="flex items-center gap-3">
            <div className="relative w-11 h-11 rounded-2xl bg-[#3A191C] border border-[#E51E2B]/40 flex items-center justify-center shrink-0">
              <span
                className="absolute inset-0 rounded-2xl border border-[#E51E2B]/55 animate-ping opacity-55"
                aria-hidden="true"
              />
              <Radio className="w-5 h-5 text-[#FF6B74] relative z-10" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-[17px] font-extrabold text-white tracking-tight leading-tight truncate">
                  Mencari pengemudi terdekat...
                </h2>
                <span className="w-2 h-2 rounded-full bg-[#E51E2B] animate-pulse shrink-0" />
              </div>
              <p className="text-xs font-semibold text-white/75 mt-0.5 truncate">
                KamOjek {vehicleName} · {activeCityLabel}
              </p>
            </div>
          </div>

          {/* Compact Pickup -> Destination summary */}
          <div className="rounded-2xl bg-[#242424] border border-white/12 px-3.5 py-2.5 flex items-center gap-3">
            <div className="flex flex-col items-center gap-1 shrink-0" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-[#E51E2B]" />
              <span className="w-[2px] h-3.5 bg-white/20 rounded-full" />
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#E51E2B]" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-xs font-bold text-white truncate">
                {pickup.name}
              </div>
              <div className="text-xs font-bold text-white/90 truncate">
                {destination?.name || 'Tujuan dipilih di peta'}
              </div>
            </div>
            {typeof distanceKm === 'number' && distanceKm > 0 && (
              <span className="text-[11px] font-extrabold text-white/85 bg-[#181818] border border-white/12 px-2.5 py-1 rounded-full tabular-nums shrink-0">
                {formatDistance(distanceKm)}
              </span>
            )}
          </div>

          {/* Clear fare + payment method (NO -/+ Rp stepper buttons while searching) */}
          <div className="rounded-2xl bg-[#242424] border border-white/12 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-white/70">
                Tarif perjalanan
              </div>
              <div className="text-xl font-extrabold text-white tabular-nums leading-tight mt-0.5">
                {formatRupiah(fareOffered)}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 px-2.5 py-1.5 rounded-xl bg-[#181818] border border-white/12">
              {paymentMethod === 'qris' ? (
                <QrisBadge />
              ) : (
                <span className="w-7 h-7 rounded-full bg-[#22C55E] text-white flex items-center justify-center shrink-0 kamoj-keep-white">
                  <Banknote className="w-4 h-4" />
                </span>
              )}
              <span
                className={`text-xs font-extrabold whitespace-nowrap ${
                  paymentMethod === 'qris' && paymentStatus === 'paid_simulasi'
                    ? 'text-[#22C55E]'
                    : 'text-white'
                }`}
              >
                {paymentLabel}
              </span>
            </div>
          </div>

          {/* Clear Cancel button */}
          <button
            type="button"
            onClick={() => setShowCancelModal(true)}
            className="w-full min-h-[48px] rounded-2xl bg-[#3A2020] hover:bg-[#4A2828] border border-[#E51E2B]/40 text-[#FCA5A5] font-extrabold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
          >
            <X className="w-4 h-4 shrink-0" />
            <span>Batal Pesanan</span>
          </button>
        </section>
      ) : (
        /* Bottom-anchored driver offers dock — keeps Esri map visible above/beside */
        <section
          aria-label="Pilih pengemudi"
          className="fixed inset-x-0 bottom-0 max-h-[68dvh] lg:inset-x-auto lg:left-5 lg:bottom-5 lg:w-[376px] lg:max-h-[82dvh] z-[780] flex flex-col justify-between bg-[#181818]/98 backdrop-blur-md rounded-t-[28px] lg:rounded-[28px] border-t lg:border border-white/15 shadow-[0_-12px_40px_rgba(0,0,0,0.55)] overflow-hidden animate-slide-up"
        >
          {/* Compact header + Cancel pill */}
          <div className="px-4 pt-2.5 pb-3 border-b border-white/[0.08] shrink-0">
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5 lg:hidden" />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-xl font-extrabold text-white tracking-tight">
                  Pilih pengemudi
                </h2>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs text-white/85 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />
                  <span className="truncate">
                    Driver terverifikasi · {activeCityLabel}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#3A2020] hover:bg-[#4A2828] border border-[#E51E2B]/40 text-[#FCA5A5] text-xs font-extrabold shrink-0 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal Pesanan</span>
              </button>
            </div>
          </div>

          {/* Driver offer cards */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {visibleOffers.map((offer) => {
              const remaining = Math.max(0, offer.expiresAt - now);
              const progress = Math.min(1, remaining / offer.durationMs);

              return (
                <article
                  key={offer.id}
                  className="rounded-3xl bg-[#1E1E1E] border border-white/15 p-4 shadow-[0_12px_32px_rgba(0,0,0,0.45)] animate-slide-up"
                >
                  {/* Price + ETA */}
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-[26px] font-extrabold text-white tracking-tight tabular-nums">
                        {formatRupiah(offer.price)}
                      </span>
                      <span className="text-sm font-bold text-white/85 tabular-nums">
                        {offer.etaMin} mnt
                      </span>
                    </div>
                    {typeof distanceKm === 'number' && distanceKm > 0 && (
                      <span className="text-xs font-semibold text-white/80 tabular-nums shrink-0">
                        {formatDistance(distanceKm)}
                      </span>
                    )}
                  </div>

                  {/* Optional "Tarif Anda" badge */}
                  {offer.badge === 'Tarif Anda' && (
                    <div className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-lg bg-[#3A191C] border border-[#E51E2B]/35 text-[#FF6B74] text-xs font-bold">
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>Tarif Anda</span>
                    </div>
                  )}

                  {/* Driver Profile */}
                  <div className="flex items-center gap-3.5 mt-3 p-3 rounded-2xl bg-[#242424] border border-white/10">
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center font-extrabold text-sm text-white shrink-0 border-2 border-white/25 kamoj-keep-white"
                      style={{ backgroundColor: offer.avatarColor }}
                    >
                      {offer.avatarInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-white flex-wrap">
                        <span className="truncate">{offer.driverName}</span>
                        <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
                        <span className="tabular-nums font-bold text-white">
                          {offer.rating.toFixed(2)}
                        </span>
                        <span className="text-white/80 font-medium tabular-nums">
                          · {offer.trips} perjalanan
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-white/85 mt-0.5 truncate">
                        {offer.vehicleModel} · {offer.plateNumber}
                      </div>
                      {offer.badge === 'Pengemudi Platinum' && (
                        <div className="text-xs font-bold text-[#C4B5FD] mt-0.5">
                          Pengemudi Platinum
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tolak / Terima buttons with animated countdown fill */}
                  <div className="grid grid-cols-2 gap-3 mt-3.5">
                    <button
                      type="button"
                      onClick={() => onDeclineOffer(offer.id)}
                      className="min-h-[46px] rounded-2xl bg-[#2C2C2C] hover:bg-[#383838] border border-white/15 text-white font-bold text-sm transition-colors active:scale-[0.98]"
                    >
                      Tolak
                    </button>

                    <button
                      type="button"
                      onClick={() => onAcceptOffer(offer)}
                      className="relative overflow-hidden min-h-[46px] rounded-2xl bg-[#8C141C] text-white font-extrabold text-sm transition-transform active:scale-[0.98] kamoj-keep-white"
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-[#E51E2B] transition-[width] duration-200 ease-linear"
                        style={{ width: `${Math.round(progress * 100)}%` }}
                        aria-hidden="true"
                      />
                      <span className="relative z-10 text-white">Terima</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Bottom summary bar (NO -/+ Rp stepper buttons) */}
          <div className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-white/80 tabular-nums border-t border-white/10 bg-[#181818] shrink-0">
            <span>
              Tarif: <strong className="text-white font-extrabold">{formatRupiah(fareOffered)}</strong>
            </span>
            <span className="font-bold text-white/85 truncate">{paymentLabel}</span>
          </div>
        </section>
      )}

      {/* Cancel Reason Bottom Sheet */}
      {showCancelModal && (
        <div className="fixed inset-0 z-[1050] bg-black/65 backdrop-blur-xs flex items-end lg:items-center justify-center p-0 lg:p-6 animate-fade-in">
          <div className="w-full max-w-[460px] bg-[#1E1E1E] rounded-t-3xl lg:rounded-3xl px-5 pt-5 pb-6 shadow-2xl border-t lg:border border-white/15 animate-slide-up">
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

            <div className="divide-y divide-white/[0.08]">
              {CANCEL_REASONS.map((reason, idx) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => {
                    setShowCancelModal(false);
                    onCancelRequest(reason);
                  }}
                  className="w-full flex items-center gap-4 py-3.5 text-left hover:bg-white/[0.05] rounded-xl px-1 transition-colors"
                >
                  <span className="shrink-0">{REASON_ICONS[idx]}</span>
                  <span className="flex-1 text-[15px] font-medium text-white leading-snug">
                    {reason}
                  </span>
                  <ChevronRight className="w-4 h-4 text-white/70 shrink-0" />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowCancelModal(false)}
              className="w-full min-h-[52px] mt-4 rounded-2xl bg-[#2E2E2E] hover:bg-[#3A3A3A] border border-white/10 text-white font-bold text-[15px] transition-colors"
            >
              Lewati
            </button>
          </div>
        </div>
      )}
    </>
  );
}
