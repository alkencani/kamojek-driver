import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  UserCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  ApiDriverApplicant,
  ApiDriverDocType,
  ApiRealDriver,
  kamojekApi,
} from '../lib/api';
import { AdminDriverStatus } from '../types';
import { formatShortDate } from '../utils/format';

const DOC_META: Array<{ key: ApiDriverDocType; label: string }> = [
  { key: 'profil', label: 'Foto Profil' },
  { key: 'ktp', label: 'KTP' },
  { key: 'sim', label: 'SIM' },
  { key: 'stnk', label: 'STNK' },
  { key: 'skck', label: 'SKCK' },
];

const VEHICLE_TYPE_LABELS: Record<ApiRealDriver['vehicle_type'], string> = {
  motor: 'Motor',
  mobil: 'Mobil',
  kurir: 'Kurir',
};

function DriverDocThumbnail({
  userId,
  docType,
  label,
  available,
  onZoom,
}: {
  userId: string;
  docType: ApiDriverDocType;
  label: string;
  available: boolean;
  onZoom: (src: string, title: string) => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!available) return;

    setLoading(true);
    setError(false);
    kamojekApi
      .fetchAdminDriverDocumentBlobUrl(userId, docType)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = url;
        setBlobUrl(url);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
    };
  }, [userId, docType, available]);

  return (
    <div className="rounded-xl bg-[#222222] border border-white/[0.08] overflow-hidden flex flex-col">
      <div className="relative h-24 bg-[#171717] flex items-center justify-center overflow-hidden">
        {!available ? (
          <span className="text-[10px] text-white/40 px-2 text-center">Belum diupload</span>
        ) : loading ? (
          <div className="w-5 h-5 rounded-full border-2 border-white/20 border-t-[#E51E2B] animate-spin" />
        ) : error || !blobUrl ? (
          <div className="flex flex-col items-center gap-1 text-white/45 text-[10px]">
            <ImageIcon className="w-4 h-4" />
            <span>Gagal muat</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onZoom(blobUrl, label)}
            className="w-full h-full relative group focus:outline-none"
            aria-label={`Perbesar ${label}`}
          >
            <img
              src={blobUrl}
              alt={label}
              className="w-full h-full object-cover"
            />
            <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold gap-1">
              <ZoomIn className="w-3.5 h-3.5" />
              <span>Perbesar</span>
            </span>
          </button>
        )}
      </div>
      <div className="px-2 py-1.5 flex items-center justify-between gap-1 border-t border-white/[0.06]">
        <span className="text-[10.5px] font-bold text-white/85 truncate">{label}</span>
        {blobUrl && (
          <button
            type="button"
            onClick={() => onZoom(blobUrl, label)}
            className="text-[10px] font-bold text-[#FF8A92] hover:underline shrink-0"
          >
            Buka
          </button>
        )}
      </div>
    </div>
  );
}

interface AdminDriversSectionProps {
  realDrivers: ApiRealDriver[];
  applicants: ApiDriverApplicant[];
  loading: boolean;
  loadError: string | null;
  onRefresh: () => Promise<void>;
  onFlashNotice: (msg: string) => void;
}

