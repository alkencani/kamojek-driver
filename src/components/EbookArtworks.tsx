import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { EbookItem } from '../types';

function EbookSvgCover({ variant }: { variant: 'workflow' | 'ridge' }) {
  if (variant === 'workflow') {
    return (
      <svg
        viewBox="0 0 240 320"
        className="w-full h-full block bg-[#161616]"
        role="img"
        aria-label="Sampul contoh ebook diagram alur kerja hitam putih merah"
      >
        <defs>
          <pattern id="eb-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="240" height="320" fill="url(#eb-grid)" />
        {/* Layered isometric artboards */}
        <polygon points="120,76 196,120 120,164 44,120" fill="#FFFFFF" />
        <polygon points="120,118 196,162 120,206 44,162" fill="#E51E2B" />
        <polygon points="120,160 196,204 120,248 44,204" fill="#2A2A2A" stroke="#FFFFFF" strokeWidth="2" />
        {/* Vertical axis connector */}
        <line x1="120" y1="42" x2="120" y2="276" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.5" />
        <circle cx="120" cy="42" r="6" fill="#E51E2B" />
        <circle cx="120" cy="276" r="5" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 240 320"
      className="w-full h-full block bg-[#141414]"
      role="img"
      aria-label="Sampul contoh ebook puncak gunung minimalis hitam putih merah"
    >
      <rect width="240" height="320" fill="#141414" />
      {/* Sun beacon */}
      <circle cx="120" cy="112" r="52" fill="#E51E2B" />
      {/* Horizon lines */}
      <line x1="0" y1="164" x2="240" y2="164" stroke="#FFFFFF" strokeWidth="2" opacity="0.25" />
      {/* Geometric mountain ridges */}
      <polygon points="0,320 92,134 178,320" fill="#FFFFFF" />
      <polygon points="84,320 162,162 240,320" fill="#262626" />
      <polygon points="120,244 162,162 204,244" fill="#E51E2B" />
      <line x1="92" y1="134" x2="92" y2="320" stroke="#141414" strokeWidth="3" opacity="0.25" />
    </svg>
  );
}

export function EbookCoverPreview({
  ebook,
  className = '',
}: {
  ebook: EbookItem;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (ebook.svgCoverId) {
    return (
      <div className={`relative overflow-hidden bg-[#161616] ${className}`}>
        <EbookSvgCover variant={ebook.svgCoverId} />
      </div>
    );
  }

  if (!ebook.coverUrl || imgFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#1C1C1C] flex flex-col items-center justify-center p-4 text-center gap-2 ${className}`}
      >
        <BookOpen className="w-8 h-8 text-[#E51E2B]" />
        <span className="text-xs font-bold text-white/80 leading-snug">{ebook.title}</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#161616] ${className}`}>
      <img
        src={ebook.coverUrl}
        alt={`Sampul contoh ebook: ${ebook.title}`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
