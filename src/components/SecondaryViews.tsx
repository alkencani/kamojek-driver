import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Bookmark,
  Trash2,
  Bell,
  ShieldCheck,
  PhoneCall,
  Share2,
  Settings,
  Globe,
  Truck,
  CheckCircle2,
  MapPin,
  Power,
  RotateCcw,
  Sliders,
  BellRing,
  Check,
  Volume2,
  VolumeX,
  Vibrate,
  ChevronRight,
  Star,
} from 'lucide-react';
import {
  DEFAULT_INDONESIA_TARIFFS,
  DEFAULT_INTERCITY_ROUTES,
  INDONESIA_REGIONS,
  VEHICLE_OPTIONS,
  getEffectiveTariffTable,
  getRegionById,
} from '../data/indonesia';
import { FOOD_STATUS_STEPS } from '../data/food';
import { DESIGN_STATUS_STEPS } from '../data/design';
import {
  AppNotification,
  DesignOrder,
  FoodOrder,
  Place,
  RegionTariffTable,
  RideOrder,
  SidebarPage,
  UserProfile,
  VehicleId,
  VehicleTariff,
} from '../types';
import { formatDistance, formatPhoneDisplay, formatRupiah, formatShortDate } from '../utils/format';
import { AudioReadinessState, NotificationPermissionState } from '../lib/notifications';
import { KAMOJ_SOCIAL_LINKS, ServiceLineIcon, SocialLinksRow, WhatsAppBrandIcon } from './Icons';

interface SecondaryViewsProps {
  page: SidebarPage;
  user: UserProfile;
  orders: RideOrder[];
  foodOrders: FoodOrder[];
  designOrders: DesignOrder[];
  savedPlaces: Place[];
  notifications: AppNotification[];
  driverOnline: boolean;
  activeRegionId: string;
  activeCityLabel: string;
  tariffOverrides: Record<string, Partial<RegionTariffTable>>;
  onClose: () => void;
  onRemoveSavedPlace: (id: string) => void;
  onPickSavedPlace: (place: Place) => void;
  onMarkNotificationsRead: () => void;
  onMarkSingleNotificationRead: (id: string) => void;
  onDeleteNotification: (id: string) => void;
  onClearAllNotifications: () => void;
  onOpenNotificationOrder: (notification: AppNotification) => void;
  notificationPermission: NotificationPermissionState;
  notificationAudioStatus: AudioReadinessState;
  notificationSoundEnabled: boolean;
  notificationVibrateEnabled: boolean;
  onToggleNotificationSound: () => void;
  onToggleNotificationVibrate: () => void;
  onRequestNotificationPermission: () => void;
  onTestNotification: () => void;
  onUpdateUser: (updates: Partial<UserProfile>) => void;
  onSaveTariffOverride: (regionKey: string, table: RegionTariffTable) => void;
  onResetTariffOverride: (regionKey: string) => void;
  onOpenCityPicker: () => void;
  onResetOnboarding: () => void;
  onToggleDriverOnline: () => void;
  onDriverAcceptOrder: (orderId: string) => void;
  onDriverCompleteOrder: (orderId: string) => void;
  onRateRideOrder?: (order: RideOrder) => void;
  onStartIntercity: (route: { from: string; to: string; distanceKm: number; estPrice: number }) => void;
  onTriggerToast: (msg: string) => void;
}

const STATUS_LABEL: Record<RideOrder['status'], { text: string; className: string }> = {
  mencari: { text: 'Mencari driver', className: 'text-amber-400' },
  menuju_jemput: { text: 'Driver menuju jemput', className: 'text-[#FF6B74]' },
  dalam_perjalanan: { text: 'Dalam perjalanan', className: 'text-[#60A5FA]' },
  selesai: { text: 'Selesai', className: 'text-emerald-400' },
  dibatalkan: { text: 'Dibatalkan', className: 'text-red-400' },
};

