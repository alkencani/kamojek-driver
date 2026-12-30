import React from 'react';
import { VehicleId } from '../types';

export const KAMOJ_LOGO_URL = '/assets/aistudio/WhatsApp_Image_2026-12-29_at_09.01.15_51f750a9.jpeg';

export function KamOjekLogo({
  className = '',
  showTagline = false,
  size = 'md',
}: {
  className?: string;
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const imgSize = size === 'lg' ? 'w-14 h-14' : size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  const textSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-xl';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`${imgSize} rounded-xl bg-white p-0.5 overflow-hidden shadow-md shrink-0 flex items-center justify-center border border-white/20`}
      >
        <img
          src={KAMOJ_LOGO_URL}
          alt="Logo KamOj"
          className="w-full h-full object-contain"
          referrerPolicy="no-referrer"
        />
      </div>
      <div className="leading-none">
        <div className={`${textSize} font-extrabold italic tracking-tight whitespace-nowrap`}>
          <span className="text-white">Kam</span>
          <span className="text-[#E51E2B]">Oj</span>
          <span className="text-white">ek</span>
        </div>
        {showTagline && (
          <div className="text-[10px] font-bold tracking-[0.18em] text-white/60 mt-1 whitespace-nowrap">
            OJOL · KURIR · JASTIP
          </div>
        )}
      </div>
    </div>
  );
}

export function KamOjEmblem({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <div
      className={`${className} rounded-lg bg-white p-0.5 overflow-hidden shrink-0 flex items-center justify-center`}
    >
      <img
        src={KAMOJ_LOGO_URL}
        alt="KamOj"
        className="w-full h-full object-contain"
        referrerPolicy="no-referrer"
      />
    </div>
  );
}

