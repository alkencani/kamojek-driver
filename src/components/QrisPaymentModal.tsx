import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, QrCode, ShieldAlert, X } from 'lucide-react';
import { formatRupiah } from '../utils/format';

interface QrisPaymentModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  amount: number;
  amountNote?: string;
  referenceCode: string;
  allowSwitchToCash?: boolean;
  cashButtonLabel?: string;
  onConfirmPaid: () => void;
  onSwitchToCash?: () => void;
  onCancel: () => void;
}

/**
 * Generates a deterministic 21x21 decorative QR-like matrix for UI simulation only.
 * Not a valid EMVCo / real QRIS merchant payload.
 */
function buildSimulatedQrMatrix(seedText: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCore;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing strips
  for (let i = 8; i < size - 8; i += 1) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic pseudo-random modules seeded by order code & amount
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      const inCenterBadge = r >= 8 && r <= 12 && c >= 8 && c <= 12;
      if (inTopLeft || inTopRight || inBottomLeft || r === 6 || c === 6 || inCenterBadge) {
        continue;
      }
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 28) % 2 === 0;
    }
  }

  return grid;
}

export function QrisPaymentModal({
  open,
  title,
  subtitle,
  amount,
  amountNote,
  referenceCode,
  allowSwitchToCash = true,
  cashButtonLabel = 'Ganti ke Tunai',
  onConfirmPaid,
  onSwitchToCash,
  onCancel,
}: QrisPaymentModalProps) {
  const [paidSuccess, setPaidSuccess] = useState(false);

  const matrix = useMemo(
    () => buildSimulatedQrMatrix(`${referenceCode}-${amount}`),
    [referenceCode, amount]
  );

  if (!open) return null;

  const handleConfirmSimulatedPay = () => {
    setPaidSuccess(true);
  };

  const handleFinishSuccess = () => {
    setPaidSuccess(false);
    onConfirmPaid();
  };

  const handleCancel = () => {
    setPaidSuccess(false);
    onCancel();
  };

  const handleCash = () => {
    setPaidSuccess(false);
    onSwitchToCash?.();
  };

  return (
    <div
      className="fixed inset-0 z-[1080] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Simulasi Bayar QRIS KamOjek"
    >
      <div className="w-full max-w-[440px] max-h-[92dvh] bg-[#1A1A1A] rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/10 shadow-2xl overflow-hidden flex flex-col animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#E51E2B] flex items-center justify-center text-white shrink-0">
              <QrCode className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#FF6B74] uppercase tracking-wider truncate">
                Simulasi Pembayaran
              </div>
              <h2 className="text-base font-extrabold text-white truncate">
                Bayar dengan QRIS
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup simulasi QRIS"
            onClick={handleCancel}
            className="w-9 h-9 rounded-full bg-[#2A2A2A] hover:bg-[#363636] flex items-center justify-center text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Mandatory Clear Simulation Label */}
          <div className="rounded-2xl bg-[#2A1719] border border-[#E51E2B]/45 px-3.5 py-3 flex items-start gap-2.5 text-xs">
            <ShieldAlert className="w-4 h-4 text-[#E51E2B] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-extrabold text-white">
                Simulasi QRIS — bukan pembayaran nyata
              </div>
              <p className="text-white/75 leading-relaxed">
                Kode QR di bawah hanya contoh tampilan antarmuka. Jangan transfer dana nyata dan tidak terhubung ke merchant QRIS asli.
              </p>
            </div>
          </div>

          {paidSuccess ? (
            <div className="rounded-3xl bg-[#222222] border border-emerald-500/40 p-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#16A34A] text-white flex items-center justify-center mx-auto shadow-lg">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                  Status: Berhasil (Simulasi)
                </div>
                <h3 className="text-lg font-extrabold text-white">
                  Pembayaran QRIS Simulasi Berhasil
                </h3>
                <p className="text-xs text-white/65 leading-relaxed">
                  Nominal <strong className="text-white tabular-nums">{formatRupiah(amount)}</strong> untuk{' '}
                  <strong className="text-white">{title}</strong> telah ditandai lunas secara simulasi.
                </p>
              </div>
              <div className="rounded-xl bg-[#1A1A1A] px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-white/55">Referensi simulasi</span>
                <span className="font-mono font-bold text-white tabular-nums">{referenceCode}</span>
              </div>
              <button
                type="button"
                onClick={handleFinishSuccess}
                className="w-full min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white transition-colors active:scale-[0.99]"
              >
                Lanjutkan Pesanan
              </button>
            </div>
          ) : (
            <>
              {/* Order Summary */}
              <div className="rounded-2xl bg-[#242424] border border-white/[0.06] p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-white/55 truncate">
                      {subtitle || 'Pesanan KamOjek'}
                    </div>
                    <div className="text-sm font-extrabold text-white truncate">{title}</div>
                  </div>
                  <span className="text-[11px] font-mono text-white/55 shrink-0 tabular-nums">
                    {referenceCode}
                  </span>
                </div>
                <div className="pt-2 border-t border-white/[0.07] flex items-baseline justify-between gap-2">
                  <span className="text-xs text-white/65">
                    {amountNote || 'Total pembayaran'}
                  </span>
                  <span className="text-xl font-extrabold text-white tabular-nums">
                    {formatRupiah(amount)}
                  </span>
                </div>
              </div>

              {/* Simulated QR Card (always crisp white card with black modules) */}
              <div className="flex flex-col items-center">
                <div className="bg-white rounded-3xl p-4 shadow-lg border border-black/10 w-full max-w-[260px] flex flex-col items-center gap-2.5">
                  <div className="w-full flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-[11px] font-black tracking-wide text-[#111111]">
                      QRIS · SIMULASI
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#E51E2B] text-[10px] font-extrabold text-white">
                      CONTOH
                    </span>
                  </div>

                  <div className="relative p-2 bg-white rounded-2xl border border-slate-200">
                    <svg
                      width="176"
                      height="176"
                      viewBox="0 0 21 21"
                      shapeRendering="crispEdges"
                      aria-label="Kode QR simulasi KamOjek"
                    >
                      <rect width="21" height="21" fill="#FFFFFF" />
                      {matrix.map((row, r) =>
                        row.map((on, c) =>
                          on ? (
                            <rect
                              key={`${r}-${c}`}
                              x={c}
                              y={r}
                              width="1"
                              height="1"
                              fill="#111111"
                            />
                          ) : null
                        )
                      )}
                      {/* Center KamOj emblem badge */}
                      <rect x="8.2" y="8.2" width="4.6" height="4.6" rx="0.9" fill="#E51E2B" />
                      <text
                        x="10.5"
                        y="11.35"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="2.2"
                        fontWeight="900"
                        fontFamily="sans-serif"
                      >
                        K
                      </text>
                    </svg>
                  </div>

                  <div className="text-center">
                    <div className="text-[11px] font-extrabold text-[#111111]">
                      KamOjek Simulasi Lokal
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500">
                      NMID: CONTOH-0000-SIMULASI
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmSimulatedPay}
                  className="w-full min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white shadow-[0_8px_22px_rgba(229,30,43,0.3)] transition-colors active:scale-[0.99]"
                >
                  Saya Sudah Bayar (Simulasi)
                </button>

                <div className={`grid gap-2.5 ${allowSwitchToCash && onSwitchToCash ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {allowSwitchToCash && onSwitchToCash && (
                    <button
                      type="button"
                      onClick={handleCash}
                      className="min-h-[46px] px-3 rounded-2xl bg-[#262626] hover:bg-[#323232] text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Banknote className="w-4 h-4 text-[#22C55E] shrink-0" />
                      <span className="truncate">{cashButtonLabel}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="min-h-[46px] px-3 rounded-2xl bg-[#3A2020] hover:bg-[#4A2828] text-xs font-bold text-[#FCA5A5] transition-colors"
                  >
                    Batal
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
