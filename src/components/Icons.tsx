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

export type ServiceIconId = VehicleId | 'desain';

/**
 * Unified luxury KamOj icon suite for Motor, Mobil, Kurir, Food, and Desain.
 * All 5 icons share identical viewBox (0 0 32 32), balanced visual weight,
 * refined metallic/satin gradients with KamOj Red accents, and clear dual-theme legibility.
 * Set accent={false} for tiny monochrome currentColor badges.
 */
export function ServiceLineIcon({
  service,
  size = 24,
  strokeWidth = 1.9,
  accent = true,
  className = '',
}: {
  service: ServiceIconId;
  size?: number;
  strokeWidth?: number;
  accent?: boolean;
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, '');

  if (!accent) {
    const monoCommon = {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth,
      strokeLinecap: 'round' as const,
      strokeLinejoin: 'round' as const,
      className: `shrink-0 ${className}`.trim(),
      'aria-hidden': true as const,
    };
    switch (service) {
      case 'motor':
        return (
          <svg {...monoCommon}>
            <circle cx="5.5" cy="17" r="3" />
            <circle cx="18.5" cy="17" r="3" />
            <path d="M5.5 17H11l3-5.5h3.5" />
            <path d="M8.5 11.5h5" />
            <path d="M16 7.5h2l1.5 9.5" />
          </svg>
        );
      case 'mobil':
        return (
          <svg {...monoCommon}>
            <path d="M3.5 15.5v-2.2c0-.8.5-1.5 1.3-1.8L6.5 8c.4-.9 1.3-1.5 2.3-1.5h6.4c1 0 1.9.6 2.3 1.5l1.7 3.5c.8.3 1.3 1 1.3 1.8v2.2" />
            <path d="M3.5 15.5h17" />
            <circle cx="7.2" cy="16.2" r="2.2" />
            <circle cx="16.8" cy="16.2" r="2.2" />
          </svg>
        );
      case 'kurir':
        return (
          <svg {...monoCommon}>
            <path d="M12 3 20 7.2v9.6L12 21l-8-4.2V7.2L12 3Z" />
            <path d="M4 7.2 12 11.4l8-4.2" />
            <path d="M12 11.4V21" />
          </svg>
        );
      case 'food':
        return (
          <svg {...monoCommon}>
            <path d="M3.5 17.5h17" />
            <path d="M5.5 17.5a6.5 6.5 0 0 1 13 0" />
            <path d="M8 19.8h8" />
            <circle cx="12" cy="8.2" r="1.4" />
          </svg>
        );
      case 'desain':
        return (
          <svg {...monoCommon}>
            <rect x="3.5" y="4" width="17" height="16" rx="3" />
            <path d="M12 7.5 15.2 13l-2.1 4h-2.2l-2.1-4L12 7.5Z" />
            <path d="M12 7.5v4" />
          </svg>
        );
    }
  }

  const svgProps = {
    width: size,
    height: size,
    viewBox: '0 0 32 32',
    fill: 'none',
    className: `shrink-0 ${className}`.trim(),
    'aria-hidden': true as const,
  };

  switch (service) {
    case 'motor':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={`${uid}-m-body`} x1="6" y1="8" x2="26" y2="23" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="52%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id={`${uid}-m-red`} x1="10" y1="9" x2="25" y2="17" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF4B57" />
              <stop offset="55%" stopColor="#E51E2B" />
              <stop offset="100%" stopColor="#991B1B" />
            </linearGradient>
            <linearGradient id={`${uid}-m-metal`} x1="8" y1="15" x2="24" y2="23" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
            <linearGradient id={`${uid}-m-glass`} x1="19" y1="6" x2="24" y2="12" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#1E3A5F" />
            </linearGradient>
          </defs>
          {/* Ground shadow */}
          <ellipse cx="16" cy="26.8" rx="11.5" ry="1.8" fill="#0F172A" fillOpacity="0.28" />
          {/* Rear & front luxury alloy wheels */}
          <circle cx="7.4" cy="21.4" r="4.3" fill="#0F172A" stroke="#64748B" strokeWidth="0.7" />
          <circle cx="7.4" cy="21.4" r="2.35" fill={`url(#${uid}-m-metal)`} />
          <circle cx="7.4" cy="21.4" r="0.95" fill="#E51E2B" />
          <circle cx="24.5" cy="21.4" r="4.3" fill="#0F172A" stroke="#64748B" strokeWidth="0.7" />
          <circle cx="24.5" cy="21.4" r="2.35" fill={`url(#${uid}-m-metal)`} />
          <circle cx="24.5" cy="21.4" r="0.95" fill="#E51E2B" />
          {/* Exhaust & swingarm metallic */}
          <path d="M7.6 21.3L14.8 19.6L17.4 16.2" stroke={`url(#${uid}-m-metal)`} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4.2 19.8L10.6 18.8" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
          {/* Front telescopic fork */}
          <path d="M19.8 11.4L24.4 21.2" stroke={`url(#${uid}-m-metal)`} strokeWidth="2" strokeLinecap="round" />
          {/* Smoked windscreen */}
          <path d="M19.6 8.3L22.5 6.8C23.1 6.5 23.8 7 23.6 7.7L22.7 11.2H19.8L19.6 8.3Z" fill={`url(#${uid}-m-glass)`} stroke="#94A3B8" strokeWidth="0.55" />
          {/* Sculpted obsidian body + tail */}
          <path d="M4.6 14.2L10.8 12.6L17.2 13.1L20.4 17.8L13.2 19.4L6.8 16.5L4.6 14.2Z" fill={`url(#${uid}-m-body)`} stroke="#94A3B8" strokeWidth="0.6" strokeLinejoin="round" />
          {/* Tailored leather seat */}
          <path d="M7.2 13.6C8.8 12.1 11.8 12 13.8 13.3L12.6 14.3H7.4L7.2 13.6Z" fill="#1F2937" stroke="#64748B" strokeWidth="0.45" />
          {/* Signature KamOj crimson sport fairing & cowl */}
          <path d="M13.3 13.2C15.8 11.5 19.8 10.6 22.8 11.4L25.4 14.8C24.2 15.6 21.8 16.2 19.4 16.1L14.5 15.6L13.3 13.2Z" fill={`url(#${uid}-m-red)`} stroke="#FCA5A5" strokeWidth="0.45" strokeLinejoin="round" />
          {/* Handlebar */}
          <path d="M18.2 9.4H20.6" stroke="#E2E8F0" strokeWidth="1.5" strokeLinecap="round" />
          {/* Warm LED headlamp & crimson tail lamp */}
          <ellipse cx="24.9" cy="14" rx="1.15" ry="0.85" fill="#FEF08A" />
          <circle cx="5.2" cy="14.2" r="0.85" fill="#FF4B57" />
        </svg>
      );

    case 'mobil':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={`${uid}-c-body`} x1="4" y1="11" x2="28" y2="23" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="45%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id={`${uid}-c-glass`} x1="9" y1="9" x2="21" y2="15" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#1E3A5F" />
            </linearGradient>
            <linearGradient id={`${uid}-c-red`} x1="3" y1="16" x2="29" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF4B57" />
              <stop offset="55%" stopColor="#E51E2B" />
              <stop offset="100%" stopColor="#991B1B" />
            </linearGradient>
            <linearGradient id={`${uid}-c-rim`} x1="6" y1="18" x2="12" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
          </defs>
          {/* Ground shadow */}
          <ellipse cx="16" cy="25.6" rx="13" ry="1.8" fill="#0F172A" fillOpacity="0.3" />
          {/* Executive Sedan Body Silhouette */}
          <path
            d="M3.2 19.6V17.1C3.2 15.8 4 14.8 5.2 14.4L8.6 10.6C9.6 9.5 11 8.9 12.6 8.9H18.4C20.2 8.9 21.8 9.7 22.9 11.1L25.3 14.1L27.9 14.9C28.8 15.2 29.3 16 29.3 16.9V19.6C29.3 20.5 28.6 21.2 27.7 21.2H4.8C3.9 21.2 3.2 20.5 3.2 19.6Z"
            fill={`url(#${uid}-c-body)`}
            stroke="#94A3B8"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />
          {/* Panoramic sapphire-smoked cabin glass */}
          <path
            d="M9.6 14.1L11.3 11.2C11.8 10.4 12.6 10 13.5 10H18.1C19.2 10 20.2 10.6 20.9 11.5L23 14.1H9.6Z"
            fill={`url(#${uid}-c-glass)`}
            stroke="#CBD5E1"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />
          {/* Center B-pillar */}
          <line x1="16.2" y1="10" x2="16" y2="14.1" stroke="#0F172A" strokeWidth="1.25" />
          {/* Metallic beltline highlight */}
          <path d="M5.6 15.5H26.4" stroke="#CBD5E1" strokeOpacity="0.65" strokeWidth="0.7" strokeLinecap="round" />
          {/* Signature KamOj Red lower aero trim */}
          <path d="M4.2 19.7H28.3" stroke={`url(#${uid}-c-red)`} strokeWidth="1.8" strokeLinecap="round" />
          {/* LED Headlight & Crimson Taillight */}
          <path d="M27.3 15.7L29 16.2V17.4L27.1 17.1Z" fill="#FEF08A" />
          <path d="M3.4 15.6L5 15.9V17.3L3.4 17.1Z" fill="#FF4B57" />
          {/* Front & Rear Luxury Alloy Wheels */}
          <circle cx="9" cy="21.1" r="3.45" fill="#0F172A" stroke="#64748B" strokeWidth="0.6" />
          <circle cx="9" cy="21.1" r="1.9" fill={`url(#${uid}-c-rim)`} />
          <circle cx="9" cy="21.1" r="0.75" fill="#E51E2B" />
          <circle cx="23.2" cy="21.1" r="3.45" fill="#0F172A" stroke="#64748B" strokeWidth="0.6" />
          <circle cx="23.2" cy="21.1" r="1.9" fill={`url(#${uid}-c-rim)`} />
          <circle cx="23.2" cy="21.1" r="0.75" fill="#E51E2B" />
        </svg>
      );

    case 'kurir':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={`${uid}-k-top`} x1="6" y1="5" x2="26" y2="15" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE8CE" />
              <stop offset="100%" stopColor="#ECC191" />
            </linearGradient>
            <linearGradient id={`${uid}-k-left`} x1="5" y1="10" x2="16" y2="27" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#DDA265" />
              <stop offset="100%" stopColor="#BD7B3C" />
            </linearGradient>
            <linearGradient id={`${uid}-k-right`} x1="16" y1="10" x2="27" y2="27" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#B67438" />
              <stop offset="100%" stopColor="#854E1E" />
            </linearGradient>
            <linearGradient id={`${uid}-k-red`} x1="10" y1="7" x2="22" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF4B57" />
              <stop offset="55%" stopColor="#E51E2B" />
              <stop offset="100%" stopColor="#991B1B" />
            </linearGradient>
          </defs>
          {/* Ground shadow */}
          <ellipse cx="16" cy="27.2" rx="9.5" ry="1.6" fill="#0F172A" fillOpacity="0.25" />
          {/* Top face */}
          <path d="M16 4.8L26.5 10.2L16 15.6L5.5 10.2L16 4.8Z" fill={`url(#${uid}-k-top)`} stroke="#784418" strokeWidth="0.65" strokeLinejoin="round" />
          {/* Left face */}
          <path d="M5.5 10.2L16 15.6V26.6L5.5 21.2V10.2Z" fill={`url(#${uid}-k-left)`} stroke="#784418" strokeWidth="0.65" strokeLinejoin="round" />
          {/* Right face */}
          <path d="M26.5 10.2L16 15.6V26.6L26.5 21.2V10.2Z" fill={`url(#${uid}-k-right)`} stroke="#784418" strokeWidth="0.65" strokeLinejoin="round" />
          {/* Express KamOj Red ribbon strap */}
          <path d="M10.4 7.7L20.9 13.1V17.4L18.4 16.1V14.4L7.9 9L10.4 7.7Z" fill={`url(#${uid}-k-red)`} />
          {/* Crisp shipping label card on left panel */}
          <path d="M7.5 15.4L12.8 18.1V21.7L7.5 19V15.4Z" fill="#F8FAFC" stroke="#64748B" strokeWidth="0.4" />
          <path d="M8.5 17L11.7 18.6M8.5 18.3L10.9 19.5" stroke="#475569" strokeWidth="0.85" strokeLinecap="round" />
        </svg>
      );

    case 'food':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={`${uid}-f-dome`} x1="8" y1="9" x2="24" y2="21" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="48%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
            <linearGradient id={`${uid}-f-red`} x1="4" y1="21" x2="28" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF4B57" />
              <stop offset="50%" stopColor="#E51E2B" />
              <stop offset="100%" stopColor="#991B1B" />
            </linearGradient>
            <linearGradient id={`${uid}-f-gold`} x1="14" y1="6" x2="18" y2="11" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          {/* Ground shadow */}
          <ellipse cx="16" cy="26.8" rx="11.5" ry="1.6" fill="#0F172A" fillOpacity="0.25" />
          {/* Warm aroma curls */}
          <path d="M12.2 7.2C11.7 6 12.6 5.2 12.3 4.2" stroke="#F59E0B" strokeWidth="1.25" strokeLinecap="round" />
          <path d="M19.8 7.2C19.3 6 20.2 5.2 19.9 4.2" stroke="#E51E2B" strokeWidth="1.25" strokeLinecap="round" />
          {/* Champagne-gold cloche finial */}
          <circle cx="16" cy="9.2" r="2.1" fill={`url(#${uid}-f-gold)`} stroke="#78350F" strokeWidth="0.5" />
          {/* Brushed satin-steel culinary cloche dome */}
          <path
            d="M6.3 21.2C6.3 15.2 10.6 10.7 16 10.7C21.4 10.7 25.7 15.2 25.7 21.2H6.3Z"
            fill={`url(#${uid}-f-dome)`}
            stroke="#475569"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />
          {/* Specular sheen arc */}
          <path d="M9.6 18.2C10.4 15.1 12.5 13.3 14.9 12.8" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.9" />
          {/* Signature KamOj Red rimmed porcelain platter */}
          <rect x="4" y="21.1" width="24" height="3.2" rx="1.6" fill={`url(#${uid}-f-red)`} stroke="#7F1D1D" strokeWidth="0.5" />
          <rect x="8.5" y="24.2" width="15" height="1.5" rx="0.75" fill="#CBD5E1" />
        </svg>
      );

    case 'desain':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={`${uid}-d-card`} x1="4" y1="4" x2="27" y2="27" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id={`${uid}-d-gold`} x1="11" y1="7" x2="22" y2="21" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id={`${uid}-d-silver`} x1="11" y1="21" x2="21" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
          </defs>
          {/* Artboard card canvas */}
          <rect
            x="4.5"
            y="4.5"
            width="23"
            height="23"
            rx="6"
            fill={`url(#${uid}-d-card)`}
            stroke="#94A3B8"
            strokeWidth="0.75"
          />
          {/* Subtle vector guide curve & KamOj Red anchor node */}
          <path d="M7.8 21.8C10 15.5 22 16.5 24.2 10.2" stroke="#E51E2B" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8.2" cy="21.4" r="1.35" fill="#FFFFFF" stroke="#E51E2B" strokeWidth="1" />
          <circle cx="23.8" cy="10.6" r="1.35" fill="#FFFFFF" stroke="#E51E2B" strokeWidth="1" />
          {/* Luxury gold fountain pen nib */}
          <path
            d="M16 7.4L21 15.8L18.8 20.6H13.2L11 15.8L16 7.4Z"
            fill={`url(#${uid}-d-gold)`}
            stroke="#78350F"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />
          {/* Pen slit & breather hole */}
          <line x1="16" y1="8.2" x2="16" y2="14.2" stroke="#1E293B" strokeWidth="1.15" strokeLinecap="round" />
          <circle cx="16" cy="14.8" r="1.15" fill="#1E293B" />
          {/* Platinum pen collar */}
          <rect x="12.6" y="20.6" width="6.8" height="2.6" rx="1" fill={`url(#${uid}-d-silver)`} stroke="#475569" strokeWidth="0.45" />
          {/* Crimson accent jewel */}
          <rect x="14.6" y="21.3" width="2.8" height="1.2" rx="0.6" fill="#E51E2B" />
        </svg>
      );
  }
}

