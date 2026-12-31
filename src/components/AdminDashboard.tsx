import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  Film,
  Clapperboard,
  SlidersHorizontal,
  Tag,
  LogOut,
  Menu,
  X,
  Plus,
  Pencil,
  Trash2,
  Search,
  Info,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Lock,
  UserPlus,
  RefreshCw,
  CheckCircle2,
  Sun,
  Moon,
  Star,
  Eye,
  EyeOff,
} from 'lucide-react';
import { AppTheme } from '../hooks/useTheme';
import {
  ADMIN_ORDER_STATUS_META,
  ADMIN_SERVICE_LABELS,
  getDriverReviewStats,
} from '../data/admin';
import { DEFAULT_INDONESIA_TARIFFS, VEHICLE_OPTIONS } from '../data/indonesia';
import {
  AdminOrderService,
  AdminPromo,
  AdminSeedOrder,
  AdminSubRole,
  AdminTab,
  AdminTeamMember,
  AdminUnifiedOrderStatus,
  DesignOrder,
  DriverReview,
  FoodOrder,
  RegionTariffTable,
  RideOrder,
  VehicleId,
  VehicleTariff,
  VideoItem,
  VideoServicePackage,
} from '../types';
import { formatRupiah, formatShortDate } from '../utils/format';
import { KamOjekLogo } from './Icons';
import {
  ConfirmDeleteModal,
  PromoFormModal,
  ReviewFormModal,
  VideoItemFormModal,
  VideoServiceFormModal,
} from './AdminModals';
import { AdminDriversSection } from './AdminDriversSection';
import { PromoPriceBlock, ServicePromoRange } from './PromoPrice';
import {
  ApiAdminMember,
  ApiDriverApplicant,
  ApiRealDriver,
  getAuthToken,
  kamojekApi,
  setAuthToken,
} from '../lib/api';

const ADMIN_ROLE_CHOICES: AdminSubRole[] = [
  'Super Admin',
  'Admin Operasional',
  'Admin Keuangan',
  'Admin Support',
];

function mapApiAdminMember(a: ApiAdminMember): AdminTeamMember {
  return {
    id: a.id,
    email: a.email,
    fullName: a.full_name,
    adminRole: a.admin_role,
    isActive: a.is_active,
    isPrimarySuperAdmin: a.is_primary_super_admin,
    createdAt: a.created_at,
  };
}

interface AdminDashboardProps {
  adminLoggedIn: boolean;
  adminName: string;
  theme?: AppTheme;
  onToggleTheme?: () => void;
  onAdminLogin: (name: string) => void;
  onAdminLogout: () => void;

  // Live user orders (read + status update)
  rideOrders: RideOrder[];
  foodOrders: FoodOrder[];
  designOrders: DesignOrder[];
  onUpdateRideOrderStatus: (id: string, status: AdminUnifiedOrderStatus) => void;
  onUpdateFoodOrderStatus: (id: string, status: AdminUnifiedOrderStatus) => void;
  onUpdateDesignOrderStatus: (id: string, status: AdminUnifiedOrderStatus) => void;

  // Admin-managed localStorage collections
  seedOrders: AdminSeedOrder[];
  onUpdateSeedOrderStatus: (id: string, status: AdminUnifiedOrderStatus) => void;

  reviews: DriverReview[];
  onReviewsChange: (next: DriverReview[]) => void;

  videoCatalog: VideoItem[];
  onVideoCatalogChange: (next: VideoItem[]) => void;

  videoServices: VideoServicePackage[];
  onVideoServicesChange: (next: VideoServicePackage[]) => void;

  defaultTariffs: RegionTariffTable;
  foodServiceFee: number;
  fareBidStep: number;
  onSaveDefaultTariffs: (
    table: RegionTariffTable,
    foodServiceFee: number,
    fareBidStep: number
  ) => void;
  onResetDefaultTariffs: () => void;

  promos: AdminPromo[];
  onPromosChange: (next: AdminPromo[]) => void;
}

type UnifiedOrderRow = {
  id: string;
  source: 'seed' | 'ride' | 'food' | 'design';
  service: AdminOrderService;
  customerName: string;
  cityOrMeta: string;
  detail: string;
  amountLabel: string;
  numericAmount: number;
  paymentLabel: string;
  status: AdminUnifiedOrderStatus;
  createdAt: string;
  driverName?: string;
  notes?: string;
};

const ADMIN_TABS: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
  { id: 'ringkasan', label: 'Ringkasan', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'order', label: 'Order', icon: <ClipboardList className="w-4 h-4" /> },
  { id: 'driver', label: 'Driver', icon: <Users className="w-4 h-4" /> },
  { id: 'rating', label: 'Rating & Ulasan', icon: <Star className="w-4 h-4" /> },
  { id: 'video', label: 'Produk Video', icon: <Film className="w-4 h-4" /> },
  { id: 'jasa_video', label: 'Jasa Video', icon: <Clapperboard className="w-4 h-4" /> },
  { id: 'tarif', label: 'Harga/Tarif', icon: <SlidersHorizontal className="w-4 h-4" /> },
  { id: 'promo', label: 'Promo', icon: <Tag className="w-4 h-4" /> },
  { id: 'tim_admin', label: 'Tim Admin', icon: <ShieldCheck className="w-4 h-4" /> },
];

function mapRideStatus(status: RideOrder['status']): AdminUnifiedOrderStatus {
  if (status === 'selesai') return 'selesai';
  if (status === 'dibatalkan') return 'dibatalkan';
  if (status === 'mencari') return 'baru';
  return 'diproses';
}

function mapFoodStatus(status: FoodOrder['status']): AdminUnifiedOrderStatus {
  if (status === 'selesai') return 'selesai';
  if (status === 'dibatalkan') return 'dibatalkan';
  if (status === 'diterima') return 'baru';
  return 'diproses';
}

function mapDesignStatus(status: DesignOrder['status']): AdminUnifiedOrderStatus {
  if (status === 'selesai') return 'selesai';
  if (status === 'dibatalkan') return 'dibatalkan';
  if (status === 'menunggu_konfirmasi') return 'baru';
  return 'diproses';
}

