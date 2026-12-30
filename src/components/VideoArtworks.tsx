import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';
import { VideoArtVariant, VideoItem } from '../types';
import { PromoPriceBlock } from './PromoPrice';

function parseDurationSeconds(dur: string): number {
  const parts = dur.split(':').map((n) => parseInt(n, 10) || 0);
  if (parts.length === 2) return Math.max(4, parts[0] * 60 + parts[1]);
  return 15;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function VideoThumbnailSvg({
  variant,
  className = '',
}: {
  variant: VideoArtVariant;
  className?: string;
}) {
  switch (variant) {
    case 'iklan_flash':
      return (
        <svg viewBox="0 0 320 180" className={`w-full h-full ${className}`.trim()} aria-hidden="true">
          <rect width="320" height="180" fill="#111111" />
          <polygon points="0,180 120,0 205,0 85,180" fill="#E51E2B" />
          <polygon points="165,180 285,0 320,0 200,180" fill="#FFFFFF" opacity="0.1" />
          <rect x="20" y="22" width="74" height="18" rx="4" fill="#FFFFFF" />
          <text x="57" y="34.5" textAnchor="middle" fill="#111111" fontSize="9.5" fontWeight="900" letterSpacing="1">
            PROMO
          </text>
          <path d="M192 26 146 98h38l-16 56 56-78h-40l8-50Z" fill="#FFFFFF" stroke="#111111" strokeWidth="3" />
          <line x1="20" y1="154" x2="112" y2="154" stroke="#FFFFFF" strokeWidth="3" opacity="0.8" />
          <line x1="20" y1="142" x2="78" y2="142" stroke="#FFFFFF" strokeWidth="2" opacity="0.45" />
        </svg>
      );
    case 'iklan_produk':
      return (
        <svg viewBox="0 0 320 180" className={`w-full h-full ${className}`.trim()} aria-hidden="true">
          <rect width="320" height="180" fill="#141414" />
          <circle cx="160" cy="90" r="76" fill="none" stroke="#E51E2B" strokeWidth="2.5" opacity="0.9" />
          <circle cx="160" cy="90" r="52" fill="#E51E2B" opacity="0.18" />
          <rect x="112" y="42" width="96" height="96" rx="18" fill="#FFFFFF" transform="rotate(-10 160 90)" />
          <rect x="128" y="58" width="64" height="64" rx="10" fill="#111111" transform="rotate(-10 160 90)" />
          <circle cx="160" cy="90" r="14" fill="#E51E2B" />
          <line x1="20" y1="24" x2="78" y2="24" stroke="#FFFFFF" strokeWidth="3" opacity="0.7" />
          <line x1="242" y1="156" x2="300" y2="156" stroke="#E51E2B" strokeWidth="4" />
        </svg>
      );
    case 'sosmed_reels':
      return (
        <svg viewBox="0 0 320 180" className={`w-full h-full ${className}`.trim()} aria-hidden="true">
          <rect width="320" height="180" fill="#0F0F0F" />
          <g opacity="0.2">
            <line x1="0" y1="45" x2="320" y2="45" stroke="#FFFFFF" strokeWidth="1" />
            <line x1="0" y1="90" x2="320" y2="90" stroke="#FFFFFF" strokeWidth="1" />
            <line x1="0" y1="135" x2="320" y2="135" stroke="#FFFFFF" strokeWidth="1" />
          </g>
          <rect x="118" y="18" width="84" height="144" rx="14" fill="#FFFFFF" />
          <rect x="124" y="26" width="72" height="128" rx="9" fill="#191919" />
          <rect x="124" y="26" width="72" height="58" rx="9" fill="#E51E2B" />
          <line x1="134" y1="100" x2="186" y2="100" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
          <line x1="134" y1="112" x2="174" y2="112" stroke="#FFFFFF" strokeWidth="3" opacity="0.55" strokeLinecap="round" />
          <circle cx="182" cy="134" r="6" fill="#E51E2B" />
          <rect x="34" y="54" width="60" height="72" rx="10" fill="#232323" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.55" />
          <rect x="226" y="54" width="60" height="72" rx="10" fill="#232323" stroke="#E51E2B" strokeWidth="1.5" opacity="0.7" />
        </svg>
      );
    case 'sosmed_story':
      return (
        <svg viewBox="0 0 320 180" className={`w-full h-full ${className}`.trim()} aria-hidden="true">
          <rect width="320" height="180" fill="#151515" />
          <rect x="24" y="22" width="86" height="4" rx="2" fill="#E51E2B" />
          <rect x="117" y="22" width="86" height="4" rx="2" fill="#FFFFFF" opacity="0.8" />
          <rect x="210" y="22" width="86" height="4" rx="2" fill="#FFFFFF" opacity="0.25" />
          <rect x="44" y="48" width="232" height="84" rx="14" fill="#FFFFFF" />
          <polygon points="44,48 164,48 118,132 44,132" fill="#E51E2B" />
          <circle cx="212" cy="90" r="24" fill="#111111" />
          <rect x="128" y="148" width="64" height="10" rx="5" fill="#E51E2B" />
        </svg>
      );
    case 'profil_kantor':
      return (
        <svg viewBox="0 0 320 180" className={`w-full h-full ${className}`.trim()} aria-hidden="true">
          <rect width="320" height="180" fill="#121212" />
          <rect x="0" y="144" width="320" height="36" fill="#E51E2B" />
          <rect x="52" y="54" width="58" height="90" fill="#2A2A2A" />
          <rect x="122" y="28" width="76" height="116" fill="#FFFFFF" />
          <rect x="210" y="68" width="58" height="76" fill="#2A2A2A" />
          <g fill="#111111">
            <rect x="136" y="44" width="16" height="12" />
            <rect x="168" y="44" width="16" height="12" />
            <rect x="136" y="68" width="16" height="12" />
            <rect x="168" y="68" width="16" height="12" />
            <rect x="136" y="92" width="16" height="12" />
            <rect x="168" y="92" width="16" height="12" />
          </g>
          <rect x="148" y="116" width="24" height="28" fill="#E51E2B" />
          <line x1="20" y1="22" x2="88" y2="22" stroke="#E51E2B" strokeWidth="4" />
        </svg>
      );
    case 'profil_umkm':
      return (
        <svg viewBox="0 0 320 180" className={`w-full h-full ${className}`.trim()} aria-hidden="true">
          <rect width="320" height="180" fill="#171717" />
          <circle cx="256" cy="46" r="64" fill="#E51E2B" opacity="0.22" />
          <path d="M58 68h204l-16-30H74L58 68Z" fill="#E51E2B" />
          <rect x="64" y="68" width="192" height="82" fill="#FFFFFF" />
          <rect x="86" y="88" width="76" height="40" rx="4" fill="#111111" />
          <rect x="184" y="88" width="46" height="62" rx="4" fill="#111111" />
          <circle cx="220" cy="120" r="3" fill="#E51E2B" />
          <line x1="40" y1="150" x2="280" y2="150" stroke="#E51E2B" strokeWidth="5" />
        </svg>
      );
    case 'logo_reveal':
      return (
        <svg viewBox="0 0 320 180" className={`w-full h-full ${className}`.trim()} aria-hidden="true">
          <rect width="320" height="180" fill="#0E0E0E" />
          <line x1="0" y1="90" x2="320" y2="90" stroke="#FFFFFF" strokeWidth="1" opacity="0.16" />
          <line x1="160" y1="0" x2="160" y2="180" stroke="#FFFFFF" strokeWidth="1" opacity="0.16" />
          <polygon points="160,26 226,90 160,154 94,90" fill="none" stroke="#FFFFFF" strokeWidth="5" />
          <polygon points="160,48 202,90 160,132 118,90" fill="#E51E2B" />
          <circle cx="160" cy="90" r="14" fill="#FFFFFF" />
          <line x1="28" y1="90" x2="80" y2="90" stroke="#E51E2B" strokeWidth="4" strokeLinecap="round" />
          <line x1="240" y1="90" x2="292" y2="90" stroke="#E51E2B" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'logo_stinger':
    default:
      return (
        <svg viewBox="0 0 320 180" className={`w-full h-full ${className}`.trim()} aria-hidden="true">
          <rect width="320" height="180" fill="#111111" />
          <polygon points="0,0 130,0 60,180 0,180" fill="#FFFFFF" />
          <polygon points="116,0 186,0 116,180 46,180" fill="#E51E2B" />
          <polygon points="240,0 320,0 320,180 170,180" fill="#1F1F1F" />
          <circle cx="195" cy="90" r="30" fill="#FFFFFF" />
          <polygon points="186,74 216,90 186,106" fill="#E51E2B" />
        </svg>
      );
  }
}

export function VideoArtworkPreview({
  video,
  className = '',
}: {
  video: VideoItem;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-[#111111] ${className}`.trim()}>
      <VideoThumbnailSvg variant={video.artVariant} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
      <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <span className="w-11 h-11 rounded-full bg-[#E51E2B] text-white shadow-lg flex items-center justify-center ring-2 ring-white/80">
          <Play className="w-5 h-5 fill-white ml-0.5" />
        </span>
      </span>
      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold leading-none">
        Contoh
      </span>
      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-extrabold leading-none tabular-nums">
        {video.duration}
      </span>
    </div>
  );
}

export function VideoPreviewModal({
  video,
  onClose,
  onBuy,
}: {
  video: VideoItem;
  onClose: () => void;
  onBuy: (video: VideoItem) => void;
}) {
  const totalSeconds = parseDurationSeconds(video.duration);
  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 0.2 >= totalSeconds) {
          setPlaying(false);
          return totalSeconds;
        }
        return prev + 0.2;
      });
    }, 200);
    return () => window.clearInterval(timer);
  }, [playing, totalSeconds]);

  const progress = Math.min(100, (elapsed / totalSeconds) * 100);
  const scenes = video.sceneLabels?.length
    ? video.sceneLabels
    : ['Opening', 'Isi Utama', 'Penutup'];
  const sceneIdx = Math.min(
    scenes.length - 1,
    Math.floor((progress / 100) * scenes.length)
  );

  return (
    <div
      className="fixed inset-0 z-[965] bg-black/80 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau video ${video.title}`}
    >
      <div className="w-full max-w-[580px] max-h-[92dvh] bg-[#1A1A1A] rounded-t-3xl md:rounded-3xl border-t md:border border-white/10 overflow-hidden flex flex-col animate-slide-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-white/55">
              Pratinjau Simbolis · {video.category} · Contoh
            </div>
            <h2 className="text-base font-extrabold text-white truncate">{video.title}</h2>
          </div>
          <button
            type="button"
            aria-label="Tutup pratinjau video"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Simulated player canvas */}
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#111111]">
            <div className="relative aspect-video overflow-hidden">
              <VideoThumbnailSvg
                variant={video.artVariant}
                className={`transition-transform duration-700 ${
                  playing ? 'scale-105' : 'scale-100'
                }`}
              />
              <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center p-4 text-center">
                <span className="px-2.5 py-1 rounded-full bg-[#E51E2B] text-white text-[10px] font-extrabold tracking-wide uppercase mb-2">
                  Adegan {sceneIdx + 1}/{scenes.length} · Simulasi
                </span>
                <div className="text-lg sm:text-xl font-extrabold text-white drop-shadow-md">
                  {scenes[sceneIdx]}
                </div>
                <div className="text-[11px] text-white/80 mt-1">
                  {video.resolution} · {video.formats.join(' / ')}
                </div>
              </div>
              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold">
                PRATINJAU CONTOH
              </span>
            </div>

            {/* Player controls bar */}
            <div className="px-4 py-3 bg-[#141414] space-y-2.5">
              <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-[#E51E2B] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (elapsed >= totalSeconds) setElapsed(0);
                      setPlaying((p) => !p);
                    }}
                    className="h-9 px-3 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-white text-xs font-extrabold flex items-center gap-1.5"
                  >
                    {playing ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Jeda</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-white" />
                        <span>{elapsed >= totalSeconds ? 'Putar ulang' : 'Putar'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Ulang dari awal"
                    onClick={() => {
                      setElapsed(0);
                      setPlaying(true);
                    }}
                    className="w-9 h-9 rounded-xl bg-[#262626] hover:bg-[#333333] text-white flex items-center justify-center"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="text-xs font-bold text-white/80 tabular-nums">
                  {formatClock(elapsed)} / {formatClock(totalSeconds)}
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs text-white/75 leading-relaxed">{video.description}</p>

          <div className="rounded-xl bg-[#2A1719] border border-[#E51E2B]/40 p-3 text-xs text-white/80 leading-relaxed">
            <strong className="text-white">Pemutar Simbolis / Contoh:</strong> Ini adalah pratinjau animasi ilustrasi orisinal KamOj, bukan file video asli atau karya berhak cipta. Nanti dapat diganti dengan video asli pemilik.
          </div>
        </div>

        <div className="px-5 py-4 border-t border-white/[0.07] bg-[#161616] flex items-center justify-between gap-3 shrink-0">
          <PromoPriceBlock
            price={video.price}
            originalPrice={video.originalPrice}
            promoPrice={video.promoPrice}
            size="md"
          />
          <button
            type="button"
            onClick={() => {
              onClose();
              onBuy(video);
            }}
            className="min-h-[48px] px-6 rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white whitespace-nowrap transition-colors"
          >
            Beli Video (Simulasi)
          </button>
        </div>
      </div>
    </div>
  );
}
