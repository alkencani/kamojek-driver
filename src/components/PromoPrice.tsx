import React from 'react';
import { formatRupiah } from '../utils/format';

export interface ResolvedPromoPrice {
  effectivePrice: number;
  originalPrice: number;
  discountPercent: number;
  hasPromo: boolean;
}

export function resolvePromoPricing(item: {
  price: number;
  originalPrice?: number;
  promoPrice?: number;
}): ResolvedPromoPrice {
  const promo =
    typeof item.promoPrice === 'number' && Number.isFinite(item.promoPrice) && item.promoPrice >= 0
      ? Math.round(item.promoPrice)
      : Math.round(item.price);
  const original =
    typeof item.originalPrice === 'number' &&
    Number.isFinite(item.originalPrice) &&
    item.originalPrice > promo
      ? Math.round(item.originalPrice)
      : promo;
  const hasPromo = original > promo && promo >= 0;
  const discountPercent = hasPromo ? Math.round(((original - promo) / original) * 100) : 0;
  return { effectivePrice: promo, originalPrice: original, discountPercent, hasPromo };
}

export interface ResolvedRangePromo {
  priceMin: number;
  priceMax: number;
  originalPriceMin: number;
  originalPriceMax: number;
  discountPercent: number;
  hasPromo: boolean;
}

export function resolveRangePromoPricing(pkg: {
  priceMin: number;
  priceMax: number;
  originalPriceMin?: number;
  originalPriceMax?: number;
}): ResolvedRangePromo {
  const min = Math.round(pkg.priceMin);
  const max = Math.round(pkg.priceMax);
  const origMin =
    typeof pkg.originalPriceMin === 'number' && pkg.originalPriceMin > min
      ? Math.round(pkg.originalPriceMin)
      : min;
  const origMax =
    typeof pkg.originalPriceMax === 'number' && pkg.originalPriceMax > max
      ? Math.round(pkg.originalPriceMax)
      : max;
  const hasPromo = origMin > min || origMax > max;
  const discountPercent =
    hasPromo && origMin > 0
      ? Math.max(1, Math.round(((origMin - min) / origMin) * 100))
      : hasPromo && origMax > 0
        ? Math.max(1, Math.round(((origMax - max) / origMax) * 100))
        : 0;
  return {
    priceMin: min,
    priceMax: max,
    originalPriceMin: origMin,
    originalPriceMax: origMax,
    discountPercent,
    hasPromo,
  };
}

export function PromoBadge({
  percent,
  label,
  className = '',
}: {
  percent: number;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#E51E2B] text-white text-[10px] font-extrabold leading-none tracking-tight whitespace-nowrap shrink-0 tabular-nums ${className}`.trim()}
    >
      {label ? label : `-${percent}%`}
    </span>
  );
}

export function PromoPriceBlock({
  price,
  originalPrice,
  promoPrice,
  size = 'md',
  align = 'left',
}: {
  price: number;
  originalPrice?: number;
  promoPrice?: number;
  size?: 'sm' | 'md' | 'lg';
  align?: 'left' | 'right';
}) {
  const resolved = resolvePromoPricing({ price, originalPrice, promoPrice });
  const mainCls =
    size === 'lg'
      ? 'text-xl font-extrabold'
      : size === 'sm'
        ? 'text-sm font-extrabold'
        : 'text-[15px] font-extrabold';
  const origCls = size === 'lg' ? 'text-xs' : 'text-[11px]';

  return (
    <div
      className={`flex flex-col gap-0.5 ${align === 'right' ? 'items-end text-right' : 'items-start text-left'}`}
    >
      {resolved.hasPromo && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`${origCls} text-white/45 line-through tabular-nums`}>
            {formatRupiah(resolved.originalPrice)}
          </span>
          <PromoBadge percent={resolved.discountPercent} />
        </div>
      )}
      <div
        className={`${mainCls} tabular-nums leading-tight ${
          resolved.hasPromo ? 'text-[#FF6B74]' : 'text-white'
        }`}
      >
        {formatRupiah(resolved.effectivePrice)}
      </div>
    </div>
  );
}

export function ServicePromoRange({
  priceMin,
  priceMax,
  originalPriceMin,
  originalPriceMax,
}: {
  priceMin: number;
  priceMax: number;
  originalPriceMin?: number;
  originalPriceMax?: number;
}) {
  const r = resolveRangePromoPricing({
    priceMin,
    priceMax,
    originalPriceMin,
    originalPriceMax,
  });

  return (
    <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
      {r.hasPromo && (
        <div className="flex items-center gap-1.5 justify-end">
          <span className="text-[10px] text-white/45 line-through tabular-nums">
            {formatRupiah(r.originalPriceMin)}–{formatRupiah(r.originalPriceMax)}
          </span>
          <PromoBadge percent={r.discountPercent} />
        </div>
      )}
      <div
        className={`text-xs font-extrabold tabular-nums ${
          r.hasPromo ? 'text-[#FF6B74]' : 'text-white'
        }`}
      >
        {formatRupiah(r.priceMin)}
      </div>
      <div className="text-[11px] text-white/55 tabular-nums">s/d {formatRupiah(r.priceMax)}</div>
    </div>
  );
}