export function AdminDashboard({
  adminLoggedIn,
  adminName,
  onAdminLogin,
  onAdminLogout,
  rideOrders,
  foodOrders,
  designOrders,
  onUpdateRideOrderStatus,
  onUpdateFoodOrderStatus,
  onUpdateDesignOrderStatus,
  seedOrders,
  onUpdateSeedOrderStatus,
  reviews,
  onReviewsChange,
  videoCatalog,
  onVideoCatalogChange,
  videoServices,
  onVideoServicesChange,
  defaultTariffs,
  foodServiceFee,
  fareBidStep,
  onSaveDefaultTariffs,
  onResetDefaultTariffs,
  promos,
  onPromosChange,
  theme = 'dark',
  onToggleTheme,
}: AdminDashboardProps) {
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggedInAdminEmail, setLoggedInAdminEmail] = useState<string>('');

  const [tab, setTab] = useState<AdminTab>('ringkasan');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Order filters & detail modal
  const [orderSearch, setOrderSearch] = useState('');
  const [orderServiceFilter, setOrderServiceFilter] = useState<'semua' | AdminOrderService>('semua');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'semua' | AdminUnifiedOrderStatus>('semua');
  const [selectedOrder, setSelectedOrder] = useState<UnifiedOrderRow | null>(null);

  // Real Backend Drivers & Applicants state
  const [realDrivers, setRealDrivers] = useState<ApiRealDriver[]>([]);
  const [driverApplicants, setDriverApplicants] = useState<ApiDriverApplicant[]>([]);
  const [driversLoading, setDriversLoading] = useState(false);
  const [driversLoadError, setDriversLoadError] = useState<string | null>(null);

  // Rating & review moderation state
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewServiceFilter, setReviewServiceFilter] = useState<'semua' | 'motor' | 'mobil' | 'kurir'>('semua');
  const [reviewVisFilter, setReviewVisFilter] = useState<'semua' | 'visible' | 'hidden'>('semua');
  const [editingReview, setEditingReview] = useState<DriverReview | null>(null);
  const [overrideDrafts, setOverrideDrafts] = useState<Record<string, string>>({});

  // Catalog modals (Video, Jasa Video, Promo)
  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [editingVideoService, setEditingVideoService] = useState<VideoServicePackage | null>(null);
  const [videoServiceModalOpen, setVideoServiceModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<AdminPromo | null>(null);
  const [promoModalOpen, setPromoModalOpen] = useState(false);

  // Real Tim Admin state (database-backed)
  const [adminTeam, setAdminTeam] = useState<AdminTeamMember[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamLoadError, setTeamLoadError] = useState<string | null>(null);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [showNewAdminPassword, setShowNewAdminPassword] = useState(false);
  const [newAdminRole, setNewAdminRole] = useState<AdminSubRole>('Admin Operasional');
  const [teamSubmitBusy, setTeamSubmitBusy] = useState(false);
  const [teamFormError, setTeamFormError] = useState<string | null>(null);
  const [teamActionBusyId, setTeamActionBusyId] = useState<string | null>(null);

  // Tariff editor state
  const [draftTariffs, setDraftTariffs] = useState<RegionTariffTable>(defaultTariffs);
  const [draftFoodFee, setDraftFoodFee] = useState(String(foodServiceFee));
  const [draftFareStep, setDraftFareStep] = useState(String(fareBidStep));
  const [fareStepError, setFareStepError] = useState<string | null>(null);

  // Reusable confirm delete dialog
  const [deleteTarget, setDeleteTarget] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  // Unified order list (seed + real local user orders)
  const unifiedOrders = useMemo<UnifiedOrderRow[]>(() => {
    const fromRides: UnifiedOrderRow[] = rideOrders.map((r) => ({
      id: r.id,
      source: 'ride',
      service: r.vehicleId === 'kurir' ? 'kurir' : r.vehicleId === 'mobil' ? 'mobil' : 'motor',
      customerName: 'Pengguna Aplikasi',
      cityOrMeta: `${r.regionName || 'Indonesia'} · Order lokal`,
      detail: `${r.pickup.name} → ${r.destination.name}`,
      amountLabel: formatRupiah(r.fareOffered),
      numericAmount: r.fareOffered,
      paymentLabel: r.paymentMethod.toUpperCase(),
      status: mapRideStatus(r.status),
      createdAt: r.createdAt,
      driverName: r.driverName,
      notes: r.cancelReason,
    }));

    const fromFood: UnifiedOrderRow[] = foodOrders.map((f) => ({
      id: f.id,
      source: 'food',
      service: 'food',
      customerName: 'Pengguna Aplikasi',
      cityOrMeta: `${f.regionName} · Order lokal`,
      detail: `${f.restaurantName} · ${f.items.reduce((s, i) => s + i.quantity, 0)} item`,
      amountLabel: formatRupiah(f.total),
      numericAmount: f.total,
      paymentLabel: f.paymentMethod.toUpperCase(),
      status: mapFoodStatus(f.status),
      createdAt: f.createdAt,
      driverName: f.driverName,
      notes: f.note,
    }));

    const fromDesign: UnifiedOrderRow[] = designOrders.map((d) => ({
      id: d.id,
      source: 'design',
      service: d.kind,
      customerName: d.customerName,
      cityOrMeta: `${d.categoryLabel} · Order lokal`,
      detail: d.title,
      amountLabel: d.priceLabel,
      numericAmount: d.numericPrice || 0,
      paymentLabel: 'SIMULASI',
      status: mapDesignStatus(d.status),
      createdAt: d.createdAt,
      notes: d.notes || (d.deadline ? `Deadline: ${d.deadline}` : ''),
    }));

    const fromSeed: UnifiedOrderRow[] = seedOrders.map((s) => ({
      id: s.id,
      source: 'seed',
      service: s.service,
      customerName: s.customerName,
      cityOrMeta: `${s.city} · Data contoh`,
      detail: s.routeOrItem,
      amountLabel: formatRupiah(s.amount),
      numericAmount: s.amount,
      paymentLabel: s.paymentMethod,
      status: s.status,
      createdAt: s.createdAt,
      driverName: s.driverName,
      notes: s.notes,
    }));

    return [...fromRides, ...fromFood, ...fromDesign, ...fromSeed].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [rideOrders, foodOrders, designOrders, seedOrders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return unifiedOrders.filter((o) => {
      if (orderServiceFilter !== 'semua' && o.service !== orderServiceFilter) return false;
      if (orderStatusFilter !== 'semua' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.detail.toLowerCase().includes(q)
      );
    });
  }, [unifiedOrders, orderSearch, orderServiceFilter, orderStatusFilter]);

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return [...reviews]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((r) => {
        if (reviewServiceFilter !== 'semua' && r.service !== reviewServiceFilter) return false;
        if (reviewVisFilter === 'visible' && r.hidden) return false;
        if (reviewVisFilter === 'hidden' && !r.hidden) return false;
        if (!q) return true;
        return (
          r.driverName.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          r.orderId.toLowerCase().includes(q) ||
          r.comment.toLowerCase().includes(q) ||
          r.tags.some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [reviews, reviewSearch, reviewServiceFilter, reviewVisFilter]);

  const ratingMetrics = useMemo(() => {
    const visibleCount = reviews.filter((r) => !r.hidden).length;
    const hiddenCount = reviews.filter((r) => r.hidden).length;
    const overrideCount = realDrivers.filter(
      (d) => typeof d.rating_override === 'number' && !Number.isNaN(d.rating_override)
    ).length;
    return {
      total: reviews.length,
      visibleCount,
      hiddenCount,
      overrideCount,
    };
  }, [reviews, realDrivers]);

  // Dashboard metrics
  const metrics = useMemo(() => {
    const activeOrders = unifiedOrders.filter(
      (o) => o.status === 'baru' || o.status === 'diproses'
    ).length;
    const onlineDrivers = realDrivers.filter((d) => d.status === 'online').length;
    const simulatedRevenue = unifiedOrders
      .filter((o) => o.status !== 'dibatalkan')
      .reduce((sum, o) => sum + o.numericAmount, 0);
    const activeProducts = videoCatalog.filter((v) => v.active !== false).length;
    const activePromos = promos.filter((p) => p.active).length;

    return {
      totalOrders: unifiedOrders.length,
      activeOrders,
      onlineDrivers,
      simulatedRevenue,
      activeProducts,
      activePromos,
    };
  }, [unifiedOrders, realDrivers, videoCatalog, promos]);

  const loadRealDriversAndApplicants = useCallback(async () => {
    if (!getAuthToken()) return;
    setDriversLoading(true);
    setDriversLoadError(null);
    try {
      const [drvRes, appRes] = await Promise.all([
        kamojekApi.listAdminDriversReal(),
        kamojekApi.listAdminDriverApplicants('all'),
      ]);
      setRealDrivers(drvRes.drivers);
      setDriverApplicants(appRes.applicants);
    } catch (err) {
      setDriversLoadError(
        err instanceof Error ? err.message : 'Gagal memuat data driver & pendaftar dari backend.'
      );
    } finally {
      setDriversLoading(false);
    }
  }, []);

  const loadAdminTeam = useCallback(async () => {
    if (!getAuthToken()) return;
    setTeamLoading(true);
    setTeamLoadError(null);
    try {
      const res = await kamojekApi.listAdminTeam();
      setAdminTeam(res.admins.map(mapApiAdminMember));
    } catch (err) {
      setTeamLoadError(
        err instanceof Error ? err.message : 'Gagal memuat daftar Tim Admin dari server.'
      );
    } finally {
      setTeamLoading(false);
    }
  }, []);

  useEffect(() => {
    if (adminLoggedIn && tab === 'tim_admin') {
      loadAdminTeam();
    }
  }, [adminLoggedIn, tab, loadAdminTeam]);

  useEffect(() => {
    if (
      adminLoggedIn &&
      (tab === 'driver' || tab === 'ringkasan' || tab === 'rating')
    ) {
      loadRealDriversAndApplicants();
    }
  }, [adminLoggedIn, tab, loadRealDriversAndApplicants]);

  const handleChangeOrderStatus = (row: UnifiedOrderRow, nextStatus: AdminUnifiedOrderStatus) => {
    if (row.source === 'seed') {
      onUpdateSeedOrderStatus(row.id, nextStatus);
    } else if (row.source === 'ride') {
      onUpdateRideOrderStatus(row.id, nextStatus);
    } else if (row.source === 'food') {
      onUpdateFoodOrderStatus(row.id, nextStatus);
    } else {
      onUpdateDesignOrderStatus(row.id, nextStatus);
    }
    setSelectedOrder((prev) => (prev && prev.id === row.id ? { ...prev, status: nextStatus } : prev));
    flashNotice(`Status ${row.id} diubah menjadi ${ADMIN_ORDER_STATUS_META[nextStatus].label}.`);
  };

  const handleUpdateTariffField = (
    vid: VehicleId,
    field: keyof VehicleTariff,
    raw: string
  ) => {
    const num = Math.max(0, parseInt(raw.replace(/\D/g, ''), 10) || 0);
    setDraftTariffs((prev) => ({
      ...prev,
      [vid]: { ...prev[vid], [field]: num },
    }));
  };

  const handleBackendAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const trimmedEmail = loginEmail.trim().toLowerCase();
    if (!trimmedEmail || !loginPassword) {
      setLoginError('Masukkan email admin dan kata sandi.');
      return;
    }
    setLoginBusy(true);
    try {
      const res = await kamojekApi.adminLogin(trimmedEmail, loginPassword);
      if (res.user.role !== 'admin') {
        setAuthToken(null);
        setLoginError('Akses ditolak: akun ini tidak memiliki peran admin.');
        return;
      }
      setAuthToken(res.token);
      setLoggedInAdminEmail(res.user.email.toLowerCase());
      setLoginPassword('');
      onAdminLogin(res.user.full_name || res.user.email || 'Admin KamOjek');
    } catch (err) {
      setAuthToken(null);
      setLoginError(
        err instanceof Error ? err.message : 'Login gagal. Periksa email, kata sandi, dan koneksi server.'
      );
    } finally {
      setLoginBusy(false);
    }
  };

  const handleAdminLogoutClick = () => {
    setAuthToken(null);
    setLoggedInAdminEmail('');
    setLoginPassword('');
    setShowLoginPassword(false);
    setLoginError(null);
    setRealDrivers([]);
    setDriverApplicants([]);
    setAdminTeam([]);
    setTab('ringkasan');
    setMobileNavOpen(false);
    setNotice(null);
    onAdminLogout();
  };

  const handleCreateAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamFormError(null);

    const trimmedName = newAdminName.trim();
    const trimmedEmail = newAdminEmail.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setTeamFormError('Nama admin minimal 2 karakter.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setTeamFormError('Masukkan format email admin yang valid.');
      return;
    }
    if (adminTeam.some((m) => m.email.toLowerCase() === trimmedEmail)) {
      setTeamFormError('Email sudah terdaftar di Tim Admin. Gunakan email lain yang unik.');
      return;
    }
    if (newAdminPassword.length < 8) {
      setTeamFormError('Kata sandi admin wajib minimal 8 karakter.');
      return;
    }

    setTeamSubmitBusy(true);
    try {
      const res = await kamojekApi.createAdminMember({
        fullName: trimmedName,
        email: trimmedEmail,
        password: newAdminPassword,
        adminRole: newAdminRole,
      });
      const created = mapApiAdminMember(res.admin);
      setAdminTeam((prev) => [...prev, created]);
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setNewAdminRole('Admin Operasional');
      flashNotice(`Admin baru ${created.fullName} (${created.adminRole}) berhasil ditambahkan.`);
    } catch (err) {
      setTeamFormError(
        err instanceof Error ? err.message : 'Gagal menambahkan admin baru.'
      );
    } finally {
      setTeamSubmitBusy(false);
    }
  };

  const handleUpdateAdminRole = async (member: AdminTeamMember, nextRole: AdminSubRole) => {
    if (member.isPrimarySuperAdmin) {
      flashNotice('Admin utama (alkencanistore@gmail.com) tetap Super Admin.');
      return;
    }
    setTeamActionBusyId(member.id);
    setTeamLoadError(null);
    try {
      const res = await kamojekApi.updateAdminMember(member.id, { adminRole: nextRole });
      const updated = mapApiAdminMember(res.admin);
      setAdminTeam((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      flashNotice(`Peran ${updated.fullName} diperbarui menjadi ${updated.adminRole}.`);
    } catch (err) {
      setTeamLoadError(
        err instanceof Error ? err.message : 'Gagal mengubah peran admin.'
      );
    } finally {
      setTeamActionBusyId(null);
    }
  };

  const handleDeleteAdminMember = async (member: AdminTeamMember) => {
    setTeamActionBusyId(member.id);
    setTeamLoadError(null);
    try {
      await kamojekApi.deleteAdminMember(member.id);
      setAdminTeam((prev) => prev.filter((m) => m.id !== member.id));
      setDeleteTarget(null);
      flashNotice(`Admin ${member.fullName} (${member.email}) dihapus dari database.`);
    } catch (err) {
      setDeleteTarget(null);
      setTeamLoadError(
        err instanceof Error ? err.message : 'Gagal menghapus anggota admin.'
      );
    } finally {
      setTeamActionBusyId(null);
    }
  };

  // SEPARATE ADMIN LOGIN SCREEN (database-backed authentication against users table)
  if (!adminLoggedIn || !getAuthToken()) {
    return (
      <div className="fixed inset-0 z-[1100] bg-[#111111] text-white flex flex-col items-center justify-center p-5 overflow-y-auto animate-fade-in">
        <div className="w-full max-w-[440px] space-y-5">
          <div className="flex items-center justify-between gap-2">
            <KamOjekLogo size="sm" />
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
                className="min-h-[40px] px-3 rounded-xl bg-[#1F1F1F] hover:bg-[#2B2B2B] border border-white/10 text-xs font-bold text-white flex items-center gap-1.5"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-[#E51E2B]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#E51E2B]" />
                )}
                <span>{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
              </button>
            )}
          </div>

          <form
            onSubmit={handleBackendAdminSubmit}
            className="rounded-3xl bg-[#1A1A1A] border border-white/10 p-6 space-y-5"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#FF6B74]">
                Panel Pengelola · Autentikasi Database
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white">
                Login Admin KamOjek
              </h1>
              <p className="text-xs text-white/60 leading-relaxed">
                Masuk dengan akun <strong className="text-white">admin</strong> yang terdaftar di database. Kata sandi diverifikasi langsung oleh server backend.
              </p>
            </div>

            {loginError && (
              <div className="rounded-2xl bg-[#2A1719] border border-[#E51E2B]/50 p-3.5 flex items-start gap-2.5 text-xs text-[#FCA5A5] leading-relaxed">
                <ShieldAlert className="w-4 h-4 text-[#E51E2B] shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label htmlFor="adm-login-email" className="block text-xs font-semibold text-white/75 mb-1">
                  Email admin
                </label>
                <input
                  id="adm-login-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@kamoj.web.id"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                />
              </div>
              <div>
                <label htmlFor="adm-login-password" className="block text-xs font-semibold text-white/75 mb-1">
                  Kata sandi admin
                </label>
                <div className="relative">
                  <input
                    id="adm-login-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan kata sandi admin"
                    className="w-full min-h-[46px] pl-4 pr-11 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((v) => !v)}
                    aria-label={showLoginPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-white/60 hover:text-white"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] disabled:opacity-60 text-sm font-extrabold text-white transition-colors active:scale-[0.99]"
            >
              {loginBusy ? 'Memverifikasi...' : 'Masuk ke Dashboard Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeTabLabel = ADMIN_TABS.find((t) => t.id === tab)?.label || 'Ringkasan';

  return (
    <div className="fixed inset-0 z-[1100] bg-[#121212] text-white flex overflow-hidden animate-fade-in">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex w-[248px] shrink-0 bg-[#181818] border-r border-white/[0.08] flex-col justify-between">
        <div>
          <div className="px-5 py-4 border-b border-white/[0.07]">
            <KamOjekLogo size="sm" />
            <div className="text-[11px] font-medium text-white/50 mt-2">
              Admin Panel · KamOjek
            </div>
          </div>

          <nav className="p-3 space-y-1" aria-label="Menu Admin">
            {ADMIN_TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`w-full min-h-[42px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors text-left ${
                    active
                      ? 'bg-[#E51E2B] text-white'
                      : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {t.icon}
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/[0.07] space-y-2.5">
          <div className="text-xs text-white/60 truncate">
            Masuk: <strong className="text-white">{adminName}</strong>
          </div>
          <button
            type="button"
            onClick={handleAdminLogoutClick}
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#2F1A1C] hover:bg-[#3D2225] text-xs font-bold text-[#FCA5A5] flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Admin</span>
          </button>
        </div>
      </aside>

      {/* MOBILE DRAWER NAV */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-[1150] flex lg:hidden animate-fade-in">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[min(270px,82vw)] h-full bg-[#181818] border-r border-white/10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between px-4 py-4 border-b border-white/[0.08]">
                <KamOjekLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Tutup menu"
                  className="w-9 h-9 rounded-full bg-[#2A2A2A] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="p-3 space-y-1">
                {ADMIN_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold text-left ${
                      tab === t.id
                        ? 'bg-[#E51E2B] text-white'
                        : 'text-white/80 hover:bg-white/[0.06]'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                ))}
              </nav>
            </div>
            <div className="p-4 border-t border-white/[0.08] space-y-2">
              <button
                type="button"
                onClick={handleAdminLogoutClick}
                className="w-full min-h-[44px] rounded-xl bg-[#2F1A1C] text-xs font-bold text-[#FCA5A5]"
              >
                Keluar Admin
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* TOP HEADER */}
        <header className="shrink-0 h-14 px-4 lg:px-6 bg-[#161616] border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu Admin"
              className="lg:hidden w-10 h-10 -ml-1 rounded-xl bg-[#242424] flex items-center justify-center text-white shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 truncate text-sm sm:text-base font-extrabold text-white">
              <span className="text-white/50 font-semibold">Admin / </span>
              <span>{activeTabLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
                className="min-h-[38px] px-3 rounded-xl bg-[#242424] hover:bg-[#303030] border border-white/10 text-xs font-bold text-white whitespace-nowrap flex items-center gap-1.5"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-[#E51E2B]" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#E51E2B]" />
                )}
                <span className="hidden sm:inline">
                  {theme === 'dark' ? 'Terang' : 'Gelap'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleAdminLogoutClick}
              className="min-h-[38px] px-3 rounded-xl bg-[#2F1A1C] hover:bg-[#3D2225] text-xs font-bold text-[#FCA5A5] whitespace-nowrap flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        {/* MOBILE QUICK TAB STRIP */}
        <div className="lg:hidden shrink-0 px-3 py-2 bg-[#141414] border-b border-white/[0.06] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {ADMIN_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-[#E51E2B] text-white'
                  : 'bg-[#1F1F1F] text-white/70'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* SUCCESS TOAST INSIDE ADMIN */}
        {notice && (
          <div className="fixed bottom-5 right-5 z-[1300] max-w-[340px] rounded-2xl bg-[#232323] border border-emerald-500/40 px-4 py-3 shadow-2xl flex items-center gap-2.5 text-xs font-semibold text-white animate-toast-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* SCROLLABLE BODY */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="max-w-6xl mx-auto space-y-5">
            {/* GLOBAL BACKEND SESSION NOTICE */}
            <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-3.5 flex items-start gap-2.5 text-xs text-white/70 leading-relaxed">
              <Info className="w-4 h-4 text-[#E51E2B] shrink-0 mt-0.5" />
              <p>
                <strong className="text-white">Sesi Admin terverifikasi dari database.</strong> Autentikasi admin dan pengelolaan akun pada tab <strong className="text-white">Tim Admin</strong> tersimpan langsung di database server dengan kata sandi terenkripsi.
              </p>
            </div>

            {/* 1. RINGKASAN */}
            {tab === 'ringkasan' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {[
                    { label: 'Total order (contoh)', value: String(metrics.totalOrders) },
                    { label: 'Order aktif', value: String(metrics.activeOrders) },
                    { label: 'Driver online (backend)', value: `${metrics.onlineDrivers} / ${realDrivers.length}` },
                    { label: 'Pendapatan simulasi', value: formatRupiah(metrics.simulatedRevenue) },
                    { label: 'Produk Video aktif', value: String(metrics.activeProducts) },
                    { label: 'Promo aktif', value: String(metrics.activePromos) },
                  ].map((card) => (
                    <div
                      key={card.label}
                      className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 space-y-1.5"
                    >
                      <div className="text-xs text-white/55">{card.label}</div>
                      <div className="text-xl sm:text-2xl font-extrabold text-white tabular-nums truncate">
                        {card.value}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-white/[0.07] flex items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold text-white">Order terbaru (data contoh & lokal)</h2>
                    <button
                      type="button"
                      onClick={() => setTab('order')}
                      className="text-xs font-bold text-[#FF6B74] hover:underline whitespace-nowrap"
                    >
                      Lihat semua
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="text-white/50 border-b border-white/[0.06]">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Kode</th>
                          <th className="py-2.5 px-4 font-semibold">Layanan</th>
                          <th className="py-2.5 px-4 font-semibold">Pelanggan / Detail</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Nominal</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {unifiedOrders.slice(0, 6).map((o) => (
                          <tr
                            key={`${o.source}-${o.id}`}
                            onClick={() => setSelectedOrder(o)}
                            className="hover:bg-white/[0.03] cursor-pointer"
                          >
                            <td className="py-3 px-4 font-mono tabular-nums text-white whitespace-nowrap">{o.id}</td>
                            <td className="py-3 px-4 text-white/80 whitespace-nowrap">{ADMIN_SERVICE_LABELS[o.service]}</td>
                            <td className="py-3 px-4 min-w-[180px]">
                              <div className="font-semibold text-white truncate max-w-[260px]">{o.customerName}</div>
                              <div className="text-white/50 truncate max-w-[260px]">{o.detail}</div>
                            </td>
                            <td className="py-3 px-4 text-right font-bold tabular-nums text-white whitespace-nowrap">{o.amountLabel}</td>
                            <td className={`py-3 px-4 font-bold whitespace-nowrap ${ADMIN_ORDER_STATUS_META[o.status].className}`}>
                              {ADMIN_ORDER_STATUS_META[o.status].label}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 2. ORDER */}
            {tab === 'order' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="relative sm:col-span-1">
                    <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Cari kode / nama / rute..."
                      className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                    />
                  </div>
                  <select
                    value={orderServiceFilter}
                    onChange={(e) => setOrderServiceFilter(e.target.value as 'semua' | AdminOrderService)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#E51E2B]"
                  >
                    <option value="semua" className="bg-[#1A1A1A]">Semua layanan</option>
                    {(Object.keys(ADMIN_SERVICE_LABELS) as AdminOrderService[]).map((svc) => (
                      <option key={svc} value={svc} className="bg-[#1A1A1A]">
                        {ADMIN_SERVICE_LABELS[svc]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value as 'semua' | AdminUnifiedOrderStatus)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#E51E2B]"
                  >
                    <option value="semua" className="bg-[#1A1A1A]">Semua status</option>
                    {(Object.keys(ADMIN_ORDER_STATUS_META) as AdminUnifiedOrderStatus[]).map((st) => (
                      <option key={st} value={st} className="bg-[#1A1A1A]">
                        {ADMIN_ORDER_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden">
                  {filteredOrders.length === 0 ? (
                    <div className="p-10 text-center text-xs text-white/55">
                      Tidak ada order yang cocok dengan filter pencarian.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-white/50 border-b border-white/[0.06]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">Kode / Waktu</th>
                            <th className="py-3 px-4 font-semibold">Layanan</th>
                            <th className="py-3 px-4 font-semibold">Pelanggan & Detail</th>
                            <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                            <th className="py-3 px-4 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {filteredOrders.map((o) => (
                            <tr
                              key={`${o.source}-${o.id}`}
                              onClick={() => setSelectedOrder(o)}
                              className="hover:bg-white/[0.03] cursor-pointer"
                            >
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="font-mono tabular-nums font-bold text-white">{o.id}</div>
                                <div className="text-white/45 tabular-nums">{formatShortDate(o.createdAt)}</div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="font-semibold text-white/90">{ADMIN_SERVICE_LABELS[o.service]}</div>
                                <div className="text-white/45">{o.source === 'seed' ? 'Contoh' : 'Lokal'}</div>
                              </td>
                              <td className="py-3 px-4 min-w-[200px]">
                                <div className="font-semibold text-white truncate max-w-[260px]">{o.customerName}</div>
                                <div className="text-white/55 truncate max-w-[260px]">{o.detail}</div>
                              </td>
                              <td className="py-3 px-4 text-right font-bold tabular-nums text-white whitespace-nowrap">
                                {o.amountLabel}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                <select
                                  aria-label={`Ubah status ${o.id}`}
                                  value={o.status}
                                  onChange={(e) =>
                                    handleChangeOrderStatus(o, e.target.value as AdminUnifiedOrderStatus)
                                  }
                                  className={`min-h-[34px] px-2.5 rounded-lg bg-[#242424] border border-white/10 text-xs font-bold focus:outline-none focus:border-[#E51E2B] ${ADMIN_ORDER_STATUS_META[o.status].className}`}
                                >
                                  {(Object.keys(ADMIN_ORDER_STATUS_META) as AdminUnifiedOrderStatus[]).map((st) => (
                                    <option key={st} value={st} className="bg-[#1A1A1A] text-white">
                                      {ADMIN_ORDER_STATUS_META[st].label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. DRIVER (NYATA DARI BACKEND: VERIFIKASI PENDAFTAR & DAFTAR DRIVER) */}
            {tab === 'driver' && (
              <AdminDriversSection
                realDrivers={realDrivers}
                applicants={driverApplicants}
                loading={driversLoading}
                loadError={driversLoadError}
                onRefresh={loadRealDriversAndApplicants}
                onFlashNotice={flashNotice}
              />
            )}

            {/* 3B. RATING & ULASAN DRIVER */}
            {tab === 'rating' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 flex items-start gap-3">
                  <Info className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  <p className="text-xs text-white/75 leading-relaxed">
                    <strong className="text-white">Data contoh &amp; simulasi lokal</strong> — atur rating tampil driver di belakang layar (override) dan moderasi ulasan pelanggan untuk layanan ojol Motor, Mobil, dan Kurir. Perubahan rating langsung tercermin di penawaran driver dan lacak order.
                  </p>
                </div>

                {/* Summary cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4">
                    <div className="text-[11px] font-semibold text-white/55">Total Ulasan (Simulasi)</div>
                    <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                      {ratingMetrics.total}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4">
                    <div className="text-[11px] font-semibold text-white/55">Ditampilkan / Disembunyikan</div>
                    <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                      {ratingMetrics.visibleCount}{' '}
                      <span className="text-sm font-bold text-white/50">
                        / {ratingMetrics.hiddenCount} disembunyikan
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4">
                    <div className="text-[11px] font-semibold text-white/55">Override Rating Driver</div>
                    <div className="text-xl font-extrabold text-[#F59E0B] mt-1 tabular-nums">
                      {ratingMetrics.overrideCount} driver
                    </div>
                  </div>
                </div>

                {/* Section A: Driver Rating Override */}
                <section className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">
                      Pengaturan Rating Tampil Driver (Override)
                    </h3>
                    <p className="text-[11px] text-white/55 mt-0.5">
                      Set rating manual antara 1.00 sampai 5.00 untuk ditampilkan ke pelanggan, atau reset ke perhitungan otomatis dari ulasan.
                    </p>
                  </div>

                  <div className="divide-y divide-white/[0.06]">
                    {realDrivers.length === 0 ? (
                      <div className="py-6 text-center text-xs text-white/60">
                        Belum ada driver terdaftar di backend
                      </div>
                    ) : (
                      realDrivers.map((d) => {
                        const stats = getDriverReviewStats(d.full_name, reviews);
                        const hasOverride =
                          typeof d.rating_override === 'number' && !Number.isNaN(d.rating_override);
                        const displayed = hasOverride
                          ? Number(d.rating_override)
                          : stats.average !== null
                            ? Number(((d.rating + stats.average) / 2).toFixed(2))
                            : d.rating;
                        const draftVal =
                          overrideDrafts[d.user_id] ??
                          (hasOverride ? Number(d.rating_override).toFixed(2) : displayed.toFixed(2));

                        return (
                          <div
                            key={d.user_id}
                            className="py-3 first:pt-1 last:pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-white">{d.full_name}</span>
                                <span className="text-[11px] text-white/50">
                                  {d.city} · {d.plate_number}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                    hasOverride
                                      ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                                      : 'bg-white/[0.06] text-white/70'
                                  }`}
                                >
                                  {hasOverride ? 'Override Admin' : 'Otomatis'}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-[11px] text-white/60">
                                <span className="inline-flex items-center gap-1 font-bold text-white tabular-nums">
                                  <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                                  Tampil: {displayed.toFixed(2)}
                                </span>
                                <span className="tabular-nums">
                                  Basis backend: {Number(d.rating).toFixed(2)}
                                </span>
                                <span className="tabular-nums">
                                  {stats.count > 0 && stats.average !== null
                                    ? `Rata-rata ulasan tampil: ${stats.average.toFixed(2)} (${stats.count} ulasan)`
                                    : 'Belum ada ulasan tampil'}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <label className="flex items-center gap-1.5 text-[11px] text-white/60">
                                <span>Rating:</span>
                                <input
                                  type="number"
                                  min="1"
                                  max="5"
                                  step="0.05"
                                  value={draftVal}
                                  onChange={(e) =>
                                    setOverrideDrafts((prev) => ({
                                      ...prev,
                                      [d.user_id]: e.target.value,
                                    }))
                                  }
                                  className="w-20 min-h-[36px] px-2.5 rounded-lg bg-[#242424] border border-white/10 text-xs font-bold text-white text-right tabular-nums focus:outline-none focus:border-[#E51E2B]"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={async () => {
                                  const parsed = parseFloat(draftVal.replace(',', '.'));
                                  if (Number.isNaN(parsed)) {
                                    flashNotice('Masukkan angka rating valid antara 1.00 dan 5.00.');
                                    return;
                                  }
                                  const clamped = Math.round(Math.min(5, Math.max(1, parsed)) * 100) / 100;
                                  try {
                                    await kamojekApi.updateAdminDriverReal(d.user_id, {
                                      ratingOverride: clamped,
                                    });
                                    await loadRealDriversAndApplicants();
                                    setOverrideDrafts((prev) => ({
                                      ...prev,
                                      [d.user_id]: clamped.toFixed(2),
                                    }));
                                    flashNotice(
                                      `Rating tampil ${d.full_name} diatur ke ${clamped.toFixed(2)}.`
                                    );
                                  } catch (err) {
                                    flashNotice(
                                      err instanceof Error ? err.message : 'Gagal menyimpan override rating.'
                                    );
                                  }
                                }}
                                className="min-h-[36px] px-3 rounded-lg bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white"
                              >
                                Simpan Override
                              </button>
                              {hasOverride && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await kamojekApi.updateAdminDriverReal(d.user_id, {
                                        ratingOverride: null,
                                      });
                                      await loadRealDriversAndApplicants();
                                      setOverrideDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[d.user_id];
                                        return next;
                                      });
                                      flashNotice(
                                        `Rating ${d.full_name} dikembalikan ke perhitungan otomatis.`
                                      );
                                    } catch (err) {
                                      flashNotice(
                                        err instanceof Error ? err.message : 'Gagal mereset override rating.'
                                      );
                                    }
                                  }}
                                  className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white/85 flex items-center gap-1"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Reset</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>

                {/* Section B: Customer Reviews List */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={reviewSearch}
                        onChange={(e) => setReviewSearch(e.target.value)}
                        placeholder="Cari driver, pelanggan, order ID, atau komentar..."
                        className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-[#1A1A1A] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#E51E2B]"
                      />
                    </div>
                    <select
                      value={reviewServiceFilter}
                      onChange={(e) =>
                        setReviewServiceFilter(e.target.value as 'semua' | 'motor' | 'mobil' | 'kurir')
                      }
                      className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] border border-white/[0.08] text-xs text-white"
                    >
                      <option value="semua" className="bg-[#1A1A1A]">Semua layanan</option>
                      <option value="motor" className="bg-[#1A1A1A]">KamOjek Motor</option>
                      <option value="mobil" className="bg-[#1A1A1A]">KamOjek Mobil</option>
                      <option value="kurir" className="bg-[#1A1A1A]">KamOjek Kurir</option>
                    </select>
                    <select
                      value={reviewVisFilter}
                      onChange={(e) =>
                        setReviewVisFilter(e.target.value as 'semua' | 'visible' | 'hidden')
                      }
                      className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] border border-white/[0.08] text-xs text-white"
                    >
                      <option value="semua" className="bg-[#1A1A1A]">Semua status tampil</option>
                      <option value="visible" className="bg-[#1A1A1A]">Ditampilkan</option>
                      <option value="hidden" className="bg-[#1A1A1A]">Disembunyikan</option>
                    </select>
                  </div>

                  {filteredReviews.length === 0 ? (
                    <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-8 text-center text-xs text-white/50">
                      Belum ada rating atau ulasan sesuai filter ini.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredReviews.map((rev) => (
                        <article
                          key={rev.id}
                          className={`rounded-2xl bg-[#1A1A1A] border p-4 space-y-2.5 ${
                            rev.hidden
                              ? 'border-white/[0.04] opacity-75'
                              : 'border-white/[0.07]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="font-mono text-white/50">{rev.orderId}</span>
                                <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-white/80 font-semibold">
                                  {rev.service === 'motor'
                                    ? 'Motor'
                                    : rev.service === 'mobil'
                                      ? 'Mobil'
                                      : 'Kurir'}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-white/60 font-medium">
                                  {rev.isSample ? 'Data contoh / Simulasi' : 'Simulasi lokal'}
                                </span>
                                {rev.hidden && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#331E20] text-[#FCA5A5] font-bold">
                                    Disembunyikan Admin
                                  </span>
                                )}
                              </div>
                              <div className="text-sm font-extrabold text-white">
                                Driver: {rev.driverName}{' '}
                                <span className="text-xs font-normal text-white/55">
                                  · oleh {rev.customerName}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`w-4 h-4 ${
                                    star <= rev.rating
                                      ? 'text-[#F59E0B] fill-[#F59E0B]'
                                      : 'text-white/20'
                                  }`}
                                />
                              ))}
                              <span className="ml-1 text-xs font-extrabold text-white tabular-nums">
                                {rev.rating.toFixed(1)}
                              </span>
                            </div>
                          </div>

                          {rev.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {rev.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="px-2.5 py-0.5 rounded-lg bg-[#242424] border border-white/[0.07] text-[11px] font-semibold text-white/80"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}

                          {rev.comment ? (
                            <p className="text-xs text-white/85 leading-relaxed">
                              &ldquo;{rev.comment}&rdquo;
                            </p>
                          ) : (
                            <p className="text-[11px] italic text-white/45">
                              Tanpa komentar tertulis.
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                            <span className="text-[11px] text-white/45">
                              {formatShortDate(rev.createdAt)}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingReview(rev)}
                                className="min-h-[34px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1.5"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onReviewsChange(
                                    reviews.map((item) =>
                                      item.id === rev.id
                                        ? { ...item, hidden: !item.hidden }
                                        : item
                                    )
                                  );
                                  flashNotice(
                                    rev.hidden
                                      ? `Ulasan ${rev.orderId} ditampilkan kembali.`
                                      : `Ulasan ${rev.orderId} disembunyikan.`
                                  );
                                }}
                                className="min-h-[34px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white/85 flex items-center gap-1.5"
                              >
                                {rev.hidden ? (
                                  <>
                                    <Eye className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Tampilkan</span>
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5 text-[#F59E0B]" />
                                    <span>Sembunyikan</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    title: 'Hapus ulasan pelanggan?',
                                    message: `Ulasan untuk driver "${rev.driverName}" (${rev.orderId}) akan dihapus dari daftar lokal.`,
                                    onConfirm: () => {
                                      onReviewsChange(
                                        reviews.filter((item) => item.id !== rev.id)
                                      );
                                      setDeleteTarget(null);
                                      flashNotice(`Ulasan ${rev.orderId} dihapus.`);
                                    },
                                  })
                                }
                                className="min-h-[34px] px-3 rounded-lg bg-[#331E20] hover:bg-[#46272A] text-xs font-bold text-[#FCA5A5] flex items-center gap-1.5"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* 6B. PRODUK VIDEO */}
            {tab === 'video' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-white/60">
                    Kelola katalog <strong className="text-white">Jual Video</strong> (data contoh). Harga asli &amp; harga promo langsung tampil di halaman pengguna.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVideo(null);
                      setVideoModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Video</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {videoCatalog.map((vid) => {
                    const isActive = vid.active !== false;
                    return (
                      <article
                        key={vid.id}
                        className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 flex flex-col gap-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] text-white/50 tabular-nums">
                              Contoh · {vid.category} · {vid.duration} · {vid.formats.join('/')} {vid.resolution}
                            </div>
                            <h3 className="text-sm font-extrabold text-white mt-0.5 truncate">
                              {vid.title}
                            </h3>
                          </div>
                          <div className="shrink-0">
                            <PromoPriceBlock
                              price={vid.price}
                              originalPrice={vid.originalPrice}
                              promoPrice={vid.promoPrice}
                              size="sm"
                              align="right"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => {
                              onVideoCatalogChange(
                                videoCatalog.map((v) =>
                                  v.id === vid.id ? { ...v, active: !isActive } : v
                                )
                              );
                              flashNotice(
                                `${vid.title} ${!isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                              );
                            }}
                            className={`text-xs font-bold ${
                              isActive ? 'text-emerald-400' : 'text-white/45'
                            }`}
                          >
                            {isActive ? 'Aktif (tampil)' : 'Nonaktif (disembunyikan)'}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVideo(vid);
                                setVideoModalOpen(true);
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  title: 'Hapus produk video?',
                                  message: `Video "${vid.title}" akan dihapus dari katalog lokal.`,
                                  onConfirm: () => {
                                    onVideoCatalogChange(videoCatalog.filter((v) => v.id !== vid.id));
                                    setDeleteTarget(null);
                                    flashNotice(`Video "${vid.title}" dihapus.`);
                                  },
                                })
                              }
                              className="w-9 h-9 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                              aria-label={`Hapus ${vid.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 6C. JASA VIDEO */}
            {tab === 'jasa_video' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-white/60">
                    Kelola paket <strong className="text-white">Jasa Video</strong> (data contoh). Harga asli &amp; harga promo langsung muncul di form pengguna.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVideoService(null);
                      setVideoServiceModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Jasa Video</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {videoServices.map((pkg) => {
                    const isActive = pkg.active !== false;
                    return (
                      <article
                        key={pkg.id}
                        className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] text-white/50">
                              Contoh · Estimasi {pkg.etaDays}
                            </div>
                            <h3 className="text-base font-extrabold text-white mt-0.5 truncate">
                              {pkg.title}
                            </h3>
                          </div>
                          <div className="shrink-0">
                            <ServicePromoRange
                              priceMin={pkg.priceMin}
                              priceMax={pkg.priceMax}
                              originalPriceMin={pkg.originalPriceMin}
                              originalPriceMax={pkg.originalPriceMax}
                            />
                          </div>
                        </div>
                        <p className="text-xs text-white/65 leading-relaxed">{pkg.description}</p>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => {
                              onVideoServicesChange(
                                videoServices.map((s) =>
                                  s.id === pkg.id ? { ...s, active: !isActive } : s
                                )
                              );
                              flashNotice(
                                `Paket ${pkg.title} ${!isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                              );
                            }}
                            className={`text-xs font-bold ${
                              isActive ? 'text-emerald-400' : 'text-white/45'
                            }`}
                          >
                            {isActive ? 'Aktif' : 'Nonaktif'}
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVideoService(pkg);
                                setVideoServiceModalOpen(true);
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  title: 'Hapus paket jasa video?',
                                  message: `Paket "${pkg.title}" akan dihapus dari daftar lokal.`,
                                  onConfirm: () => {
                                    onVideoServicesChange(videoServices.filter((s) => s.id !== pkg.id));
                                    setDeleteTarget(null);
                                    flashNotice(`Paket "${pkg.title}" dihapus.`);
                                  },
                                })
                              }
                              className="w-9 h-9 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                              aria-label={`Hapus ${pkg.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 7. HARGA / TARIF */}
            {tab === 'tarif' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-white">
                        Tarif Default Indonesia (Lokal)
                      </h2>
                      <p className="text-xs text-white/55 mt-0.5">
                        Dipakai untuk Motor, Mobil, Kurir, dan Food bila kota belum punya tarif khusus. Belum terhubung backend.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftTariffs(DEFAULT_INDONESIA_TARIFFS);
                        setDraftFoodFee('2000');
                        setDraftFareStep('500');
                        setFareStepError(null);
                        onResetDefaultTariffs();
                        flashNotice('Tarif & langkah tawar dikembalikan ke default contoh (Rp500).');
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Default</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {VEHICLE_OPTIONS.map((v) => {
                      const t = draftTariffs[v.id];
                      return (
                        <div
                          key={v.id}
                          className="rounded-xl bg-[#222222] border border-white/[0.06] p-3.5 space-y-2.5"
                        >
                          <div className="text-sm font-extrabold text-white">{v.name}</div>
                          <div className="grid grid-cols-3 gap-2">
                            {(['baseFare', 'perKmRate', 'minFare'] as (keyof VehicleTariff)[]).map(
                              (field) => (
                                <label key={field} className="block space-y-1">
                                  <span className="text-[11px] text-white/55">
                                    {field === 'baseFare'
                                      ? 'Dasar'
                                      : field === 'perKmRate'
                                        ? 'Per km'
                                        : 'Minimum'}
                                  </span>
                                  <input
                                    type="number"
                                    min="0"
                                    value={t[field]}
                                    onChange={(e) =>
                                      handleUpdateTariffField(v.id, field, e.target.value)
                                    }
                                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#2C2C2C] border border-white/[0.08] text-xs font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                                  />
                                </label>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-3 border-t border-white/[0.07]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-white/80">
                          Biaya layanan Food (Rp)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={draftFoodFee}
                          onChange={(e) => setDraftFoodFee(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-xl bg-[#262626] border border-white/[0.08] text-sm font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                        />
                      </label>

                      <div className="space-y-1">
                        <label htmlFor="admin-fare-step-input" className="block text-xs font-semibold text-white/80">
                          Langkah tawar naik/turun +/- (Rp)
                        </label>
                        <input
                          id="admin-fare-step-input"
                          type="number"
                          min="1"
                          step="1"
                          value={draftFareStep}
                          onChange={(e) => {
                            setDraftFareStep(e.target.value);
                            setFareStepError(null);
                          }}
                          placeholder="Contoh: 1500 atau 3000"
                          className="w-full min-h-[42px] px-3 rounded-xl bg-[#262626] border border-white/[0.08] text-sm font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                        />
                        <p className="text-[11px] text-white/60">
                          Bebas diisi angka Rupiah positif (contoh: 1500 atau 3000). Langsung dipakai tombol -/+ tawar customer sebelum order.
                        </p>
                        {fareStepError && (
                          <p className="text-xs font-semibold text-[#FF6B74]">{fareStepError}</p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const fee = Math.max(0, Number(draftFoodFee) || 0);
                        const cleanedStepRaw = draftFareStep.trim().replace(/[.,_\s]/g, '');
                        const parsedStep = cleanedStepRaw ? Number(cleanedStepRaw) : NaN;
                        if (!Number.isFinite(parsedStep) || parsedStep <= 0) {
                          setFareStepError(
                            'Langkah tawar harus angka positif lebih dari 0 (contoh: 1500 atau 3000).'
                          );
                          return;
                        }
                        const normalizedStep = Math.max(1, Math.round(parsedStep));
                        setFareStepError(null);
                        setDraftFareStep(String(normalizedStep));
                        onSaveDefaultTariffs(draftTariffs, Math.round(fee), normalizedStep);
                        flashNotice(
                          `Tarif, biaya layanan & langkah tawar (${formatRupiah(normalizedStep)}) tersimpan.`
                        );
                      }}
                      className="min-h-[46px] px-6 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white whitespace-nowrap shrink-0"
                    >
                      Simpan Tarif
                    </button>
                  </div>
                </div>

                {/* Read-only summary for Video */}
                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-5 space-y-3">
                  <h3 className="text-sm font-extrabold text-white">
                    Ringkasan harga Video (contoh)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setTab('video')}
                      className="text-left rounded-xl bg-[#222222] hover:bg-[#2A2A2A] p-3.5 space-y-1 transition-colors"
                    >
                      <div className="text-white/55">Produk Video ({videoCatalog.length})</div>
                      <div className="font-extrabold text-white tabular-nums">
                        {formatRupiah(Math.min(...videoCatalog.map((v) => v.price), 0))} –{' '}
                        {formatRupiah(Math.max(...videoCatalog.map((v) => v.price), 0))}
                      </div>
                      <div className="text-[#FF6B74] font-semibold">Ubah harga/promo →</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('jasa_video')}
                      className="text-left rounded-xl bg-[#222222] hover:bg-[#2A2A2A] p-3.5 space-y-1 transition-colors"
                    >
                      <div className="text-white/55">Jasa Video ({videoServices.length})</div>
                      <div className="font-extrabold text-white tabular-nums">
                        {formatRupiah(Math.min(...videoServices.map((s) => s.priceMin), 0))} –{' '}
                        {formatRupiah(Math.max(...videoServices.map((s) => s.priceMax), 0))}
                      </div>
                      <div className="text-[#FF6B74] font-semibold">Ubah kisaran/promo →</div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 8. PROMO */}
            {tab === 'promo' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-white/60">
                    Daftar promo contoh (disimpan lokal, belum terhubung validasi checkout backend).
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPromo(null);
                      setPromoModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Promo</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {promos.map((p) => (
                    <article
                      key={p.id}
                      className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono font-bold text-[#FF6B74]">
                            {p.code} · Diskon {p.discountPercent}%
                          </div>
                          <h3 className="text-sm font-extrabold text-white mt-0.5 truncate">
                            {p.title}
                          </h3>
                          <div className="text-xs text-white/55 mt-1 truncate">
                            Berlaku: {p.services.map((s) => ADMIN_SERVICE_LABELS[s]).join(', ')}
                          </div>
                          <div className="text-[11px] text-white/45 mt-0.5 tabular-nums">
                            Hingga {p.validUntil} · Data contoh
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => {
                            onPromosChange(
                              promos.map((item) =>
                                item.id === p.id ? { ...item, active: !item.active } : item
                              )
                            );
                            flashNotice(
                              `Promo ${p.code} ${!p.active ? 'diaktifkan' : 'dinonaktifkan'}.`
                            );
                          }}
                          className={`text-xs font-bold ${
                            p.active ? 'text-emerald-400' : 'text-white/45'
                          }`}
                        >
                          {p.active ? 'Aktif' : 'Nonaktif'}
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPromo(p);
                              setPromoModalOpen(true);
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                title: 'Hapus promo?',
                                message: `Kode promo "${p.code}" akan dihapus dari penyimpanan lokal.`,
                                onConfirm: () => {
                                  onPromosChange(promos.filter((item) => item.id !== p.id));
                                  setDeleteTarget(null);
                                  flashNotice(`Promo ${p.code} dihapus.`);
                                },
                              })
                            }
                            className="w-9 h-9 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                            aria-label={`Hapus promo ${p.code}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* 9. TIM ADMIN (NYATA - DATABASE & BCRYPT) */}
            {tab === 'tim_admin' && (
              <div className="space-y-5">
                <section className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                        <UserPlus className="w-4 h-4 text-[#E51E2B]" />
                        <span>Tambah Admin Baru</span>
                      </h2>
                      <p className="text-xs text-white/60 mt-1">
                        Akun admin baru disimpan langsung ke database server dengan kata sandi terenkripsi dan bisa langsung dipakai masuk melalui halaman Admin.
                      </p>
                    </div>
                  </div>

                  {teamFormError && (
                    <div className="rounded-xl bg-[#2A1719] border border-[#E51E2B]/50 p-3 flex items-start gap-2 text-xs text-[#FCA5A5]">
                      <ShieldAlert className="w-4 h-4 text-[#E51E2B] shrink-0 mt-0.5" />
                      <span>{teamFormError}</span>
                    </div>
                  )}

                  <form onSubmit={handleCreateAdminSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="new-admin-name" className="block text-xs font-semibold text-white/80 mb-1">
                        Nama lengkap
                      </label>
                      <input
                        id="new-admin-name"
                        type="text"
                        required
                        value={newAdminName}
                        onChange={(e) => {
                          setNewAdminName(e.target.value);
                          setTeamFormError(null);
                        }}
                        placeholder="Contoh: Rina Wijaya"
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#242424] border border-white/[0.09] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                      />
                    </div>

                    <div>
                      <label htmlFor="new-admin-email" className="block text-xs font-semibold text-white/80 mb-1">
                        Email admin
                      </label>
                      <input
                        id="new-admin-email"
                        type="email"
                        required
                        value={newAdminEmail}
                        onChange={(e) => {
                          setNewAdminEmail(e.target.value);
                          setTeamFormError(null);
                        }}
                        placeholder="admin.ops@kamoj.web.id"
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#242424] border border-white/[0.09] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                      />
                    </div>

                    <div>
                      <label htmlFor="new-admin-password" className="block text-xs font-semibold text-white/80 mb-1">
                        Kata sandi (minimal 8 karakter)
                      </label>
                      <div className="relative">
                        <input
                          id="new-admin-password"
                          type={showNewAdminPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={newAdminPassword}
                          onChange={(e) => {
                            setNewAdminPassword(e.target.value);
                            setTeamFormError(null);
                          }}
                          placeholder="Minimal 8 karakter"
                          className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl bg-[#242424] border border-white/[0.09] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewAdminPassword((v) => !v)}
                          aria-label={showNewAdminPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-white/60 hover:text-white"
                        >
                          {showNewAdminPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="new-admin-role" className="block text-xs font-semibold text-white/80 mb-1">
                        Peran
                      </label>
                      <select
                        id="new-admin-role"
                        value={newAdminRole}
                        onChange={(e) => setNewAdminRole(e.target.value as AdminSubRole)}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#242424] border border-white/[0.09] text-sm text-white focus:outline-none focus:border-[#E51E2B]"
                      >
                        {ADMIN_ROLE_CHOICES.map((roleOpt) => (
                          <option key={roleOpt} value={roleOpt} className="bg-[#1A1A1A] text-white">
                            {roleOpt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2 flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={teamSubmitBusy}
                        className="min-h-[46px] px-5 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] disabled:opacity-60 text-xs font-extrabold text-white flex items-center gap-2"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{teamSubmitBusy ? 'Menyimpan ke Database...' : 'Tambah Admin'}</span>
                      </button>
                    </div>
                  </form>
                </section>

                <section className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-white/[0.07] flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        Daftar Anggota Tim Admin ({adminTeam.length})
                      </h3>
                      <p className="text-[11px] text-white/55 mt-0.5">
                        Admin 1 (<span className="text-white/80">alkencanistore@gmail.com</span>) selalu berstatus Super Admin dan terlindungi dari penghapusan atau perubahan peran.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadAdminTeam()}
                      disabled={teamLoading}
                      className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1.5 shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${teamLoading ? 'animate-spin' : ''}`} />
                      <span>Muat Ulang</span>
                    </button>
                  </div>

                  {teamLoadError && (
                    <div className="m-4 rounded-xl bg-[#2A1719] border border-[#E51E2B]/50 p-3 flex items-start gap-2 text-xs text-[#FCA5A5]">
                      <ShieldAlert className="w-4 h-4 text-[#E51E2B] shrink-0 mt-0.5" />
                      <span>{teamLoadError}</span>
                    </div>
                  )}

                  {teamLoading && adminTeam.length === 0 ? (
                    <div className="p-8 text-center text-xs text-white/55">
                      Memuat daftar admin dari database...
                    </div>
                  ) : adminTeam.length === 0 ? (
                    <div className="p-8 text-center text-xs text-white/55">
                      Belum ada akun admin terdaftar di database.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-white/50 border-b border-white/[0.06]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">Nama &amp; Email</th>
                            <th className="py-3 px-4 font-semibold">Peran</th>
                            <th className="py-3 px-4 font-semibold">Status</th>
                            <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {adminTeam.map((member) => {
                            const isSelf =
                              loggedInAdminEmail &&
                              member.email.toLowerCase() === loggedInAdminEmail.toLowerCase();
                            const busy = teamActionBusyId === member.id;
                            return (
                              <tr key={member.id} className="hover:bg-white/[0.03]">
                                <td className="py-3 px-4">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-bold text-white">{member.fullName}</span>
                                    {member.isPrimarySuperAdmin && (
                                      <span className="px-2 py-0.5 rounded-md bg-[#E51E2B]/20 text-[#FF8A92] text-[10px] font-bold">
                                        Admin 1 · Utama
                                      </span>
                                    )}
                                    {isSelf && (
                                      <span className="px-2 py-0.5 rounded-md bg-white/[0.08] text-white/80 text-[10px] font-bold">
                                        Anda
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-white/60 mt-0.5">{member.email}</div>
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  {member.isPrimarySuperAdmin ? (
                                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#242424] border border-white/10 font-bold text-white">
                                      <Lock className="w-3.5 h-3.5 text-[#E51E2B]" />
                                      <span>Super Admin</span>
                                    </div>
                                  ) : (
                                    <select
                                      aria-label={`Ubah peran ${member.email}`}
                                      disabled={busy}
                                      value={member.adminRole}
                                      onChange={(e) =>
                                        handleUpdateAdminRole(
                                          member,
                                          e.target.value as AdminSubRole
                                        )
                                      }
                                      className="min-h-[34px] px-2.5 rounded-lg bg-[#242424] border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-[#E51E2B]"
                                    >
                                      {ADMIN_ROLE_CHOICES.map((roleOpt) => (
                                        <option
                                          key={roleOpt}
                                          value={roleOpt}
                                          className="bg-[#1A1A1A] text-white"
                                        >
                                          {roleOpt}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <span
                                    className={`font-bold ${
                                      member.isActive ? 'text-emerald-400' : 'text-white/45'
                                    }`}
                                  >
                                    {member.isActive ? 'Aktif' : 'Nonaktif'}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  {member.isPrimarySuperAdmin ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/45">
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>Dilindungi</span>
                                    </span>
                                  ) : isSelf ? (
                                    <span className="text-[11px] font-semibold text-white/45">
                                      Sedang login
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        setDeleteTarget({
                                          title: 'Hapus akun admin?',
                                          message: `Akun admin "${member.fullName}" (${member.email}) akan dihapus permanen dari database.`,
                                          onConfirm: () => {
                                            handleDeleteAdminMember(member);
                                          },
                                        })
                                      }
                                      className="min-h-[34px] px-3 rounded-lg bg-[#331E20] hover:bg-[#46272A] disabled:opacity-50 inline-flex items-center gap-1.5 text-xs font-bold text-[#FCA5A5]"
                                      aria-label={`Hapus ${member.email}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Hapus</span>
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ORDER DETAIL MODAL */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-[1200] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[460px] bg-[#1A1A1A] rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/10 p-5 space-y-4 animate-slide-up">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-white/55">{selectedOrder.id}</div>
                <h3 className="text-base font-extrabold text-white truncate">
                  Detail Order · {ADMIN_SERVICE_LABELS[selectedOrder.service]}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-9 h-9 rounded-full bg-[#2A2A2A] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-2xl bg-[#222222] divide-y divide-white/[0.06] text-xs">
              <div className="flex justify-between px-4 py-2.5 gap-3">
                <span className="text-white/55">Pelanggan</span>
                <span className="font-semibold text-white">{selectedOrder.customerName}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 gap-3">
                <span className="text-white/55">Sumber / Kota</span>
                <span className="text-white/85">{selectedOrder.cityOrMeta}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 gap-3">
                <span className="text-white/55">Nominal</span>
                <span className="font-extrabold text-white tabular-nums">{selectedOrder.amountLabel}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 gap-3">
                <span className="text-white/55">Pembayaran</span>
                <span className="font-semibold text-white">{selectedOrder.paymentLabel}</span>
              </div>
              {selectedOrder.driverName && (
                <div className="flex justify-between px-4 py-2.5 gap-3">
                  <span className="text-white/55">Driver</span>
                  <span className="font-semibold text-white">{selectedOrder.driverName}</span>
                </div>
              )}
              <div className="px-4 py-2.5 space-y-1">
                <div className="text-white/55">Detail</div>
                <div className="text-white/90">{selectedOrder.detail}</div>
              </div>
              {selectedOrder.notes && (
                <div className="px-4 py-2.5 space-y-1">
                  <div className="text-white/55">Catatan</div>
                  <div className="text-white/80">{selectedOrder.notes}</div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ADMIN_ORDER_STATUS_META) as AdminUnifiedOrderStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleChangeOrderStatus(selectedOrder, st)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                    selectedOrder.status === st
                      ? 'bg-[#E51E2B] text-white border-[#E51E2B]'
                      : 'bg-[#262626] text-white/80 border-white/[0.08] hover:bg-[#323232]'
                  }`}
                >
                  {ADMIN_ORDER_STATUS_META[st].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CRUD MODALS */}
      {editingReview && (
        <ReviewFormModal
          initial={editingReview}
          onClose={() => setEditingReview(null)}
          onSave={(updated) => {
            onReviewsChange(
              reviews.map((item) => (item.id === updated.id ? updated : item))
            );
            setEditingReview(null);
            flashNotice(`Ulasan ${updated.orderId} diperbarui.`);
          }}
        />
      )}

      {videoModalOpen && (
        <VideoItemFormModal
          initial={editingVideo}
          onClose={() => setVideoModalOpen(false)}
          onSave={(video) => {
            const exists = videoCatalog.some((v) => v.id === video.id);
            onVideoCatalogChange(
              exists
                ? videoCatalog.map((v) => (v.id === video.id ? video : v))
                : [video, ...videoCatalog]
            );
            setVideoModalOpen(false);
            flashNotice(`Video "${video.title}" disimpan.`);
          }}
        />
      )}

      {videoServiceModalOpen && (
        <VideoServiceFormModal
          initial={editingVideoService}
          onClose={() => setVideoServiceModalOpen(false)}
          onSave={(pkg) => {
            const exists = videoServices.some((s) => s.id === pkg.id);
            onVideoServicesChange(
              exists
                ? videoServices.map((s) => (s.id === pkg.id ? pkg : s))
                : [...videoServices, pkg]
            );
            setVideoServiceModalOpen(false);
            flashNotice(`Paket jasa video "${pkg.title}" disimpan.`);
          }}
        />
      )}

      {promoModalOpen && (
        <PromoFormModal
          initial={editingPromo}
          onClose={() => setPromoModalOpen(false)}
          onSave={(promo) => {
            const exists = promos.some((p) => p.id === promo.id);
            onPromosChange(
              exists
                ? promos.map((p) => (p.id === promo.id ? promo : p))
                : [promo, ...promos]
            );
            setPromoModalOpen(false);
            flashNotice(`Promo ${promo.code} disimpan.`);
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          title={deleteTarget.title}
          message={deleteTarget.message}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={deleteTarget.onConfirm}
        />
      )}
    </div>
  );
}
