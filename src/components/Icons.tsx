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
 * Unified KamOj line-icon set for Motor, Mobil, Kurir, Food, and Desain.
 * All 5 icons share identical viewBox (0 0 24 24), uniform stroke weight,
 * rounded caps/joins, currentColor (white in dark / black in light), and one subtle red accent.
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
  const accentStroke = accent ? '#E51E2B' : 'currentColor';
  const common = {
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
        <svg {...common}>
          <circle cx="5.5" cy="17" r="3" />
          <circle cx="18.5" cy="17" r="3" />
          <path d="M5.5 17H11l3-5.5h3.5" />
          <path d="M8.5 11.5h5" />
          <path d="M16 7.5h2l1.5 9.5" />
          <path d="M17.5 11.5H20" stroke={accentStroke} />
        </svg>
      );
    case 'mobil':
      return (
        <svg {...common}>
          <path d="M3.5 15.5v-2.2c0-.8.5-1.5 1.3-1.8L6.5 8c.4-.9 1.3-1.5 2.3-1.5h6.4c1 0 1.9.6 2.3 1.5l1.7 3.5c.8.3 1.3 1 1.3 1.8v2.2" />
          <path d="M3.5 15.5h17" />
          <path d="M6.8 11.5h10.4" />
          <circle cx="7.2" cy="16.2" r="2.2" fill="none" />
          <circle cx="16.8" cy="16.2" r="2.2" fill="none" />
          <line x1="18.5" y1="13.5" x2="20" y2="13.5" stroke={accentStroke} />
        </svg>
      );
    case 'kurir':
      return (
        <svg {...common}>
          <path d="M12 3 20 7.2v9.6L12 21l-8-4.2V7.2L12 3Z" />
          <path d="M4 7.2 12 11.4l8-4.2" />
          <path d="M12 11.4V21" />
          <path d="M8 5.1 16 9.3" stroke={accentStroke} />
        </svg>
      );
    case 'food':
      return (
        <svg {...common}>
          <path d="M3.5 17.5h17" />
          <path d="M5.5 17.5a6.5 6.5 0 0 1 13 0" />
          <path d="M8 19.8h8" />
          <circle cx="12" cy="8.2" r="1.4" stroke={accentStroke} />
          <path d="M9 14a3.4 3.4 0 0 1 3-2.4" stroke={accentStroke} />
        </svg>
      );
    case 'desain':
      return (
        <svg {...common}>
          <rect x="3.5" y="4" width="17" height="16" rx="3" />
          <path d="M12 7.5 15.2 13l-2.1 4h-2.2l-2.1-4L12 7.5Z" />
          <path d="M12 7.5v4" />
          <circle cx="12" cy="12.2" r="1" fill={accentStroke} stroke={accentStroke} />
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
