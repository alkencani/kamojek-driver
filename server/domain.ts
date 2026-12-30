import crypto from 'crypto';
import { OrderStatus, ServiceType, TariffRecord, UserRole } from './types.ts';

// Strictly enforced sequential status transition rules
export const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  baru: ['diterima', 'dibatalkan'],
  diterima: ['menuju_jemput', 'berjalan', 'dibatalkan'],
  menuju_jemput: ['berjalan', 'dibatalkan'],
  berjalan: ['selesai', 'dibatalkan'],
  selesai: [],
  dibatalkan: [],
};

export function canTransitionStatus(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return false;
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

export function canRoleTransitionStatus(
  role: UserRole,
  from: OrderStatus,
  to: OrderStatus,
  serviceType: ServiceType
): { allowed: boolean; reason?: string } {
  if (!canTransitionStatus(from, to)) {
    return {
      allowed: false,
      reason: `Transisi status dari "${from}" ke "${to}" tidak valid.`,
    };
  }

  if (role === 'admin') {
    return { allowed: true };
  }

  if (role === 'customer') {
    if (to === 'dibatalkan' && (from === 'baru' || from === 'diterima')) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'Customer hanya dapat membatalkan pesanan saat status baru atau diterima.',
    };
  }

  // Driver role
  if (serviceType === 'desain' || serviceType === 'jasa' || serviceType === 'ebook') {
    return {
      allowed: false,
      reason: 'Pesanan desain/jasa/ebook hanya dapat diproses oleh admin.',
    };
  }
  if (to === 'dibatalkan' && from !== 'selesai') {
    return { allowed: true };
  }
  if (to === 'menuju_jemput' || to === 'berjalan' || to === 'selesai') {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: 'Peran driver tidak diizinkan melakukan perubahan status ini.',
  };
}

export function sanitizePlainText(input: string): string {
  return input
    // Strip ASCII control characters except standard space
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function generateOrderCode(serviceType: ServiceType): string {
  const prefixMap: Record<ServiceType, string> = {
    motor: 'KMM',
    mobil: 'KMC',
    kurir: 'KMK',
    food: 'KMF',
    desain: 'KMD',
    jasa: 'KMJ',
    ebook: 'KME',
  };
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefixMap[serviceType]}-${rand}`;
}

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function calculateRideFareFromTariff(
  tariff: TariffRecord,
  distanceKm: number,
  extraAmount = 0
): { distanceKm: number; subtotal: number; serviceFee: number; totalBeforeDiscount: number } {
  const safeDistance = Math.max(0.5, Number(distanceKm.toFixed(2)));
  const raw = tariff.base_fare + safeDistance * tariff.per_km_rate + Math.max(0, extraAmount);
  const rounded = Math.round(raw / 100) * 100;
  const subtotal = Math.max(tariff.min_fare, rounded);
  const serviceFee = Math.max(0, Number(tariff.service_fee || 0));
  return {
    distanceKm: safeDistance,
    subtotal,
    serviceFee,
    totalBeforeDiscount: subtotal + serviceFee,
  };
}

export function calculateDiscount(
  baseAmount: number,
  discountPercent: number,
  maxDiscount: number | null
): number {
  if (baseAmount <= 0 || discountPercent <= 0) return 0;
  const raw = Math.round((baseAmount * discountPercent) / 100);
  if (maxDiscount !== null && maxDiscount >= 0) {
    return Math.min(raw, Math.round(maxDiscount), baseAmount);
  }
  return Math.min(raw, baseAmount);
}

export function isValidIndonesiaCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -11.5 &&
    lat <= 6.5 &&
    lng >= 94.5 &&
    lng <= 141.5
  );
}