export function VehicleIcon({ id, size = 28 }: { id: VehicleId; size?: number }) {
  return <ServiceLineIcon service={id} size={size} strokeWidth={1.85} />;
}

export function DesignServiceIcon({ size = 28 }: { size?: number }) {
  return <ServiceLineIcon service="desain" size={size} strokeWidth={1.85} />;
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

export const KAMOJ_SOCIAL_LINKS = {
  whatsapp: 'https://wa.me/628134595671',
  facebook: 'https://www.facebook.com/profile.php?id=61593517471058',
  instagram: 'https://www.instagram.com/kamojdesainer',
} as const;

export function WhatsAppBrandIcon({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="18" fill="#25D366" />
      <path
        fill="#FFFFFF"
        d="M18.02 8.5c-5.23 0-9.48 4.21-9.48 9.4 0 1.66.44 3.27 1.27 4.7L8.5 27.5l5.04-1.31a9.54 9.54 0 0 0 4.48 1.11h.01c5.23 0 9.47-4.22 9.47-9.4 0-2.51-.99-4.88-2.78-6.65a9.47 9.47 0 0 0-6.7-2.75Zm0 17.2h-.01a7.9 7.9 0 0 1-4.01-1.09l-.29-.17-2.99.78.8-2.9-.19-.3a7.77 7.77 0 0 1-1.2-4.12c0-4.3 3.53-7.8 7.89-7.8 2.11 0 4.09.81 5.58 2.29a7.74 7.74 0 0 1 2.31 5.52c0 4.3-3.54 7.79-7.89 7.79Zm4.33-5.84c-.24-.12-1.4-.69-1.62-.77-.22-.08-.38-.12-.54.12-.16.24-.61.77-.75.93-.14.16-.28.18-.51.06-.24-.12-1-.37-1.91-1.17-.71-.62-1.18-1.39-1.32-1.63-.14-.24-.01-.37.11-.48.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.28-.74-1.75-.19-.46-.39-.4-.54-.41h-.46c-.16 0-.42.06-.64.3-.22.24-.83.81-.83 1.97 0 1.16.85 2.29.97 2.45.12.16 1.67 2.54 4.05 3.56.57.24 1.01.39 1.35.5.57.18 1.08.15 1.49.09.45-.07 1.4-.57 1.6-1.12.2-.55.2-1.02.14-1.12-.06-.1-.22-.16-.46-.28Z"
      />
    </svg>
  );
}

export function FacebookBrandIcon({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="18" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M20.38 28.5v-9.4h3.15l.47-3.66h-3.62v-2.34c0-1.06.3-1.78 1.82-1.78h1.94V8.05c-.34-.05-1.49-.15-2.83-.15-2.8 0-4.72 1.71-4.72 4.85v2.7h-3.17v3.66h3.17v9.39h3.79Z"
      />
    </svg>
  );
}

export function InstagramBrandIcon({ size = 36 }: { size?: number }) {
  const gradId = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <radialGradient id={gradId} cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#FDF497" />
          <stop offset="10%" stopColor="#FDF497" />
          <stop offset="45%" stopColor="#FD5949" />
          <stop offset="60%" stopColor="#D6249F" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect width="36" height="36" rx="18" fill={`url(#${gradId})`} />
      <rect x="9.5" y="9.5" width="17" height="17" rx="5" stroke="#FFFFFF" strokeWidth="2.1" />
      <circle cx="18" cy="18" r="4" stroke="#FFFFFF" strokeWidth="2.1" />
      <circle cx="22.9" cy="13.1" r="1.25" fill="#FFFFFF" />
    </svg>
  );
}

export function SocialLinksRow({
  size = 20,
  gapClass = 'gap-3',
  className = '',
}: {
  size?: number;
  gapClass?: string;
  className?: string;
}) {
  const items = [
    {
      href: KAMOJ_SOCIAL_LINKS.whatsapp,
      label: 'WhatsApp KamOjek',
      title: 'WhatsApp KamOjek',
      icon: <WhatsAppBrandIcon size={size} />,
    },
    {
      href: KAMOJ_SOCIAL_LINKS.facebook,
      label: 'Facebook KamOjek',
      title: 'Facebook KamOjek',
      icon: <FacebookBrandIcon size={size} />,
    },
    {
      href: KAMOJ_SOCIAL_LINKS.instagram,
      label: 'Instagram KamOjek',
      title: 'Instagram KamOjek',
      icon: <InstagramBrandIcon size={size} />,
    },
  ];

  return (
    <div className={`flex items-center justify-center ${gapClass} ${className}`.trim()}>
      {items.map((item) => (
        <a
          key={item.label}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          title={item.title}
          className="w-10 h-10 inline-flex items-center justify-center rounded-full hover:bg-white/10 transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E51E2B]"
        >
          {item.icon}
        </a>
      ))}
    </div>
  );
}