export function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export function VehicleIcon({ id, size = 44 }: { id: VehicleId; size?: number }) {
  const h = Math.round(size * 0.68);
  switch (id) {
    case 'motor':
      return (
        <svg width={size} height={h} viewBox="0 0 64 42" fill="none" aria-hidden="true">
          <circle cx="15" cy="31" r="8" fill="#181818" stroke="#6B7280" strokeWidth="2.5" />
          <circle cx="15" cy="31" r="3" fill="#E51E2B" />
          <circle cx="49" cy="31" r="8" fill="#181818" stroke="#6B7280" strokeWidth="2.5" />
          <circle cx="49" cy="31" r="3" fill="#E51E2B" />
          <path
            d="M17 24L25 14H36L42 22L51 24"
            stroke="#E51E2B"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M23 16H37L40 21H20L23 16Z" fill="#C81823" />
          <path d="M40 10L46 12L49 23" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <rect x="20" y="13" width="13" height="4" rx="2" fill="#111111" />
          <path d="M46 11H52" stroke="#E51E2B" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'jok_luas':
      return (
        <svg width={size} height={h} viewBox="0 0 64 42" fill="none" aria-hidden="true">
          <circle cx="14" cy="31" r="8" fill="#181818" stroke="#6B7280" strokeWidth="2.5" />
          <circle cx="14" cy="31" r="3" fill="#FFFFFF" />
          <circle cx="50" cy="31" r="8" fill="#181818" stroke="#6B7280" strokeWidth="2.5" />
          <circle cx="50" cy="31" r="3" fill="#FFFFFF" />
          <path
            d="M13 24L22 15H39L45 23L52 25"
            stroke="#F3F4F6"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="16" y="12" width="21" height="5.5" rx="2.75" fill="#E51E2B" stroke="#FFFFFF" strokeWidth="1" />
          <path d="M41 11L47 13L49 23" stroke="#E51E2B" strokeWidth="3" strokeLinecap="round" />
          <path d="M45 10L53 12" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'mobil':
      return (
        <svg width={size} height={h} viewBox="0 0 64 42" fill="none" aria-hidden="true">
          <path
            d="M8 27L12 17C13.5 13.5 16.5 12 20.5 12H39C43 12 46.5 14 48.5 17.5L54 20.5C56 21.5 57 23.5 57 26V29H7V27Z"
            fill="#F3F4F6"
          />
          <path d="M16 18L19.5 14.2H38L42.5 18H16Z" fill="#1F2937" />
          <rect x="29" y="14" width="2" height="4.5" fill="#F3F4F6" />
          <circle cx="17" cy="30" r="6" fill="#111111" stroke="#9CA3AF" strokeWidth="2" />
          <circle cx="47" cy="30" r="6" fill="#111111" stroke="#9CA3AF" strokeWidth="2" />
          <rect x="52" y="23" width="4" height="2.5" rx="1" fill="#E51E2B" />
        </svg>
      );
    case 'enam_kursi':
      return (
        <svg width={size} height={h} viewBox="0 0 64 42" fill="none" aria-hidden="true">
          <path
            d="M6 27V15C6 12.2 8.2 10 11 10H40C43.5 10 46.5 12 48.5 15L55 19.5C57 20.8 58 23 58 25.5V29H6V27Z"
            fill="#E5E7EB"
          />
          <rect x="10" y="13" width="10" height="6" rx="1.5" fill="#1F2937" />
          <rect x="22" y="13" width="11" height="6" rx="1.5" fill="#1F2937" />
          <path d="M35 13H41.5L46 19H35V13Z" fill="#1F2937" />
          <circle cx="16" cy="30" r="6" fill="#111111" stroke="#9CA3AF" strokeWidth="2" />
          <circle cx="47" cy="30" r="6" fill="#111111" stroke="#9CA3AF" strokeWidth="2" />
          <rect x="53" y="22.5" width="4" height="2.5" rx="1" fill="#E51E2B" />
        </svg>
      );
    case 'kurir':
      return (
        <svg width={size} height={h} viewBox="0 0 64 42" fill="none" aria-hidden="true">
          <rect x="8" y="8" width="17" height="15" rx="2.5" fill="#E51E2B" />
          <path d="M8 13H25" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M16.5 8V23" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="16" cy="31" r="7.5" fill="#181818" stroke="#6B7280" strokeWidth="2.5" />
          <circle cx="49" cy="31" r="7.5" fill="#181818" stroke="#6B7280" strokeWidth="2.5" />
          <path
            d="M17 25H34L42 22L50 25"
            stroke="#FFFFFF"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M40 12L45 13.5L48 24" stroke="#E51E2B" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'food':
      return (
        <svg width={size} height={h} viewBox="0 0 64 42" fill="none" aria-hidden="true">
          <path
            d="M12 29C12 18.5 20.9 10 32 10C43.1 10 52 18.5 52 29H12Z"
            fill="#E51E2B"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <circle cx="32" cy="8" r="3" fill="#FFFFFF" />
          <path d="M20 22C22 17 26.5 14.5 31 14" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
          <rect x="8" y="29" width="48" height="5" rx="2.5" fill="#F3F4F6" />
          <rect x="20" y="34" width="24" height="2.5" rx="1.2" fill="#6B7280" />
        </svg>
      );
  }
}

export function DesignServiceIcon({ size = 44 }: { size?: number }) {
  const h = Math.round(size * 0.68);
  return (
    <svg width={size} height={h} viewBox="0 0 64 42" fill="none" aria-hidden="true">
      {/* Vector artboard frame */}
      <rect x="10" y="6" width="44" height="30" rx="5" fill="#181818" stroke="#FFFFFF" strokeWidth="2" />
      {/* Bezier curve */}
      <path d="M16 28C22 12 42 12 48 28" stroke="#E51E2B" strokeWidth="3" strokeLinecap="round" />
      <circle cx="16" cy="28" r="3" fill="#FFFFFF" />
      <circle cx="48" cy="28" r="3" fill="#FFFFFF" />
      {/* Stylus pen nib */}
      <path d="M32 10L41 21L35 33H29L23 21L32 10Z" fill="#E51E2B" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M32 10V20" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="32" cy="22" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}

export function IndonesiaFlag() {
  return (
    <span className="inline-flex flex-col w-6 h-4 rounded-[3px] overflow-hidden shrink-0 border border-white/15" aria-hidden="true">
      <span className="flex-1 bg-[#E52222]" />
      <span className="flex-1 bg-[#FFFFFF]" />
    </span>
  );
}

export function QrisBadge() {
  return (
    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white text-[#111111] font-extrabold text-[8px] tracking-tighter leading-none shrink-0 border border-white/20">
      QRIS
    </span>
  );
}
