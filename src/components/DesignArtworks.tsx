import React, { useState } from 'react';
import { Palette } from 'lucide-react';
import { DesignItem } from '../types';

export function StickerSheetArtwork({ pack }: { pack: 'jalanan' | 'ekspresi' }) {
  if (pack === 'jalanan') {
    return (
      <svg
        viewBox="0 0 320 320"
        className="w-full h-full block bg-[#1A1A1A]"
        role="img"
        aria-label="Ilustrasi contoh paket stiker jalanan hitam putih merah"
      >
        <defs>
          <pattern id="grid-j" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="320" height="320" fill="url(#grid-j)" />

        {/* Sticker 1: Speed Bolt Circle */}
        <g transform="translate(82 86) rotate(-8)">
          <circle r="48" fill="#FFFFFF" />
          <circle r="41" fill="#141414" />
          <path d="M6 -28L-18 4H0L-7 28L19 -4H1L6 -28Z" fill="#E51E2B" />
        </g>

        {/* Sticker 2: Geometric Helmet */}
        <g transform="translate(224 88) rotate(7)">
          <path
            d="M-50 22C-52 -24 -22 -48 16 -46C42 -44 54 -22 50 4L44 26C38 38 14 42 -18 40C-38 38 -49 32 -50 22Z"
            fill="#FFFFFF"
          />
          <path
            d="M-40 16C-42 -19 -18 -38 14 -36C34 -35 43 -18 40 2L35 20C28 29 10 32 -16 30C-32 29 -39 24 -40 16Z"
            fill="#E51E2B"
          />
          <path d="M2 -16L36 -10L34 10L-4 8Z" fill="#141414" />
          <path d="M-28 -18L-8 -28" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
        </g>

        {/* Sticker 3: Compass Pin */}
        <g transform="translate(84 226) rotate(9)">
          <path
            d="M0 -52C26 -52 46 -32 46 -6C46 22 14 44 0 54C-14 44 -46 22 -46 -6C-46 -32 -26 -52 0 -52Z"
            fill="#FFFFFF"
          />
          <path
            d="M0 -42C20 -42 36 -26 36 -6C36 16 12 34 0 42C-12 34 -36 16 -36 -6C-36 -26 -20 -42 0 -42Z"
            fill="#141414"
          />
          <circle cx="0" cy="-8" r="18" fill="#E51E2B" />
          <circle cx="0" cy="-8" r="7" fill="#FFFFFF" />
        </g>

        {/* Sticker 4: Checker Badge */}
        <g transform="translate(226 222) rotate(-7)">
          <rect x="-54" y="-36" width="108" height="72" rx="18" fill="#FFFFFF" />
          <rect x="-46" y="-28" width="92" height="56" rx="12" fill="#141414" />
          <path d="M-40 -14H40M-40 14H40" stroke="#E51E2B" strokeWidth="5" />
          <rect x="-32" y="-7" width="16" height="14" fill="#FFFFFF" />
          <rect x="0" y="-7" width="16" height="14" fill="#FFFFFF" />
          <rect x="-16" y="-7" width="16" height="14" fill="#E51E2B" />
          <rect x="16" y="-7" width="16" height="14" fill="#E51E2B" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 320"
      className="w-full h-full block bg-[#1A1A1A]"
      role="img"
      aria-label="Ilustrasi contoh paket stiker simbol studio hitam putih merah"
    >
      <defs>
        <pattern id="grid-e" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="320" height="320" fill="url(#grid-e)" />

      {/* Sticker 1: Pen Nib */}
      <g transform="translate(86 86) rotate(-14)">
        <path
          d="M0 -50L40 -6L22 46H-22L-40 -6Z"
          fill="#FFFFFF"
        />
        <path
          d="M0 -38L29 -4L15 36H-15L-29 -4Z"
          fill="#141414"
        />
        <path d="M0 -38V-2" stroke="#E51E2B" strokeWidth="5" strokeLinecap="round" />
        <circle cx="0" cy="4" r="9" fill="#E51E2B" />
      </g>

      {/* Sticker 2: Bold Starburst */}
      <g transform="translate(226 88) rotate(8)">
        <polygon
          points="0,-52 13,-20 48,-24 24,2 44,32 10,24 -4,52 -14,20 -48,22 -24,-4 -42,-34 -10,-22"
          fill="#FFFFFF"
        />
        <polygon
          points="0,-40 10,-15 37,-18 18,2 34,24 8,18 -3,40 -11,15 -37,17 -18,-3 -32,-26 -8,-17"
          fill="#E51E2B"
        />
        <circle r="11" fill="#141414" />
      </g>

      {/* Sticker 3: Geometric Coffee Cup */}
      <g transform="translate(86 226) rotate(6)">
        <path
          d="M-38 -36H38L30 42H-30Z"
          fill="#FFFFFF"
        />
        <path
          d="M-30 -28H30L23 34H-23Z"
          fill="#141414"
        />
        <rect x="-26" y="-8" width="52" height="22" fill="#E51E2B" />
        <rect x="-42" y="-44" width="84" height="12" rx="6" fill="#FFFFFF" />
      </g>

      {/* Sticker 4: Retro Shades */}
      <g transform="translate(224 226) rotate(-6)">
        <rect x="-56" y="-28" width="112" height="56" rx="22" fill="#FFFFFF" />
        <rect x="-46" y="-18" width="38" height="36" rx="10" fill="#141414" />
        <rect x="8" y="-18" width="38" height="36" rx="10" fill="#141414" />
        <rect x="-10" y="-10" width="20" height="8" rx="4" fill="#E51E2B" />
        <path d="M-38 8L-16 -12" stroke="#E51E2B" strokeWidth="5" strokeLinecap="round" />
        <path d="M16 8L38 -12" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
      </g>
    </svg>
  );
}

export function DesignArtworkPreview({
  item,
  className = '',
}: {
  item: DesignItem;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (item.stickerPackId) {
    return (
      <div className={`relative overflow-hidden bg-[#1A1A1A] ${className}`}>
        <StickerSheetArtwork pack={item.stickerPackId} />
      </div>
    );
  }

  if (!item.imageUrl || imgFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#1E1E1E] flex flex-col items-center justify-center text-white/50 gap-2 p-4 text-center ${className}`}
      >
        <Palette className="w-8 h-8 text-[#E51E2B]" />
        <span className="text-xs font-semibold text-white/75">{item.title}</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#1A1A1A] ${className}`}>
      <img
        src={item.imageUrl}
        alt={`Contoh desain: ${item.title}`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