export function SecondaryViews({
  page,
  user,
  orders,
  foodOrders,
  designOrders,
  savedPlaces,
  notifications,
  driverOnline,
  activeRegionId,
  activeCityLabel,
  tariffOverrides,
  onClose,
  onRemoveSavedPlace,
  onPickSavedPlace,
  onMarkNotificationsRead,
  onMarkSingleNotificationRead,
  onDeleteNotification,
  onClearAllNotifications,
  onOpenNotificationOrder,
  notificationPermission,
  notificationAudioStatus,
  notificationSoundEnabled,
  notificationVibrateEnabled,
  onToggleNotificationSound,
  onToggleNotificationVibrate,
  onRequestNotificationPermission,
  onTestNotification,
  onUpdateUser,
  onSaveTariffOverride,
  onResetTariffOverride,
  onOpenCityPicker,
  onResetOnboarding,
  onToggleDriverOnline,
  onDriverAcceptOrder,
  onDriverCompleteOrder,
  onRateRideOrder,
  onStartIntercity,
  onTriggerToast,
}: SecondaryViewsProps) {
  const [editName, setEditName] = useState(user.name);
  const [editEmail, setEditEmail] = useState(user.email);
  const [supportMsg, setSupportMsg] = useState('');
  const [cargoNote, setCargoNote] = useState('');

  // Editable regional tariff state
  const [editingRegionKey, setEditingRegionKey] = useState<string>(
    activeRegionId === 'default' || getRegionById(activeRegionId) ? activeRegionId : 'default'
  );
  const [draftTariffs, setDraftTariffs] = useState<RegionTariffTable>(() =>
    getEffectiveTariffTable(editingRegionKey, tariffOverrides)
  );

  useEffect(() => {
    setEditName(user.name);
    setEditEmail(user.email);
  }, [user.name, user.email]);

  useEffect(() => {
    setDraftTariffs(getEffectiveTariffTable(editingRegionKey, tariffOverrides));
  }, [editingRegionKey, tariffOverrides]);

  const titles: Record<SidebarPage, string> = {
    riwayat: 'Riwayat permintaan',
    alamat: 'Alamat saya',
    notifikasi: 'Notifikasi',
    keselamatan: 'Keselamatan',
    tarif: 'Tarif & wilayah',
    pengaturan: 'Pengaturan',
    dukungan: 'Dukungan KamOjek',
    antarkota: `Antarkota · ${activeCityLabel}`,
    kargo: 'Layanan Kargo',
    driver: 'Mode pengemudi',
  };

  const activeRegion = getRegionById(activeRegionId);
  const intercityRoutes = activeRegion?.intercityRoutes || DEFAULT_INTERCITY_ROUTES;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({ name: editName.trim() || user.name, email: editEmail.trim() });
    onTriggerToast('Profil berhasil disimpan');
  };

  const handleShareLocation = () => {
    const shareText = `Saya sedang menggunakan KamOjek di ${activeCityLabel}. Pantau perjalanan saya.`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    onTriggerToast('Tautan lokasi darurat disalin');
  };

  const updateTariffField = (
    vehicleId: VehicleId,
    field: keyof VehicleTariff,
    raw: string
  ) => {
    const num = Math.max(0, parseInt(raw.replace(/\D/g, ''), 10) || 0);
    setDraftTariffs((prev) => ({
      ...prev,
      [vehicleId]: {
        ...prev[vehicleId],
        [field]: num,
      },
    }));
  };

  const pendingOrActiveOrders = orders.filter(
    (o) => o.status === 'mencari' || o.status === 'menuju_jemput' || o.status === 'dalam_perjalanan'
  );

  const hasCustomOverride = Boolean(tariffOverrides[editingRegionKey]);

  return (
    <div className="fixed inset-0 z-[950] bg-[#141414] lg:bg-black/60 lg:backdrop-blur-sm flex justify-center lg:items-center lg:p-6 animate-fade-in">
      <div className="w-full max-w-[520px] h-full lg:h-auto lg:max-h-[88vh] bg-[#1A1A1A] lg:rounded-3xl lg:border lg:border-white/10 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 pt-4 pb-3 border-b border-white/[0.06] shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Kembali"
            className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-xl font-extrabold text-white tracking-tight flex-1 truncate">
            {titles[page]}
          </h2>
          {page === 'notifikasi' && notifications.length > 0 && (
            <div className="flex items-center gap-2.5 shrink-0">
              {notifications.some((n) => !n.read) && (
                <button
                  type="button"
                  onClick={onMarkNotificationsRead}
                  className="text-xs font-bold text-[#FF6B74] hover:underline whitespace-nowrap"
                >
                  Tandai dibaca
                </button>
              )}
              <button
                type="button"
                onClick={onClearAllNotifications}
                aria-label="Hapus semua notifikasi"
                className="text-xs font-semibold text-white/55 hover:text-red-400 whitespace-nowrap"
              >
                Hapus
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* RIWAYAT PERMINTAAN */}
          {page === 'riwayat' && (
            <>
              {orders.length === 0 && foodOrders.length === 0 && designOrders.length === 0 ? (
                <div className="py-16 text-center">
                  <Clock className="w-10 h-10 text-white/25 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-white/75">Belum ada riwayat permintaan</p>
                  <p className="text-xs text-white/45 mt-1">
                    Pesanan motor, mobil, kurir, Food, dan Desain Anda akan tercatat di sini.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {designOrders.map((dOrder) => {
                    const stepLabel =
                      dOrder.status === 'dibatalkan'
                        ? 'Dibatalkan'
                        : DESIGN_STATUS_STEPS.find((s) => s.id === dOrder.status)?.label ||
                          dOrder.status;
                    const colorClass =
                      dOrder.status === 'selesai'
                        ? 'text-emerald-400'
                        : dOrder.status === 'dibatalkan'
                          ? 'text-red-400'
                          : dOrder.status === 'diproses'
                            ? 'text-[#FF6B74]'
                            : 'text-amber-300';
                    return (
                      <article
                        key={dOrder.id}
                        className="rounded-2xl bg-[#242424] p-4 border border-white/12 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-white/80 tabular-nums truncate">
                            <ServiceLineIcon service="desain" size={15} strokeWidth={1.9} />
                            <span className="truncate">
                              {formatShortDate(dOrder.createdAt)} ·{' '}
                              {dOrder.kind === 'jual_ebook'
                                ? 'Jual Ebook'
                                : dOrder.kind === 'jual_video'
                                  ? 'Jual Video'
                                  : dOrder.kind === 'jasa_video'
                                    ? 'Jasa Video'
                                    : dOrder.kind === 'jual_desain'
                                      ? 'Jual Desain'
                                      : 'Jasa Desain'}{' '}
                              · Contoh
                            </span>
                          </span>
                          <span className={`font-bold shrink-0 ${colorClass}`}>{stepLabel}</span>
                        </div>
                        <div className="text-sm font-extrabold text-white truncate">
                          {dOrder.title}
                        </div>
                        <div className="text-xs text-white/80 truncate">
                          {dOrder.id} · {dOrder.customerName}
                          {dOrder.pageCount ? ` · ${dOrder.pageCount} hal` : ''}
                          {dOrder.deadline ? ` · Deadline ${dOrder.deadline}` : ''}
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                          <span className="text-white/75 truncate">
                            {dOrder.paymentStatus === 'paid_simulasi'
                              ? 'QRIS · Lunas (Simulasi)'
                              : dOrder.paymentMethod === 'qris'
                                ? 'QRIS (Simulasi)'
                                : 'Simulasi lokal'}
                          </span>
                          <span className="text-sm font-extrabold text-white tabular-nums">
                            {dOrder.priceLabel}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                  {foodOrders.map((fo) => {
                    const stepLabel =
                      fo.status === 'dibatalkan'
                        ? 'Dibatalkan'
                        : FOOD_STATUS_STEPS.find((s) => s.id === fo.status)?.label || fo.status;
                    const colorClass =
                      fo.status === 'selesai'
                        ? 'text-emerald-400'
                        : fo.status === 'dibatalkan'
                          ? 'text-red-400'
                          : 'text-[#FF6B74]';
                    return (
                      <article
                        key={fo.id}
                        className="rounded-2xl bg-[#242424] p-4 border border-white/12 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-white/80 tabular-nums">
                            <ServiceLineIcon service="food" size={15} strokeWidth={1.9} />
                            <span>
                              {formatShortDate(fo.createdAt)} · Food · {fo.regionName}
                            </span>
                          </span>
                          <span className={`font-bold ${colorClass}`}>{stepLabel}</span>
                        </div>
                        <div className="text-sm font-extrabold text-white truncate">
                          {fo.restaurantName}
                        </div>
                        <div className="text-xs text-white/80 truncate">
                          {fo.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                          <span className="text-white/80 tabular-nums">
                            {formatDistance(fo.distanceKm)} · {fo.paymentMethod.toUpperCase()}
                            {fo.paymentStatus === 'paid_simulasi' ? ' (Lunas Simulasi)' : ''} ·{' '}
                            {fo.driverName}
                          </span>
                          <span className="text-sm font-extrabold text-white tabular-nums">
                            {formatRupiah(fo.total)}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                  {orders.map((order) => {
                    const st = STATUS_LABEL[order.status];
                    const canRate =
                      order.status === 'selesai' &&
                      (order.vehicleId === 'motor' ||
                        order.vehicleId === 'mobil' ||
                        order.vehicleId === 'kurir');
                    return (
                      <article
                        key={order.id}
                        className="rounded-2xl bg-[#242424] p-4 border border-white/12 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-white/80 tabular-nums">
                            <ServiceLineIcon service={order.vehicleId} size={15} strokeWidth={1.9} />
                            <span>
                              {formatShortDate(order.createdAt)} · {order.vehicleName}
                              {order.regionName ? ` · ${order.regionName}` : ''}
                            </span>
                          </span>
                          <span className={`font-bold ${st.className}`}>{st.text}</span>
                        </div>
                        <div className="space-y-1 text-sm">
                          <div className="flex items-center gap-2 text-white/90">
                            <span className="w-2.5 h-2.5 rounded-full border-2 border-[#E51E2B] shrink-0" />
                            <span className="truncate">{order.pickup.name}</span>
                          </div>
                          <div className="flex items-center gap-2 text-white font-semibold">
                            <MapPin className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
                            <span className="truncate">{order.destination.name}</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                          <span className="text-white/80 tabular-nums">
                            {formatDistance(order.distanceKm)} · {order.paymentMethod.toUpperCase()}
                            {order.paymentStatus === 'paid_simulasi' ? ' (Lunas Simulasi)' : ''}
                            {order.driverName ? ` · ${order.driverName}` : ''}
                          </span>
                          <span className="text-sm font-extrabold text-white tabular-nums">
                            {formatRupiah(order.fareOffered)}
                          </span>
                        </div>
                        {order.ratingGiven ? (
                          <div className="rounded-xl bg-[#1C1C1C] border border-white/[0.06] p-3 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-white/70">Rating Anda</span>
                              <div className="flex items-center gap-1 tabular-nums">
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <Star
                                    key={n}
                                    className={`w-3.5 h-3.5 ${
                                      n <= (order.ratingGiven || 0)
                                        ? 'fill-[#F59E0B] text-[#F59E0B]'
                                        : 'text-white/25'
                                    }`}
                                  />
                                ))}
                                <span className="ml-1 font-bold text-white">
                                  {order.ratingGiven}/5
                                </span>
                              </div>
                            </div>
                            {order.ratingTags && order.ratingTags.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {order.ratingTags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="px-2 py-0.5 rounded-full bg-[#E51E2B] text-[10px] font-bold text-white"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                            {order.ratingComment && (
                              <p className="text-white/75 leading-relaxed">
                                &ldquo;{order.ratingComment}&rdquo;
                              </p>
                            )}
                          </div>
                        ) : (
                          canRate &&
                          onRateRideOrder && (
                            <button
                              type="button"
                              onClick={() => onRateRideOrder(order)}
                              className="w-full min-h-[40px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Star className="w-3.5 h-3.5 fill-white text-white" />
                              <span>Beri Rating Driver</span>
                            </button>
                          )
                        )}
                        {order.cancelReason && (
                          <div className="text-xs text-red-300/80">
                            Alasan batal: {order.cancelReason}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ALAMAT SAYA */}
          {page === 'alamat' && (
            <>
              {savedPlaces.length === 0 ? (
                <div className="py-16 text-center">
                  <Bookmark className="w-10 h-10 text-white/25 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-white/75">Belum ada alamat tersimpan</p>
                  <p className="text-xs text-white/45 mt-1">
                    Ketuk ikon bookmark saat mencari tujuan di kota mana pun di Indonesia untuk menyimpannya di sini.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {savedPlaces.map((place) => (
                    <div
                      key={place.id}
                      className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#242424] border border-white/[0.06]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onPickSavedPlace(place);
                          onClose();
                        }}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left"
                      >
                        <div className="w-10 h-10 rounded-full bg-[#303030] flex items-center justify-center shrink-0">
                          <Bookmark className="w-4 h-4 text-[#E51E2B]" fill="currentColor" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{place.name}</div>
                          <div className="text-xs text-white/55 truncate">{place.address}</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label="Hapus alamat"
                        onClick={() => onRemoveSavedPlace(place.id)}
                        className="w-10 h-10 rounded-xl bg-[#2E2E2E] hover:bg-red-500/20 text-white/60 hover:text-red-400 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* NOTIFIKASI */}
          {page === 'notifikasi' && (
            <div className="space-y-3">
              {/* Notification control & permission card */}
              <div className="p-4 rounded-2xl bg-[#242424] border border-white/[0.08] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        notificationPermission === 'granted'
                          ? 'bg-[#16A34A]/20 text-[#22C55E]'
                          : 'bg-[#E51E2B]/15 text-[#FF6B74]'
                      }`}
                    >
                      <BellRing className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-white">
                        {notificationPermission === 'granted'
                          ? 'Notifikasi sistem aktif'
                          : notificationPermission === 'denied'
                            ? 'Izin notifikasi ditolak'
                            : 'Notifikasi order KamOjek'}
                      </div>
                      <p className="text-[11px] text-white/60 leading-snug mt-0.5">
                        {notificationPermission === 'granted'
                          ? 'Order baru & perubahan status tampil di perangkat + banner KamOj (simulasi lokal).'
                          : notificationPermission === 'denied'
                            ? 'Banner in-app tetap aktif. Aktifkan izin di pengaturan browser/HP untuk notifikasi sistem.'
                            : 'Aktifkan agar info order baru & status tampil walau layar sedang berpindah. Daftar disimpan lokal.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {notificationPermission !== 'granted' && (
                    <button
                      type="button"
                      onClick={onRequestNotificationPermission}
                      className="flex-1 min-w-[140px] min-h-[42px] px-3.5 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>Aktifkan notifikasi</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onTestNotification}
                    className="flex-1 min-w-[140px] min-h-[42px] px-3.5 rounded-xl bg-[#2E2E2E] hover:bg-[#3A3A3A] text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-white/10 transition-colors"
                  >
                    <BellRing className="w-3.5 h-3.5 text-[#E51E2B]" />
                    <span>Test notifikasi</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={onToggleNotificationSound}
                    aria-pressed={notificationSoundEnabled}
                    className={`flex-1 min-h-[38px] px-3 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border transition-colors ${
                      notificationSoundEnabled
                        ? 'bg-[#2E1417] border-[#E51E2B]/50 text-white'
                        : 'bg-[#1F1F1F] border-white/10 text-white/55'
                    }`}
                  >
                    {notificationSoundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-[#E51E2B]" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    <span>Suara notifikasi: {notificationSoundEnabled ? 'Aktif' : 'Mati'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleNotificationVibrate}
                    aria-pressed={notificationVibrateEnabled}
                    className={`flex-1 min-h-[38px] px-3 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border transition-colors ${
                      notificationVibrateEnabled
                        ? 'bg-[#2E1417] border-[#E51E2B]/50 text-white'
                        : 'bg-[#1F1F1F] border-white/10 text-white/55'
                    }`}
                  >
                    <Vibrate
                      className={`w-3.5 h-3.5 ${notificationVibrateEnabled ? 'text-[#E51E2B]' : ''}`}
                    />
                    <span>Getar: {notificationVibrateEnabled ? 'Aktif' : 'Mati'}</span>
                  </button>
                </div>

                {notificationSoundEnabled && notificationAudioStatus === 'needs_interaction' && (
                  <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/30 text-[11px] text-white/80 leading-relaxed">
                    Browser membatasi suara otomatis sebelum ada sentuhan. Ketuk{' '}
                    <strong>Aktifkan notifikasi</strong> atau <strong>Test notifikasi</strong> sekali untuk membuka kunci suara ding-dong KamOjek.
                  </div>
                )}
              </div>

              {notifications.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Bell className="w-9 h-9 text-white/25 mx-auto" />
                  <p className="text-sm font-semibold text-white/70">Belum ada notifikasi order</p>
                  <p className="text-xs text-white/45">
                    Ketuk &ldquo;Test notifikasi&rdquo; di atas atau buat pesanan untuk melihat notifikasi contoh.
                  </p>
                </div>
              ) : (
                notifications.map((n) => (
                  <article
                    key={n.id}
                    className={`rounded-2xl border overflow-hidden transition-colors ${
                      n.read
                        ? 'bg-[#222222] border-white/[0.06]'
                        : 'bg-[#2E1417] border-[#E51E2B]/45'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenNotificationOrder(n)}
                      className="w-full p-4 text-left flex items-start gap-3 hover:bg-white/[0.03] transition-colors"
                    >
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          n.read
                            ? 'bg-[#303030] text-white/55'
                            : 'bg-[#E51E2B] text-white kamoj-keep-white'
                        }`}
                      >
                        <Bell className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-bold text-white leading-snug">
                            {n.title}
                          </div>
                          <span className="text-[10px] text-white/45 whitespace-nowrap shrink-0 tabular-nums mt-0.5">
                            {formatShortDate(n.time)}
                          </span>
                        </div>
                        {(n.orderId || n.serviceLabel || n.statusLabel || n.isSample) && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] font-bold">
                            {n.orderId && (
                              <span className="px-1.5 py-0.5 rounded bg-[#181818] text-white/85 border border-white/10 tabular-nums">
                                {n.orderId}
                              </span>
                            )}
                            {n.serviceLabel && (
                              <span className="px-1.5 py-0.5 rounded bg-[#181818] text-[#FF6B74] border border-[#E51E2B]/30">
                                {n.serviceLabel}
                              </span>
                            )}
                            {n.statusLabel && (
                              <span className="px-1.5 py-0.5 rounded bg-[#181818] text-white/75 border border-white/10">
                                {n.statusLabel}
                              </span>
                            )}
                            {n.isSample && (
                              <span className="text-white/50 font-semibold">Simulasi</span>
                            )}
                          </div>
                        )}
                        <p className="text-xs text-white/70 mt-1.5 leading-relaxed">{n.body}</p>
                        {n.orderType && (
                          <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF6B74] mt-2">
                            <span>Buka pesanan</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center justify-end gap-1.5 px-3 py-2 border-t border-white/[0.06] bg-black/15">
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => onMarkSingleNotificationRead(n.id)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-[#2C2C2C] hover:bg-[#383838] text-[11px] font-semibold text-white/85 flex items-center gap-1 transition-colors"
                        >
                          <Check className="w-3 h-3 text-[#22C55E]" />
                          <span>Tandai dibaca</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteNotification(n.id)}
                        aria-label="Hapus notifikasi"
                        className="min-h-[30px] px-2.5 rounded-lg bg-[#2C2C2C] hover:bg-red-500/20 text-[11px] font-semibold text-white/70 hover:text-red-400 flex items-center gap-1 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* KESELAMATAN */}
          {page === 'keselamatan' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-[#242424] border border-white/[0.06] space-y-2">
                <div className="flex items-center gap-2.5 text-white font-bold">
                  <ShieldCheck className="w-5 h-5 text-[#3B82F6]" />
                  <span>Perlindungan perjalanan KamOjek</span>
                </div>
                <p className="text-sm text-white/70 leading-relaxed">
                  Selalu periksa kesesuaian nama driver, jenis kendaraan, dan plat nomor sebelum naik di kota mana pun Anda bepergian. Gunakan fitur bagikan lokasi bila bepergian malam.
                </p>
              </div>

              <button
                type="button"
                onClick={handleShareLocation}
                className="w-full min-h-[54px] rounded-2xl bg-[#2A2A2A] hover:bg-[#343434] px-4 flex items-center gap-3 text-white font-bold text-sm transition-colors"
              >
                <Share2 className="w-5 h-5 text-[#E51E2B]" />
                <span>Bagikan lokasi perjalanan saya</span>
              </button>

              <a
                href="tel:110"
                className="w-full min-h-[54px] rounded-2xl bg-[#4A1C1C] hover:bg-[#5E2424] px-4 flex items-center gap-3 text-[#FCA5A5] font-bold text-sm transition-colors"
              >
                <PhoneCall className="w-5 h-5" />
                <span>Panggilan darurat (110)</span>
              </a>
            </div>
          )}

          {/* TARIF & WILAYAH */}
          {page === 'tarif' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#242424] border border-white/[0.06] space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Sliders className="w-4 h-4 text-[#E51E2B]" />
                  <span>Atur tarif per wilayah / kota</span>
                </div>
                <p className="text-xs text-white/65 leading-relaxed">
                  Pilih wilayah yang ingin diubah tarif dasarnya, tarif per km, dan tarif minimum. Kota yang belum diatur otomatis memakai <strong>Tarif Default Indonesia</strong>.
                </p>

                <div>
                  <label htmlFor="tariff-region-select" className="block text-[11px] text-white/50 mb-1">
                    Wilayah yang diatur
                  </label>
                  <select
                    id="tariff-region-select"
                    value={editingRegionKey}
                    onChange={(e) => setEditingRegionKey(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1A1A] border border-white/15 text-sm font-semibold text-white focus:outline-none focus:border-[#E51E2B]"
                  >
                    <option value="default">Default Indonesia (kota lainnya)</option>
                    {INDONESIA_REGIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} — {r.province}
                      </option>
                    ))}
                  </select>
                </div>

                {hasCustomOverride && (
                  <div className="text-[11px] text-[#FF6B74] font-semibold">
                    Menggunakan pengaturan tarif kustom yang tersimpan di perangkat ini.
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {VEHICLE_OPTIONS.map((v) => {
                  const t = draftTariffs[v.id] || DEFAULT_INDONESIA_TARIFFS[v.id];
                  return (
                    <div
                      key={v.id}
                      className="p-4 rounded-2xl bg-[#242424] border border-white/[0.06] space-y-3"
                    >
                      <div className="text-sm font-extrabold text-white">{v.name}</div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] text-white/50 mb-1">
                            Dasar (Rp)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={t.baseFare}
                            onChange={(e) => updateTariffField(v.id, 'baseFare', e.target.value)}
                            className="w-full px-2.5 py-2 rounded-xl bg-[#1A1A1A] border border-white/10 text-xs font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-white/50 mb-1">
                            Per km (Rp)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={t.perKmRate}
                            onChange={(e) => updateTariffField(v.id, 'perKmRate', e.target.value)}
                            className="w-full px-2.5 py-2 rounded-xl bg-[#1A1A1A] border border-white/10 text-xs font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-white/50 mb-1">
                            Minimum (Rp)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={t.minFare}
                            onChange={(e) => updateTariffField(v.id, 'minFare', e.target.value)}
                            className="w-full px-2.5 py-2 rounded-xl bg-[#1A1A1A] border border-white/10 text-xs font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onResetTariffOverride(editingRegionKey);
                    onTriggerToast('Tarif dikembalikan ke bawaan');
                  }}
                  className="min-h-[48px] rounded-2xl bg-[#2A2A2A] hover:bg-[#363636] text-white/85 font-bold text-sm"
                >
                  Reset bawaan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveTariffOverride(editingRegionKey, draftTariffs);
                    onTriggerToast('Tarif wilayah disimpan');
                  }}
                  className="min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm"
                >
                  Simpan tarif
                </button>
              </div>
            </div>
          )}

          {/* PENGATURAN */}
          {page === 'pengaturan' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-3">
                <div className="px-4 py-3 rounded-2xl bg-[#242424]">
                  <label htmlFor="set-name" className="block text-xs text-white/50 mb-0.5">
                    Nama lengkap
                  </label>
                  <input
                    id="set-name"
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-transparent text-sm font-semibold text-white focus:outline-none"
                  />
                </div>
                <div className="px-4 py-3 rounded-2xl bg-[#242424]">
                  <label htmlFor="set-email" className="block text-xs text-white/50 mb-0.5">
                    Email
                  </label>
                  <input
                    id="set-email"
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full bg-transparent text-sm font-semibold text-white focus:outline-none"
                  />
                </div>
                <div className="px-4 py-3 rounded-2xl bg-[#1E1E1E] border border-white/[0.06]">
                  <div className="text-xs text-white/45 mb-0.5">Nomor WhatsApp terdaftar</div>
                  <div className="text-sm font-semibold text-white/80 tabular-nums">
                    {formatPhoneDisplay(user.phone)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCityPicker();
                  }}
                  className="w-full px-4 py-3 rounded-2xl bg-[#242424] hover:bg-[#2F2F2F] flex items-center justify-between text-left transition-colors"
                >
                  <div>
                    <div className="text-xs text-white/50">Kota / wilayah aktif</div>
                    <div className="text-sm font-bold text-white mt-0.5">{activeCityLabel}</div>
                  </div>
                  <MapPin className="w-4 h-4 text-[#E51E2B]" />
                </button>
              </div>

              <button
                type="submit"
                className="w-full min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm transition-colors"
              >
                Simpan perubahan
              </button>

              {/* Notifikasi Order settings & test button */}
              <div className="p-4 rounded-2xl bg-[#242424] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                    <BellRing className="w-4 h-4 text-[#E51E2B]" />
                    <span>Notifikasi Order</span>
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      notificationPermission === 'granted'
                        ? 'text-[#22C55E]'
                        : notificationPermission === 'denied'
                          ? 'text-red-400'
                          : 'text-amber-300'
                    }`}
                  >
                    {notificationPermission === 'granted'
                      ? 'Aktif'
                      : notificationPermission === 'denied'
                        ? 'Ditolak'
                        : 'In-app'}
                  </span>
                </div>
                <p className="text-xs text-white/60 leading-relaxed">
                  Putar nada ding-dong khas KamOjek (~0,7 dtk), pola getar pendek, dan banner untuk order baru/perubahan status semua layanan (Motor, Mobil, Kurir, Food, Desain, Ebook, Video). Pilihan tersimpan lokal.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onToggleNotificationSound}
                    aria-pressed={notificationSoundEnabled}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-colors ${
                      notificationSoundEnabled
                        ? 'bg-[#2E1417] border-[#E51E2B]/50 text-white'
                        : 'bg-[#1D1D1D] border-white/10 text-white/60'
                    }`}
                  >
                    {notificationSoundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-[#E51E2B]" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    <span>Suara notifikasi: {notificationSoundEnabled ? 'ON' : 'OFF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleNotificationVibrate}
                    aria-pressed={notificationVibrateEnabled}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-colors ${
                      notificationVibrateEnabled
                        ? 'bg-[#2E1417] border-[#E51E2B]/50 text-white'
                        : 'bg-[#1D1D1D] border-white/10 text-white/60'
                    }`}
                  >
                    <Vibrate
                      className={`w-3.5 h-3.5 ${notificationVibrateEnabled ? 'text-[#E51E2B]' : ''}`}
                    />
                    <span>Getar: {notificationVibrateEnabled ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
                {notificationSoundEnabled && notificationAudioStatus === 'needs_interaction' && (
                  <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/30 text-[11px] text-white/80 leading-relaxed">
                    Agar suara order bisa diputar di browser, ketuk{' '}
                    <strong>Aktifkan notifikasi</strong> atau <strong>Test notifikasi</strong> satu kali dulu.
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {notificationPermission !== 'granted' && (
                    <button
                      type="button"
                      onClick={onRequestNotificationPermission}
                      className="flex-1 min-w-[140px] min-h-[44px] px-3 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>Aktifkan notifikasi</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onTestNotification}
                    className="flex-1 min-w-[140px] min-h-[44px] px-3 rounded-xl bg-[#2F2F2F] hover:bg-[#3A3A3A] text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-white/10 transition-colors"
                  >
                    <BellRing className="w-3.5 h-3.5 text-[#E51E2B]" />
                    <span>Test notifikasi</span>
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-white/[0.06] space-y-2.5">
                <button
                  type="button"
                  onClick={onResetOnboarding}
                  className="w-full min-h-[48px] rounded-2xl bg-[#2A2A2A] hover:bg-[#363636] text-white/85 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Ulangi layar onboarding & login</span>
                </button>
                <div className="flex items-center gap-2 text-xs text-white/40 justify-center pt-1">
                  <Settings className="w-3.5 h-3.5" />
                  <span>KamOjek Indonesia · Penyimpanan lokal perangkat</span>
                </div>
              </div>
            </form>
          )}

          {/* DUKUNGAN */}
          {page === 'dukungan' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#242424] text-sm text-white/75 leading-relaxed">
                Ada kendala titik jemput, tarif wilayah, atau pendaftaran mitra di seluruh Indonesia? Kirim pesan langsung ke tim KamOjek.
              </div>
              <textarea
                rows={4}
                value={supportMsg}
                onChange={(e) => setSupportMsg(e.target.value)}
                placeholder="Ceritakan kendala Anda..."
                className="w-full p-4 rounded-2xl bg-[#242424] text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#E51E2B]/60 resize-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!supportMsg.trim()) return;
                  setSupportMsg('');
                  onTriggerToast('Pesan dukungan tercatat (demo lokal)');
                }}
                className="w-full min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm transition-colors"
              >
                Kirim pesan
              </button>
              <a
                href={KAMOJ_SOCIAL_LINKS.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp KamOjek"
                className="w-full min-h-[50px] rounded-2xl bg-[#2A2A2A] hover:bg-[#353535] text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
              >
                <WhatsAppBrandIcon size={22} />
                <span>Hubungi via WhatsApp</span>
              </a>

              {/* Uji Notifikasi Order shortcut inside Dukungan */}
              <div className="p-4 rounded-2xl bg-[#242424] border border-white/[0.08] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                    <BellRing className="w-4 h-4 text-[#E51E2B]" />
                    <span>Uji Suara &amp; Getar Notifikasi (Simulasi)</span>
                  </div>
                  <span className="text-[10px] font-bold text-white/55">
                    {notificationPermission === 'granted' ? 'Sistem aktif' : 'In-app'}
                  </span>
                </div>
                <p className="text-[11px] text-white/60 leading-relaxed">
                  Ketuk <strong>Test notifikasi</strong> untuk langsung mendengar nada pendek KamOjek (~0,7 dtk), pola getar, dan melihat banner order contoh.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onToggleNotificationSound}
                    aria-pressed={notificationSoundEnabled}
                    className={`min-h-[38px] px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border transition-colors ${
                      notificationSoundEnabled
                        ? 'bg-[#2E1417] border-[#E51E2B]/50 text-white'
                        : 'bg-[#1D1D1D] border-white/10 text-white/60'
                    }`}
                  >
                    {notificationSoundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-[#E51E2B]" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    <span>Suara: {notificationSoundEnabled ? 'ON' : 'OFF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleNotificationVibrate}
                    aria-pressed={notificationVibrateEnabled}
                    className={`min-h-[38px] px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border transition-colors ${
                      notificationVibrateEnabled
                        ? 'bg-[#2E1417] border-[#E51E2B]/50 text-white'
                        : 'bg-[#1D1D1D] border-white/10 text-white/60'
                    }`}
                  >
                    <Vibrate
                      className={`w-3.5 h-3.5 ${notificationVibrateEnabled ? 'text-[#E51E2B]' : ''}`}
                    />
                    <span>Getar: {notificationVibrateEnabled ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
                {notificationSoundEnabled && notificationAudioStatus === 'needs_interaction' && (
                  <p className="text-[11px] text-white/80 leading-relaxed">
                    Browser belum mengizinkan suara otomatis — ketuk tombol <strong>Aktifkan notifikasi</strong> atau <strong>Test notifikasi</strong> di bawah sekali dulu.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {notificationPermission !== 'granted' && (
                    <button
                      type="button"
                      onClick={onRequestNotificationPermission}
                      className="flex-1 min-w-[130px] min-h-[40px] px-3 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>Aktifkan notifikasi</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onTestNotification}
                    className="flex-1 min-w-[130px] min-h-[40px] px-3 rounded-xl bg-[#2E2E2E] hover:bg-[#3A3A3A] text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-white/10 transition-colors"
                  >
                    <BellRing className="w-3.5 h-3.5 text-[#E51E2B]" />
                    <span>Test notifikasi</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] space-y-1.5 text-center">
                <p className="text-xs font-semibold text-white/55">Sosial media resmi KamOjek</p>
                <SocialLinksRow size={20} gapClass="gap-3" />
              </div>
            </div>
          )}

          {/* ANTARKOTA */}
          {page === 'antarkota' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-sm text-white/75">
                <Globe className="w-4 h-4 text-[#E51E2B] shrink-0" />
                <span>
                  {activeRegion
                    ? `Rute populer di sekitar ${activeRegion.name}`
                    : 'Rute antarkota populer di Indonesia'}
                </span>
              </div>
              {intercityRoutes.map((r) => (
                <button
                  key={`${r.from}-${r.to}`}
                  type="button"
                  onClick={() => {
                    onStartIntercity(r);
                    onClose();
                  }}
                  className="w-full p-4 rounded-2xl bg-[#242424] hover:bg-[#2F2F2F] border border-white/[0.06] flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div>
                    <div className="text-sm font-bold text-white">
                      {r.from} → {r.to}
                    </div>
                    <div className="text-xs text-white/55 mt-0.5 tabular-nums">
                      Estimasi jarak {r.distanceKm} km
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-white/45">mulai</div>
                    <div className="text-sm font-extrabold text-[#FF6B74] tabular-nums">
                      {formatRupiah(r.estPrice)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* KARGO */}
          {page === 'kargo' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-[#242424] border border-white/[0.06] space-y-2">
                <div className="flex items-center gap-2.5 text-white font-bold">
                  <Truck className="w-5 h-5 text-[#E51E2B]" />
                  <span>Angkut barang besar se-Indonesia</span>
                </div>
                <p className="text-sm text-white/70 leading-relaxed">
                  Cocok untuk pindahan rumah, stok toko, material ringan, atau belanja grosir. Pilih armada pick-up atau mobil box di kota Anda.
                </p>
              </div>
              <textarea
                rows={3}
                value={cargoNote}
                onChange={(e) => setCargoNote(e.target.value)}
                placeholder="Jenis barang & perkiraan berat (mis. 3 galon + kardus)..."
                className="w-full p-4 rounded-2xl bg-[#242424] text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#E51E2B]/60 resize-none"
              />
              <button
                type="button"
                onClick={() => {
                  setCargoNote('');
                  onTriggerToast('Permintaan kargo tersimpan (demo lokal)');
                }}
                className="w-full min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm transition-colors"
              >
                Minta penawaran kargo
              </button>
            </div>
          )}

          {/* MODE PENGEMUDI */}
          {page === 'driver' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#242424] border border-white/[0.08] flex items-center justify-between gap-4">
                <div>
                  <div className="text-base font-extrabold text-white">
                    {driverOnline ? 'Status: Online' : 'Status: Offline'}
                  </div>
                  <div className="text-xs text-white/60 mt-0.5">
                    {driverOnline
                      ? `Siap menerima order di ${activeCityLabel}`
                      : 'Aktifkan untuk melihat & mengambil order masuk'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleDriverOnline}
                  className={`min-h-[46px] px-4 rounded-2xl font-extrabold text-sm flex items-center gap-2 shrink-0 transition-colors ${
                    driverOnline
                      ? 'bg-[#E51E2B] text-white'
                      : 'bg-[#363636] text-white hover:bg-[#444444]'
                  }`}
                >
                  <Power className="w-4 h-4" />
                  <span>{driverOnline ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              {!driverOnline ? (
                <div className="py-12 text-center text-sm text-white/50">
                  Aktifkan status Online di atas untuk mulai mengambil order.
                </div>
              ) : pendingOrActiveOrders.length === 0 ? (
                <div className="py-12 text-center">
                  <CheckCircle2 className="w-10 h-10 text-white/25 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-white/75">Belum ada order aktif</p>
                  <p className="text-xs text-white/45 mt-1">
                    Buat pesanan dari Mode Penumpang lalu kembali ke sini untuk menerimanya.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingOrActiveOrders.map((o) => (
                    <article
                      key={o.id}
                      className="p-4 rounded-2xl bg-[#242424] border border-white/15 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#FF6B74]">
                          {o.vehicleName} · {STATUS_LABEL[o.status].text}
                        </span>
                        <span className="text-lg font-extrabold text-white tabular-nums">
                          {formatRupiah(o.fareOffered)}
                        </span>
                      </div>
                      <div className="text-sm text-white/90 space-y-1">
                        <div>Dari: {o.pickup.name}</div>
                        <div className="font-semibold text-white">Ke: {o.destination.name}</div>
                        <div className="text-xs font-medium text-white/80 tabular-nums">
                          {formatDistance(o.distanceKm)} · Bayar: {o.paymentMethod.toUpperCase()}
                        </div>
                      </div>
                      {o.status === 'mencari' ? (
                        <button
                          type="button"
                          onClick={() => onDriverAcceptOrder(o.id)}
                          className="w-full min-h-[46px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm"
                        >
                          Ambil Order
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onDriverCompleteOrder(o.id)}
                          className="w-full min-h-[46px] rounded-xl bg-white hover:bg-neutral-200 text-[#111111] font-extrabold text-sm"
                        >
                          Selesaikan Order
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