export function AdminDriversSection({
  realDrivers,
  applicants,
  loading,
  loadError,
  onRefresh,
  onFlashNotice,
}: AdminDriversSectionProps) {
  const [applicantFilter, setApplicantFilter] = useState<'all' | 'pending' | 'rejected'>('all');
  const [verifyBusyId, setVerifyBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ApiDriverApplicant | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Image lightbox state
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);

  // Approved drivers filters & edit/delete modals
  const [driverSearch, setDriverSearch] = useState('');
  const [driverCityFilter, setDriverCityFilter] = useState('semua');
  const [driverStatusFilter, setDriverStatusFilter] = useState<'semua' | AdminDriverStatus>('semua');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [editingDriver, setEditingDriver] = useState<ApiRealDriver | null>(null);
  const [editVehicleModel, setEditVehicleModel] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editStatus, setEditStatus] = useState<AdminDriverStatus>('online');
  const [editRatingOverride, setEditRatingOverride] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ApiRealDriver | null>(null);

  const filteredApplicants = useMemo(() => {
    if (applicantFilter === 'all') return applicants;
    return applicants.filter((a) => a.verification_status === applicantFilter);
  }, [applicants, applicantFilter]);

  const pendingCount = useMemo(
    () => applicants.filter((a) => a.verification_status === 'pending').length,
    [applicants]
  );

  const driverCities = useMemo(() => {
    const set = new Set(realDrivers.map((d) => d.city).filter(Boolean));
    return ['semua', ...Array.from(set).sort()];
  }, [realDrivers]);

  const filteredDrivers = useMemo(() => {
    const q = driverSearch.trim().toLowerCase();
    return realDrivers.filter((d) => {
      if (driverCityFilter !== 'semua' && d.city !== driverCityFilter) return false;
      if (driverStatusFilter !== 'semua' && d.status !== driverStatusFilter) return false;
      if (!q) return true;
      return (
        d.full_name.toLowerCase().includes(q) ||
        d.email.toLowerCase().includes(q) ||
        d.plate_number.toLowerCase().includes(q) ||
        d.vehicle_model.toLowerCase().includes(q)
      );
    });
  }, [realDrivers, driverSearch, driverCityFilter, driverStatusFilter]);

  const handleApprove = async (app: ApiDriverApplicant) => {
    setVerifyBusyId(app.user_id);
    try {
      await kamojekApi.verifyAdminDriver(app.user_id, 'approved');
      await onRefresh();
      onFlashNotice(
        `Pendaftar ${app.full_name} disetujui dan masuk ke Daftar Driver.`
      );
    } catch (err) {
      onFlashNotice(
        err instanceof Error ? err.message : 'Gagal menyetujui pendaftar driver.'
      );
    } finally {
      setVerifyBusyId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setVerifyBusyId(rejectTarget.user_id);
    try {
      await kamojekApi.verifyAdminDriver(
        rejectTarget.user_id,
        'rejected',
        rejectReason.trim() || undefined
      );
      setRejectTarget(null);
      setRejectReason('');
      await onRefresh();
      onFlashNotice(`Pendaftaran ${rejectTarget.full_name} ditolak.`);
    } catch (err) {
      onFlashNotice(
        err instanceof Error ? err.message : 'Gagal menolak pendaftar driver.'
      );
    } finally {
      setVerifyBusyId(null);
    }
  };

  const handleStatusChange = async (d: ApiRealDriver, nextStatus: AdminDriverStatus) => {
    setActionBusyId(d.user_id);
    try {
      await kamojekApi.updateAdminDriverReal(d.user_id, { status: nextStatus });
      await onRefresh();
      onFlashNotice(`Status ${d.full_name} diubah ke ${nextStatus}.`);
    } catch (err) {
      onFlashNotice(
        err instanceof Error ? err.message : 'Gagal memperbarui status driver.'
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const openEditModal = useCallback((d: ApiRealDriver) => {
    setEditingDriver(d);
    setEditVehicleModel(d.vehicle_model);
    setEditCity(d.city);
    setEditStatus(d.status);
    setEditRatingOverride(
      typeof d.rating_override === 'number' ? Number(d.rating_override).toFixed(2) : ''
    );
    setEditError(null);
  }, []);

  const handleSaveDriverEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDriver) return;
    if (!editVehicleModel.trim() || !editCity.trim()) {
      setEditError('Model kendaraan dan kota wajib diisi.');
      return;
    }

    let parsedOverride: number | null = null;
    if (editRatingOverride.trim() !== '') {
      const n = parseFloat(editRatingOverride.replace(',', '.'));
      if (!Number.isFinite(n) || n < 1 || n > 5) {
        setEditError('Rating override harus antara 1.00 dan 5.00 (atau kosongkan).');
        return;
      }
      parsedOverride = Math.round(n * 100) / 100;
    }

    setActionBusyId(editingDriver.user_id);
    try {
      await kamojekApi.updateAdminDriverReal(editingDriver.user_id, {
        vehicleModel: editVehicleModel.trim(),
        city: editCity.trim(),
        status: editStatus,
        ratingOverride: parsedOverride,
      });
      setEditingDriver(null);
      await onRefresh();
      onFlashNotice(`Data driver ${editingDriver.full_name} diperbarui.`);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal memperbarui data driver.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteDriver = async () => {
    if (!deleteTarget) return;
    setActionBusyId(deleteTarget.user_id);
    try {
      await kamojekApi.deleteAdminDriverReal(deleteTarget.user_id);
      const deletedName = deleteTarget.full_name;
      setDeleteTarget(null);
      await onRefresh();
      onFlashNotice(`Driver ${deletedName} dihapus dari database.`);
    } catch (err) {
      setDeleteTarget(null);
      onFlashNotice(err instanceof Error ? err.message : 'Gagal menghapus driver.');
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {loadError && (
        <div className="rounded-xl bg-[#2A1719] border border-[#E51E2B]/50 p-3.5 flex items-start gap-2.5 text-xs text-[#FCA5A5]">
          <ShieldAlert className="w-4 h-4 text-[#E51E2B] shrink-0 mt-0.5" />
          <span>{loadError}</span>
        </div>
      )}

      {/* BAGIAN 1: VERIFIKASI PENDAFTAR NYATA */}
      <section className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#E51E2B]" />
                <span>Verifikasi Pendaftar Driver &amp; Kurir</span>
              </h2>
              {pendingCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-[#E51E2B] text-white text-[10.5px] font-extrabold tabular-nums">
                  {pendingCount} Menunggu
                </span>
              )}
            </div>
            <p className="text-[11px] text-white/60 mt-0.5">
              Data &amp; dokumen foto asli dari database backend. Setujui agar pendaftar dapat login ke Mode Driver/Kurir.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Filter status pendaftar"
              value={applicantFilter}
              onChange={(e) =>
                setApplicantFilter(e.target.value as 'all' | 'pending' | 'rejected')
              }
              className="min-h-[36px] px-3 rounded-lg bg-[#242424] border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-[#E51E2B]"
            >
              <option value="all" className="bg-[#1A1A1A]">Semua Pendaftar</option>
              <option value="pending" className="bg-[#1A1A1A]">Menunggu</option>
              <option value="rejected" className="bg-[#1A1A1A]">Ditolak</option>
            </select>
            <button
              type="button"
              onClick={() => onRefresh()}
              disabled={loading}
              className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {loading && applicants.length === 0 ? (
          <div className="p-8 text-center text-xs text-white/55">
            Memuat data pendaftar driver dari backend...
          </div>
        ) : filteredApplicants.length === 0 ? (
          <div className="p-8 text-center text-xs text-white/60">
            Belum ada pendaftar driver/kurir di backend.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filteredApplicants.map((app) => {
              const busy = verifyBusyId === app.user_id;
              const isRejected = app.verification_status === 'rejected';
              return (
                <article key={app.user_id} className="p-5 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm sm:text-base font-extrabold text-white">
                          {app.full_name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-extrabold ${
                            isRejected
                              ? 'bg-[#331E20] text-[#FCA5A5]'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {isRejected ? 'Ditolak' : 'Menunggu Verifikasi'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/[0.07] text-[10.5px] font-bold text-white/85">
                          {VEHICLE_TYPE_LABELS[app.vehicle_type]}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/75">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-white/50" />
                          <span>{app.email}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Phone className="w-3.5 h-3.5 text-white/50" />
                          <span>{app.phone || '-'}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-white/50" />
                          <span>{app.city}</span>
                        </span>
                      </div>

                      <div className="text-xs text-white/85 font-semibold">
                        Kendaraan: <span className="text-white">{app.vehicle_model}</span> · Plat:{' '}
                        <span className="font-mono text-[#FF8A92]">{app.plate_number}</span> · Daftar:{' '}
                        <span className="text-white/60 tabular-nums">
                          {formatShortDate(app.created_at)}
                        </span>
                      </div>

                      {isRejected && app.rejection_reason && (
                        <div className="text-xs text-[#FCA5A5] bg-[#2A1719] border border-[#E51E2B]/30 rounded-lg px-3 py-1.5 inline-block">
                          Alasan tolak: {app.rejection_reason}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejectTarget(app);
                          setRejectReason(app.rejection_reason || '');
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-[#331E20] hover:bg-[#46272A] disabled:opacity-50 text-xs font-extrabold text-[#FCA5A5] flex items-center gap-1.5"
                      >
                        <X className="w-4 h-4" />
                        <span>Tolak</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApprove(app)}
                        className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-extrabold text-white flex items-center gap-1.5"
                      >
                        <Check className="w-4 h-4" />
                        <span>{busy ? 'Memproses...' : 'Setujui'}</span>
                      </button>
                    </div>
                  </div>

                  {/* 5 Dokumen Foto Asli */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                    {DOC_META.map((doc) => (
                      <DriverDocThumbnail
                        key={`${app.user_id}-${doc.key}`}
                        userId={app.user_id}
                        docType={doc.key}
                        label={doc.label}
                        available={app.documents.includes(doc.key)}
                        onZoom={(src, title) =>
                          setLightbox({ src, title: `${title} — ${app.full_name}` })
                        }
                      />
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* BAGIAN 2: DAFTAR DRIVER NYATA (DISETUJUI ADMIN) */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-white">
              Daftar Driver Terdaftar ({realDrivers.length})
            </h2>
            <p className="text-[11px] text-white/55">
              Driver/kurir aktif yang telah disetujui dari database backend.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRefresh()}
            disabled={loading}
            className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1.5 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>

        {realDrivers.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={driverSearch}
                onChange={(e) => setDriverSearch(e.target.value)}
                placeholder="Cari driver / plat / email..."
                className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
              />
            </div>
            <select
              value={driverCityFilter}
              onChange={(e) => setDriverCityFilter(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white focus:outline-none"
            >
              {driverCities.map((c) => (
                <option key={c} value={c} className="bg-[#1A1A1A]">
                  {c === 'semua' ? 'Semua kota' : c}
                </option>
              ))}
            </select>
            <select
              value={driverStatusFilter}
              onChange={(e) => setDriverStatusFilter(e.target.value as 'semua' | AdminDriverStatus)}
              className="min-h-[42px] px-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white focus:outline-none"
            >
              <option value="semua" className="bg-[#1A1A1A]">Semua status</option>
              <option value="online" className="bg-[#1A1A1A]">Online</option>
              <option value="sibuk" className="bg-[#1A1A1A]">Sibuk</option>
              <option value="offline" className="bg-[#1A1A1A]">Offline</option>
            </select>
          </div>
        )}

        <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden">
          {loading && realDrivers.length === 0 ? (
            <div className="p-10 text-center text-xs text-white/55">
              Memuat daftar driver dari backend...
            </div>
          ) : realDrivers.length === 0 ? (
            <div className="p-10 text-center text-xs font-semibold text-white/65">
              Belum ada driver terdaftar di backend
            </div>
          ) : filteredDrivers.length === 0 ? (
            <div className="p-10 text-center text-xs text-white/55">
              Tidak ada driver yang cocok dengan filter pencarian.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-white/50 border-b border-white/[0.06]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Nama</th>
                    <th className="py-3 px-4 font-semibold">Kendaraan &amp; Plat</th>
                    <th className="py-3 px-4 font-semibold">Kota</th>
                    <th className="py-3 px-4 font-semibold text-right">Rating</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredDrivers.map((d) => {
                    const busy = actionBusyId === d.user_id;
                    const displayedRating =
                      typeof d.rating_override === 'number' ? d.rating_override : d.rating;
                    return (
                      <tr key={d.user_id} className="hover:bg-white/[0.03]">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-bold text-white">{d.full_name}</div>
                          <div className="text-white/55 text-[11px]">{d.email}</div>
                          <div className="text-white/45 tabular-nums text-[11px]">
                            {d.phone || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-white/90">
                            {d.vehicle_model} ({VEHICLE_TYPE_LABELS[d.vehicle_type]})
                          </div>
                          <div className="text-white/45 font-mono">{d.plate_number}</div>
                        </td>
                        <td className="py-3 px-4 text-white/80 whitespace-nowrap">{d.city}</td>
                        <td className="py-3 px-4 text-right font-bold tabular-nums text-white">
                          <div className="inline-flex items-center gap-1 justify-end">
                            <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                            <span>{Number(displayedRating).toFixed(2)}</span>
                          </div>
                          {typeof d.rating_override === 'number' && (
                            <div className="text-[10px] font-semibold text-[#F59E0B]">
                              Override
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <select
                            aria-label={`Status ${d.full_name}`}
                            disabled={busy}
                            value={d.status}
                            onChange={(e) =>
                              handleStatusChange(d, e.target.value as AdminDriverStatus)
                            }
                            className={`min-h-[34px] px-2.5 rounded-lg bg-[#242424] border border-white/10 text-xs font-bold ${
                              d.status === 'online'
                                ? 'text-emerald-400'
                                : d.status === 'sibuk'
                                  ? 'text-amber-300'
                                  : 'text-white/55'
                            }`}
                          >
                            <option value="online" className="bg-[#1A1A1A] text-white">
                              Online
                            </option>
                            <option value="sibuk" className="bg-[#1A1A1A] text-white">
                              Sibuk
                            </option>
                            <option value="offline" className="bg-[#1A1A1A] text-white">
                              Offline
                            </option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              aria-label={`Edit ${d.full_name}`}
                              onClick={() => openEditModal(d)}
                              className="w-8 h-8 rounded-lg bg-[#262626] hover:bg-[#343434] flex items-center justify-center text-white"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              aria-label={`Hapus ${d.full_name}`}
                              onClick={() => setDeleteTarget(d)}
                              className="w-8 h-8 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* IMAGE LIGHTBOX MODAL */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[1250] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          onClick={() => setLightbox(null)}
        >
          <div
            className="w-full max-w-3xl rounded-3xl bg-[#181818] border border-white/15 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
              <h3 className="text-sm font-extrabold text-white truncate">{lightbox.title}</h3>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Tutup pratinjau foto"
                className="w-9 h-9 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#101010] flex items-center justify-center max-h-[78dvh]">
              <img
                src={lightbox.src}
                alt={lightbox.title}
                className="max-w-full max-h-[70dvh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* REJECT REASON MODAL */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-[1250] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-[440px] bg-[#1A1A1A] rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/10 p-5 space-y-4 animate-slide-up"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-white/55">Verifikasi Pendaftar</div>
                <h3 className="text-base font-extrabold text-white">
                  Tolak Pendaftaran {rejectTarget.full_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="w-9 h-9 rounded-full bg-[#2A2A2A] flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="reject-reason-input" className="block text-xs font-semibold text-white/80 mb-1">
                Alasan penolakan (opsional)
              </label>
              <textarea
                id="reject-reason-input"
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Foto SIM kurang jelas / buram."
                className="w-full p-3 rounded-xl bg-[#262626] border border-white/[0.09] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
              />
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2A2A2A] text-sm font-bold text-white"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={verifyBusyId === rejectTarget.user_id}
                className="flex-1 min-h-[44px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white"
              >
                {verifyBusyId === rejectTarget.user_id ? 'Menyimpan...' : 'Tolak Pendaftar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT REAL DRIVER MODAL */}
      {editingDriver && (
        <div
          className="fixed inset-0 z-[1250] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveDriverEdit}
            className="w-full max-w-[460px] bg-[#1A1A1A] rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/10 p-5 space-y-4 animate-slide-up"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-white/55">Edit Driver Backend</div>
                <h3 className="text-base font-extrabold text-white truncate">
                  {editingDriver.full_name} · {editingDriver.plate_number}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingDriver(null)}
                className="w-9 h-9 rounded-full bg-[#2A2A2A] flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <p className="text-xs font-semibold text-[#FCA5A5]">{editError}</p>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-white/80 mb-1">
                  Model kendaraan
                </label>
                <input
                  value={editVehicleModel}
                  onChange={(e) => setEditVehicleModel(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.09] text-sm text-white focus:outline-none focus:border-[#E51E2B]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-white/80 mb-1">
                    Kota operasi
                  </label>
                  <input
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.09] text-sm text-white focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/80 mb-1">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as AdminDriverStatus)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#262626] border border-white/[0.09] text-sm text-white focus:outline-none focus:border-[#E51E2B]"
                  >
                    <option value="online" className="bg-[#1A1A1A]">Online</option>
                    <option value="sibuk" className="bg-[#1A1A1A]">Sibuk</option>
                    <option value="offline" className="bg-[#1A1A1A]">Offline</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/80 mb-1">
                  Override rating tampil (1.00 – 5.00, kosongkan = otomatis)
                </label>
                <input
                  type="number"
                  min="1"
                  max="5"
                  step="0.05"
                  value={editRatingOverride}
                  onChange={(e) => setEditRatingOverride(e.target.value)}
                  placeholder="Kosongkan untuk rating default"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.09] text-sm text-white focus:outline-none focus:border-[#E51E2B]"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setEditingDriver(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2A2A2A] text-sm font-bold text-white"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={actionBusyId === editingDriver.user_id}
                className="flex-1 min-h-[44px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white"
              >
                {actionBusyId === editingDriver.user_id ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE REAL DRIVER CONFIRMATION */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[1250] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[440px] bg-[#1A1A1A] rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/10 p-5 space-y-4 animate-slide-up">
            <div>
              <div className="text-[11px] text-white/55">Konfirmasi penghapusan</div>
              <h3 className="text-base font-extrabold text-white">Hapus driver?</h3>
            </div>
            <p className="text-sm text-white/80 leading-relaxed">
              Akun driver <strong>{deleteTarget.full_name}</strong> ({deleteTarget.plate_number}) akan dihapus permanen dari database backend.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2A2A2A] text-sm font-bold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actionBusyId === deleteTarget.user_id}
                onClick={handleDeleteDriver}
                className="flex-1 min-h-[44px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
