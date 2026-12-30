import React from 'react';
import {
  Car,
  Clock,
  Globe,
  Bookmark,
  Truck,
  Bell,
  ShieldCheck,
  Shield,
  Settings,
  Sliders,
  MessageSquare,
  ChevronRight,
  Star,
  MessageCircle,
  Instagram,
  Facebook,
  Sun,
  Moon,
} from 'lucide-react';
import { SidebarPage, UserProfile } from '../types';
import { AppTheme } from '../hooks/useTheme';
import { KamOjekLogo, ServiceLineIcon } from './Icons';

interface SidebarDrawerProps {
  open: boolean;
  user: UserProfile;
  unreadCount: number;
  driverOnline: boolean;
  activeCityLabel: string;
  theme: AppTheme;
  onToggleTheme: () => void;
  onClose: () => void;
  onGoHome: () => void;
  onOpenCourier: () => void;
  onOpenFood: () => void;
  onOpenDesign: () => void;
  onOpenAdmin: () => void;
  onOpenCityPicker: () => void;
  onOpenPage: (page: SidebarPage) => void;
}

export function SidebarDrawer({
  open,
  user,
  unreadCount,
  driverOnline,
  activeCityLabel,
  theme,
  onToggleTheme,
  onClose,
  onGoHome,
  onOpenCourier,
  onOpenFood,
  onOpenDesign,
  onOpenAdmin,
  onOpenCityPicker,
  onOpenPage,
}: SidebarDrawerProps) {
  if (!open) return null;

  const initial = (user.name || 'W').charAt(0).toUpperCase();

  const items: {
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
    active?: boolean;
    meta?: string;
  }[] = [
    {
      label: `Kota · ${activeCityLabel}`,
      icon: <Car className="w-5 h-5" />,
      onClick: () => {
        onOpenCityPicker();
        onClose();
      },
      active: true,
    },
    {
      label: 'Riwayat permintaan',
      icon: <Clock className="w-5 h-5" />,
      onClick: () => {
        onOpenPage('riwayat');
        onClose();
      },
    },
    {
      label: 'Kurir',
      icon: <ServiceLineIcon service="kurir" size={20} strokeWidth={1.85} />,
      onClick: () => {
        onOpenCourier();
        onClose();
      },
    },
    {
      label: 'Food',
      icon: <ServiceLineIcon service="food" size={20} strokeWidth={1.85} />,
      onClick: () => {
        onOpenFood();
        onClose();
      },
    },
    {
      label: 'Desain & Ebook',
      icon: <ServiceLineIcon service="desain" size={20} strokeWidth={1.85} />,
      onClick: () => {
        onOpenDesign();
        onClose();
      },
    },
    {
      label: 'Antarkota',
      icon: <Globe className="w-5 h-5" />,
      onClick: () => {
        onOpenPage('antarkota');
        onClose();
      },
    },
    {
      label: 'Alamat saya',
      icon: <Bookmark className="w-5 h-5" />,
      onClick: () => {
        onOpenPage('alamat');
        onClose();
      },
    },
    {
      label: 'Kargo',
      icon: <Truck className="w-5 h-5" />,
      onClick: () => {
        onOpenPage('kargo');
        onClose();
      },
    },
    {
      label: 'Notifikasi',
      icon: <Bell className="w-5 h-5" />,
      meta: unreadCount > 0 ? String(unreadCount) : undefined,
      onClick: () => {
        onOpenPage('notifikasi');
        onClose();
      },
    },
    {
      label: 'Keselamatan',
      icon: <ShieldCheck className="w-5 h-5" />,
      onClick: () => {
        onOpenPage('keselamatan');
        onClose();
      },
    },
    {
      label: 'Tarif & wilayah',
      icon: <Sliders className="w-5 h-5" />,
      onClick: () => {
        onOpenPage('tarif');
        onClose();
      },
    },
    {
      label: 'Pengaturan',
      icon: <Settings className="w-5 h-5" />,
      onClick: () => {
        onOpenPage('pengaturan');
        onClose();
      },
    },
    {
      label: 'Dukungan',
      icon: <MessageSquare className="w-5 h-5" />,
      onClick: () => {
        onOpenPage('dukungan');
        onClose();
      },
    },
    {
      label: 'Admin',
      icon: <Shield className="w-5 h-5 text-[#E51E2B]" />,
      meta: 'Simulasi',
      onClick: () => {
        onOpenAdmin();
        onClose();
      },
    },
  ];

  return (
    <div className="fixed inset-0 z-[1000] flex animate-fade-in">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className="relative w-[min(320px,84vw)] h-full bg-[#1C1C1C] text-white flex flex-col justify-between shadow-[12px_0_48px_rgba(0,0,0,0.65)] animate-slide-in-left overflow-y-auto"
        aria-label="Menu navigasi KamOjek"
      >
        <div>
          {/* User Header */}
          <button
            type="button"
            onClick={() => {
              onOpenPage('pengaturan');
              onClose();
            }}
            className="w-full flex items-center gap-3.5 px-5 pt-6 pb-5 hover:bg-white/[0.04] transition-colors text-left"
          >
            <div className="relative w-12 h-12 rounded-full bg-[#3A2835] border-2 border-[#E879F9]/60 flex items-center justify-center text-lg font-bold text-white shrink-0">
              {initial}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[17px] font-bold text-white truncate">
                {user.name || 'Pengguna KamOjek'}
              </div>
              <div className="flex items-center gap-1 mt-0.5 text-xs text-white/75 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                <span className="ml-1">
                  {user.rating.toFixed(2)} ({user.tripCount})
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-white/50 shrink-0" />
          </button>

          {/* Menu list */}
          <nav className="py-1">
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={`w-full flex items-center gap-4 px-5 min-h-[48px] text-[15px] font-medium transition-colors text-left ${
                  item.active
                    ? 'bg-[#2C2C2C] text-white'
                    : 'text-white/90 hover:bg-white/[0.05]'
                }`}
              >
                <span className="text-white/55 shrink-0">{item.icon}</span>
                <span className="flex-1 truncate">{item.label}</span>
                {item.meta && (
                  <span className="text-xs font-bold text-[#E51E2B] tabular-nums">
                    {item.meta}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {/* Theme Toggle Row */}
          <div className="px-4 py-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[#242424] hover:bg-[#2E2E2E] border border-white/10 flex items-center justify-between gap-3 transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 text-sm font-bold text-white">
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-[#E51E2B]" />
                ) : (
                  <Sun className="w-4 h-4 text-[#E51E2B]" />
                )}
                <span>Tema: {theme === 'dark' ? 'Gelap' : 'Terang'}</span>
              </span>
              <span
                className={`relative w-11 h-6 rounded-full transition-colors flex items-center px-0.5 ${
                  theme === 'light' ? 'bg-[#E51E2B]' : 'bg-[#3A3A3A]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    theme === 'light' ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Footer CTA: Mode pengemudi */}
        <div className="px-5 pt-4 pb-6 border-t border-white/[0.06] space-y-4">
          <div className="flex justify-center">
            <KamOjekLogo size="sm" showTagline />
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenPage('driver');
              onClose();
            }}
            className="w-full min-h-[54px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-[16px] shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors active:scale-[0.99]"
          >
            {driverOnline ? 'Mode pengemudi (Online)' : 'Mode pengemudi'}
          </button>

          <div className="flex items-center justify-center gap-7 text-white/75">
            <a
              href="https://wa.me/6281234567890"
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp KamOjek"
              className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center transition-colors"
            >
              <MessageCircle className="w-5 h-5" />
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook KamOjek"
              className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center transition-colors"
            >
              <Facebook className="w-5 h-5" />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram KamOjek"
              className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center transition-colors"
            >
              <Instagram className="w-5 h-5" />
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
}
