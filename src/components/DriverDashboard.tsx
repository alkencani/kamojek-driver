import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  BellRing,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Navigation,
  Power,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  TrendingUp,
  User,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { AppTheme } from '../hooks/useTheme';
import {
  AdminDriver,
  AdminDriverStatus,
  DriverReview,
  DriverTripStep,
  RegionCity,
  RideOrder,
  SimulatedDriverOrder,
} from '../types';
import {
  ApiDriverDocType,
  ApiDriverProfile,
  ApiDriverVehicleType,
  ApiUser,
  getAuthToken,
  kamojekApi,
  setAuthToken,
} from '../lib/api';
import { getDriverDisplayedRating } from '../data/admin';
import { formatDistance, formatRupiah, haversineKm } from '../utils/format';
import { DriverMapView } from './DriverMapView';
import { QrisBadge, ServiceLineIcon } from './Icons';

interface DriverDashboardProps {
  online: boolean;
  onToggleOnline: () => void;
  activeCityLabel: string;
  activeRegion: RegionCity | null;
  drivers: AdminDriver[];
  reviews: DriverReview[];
  customerRideOrders: RideOrder[];
  theme: AppTheme;
  onToggleTheme: () => void;
  onExitToCustomer: () => void;
  onNotify: (
    title: string,
    body: string,
    opts?: { orderId?: string; serviceLabel?: string; statusLabel?: string }
  ) => void;
  onAcceptCustomerOrder: (orderId: string, driver: AdminDriver) => void;
  onCompleteCustomerOrder: (orderId: string) => void;
  onAddSimulatedReview: (review: DriverReview) => void;
  onUpdateDriverStatus?: (driverId: string, status: AdminDriverStatus) => void;
}

const DRIVER_SIM_STORAGE_KEY = 'kamoj_v3_driver_sim_completed_v1';

const DRIVER_DOC_SLOTS: {
  key: ApiDriverDocType;
  label: string;
  hint: string;
}[] = [
  { key: 'profil', label: 'Foto Profil', hint: 'Wajah jelas tanpa masker' },
  { key: 'ktp', label: 'Foto KTP', hint: 'NIK & nama terbaca jelas' },
  { key: 'sim', label: 'Foto SIM', hint: 'SIM A/C aktif & jelas' },
  { key: 'stnk', label: 'Foto STNK', hint: 'Nomor plat & pajak terbaca' },
  { key: 'skck', label: 'Foto SKCK', hint: 'SKCK aktif / terbaru' },
];

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function compressDriverPhotoFile(file: File): Promise<{
  dataUrl: string;
  fileName: string;
  sizeKb: number;
}> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error('Format foto harus JPG, PNG, atau WEBP.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file foto maksimal 10 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('File bukan gambar yang valid.'));
    image.src = rawDataUrl;
  });

  const maxSide = 1200;
  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;
  if (targetW > maxSide || targetH > maxSide) {
    const scale = maxSide / Math.max(targetW, targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar.');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let outUrl = canvas.toDataURL('image/jpeg', 0.82);
  if (file.type === 'image/png' && file.size <= 350 * 1024 && targetW <= 900 && targetH <= 900) {
    const pngUrl = canvas.toDataURL('image/png');
    if (pngUrl.length < 1_400_000) {
      outUrl = pngUrl;
    }
  }
  if (outUrl.length > 2_300_000) {
    outUrl = canvas.toDataURL('image/jpeg', 0.65);
  }
  if (outUrl.length > 2_500_000) {
    throw new Error('Ukuran foto setelah kompresi masih terlalu besar. Pilih foto yang lebih kecil.');
  }

  const approxBytes = Math.round((outUrl.length * 3) / 4);
  return {
    dataUrl: outUrl,
    fileName: file.name || 'dokumen.jpg',
    sizeKb: Math.max(1, Math.round(approxBytes / 1024)),
  };
}

const SAMPLE_CUSTOMER_NAMES = [
  'Siti Rahma',
  'Rina Wijaya',
  'Dimas Prasetyo',
  'Nadia Putri',
  'Bagus Setiawan',
];

const SAMPLE_NOTES = [
  'Saya tunggu di depan gerbang utama pakai jaket hitam.',
  'Tolong kabari lewat chat saat sudah dekat titik jemput.',
  'Titip dokumen amplop cokelat untuk resepsionis lobby.',
  'Ada bawa 1 tas belanja sedang, muat rapi.',
];

const SAMPLE_REVIEW_COMMENTS = [
  'Driver cepat sampai, berkendara halus dan sopan sekali.',
  'Kendaraan bersih dan wangi, komunikasi jelas dari awal jemput.',
  'Rute dipilih sangat lancar dan mengantar sampai tepat depan pintu.',
  'Ramah dan tepat waktu, sangat nyaman pakai KamOjek.',
];

const SAMPLE_REVIEW_TAGS: string[][] = [
  ['Ramah', 'Cepat', 'Aman'],
  ['Bersih', 'Aman', 'Ramah'],
  ['Cepat', 'Aman'],
  ['Ramah', 'Bersih', 'Cepat'],
];

const TRIP_STEPS: { id: DriverTripStep; label: string }[] = [
  { id: 'menuju_jemput', label: 'Jalan ke jemput' },
  { id: 'tiba_di_jemput', label: 'Tiba' },
  { id: 'menuju_tujuan', label: 'Jalan ke tujuan' },
  { id: 'selesai', label: 'Selesai' },
];

function buildSimulatedIncomingOrder(
  driver: AdminDriver,
  region: RegionCity | null,
  cityLabel: string,
  seq: number
): SimulatedDriverOrder {
  const vehicleLower = driver.vehicle.toLowerCase();
  const service: 'motor' | 'mobil' | 'kurir' = vehicleLower.includes('mobil')
    ? 'mobil'
    : vehicleLower.includes('kurir')
      ? 'kurir'
      : 'motor';
  const vehicleName = service === 'mobil' ? 'Mobil' : service === 'kurir' ? 'Kurir' : 'Motor';

  const center = region?.center || { lat: -6.2088, lng: 106.8456 };
  const suggested = region?.suggestedPlaces || [];
  const pIndex = seq % Math.max(1, suggested.length);
  const dIndex = (seq + 1) % Math.max(1, suggested.length);

  const pickup =
    suggested[pIndex] || {
      id: `drv-p-${seq}`,
      name: `Jl. Utama ${cityLabel} No. ${12 + (seq % 20)}`,
      address: `${cityLabel}, Indonesia`,
      lat: center.lat + 0.0048,
      lng: center.lng - 0.0042,
    };

  let destination =
    suggested[dIndex] && suggested[dIndex].id !== pickup.id
      ? suggested[dIndex]
      : {
          id: `drv-d-${seq}`,
          name: `Pusat Perbelanjaan ${cityLabel}`,
          address: `${cityLabel}, Indonesia`,
          lat: center.lat - 0.011,
          lng: center.lng + 0.012,
        };

  if (
    Math.abs(pickup.lat - destination.lat) < 0.002 &&
    Math.abs(pickup.lng - destination.lng) < 0.002
  ) {
    destination = {
      ...destination,
      lat: pickup.lat - 0.014,
      lng: pickup.lng + 0.016,
    };
  }

  const distanceKm = Math.max(1.4, Number(haversineKm(pickup, destination).toFixed(1)));
  const base = service === 'mobil' ? 14000 : service === 'kurir' ? 11000 : 9000;
  const perKm = service === 'mobil' ? 4500 : 2500;
  const fareOffered = Math.round((base + distanceKm * perKm) / 500) * 500;
  const paymentMethod = seq % 2 === 0 ? 'qris' : 'tunai';

  return {
    id: `DRV-SIM-${String(100 + (seq % 899))}`,
    createdAt: new Date().toISOString(),
    service,
    vehicleName,
    customerName: SAMPLE_CUSTOMER_NAMES[seq % SAMPLE_CUSTOMER_NAMES.length],
    pickup,
    destination,
    distanceKm,
    fareOffered,
    paymentMethod,
    paymentStatus: paymentMethod === 'qris' ? 'paid_simulasi' : 'unpaid',
    notes: SAMPLE_NOTES[seq % SAMPLE_NOTES.length],
    status: 'menunggu',
    isSample: true,
  };
}

export function DriverDashboard({
  online,
  onToggleOnline,
  activeCityLabel,
  activeRegion,
  reviews,
  customerRideOrders,
  theme,
  onToggleTheme,
  onExitToCustomer,
  onNotify,
  onAcceptCustomerOrder,
  onCompleteCustomerOrder,
  onAddSimulatedReview,
}: DriverDashboardProps) {
  // Real Driver/Kurir Auth Session (from backend DB, strictly approved-only)
  const [driverSession, setDriverSession] = useState<{
    user: ApiUser;
    profile: ApiDriverProfile;
  } | null>(null);
  const [checkingSession, setCheckingSession] = useState<boolean>(() => Boolean(getAuthToken()));

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Registration form state
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regVehicleType, setRegVehicleType] = useState<ApiDriverVehicleType>('motor');
  const [regVehicleModel, setRegVehicleModel] = useState('');
  const [regPlateNumber, setRegPlateNumber] = useState('');
  const [regCity, setRegCity] = useState(activeCityLabel);
  const [regDocs, setRegDocs] = useState<
    Partial<Record<ApiDriverDocType, { dataUrl: string; fileName: string; sizeKb: number }>>
  >({});
  const [regCompressingDoc, setRegCompressingDoc] = useState<ApiDriverDocType | null>(null);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccessMessage, setRegSuccessMessage] = useState<string | null>(null);

  // Workspace state (when authenticated)
  const [activeTab, setActiveTab] = useState<'order' | 'pendapatan' | 'ulasan'>('order');
  const [activeOrder, setActiveOrder] = useState<SimulatedDriverOrder | null>(null);
  const [linkedCustomerOrderId, setLinkedCustomerOrderId] = useState<string | null>(null);
  const [lastCompletedFeedback, setLastCompletedFeedback] = useState<{
    order: SimulatedDriverOrder;
    review: DriverReview;
  } | null>(null);
  const [completedHistory, setCompletedHistory] = useState<SimulatedDriverOrder[]>(() => {
    try {
      const raw = window.localStorage.getItem(DRIVER_SIM_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage read failure
    }
    return [];
  });

  const seqRef = useRef(1);

  useEffect(() => {
    if (!regCity && activeCityLabel) {
      setRegCity(activeCityLabel);
    }
  }, [activeCityLabel, regCity]);

  // Resume active in-memory driver session on mount if token exists
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }
    let cancelled = false;
    kamojekApi
      .me()
      .then((res) => {
        if (cancelled) return;
        if (
          res.user.role === 'driver' &&
          res.driverProfile &&
          res.driverProfile.verification_status === 'approved'
        ) {
          setDriverSession({
            user: res.user as ApiUser,
            profile: res.driverProfile,
          });
        }
      })
      .catch(() => {
        // Token expired or not driver role — show login screen
      })
      .finally(() => {
        if (!cancelled) setCheckingSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DRIVER_SIM_STORAGE_KEY,
        JSON.stringify(completedHistory.slice(0, 20))
      );
    } catch {
      // Ignore storage write failure
    }
  }, [completedHistory]);

  const activeDriver: AdminDriver | null = useMemo(() => {
    if (!driverSession) return null;
    const svcLabel =
      driverSession.profile.vehicle_type === 'mobil'
        ? 'Mobil'
        : driverSession.profile.vehicle_type === 'kurir'
          ? 'Kurir'
          : 'Motor';
    return {
      id: driverSession.user.id,
      name: driverSession.user.full_name,
      email: driverSession.user.email,
      vehicle: `${driverSession.profile.vehicle_model} (${svcLabel})`,
      plate: driverSession.profile.plate_number,
      rating: driverSession.profile.rating_override ?? driverSession.profile.rating,
      ratingOverride: driverSession.profile.rating_override ?? undefined,
      city: driverSession.profile.city || activeCityLabel,
      phone: driverSession.user.phone || '-',
      status: online ? 'online' : 'offline',
      isSample: false,
    };
  }, [driverSession, activeCityLabel, online]);

  const handleToggleDriverOnline = () => {
    const nextOnline = !online;
    onToggleOnline();
    if (driverSession) {
      const nextStatus: AdminDriverStatus =
        activeOrder?.status === 'diterima' ? 'sibuk' : nextOnline ? 'online' : 'offline';
      kamojekApi
        .updateDriverStatus(nextStatus, driverSession.profile.city)
        .then((res) => {
          setDriverSession((prev) =>
            prev ? { ...prev, profile: res.driverProfile } : prev
          );
        })
        .catch(() => {
          // Non-blocking sync warning
        });
    }
  };

  const handleDriverLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!loginEmail.trim() || !loginPassword) {
      setLoginError('Masukkan email dan kata sandi driver/kurir.');
      return;
    }
    setLoginLoading(true);
    try {
      const res = await kamojekApi.driverLogin(loginEmail.trim(), loginPassword);
      setAuthToken(res.token);
      setDriverSession({ user: res.user, profile: res.driverProfile });
      setLoginPassword('');
      if (res.driverProfile.status === 'online' && !online) {
        onToggleOnline();
      }
      onNotify(
        'Login Mitra Berhasil',
        `Selamat bekerja, ${res.user.full_name} (${res.driverProfile.plate_number}).`,
        { serviceLabel: 'Mode Driver', statusLabel: 'Terverifikasi' }
      );
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk. Periksa email, kata sandi, atau status persetujuan Admin.'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handlePickDocumentFile = async (
    docType: ApiDriverDocType,
    file: File | undefined
  ) => {
    if (!file) return;
    setRegError(null);
    setRegCompressingDoc(docType);
    try {
      const compressed = await compressDriverPhotoFile(file);
      setRegDocs((prev) => ({
        ...prev,
        [docType]: compressed,
      }));
    } catch (err) {
      setRegError(
        err instanceof Error ? err.message : `Gagal memproses foto ${docType.toUpperCase()}.`
      );
    } finally {
      setRegCompressingDoc(null);
    }
  };

  const handleDriverRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccessMessage(null);

    const trimmedName = regFullName.trim();
    const trimmedEmail = regEmail.trim().toLowerCase();
    const trimmedPhone = regPhone.trim();
    const trimmedModel = regVehicleModel.trim();
    const trimmedPlate = regPlateNumber.trim().toUpperCase();
    const trimmedCity = (regCity || activeCityLabel).trim();

    if (trimmedName.length < 2) {
      setRegError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!trimmedEmail.includes('@')) {
      setRegError('Format email tidak valid.');
      return;
    }
    if (trimmedPhone.length < 8) {
      setRegError('Nomor HP / WhatsApp minimal 8 digit.');
      return;
    }
    if (regPassword.length < 8) {
      setRegError('Kata sandi minimal 8 karakter.');
      return;
    }
    if (trimmedModel.length < 2) {
      setRegError('Masukkan merek & tipe kendaraan (contoh: Honda Vario 160).');
      return;
    }
    if (trimmedPlate.length < 4) {
      setRegError('Masukkan nomor plat kendaraan yang valid.');
      return;
    }

    for (const slot of DRIVER_DOC_SLOTS) {
      if (!regDocs[slot.key]?.dataUrl) {
        setRegError(`Wajib unggah ${slot.label} sebelum mengirim pendaftaran.`);
        return;
      }
    }

    setRegLoading(true);
    try {
      const res = await kamojekApi.driverRegister({
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        password: regPassword,
        vehicleType: regVehicleType,
        vehicleModel: trimmedModel,
        plateNumber: trimmedPlate,
        city: trimmedCity,
        documents: {
          profil: {
            dataUrl: regDocs.profil!.dataUrl,
            fileName: regDocs.profil!.fileName,
          },
          ktp: {
            dataUrl: regDocs.ktp!.dataUrl,
            fileName: regDocs.ktp!.fileName,
          },
          sim: {
            dataUrl: regDocs.sim!.dataUrl,
            fileName: regDocs.sim!.fileName,
          },
          stnk: {
            dataUrl: regDocs.stnk!.dataUrl,
            fileName: regDocs.stnk!.fileName,
          },
          skck: {
            dataUrl: regDocs.skck!.dataUrl,
            fileName: regDocs.skck!.fileName,
          },
        },
      });
      setRegSuccessMessage(
        res.message ||
          'Pendaftaran berhasil dikirim. Menunggu verifikasi Admin sebelum akun dapat masuk.'
      );
      setLoginEmail(trimmedEmail);
      setRegPassword('');
      setRegFullName('');
      setRegEmail('');
      setRegPhone('');
      setRegVehicleModel('');
      setRegPlateNumber('');
      setRegDocs({});
    } catch (err) {
      setRegError(
        err instanceof Error
          ? err.message
          : 'Pendaftaran gagal disimpan ke backend. Coba lagi.'
      );
    } finally {
      setRegLoading(false);
    }
  };

  const handleDriverLogout = () => {
    if (online) {
      kamojekApi.updateDriverStatus('offline').catch(() => {});
      onToggleOnline();
    }
    setAuthToken(null);
    setDriverSession(null);
    setActiveOrder(null);
    setLinkedCustomerOrderId(null);
    setLastCompletedFeedback(null);
  };

  // Check if any customer order is waiting in 'mencari'
  const waitingCustomerOrder = useMemo(
    () => customerRideOrders.find((o) => o.status === 'mencari') || null,
    [customerRideOrders]
  );

  const triggerSimulatedOrder = (quietIfBusy = false) => {
    if (!online || !activeDriver) return;
    if (activeOrder && quietIfBusy) return;
    setLastCompletedFeedback(null);

    if (waitingCustomerOrder && !linkedCustomerOrderId) {
      const svc: 'motor' | 'mobil' | 'kurir' =
        waitingCustomerOrder.vehicleId === 'mobil'
          ? 'mobil'
          : waitingCustomerOrder.vehicleId === 'kurir'
            ? 'kurir'
            : 'motor';
      const mapped: SimulatedDriverOrder = {
        id: waitingCustomerOrder.id,
        createdAt: waitingCustomerOrder.createdAt,
        service: svc,
        vehicleName: waitingCustomerOrder.vehicleName,
        customerName: 'Pelanggan KamOjek',
        pickup: waitingCustomerOrder.pickup,
        destination: waitingCustomerOrder.destination,
        distanceKm: waitingCustomerOrder.distanceKm,
        fareOffered: waitingCustomerOrder.fareOffered,
        paymentMethod: waitingCustomerOrder.paymentMethod,
        paymentStatus: waitingCustomerOrder.paymentStatus,
        notes: waitingCustomerOrder.courier?.comment,
        status: 'menunggu',
        isSample: true,
      };
      setLinkedCustomerOrderId(waitingCustomerOrder.id);
      setActiveOrder(mapped);
      onNotify(
        `Order ${mapped.vehicleName} masuk!`,
        `${mapped.pickup.name} → ${mapped.destination.name} (${formatRupiah(mapped.fareOffered)})`,
        {
          orderId: mapped.id,
          serviceLabel: mapped.vehicleName,
          statusLabel: 'Order masuk',
        }
      );
      return;
    }

    seqRef.current += 1;
    const nextOrder = buildSimulatedIncomingOrder(
      activeDriver,
      activeRegion,
      activeCityLabel,
      seqRef.current
    );
    setLinkedCustomerOrderId(null);
    setActiveOrder(nextOrder);
    onNotify(
      `Order ${nextOrder.vehicleName} masuk (Simulasi)`,
      `${nextOrder.pickup.name} → ${nextOrder.destination.name} · ${formatRupiah(nextOrder.fareOffered)}`,
      {
        orderId: nextOrder.id,
        serviceLabel: nextOrder.vehicleName,
        statusLabel: 'Order masuk',
      }
    );
  };

  // Automatically deliver a simulated incoming order shortly after going Online
  useEffect(() => {
    if (!activeDriver || !online || activeOrder || lastCompletedFeedback) return;
    const timer = window.setTimeout(() => {
      triggerSimulatedOrder(true);
    }, 1800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, activeOrder, lastCompletedFeedback, activeDriver?.id, activeCityLabel]);

  const handleDeclineOrder = () => {
    if (!activeOrder) return;
    const declinedId = activeOrder.id;
    setActiveOrder(null);
    setLinkedCustomerOrderId(null);
    onNotify(
      'Order ditolak (Simulasi)',
      `Order ${declinedId} dilewati. Menunggu order berikutnya.`,
      {
        orderId: declinedId,
        statusLabel: 'Ditolak',
      }
    );
  };

  const handleAcceptOrder = () => {
    if (!activeOrder || !activeDriver) return;
    const accepted: SimulatedDriverOrder = {
      ...activeOrder,
      status: 'diterima',
      tripStep: 'menuju_jemput',
    };
    setActiveOrder(accepted);
    if (linkedCustomerOrderId) {
      onAcceptCustomerOrder(linkedCustomerOrderId, activeDriver);
    }
    onNotify(
      'Order diterima · Jalan ke jemput',
      `${activeDriver.name} menuju ${accepted.pickup.name}.`,
      {
        orderId: accepted.id,
        serviceLabel: accepted.vehicleName,
        statusLabel: 'Jalan ke jemput',
      }
    );
  };

  const handleAdvanceTrip = () => {
    if (!activeOrder || activeOrder.status !== 'diterima' || !activeDriver) return;
    const step = activeOrder.tripStep || 'menuju_jemput';

    if (step === 'menuju_jemput') {
      setActiveOrder({ ...activeOrder, tripStep: 'tiba_di_jemput' });
      onNotify(
        'Sudah tiba di titik jemput',
        `Kabari ${activeOrder.customerName} di ${activeOrder.pickup.name}.`,
        {
          orderId: activeOrder.id,
          serviceLabel: activeOrder.vehicleName,
          statusLabel: 'Tiba di jemput',
        }
      );
    } else if (step === 'tiba_di_jemput') {
      setActiveOrder({ ...activeOrder, tripStep: 'menuju_tujuan' });
      onNotify(
        'Perjalanan ke tujuan dimulai',
        `Menuju ${activeOrder.destination.name} (${formatDistance(activeOrder.distanceKm)}).`,
        {
          orderId: activeOrder.id,
          serviceLabel: activeOrder.vehicleName,
          statusLabel: 'Jalan ke tujuan',
        }
      );
    } else if (step === 'menuju_tujuan') {
      const finished: SimulatedDriverOrder = {
        ...activeOrder,
        status: 'selesai',
        tripStep: 'selesai',
        completedAt: new Date().toISOString(),
      };
      setCompletedHistory((prev) => [finished, ...prev]);

      if (linkedCustomerOrderId) {
        onCompleteCustomerOrder(linkedCustomerOrderId);
        setLinkedCustomerOrderId(null);
      }

      const idx = completedHistory.length;
      const newReview: DriverReview = {
        id: `rev-drv-${Date.now()}`,
        orderId: finished.id,
        service: finished.service,
        driverId: activeDriver.id,
        driverName: activeDriver.name,
        customerName: finished.customerName,
        rating: idx % 4 === 2 ? 4 : 5,
        tags: SAMPLE_REVIEW_TAGS[idx % SAMPLE_REVIEW_TAGS.length],
        comment: SAMPLE_REVIEW_COMMENTS[idx % SAMPLE_REVIEW_COMMENTS.length],
        createdAt: new Date().toISOString(),
        hidden: false,
        isSample: true,
      };
      onAddSimulatedReview(newReview);

      setActiveOrder(null);
      setLastCompletedFeedback({ order: finished, review: newReview });
      onNotify(
        'Order selesai · Pendapatan bertambah!',
        `${formatRupiah(finished.fareOffered)} tercatat di Pendapatan Hari Ini (Simulasi).`,
        {
          orderId: finished.id,
          serviceLabel: finished.vehicleName,
          statusLabel: 'Selesai',
        }
      );
    }
  };

  // Simulated today's earnings (completed trips in this session)
  const sessionEarnings = completedHistory.reduce((sum, item) => sum + item.fareOffered, 0);
  const totalTodayEarnings = sessionEarnings;
  const totalTodayTrips = completedHistory.length;
  const netDriverEarnings = Math.round(totalTodayEarnings * 0.85);
  const qrisTodayTotal = completedHistory
    .filter((i) => i.paymentMethod === 'qris')
    .reduce((sum, i) => sum + i.fareOffered, 0);
  const cashTodayTotal = totalTodayEarnings - qrisTodayTotal;

  const displayedRating = activeDriver
    ? getDriverDisplayedRating(activeDriver, reviews)
    : 5.0;
  const driverReviewList = useMemo(() => {
    if (!activeDriver) return [];
    const visible = reviews.filter((r) => !r.hidden);
    return visible.filter(
      (r) =>
        r.driverId === activeDriver.id ||
        r.driverName.toLowerCase() === activeDriver.name.toLowerCase()
    );
  }, [reviews, activeDriver]);

  const mapVehicleKind: 'motor' | 'mobil' =
    driverSession?.profile.vehicle_type === 'mobil' ? 'mobil' : 'motor';

  const currentStepIndex = activeOrder?.tripStep
    ? TRIP_STEPS.findIndex((s) => s.id === activeOrder.tripStep)
    : -1;

  // UNAUTHENTICATED SCREEN: REAL DRIVER/KURIR LOGIN & REGISTRATION (WITH 5 PHOTOS)
  if (!driverSession || !activeDriver) {
    const uploadedCount = DRIVER_DOC_SLOTS.filter((s) => Boolean(regDocs[s.key]?.dataUrl)).length;

    return (
      <div className="fixed inset-0 z-[950] bg-[#141414] text-white flex flex-col overflow-hidden">
        {/* Top Bar (with Beranda Customer button preserved outside Admin area) */}
        <header className="shrink-0 bg-[#181818] border-b border-white/12 px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onExitToCustomer}
              className="min-h-[40px] px-3 rounded-xl bg-[#242424] hover:bg-[#303030] border border-white/12 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Beranda Customer</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-white tracking-tight truncate">
                  Mitra Driver &amp; Kurir KamOjek
                </h1>
              </div>
              <div className="text-[11px] font-semibold text-white/70 truncate">
                Pendaftaran &amp; Login Akun Terverifikasi Admin
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
            className="h-10 px-3 rounded-xl bg-[#242424] hover:bg-[#303030] border border-white/12 text-xs font-bold text-white flex items-center gap-1.5 transition-colors shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-[#E51E2B]" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#E51E2B]" />
            )}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
          </button>
        </header>

        {/* Scrollable Auth & Registration Container */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div className="max-w-xl mx-auto space-y-4 pb-8">
            {checkingSession ? (
              <div className="rounded-3xl bg-[#181818] border border-white/12 p-8 text-center space-y-3">
                <Loader2 className="w-7 h-7 animate-spin text-[#E51E2B] mx-auto" />
                <div className="text-sm font-bold text-white">Memeriksa sesi driver...</div>
              </div>
            ) : (
              <>
                {/* Mode Tabs */}
                <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#181818] border border-white/12">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setRegError(null);
                    }}
                    className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors ${
                      authMode === 'login'
                        ? 'bg-[#E51E2B] text-white shadow-sm kamoj-keep-white'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span>Masuk Driver / Kurir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setLoginError(null);
                    }}
                    className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors ${
                      authMode === 'register'
                        ? 'bg-[#E51E2B] text-white shadow-sm kamoj-keep-white'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>Daftar Mitra Baru</span>
                  </button>
                </div>

                {authMode === 'login' ? (
                  <form
                    onSubmit={handleDriverLoginSubmit}
                    className="rounded-3xl bg-[#181818] border border-white/12 p-5 sm:p-6 space-y-4 shadow-xl"
                  >
                    <div>
                      <h2 className="text-lg font-extrabold text-white">
                        Masuk Mode Driver / Kurir
                      </h2>
                      <p className="text-xs font-medium text-white/75 mt-1 leading-relaxed">
                        Hanya akun mitra yang sudah mendaftar dan disetujui Admin di panel
                        Verifikasi Pendaftar yang dapat masuk.
                      </p>
                    </div>

                    {regSuccessMessage && (
                      <div className="p-3.5 rounded-2xl bg-[#242424] border border-[#22C55E]/50 flex items-start gap-2.5 text-xs font-semibold text-white">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                        <span>{regSuccessMessage}</span>
                      </div>
                    )}

                    {loginError && (
                      <div className="p-3.5 rounded-2xl bg-[#2E1417] border border-[#E51E2B]/55 flex items-start gap-2.5 text-xs font-bold text-[#FF6B74]">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{loginError}</span>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-white/80 block">
                        Email Driver / Kurir
                      </label>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="driver@email.com"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#242424] border border-white/12 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-white/80 block">Kata sandi</label>
                      <div className="relative">
                        <input
                          type={showLoginPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Masukkan kata sandi"
                          className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#242424] border border-white/12 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword((prev) => !prev)}
                          aria-label={
                            showLoginPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                        >
                          {showLoginPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loginLoading}
                      className="w-full min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors kamoj-keep-white"
                    >
                      {loginLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Memverifikasi Akun...</span>
                        </>
                      ) : (
                        <>
                          <LogIn className="w-4 h-4" />
                          <span>Masuk Mode Driver</span>
                        </>
                      )}
                    </button>

                    <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                      <span className="text-white/70">Belum terdaftar sebagai mitra?</span>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('register');
                          setLoginError(null);
                        }}
                        className="font-extrabold text-[#FF6B74] hover:underline"
                      >
                        Daftar Mitra Baru
                      </button>
                    </div>
                  </form>
                ) : (
                  <form
                    onSubmit={handleDriverRegisterSubmit}
                    className="rounded-3xl bg-[#181818] border border-white/12 p-5 sm:p-6 space-y-4 shadow-xl"
                  >
                    <div>
                      <h2 className="text-lg font-extrabold text-white">
                        Pendaftaran Mitra Driver &amp; Kurir
                      </h2>
                      <p className="text-xs font-medium text-white/75 mt-1 leading-relaxed">
                        Data dan 5 foto dokumen persyaratan disimpan langsung ke database backend
                        untuk diverifikasi Admin.
                      </p>
                    </div>

                    {regSuccessMessage && (
                      <div className="p-4 rounded-2xl bg-[#242424] border border-[#22C55E]/60 space-y-2.5">
                        <div className="flex items-start gap-2.5 text-xs font-bold text-[#22C55E]">
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{regSuccessMessage}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAuthMode('login')}
                          className="w-full min-h-[42px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-xs kamoj-keep-white"
                        >
                          Buka Form Masuk Driver / Kurir
                        </button>
                      </div>
                    )}

                    {regError && (
                      <div className="p-3.5 rounded-2xl bg-[#2E1417] border border-[#E51E2B]/55 flex items-start gap-2.5 text-xs font-bold text-[#FF6B74]">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{regError}</span>
                      </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-white/80 block">
                          Nama Lengkap *
                        </label>
                        <input
                          type="text"
                          required
                          value={regFullName}
                          onChange={(e) => setRegFullName(e.target.value)}
                          placeholder="Nama sesuai KTP"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#242424] border border-white/12 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-white/80 block">
                          Nomor HP / WhatsApp *
                        </label>
                        <input
                          type="tel"
                          required
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="08xxxxxxxxxx"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#242424] border border-white/12 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-white/80 block">Email *</label>
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="mitra@email.com"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#242424] border border-white/12 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-white/80 block">
                          Kata sandi (min. 8 karakter) *
                        </label>
                        <div className="relative">
                          <input
                            type={showRegPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder="Minimal 8 karakter"
                            className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#242424] border border-white/12 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPassword((prev) => !prev)}
                            aria-label={
                              showRegPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                            }
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                          >
                            {showRegPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-white/80 block">Layanan *</label>
                        <select
                          value={regVehicleType}
                          onChange={(e) =>
                            setRegVehicleType(e.target.value as ApiDriverVehicleType)
                          }
                          className="w-full h-11 px-3 rounded-xl bg-[#242424] border border-white/12 text-sm font-semibold text-white focus:outline-none focus:border-[#E51E2B]"
                        >
                          <option value="motor">Motor (Ojek Motor)</option>
                          <option value="mobil">Mobil (KamCar)</option>
                          <option value="kurir">Kurir (Antar Paket)</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-white/80 block">
                          Kota Operasi *
                        </label>
                        <input
                          type="text"
                          required
                          value={regCity}
                          onChange={(e) => setRegCity(e.target.value)}
                          placeholder="Contoh: Jakarta"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#242424] border border-white/12 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-white/80 block">
                          Kendaraan (Merek &amp; Tipe) *
                        </label>
                        <input
                          type="text"
                          required
                          value={regVehicleModel}
                          onChange={(e) => setRegVehicleModel(e.target.value)}
                          placeholder="Contoh: Honda Vario 160"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#242424] border border-white/12 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-white/80 block">
                          Nomor Plat Kendaraan *
                        </label>
                        <input
                          type="text"
                          required
                          value={regPlateNumber}
                          onChange={(e) => setRegPlateNumber(e.target.value.toUpperCase())}
                          placeholder="Contoh: B 1234 XYZ"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#242424] border border-white/12 text-sm font-bold uppercase text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </div>
                    </div>

                    {/* 5 Mandatory Photo Persyaratan Uploads */}
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                          <FileCheck2 className="w-4 h-4 text-[#E51E2B]" />
                          <span>Foto Persyaratan Wajib ({uploadedCount}/5)</span>
                        </div>
                        <span className="text-[11px] font-semibold text-white/65">
                          JPG / PNG / WEBP
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {DRIVER_DOC_SLOTS.map((slot) => {
                          const picked = regDocs[slot.key];
                          const isBusy = regCompressingDoc === slot.key;
                          return (
                            <label
                              key={slot.key}
                              className={`rounded-2xl border p-3 flex items-center gap-3 cursor-pointer transition-colors ${
                                picked
                                  ? 'bg-[#242424] border-[#22C55E]/55'
                                  : 'bg-[#242424] hover:bg-[#2C2C2C] border-white/12'
                              }`}
                            >
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                onChange={(ev) => {
                                  const f = ev.target.files?.[0];
                                  handlePickDocumentFile(slot.key, f);
                                  ev.target.value = '';
                                }}
                              />
                              <div className="w-12 h-12 rounded-xl bg-[#181818] border border-white/12 overflow-hidden flex items-center justify-center shrink-0">
                                {isBusy ? (
                                  <Loader2 className="w-4 h-4 animate-spin text-[#E51E2B]" />
                                ) : picked ? (
                                  <img
                                    src={picked.dataUrl}
                                    alt={slot.label}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Camera className="w-4 h-4 text-white/60" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-extrabold text-white truncate">
                                  {slot.label} *
                                </div>
                                <div className="text-[11px] font-medium text-white/65 truncate">
                                  {picked
                                    ? `${picked.fileName} (${picked.sizeKb} KB)`
                                    : slot.hint}
                                </div>
                              </div>
                              <span className="px-2 py-1 rounded-lg bg-[#181818] border border-white/12 text-[10.5px] font-bold text-white/85 shrink-0">
                                {picked ? 'Ganti' : 'Pilih'}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={regLoading || Boolean(regCompressingDoc)}
                      className="w-full min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors kamoj-keep-white"
                    >
                      {regLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Mengirim Data &amp; Foto...</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4" />
                          <span>Kirim Pendaftaran Mitra</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[950] bg-[#141414] text-white flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="shrink-0 bg-[#181818] border-b border-white/12 px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onExitToCustomer}
            className="min-h-[40px] px-3 rounded-xl bg-[#242424] hover:bg-[#303030] border border-white/12 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Beranda Customer</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-extrabold text-white tracking-tight truncate">
                KamOjek Driver
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-[#242424] border border-[#22C55E]/40 text-[10px] font-extrabold text-[#22C55E] shrink-0">
                Terverifikasi
              </span>
            </div>
            <div className="text-[11px] font-semibold text-white/70 truncate">
              {activeDriver.name} · {activeDriver.plate} · {activeDriver.city}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
            className="h-10 px-3 rounded-xl bg-[#242424] hover:bg-[#303030] border border-white/12 text-xs font-bold text-white flex items-center gap-1.5 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-[#E51E2B]" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#E51E2B]" />
            )}
            <span className="hidden md:inline">{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleDriverOnline}
            aria-pressed={online}
            className={`min-h-[40px] px-3.5 rounded-xl font-extrabold text-xs flex items-center gap-1.5 transition-colors kamoj-keep-white ${
              online
                ? 'bg-[#16A34A] hover:bg-[#15803D] text-white shadow-[0_4px_14px_rgba(22,163,74,0.3)]'
                : 'bg-[#E51E2B] hover:bg-[#C81823] text-white'
            }`}
          >
            <Power className="w-3.5 h-3.5 shrink-0" />
            <span>{online ? 'Online' : 'Offline'}</span>
          </button>

          <button
            type="button"
            onClick={handleDriverLogout}
            aria-label="Keluar akun driver"
            className="min-h-[40px] px-3 rounded-xl bg-[#242424] hover:bg-[#303030] border border-white/12 text-xs font-bold text-white flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0 text-[#E51E2B]" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      {/* Main Content Grid: Map + Scrollable Driver Control Stack */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[430px_1fr] overflow-hidden">
        {/* Esri Map Showcase */}
        <div
          className={`${
            activeTab === 'order' ? 'h-[230px] sm:h-[270px]' : 'hidden lg:block'
          } lg:order-2 lg:h-full w-full shrink-0 border-b lg:border-b-0 lg:border-l border-white/12`}
        >
          <DriverMapView
            cityCenter={activeRegion?.center || { lat: -6.2088, lng: 106.8456 }}
            driverName={activeDriver.name}
            vehicleKind={mapVehicleKind}
            online={online}
            focusedOrder={activeOrder || lastCompletedFeedback?.order || null}
          />
        </div>

        {/* Left / Bottom Scrollable Driver Workspace */}
        <div className="flex-1 min-h-0 lg:order-1 flex flex-col bg-[#141414] overflow-hidden">
          {/* Tab Switcher */}
          <div className="shrink-0 px-3.5 sm:px-4 pt-3 pb-2 bg-[#181818] border-b border-white/10">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#242424] border border-white/10">
              {(
                [
                  { id: 'order', label: 'Order & Peta' },
                  { id: 'pendapatan', label: 'Pendapatan' },
                  { id: 'ulasan', label: 'Ulasan' },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[38px] rounded-xl text-xs font-extrabold transition-colors px-2 whitespace-nowrap ${
                      active
                        ? 'bg-[#E51E2B] text-white shadow-sm kamoj-keep-white'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-3.5">
            {/* Authenticated Real Driver Profile + Online Toggle Card */}
            <section className="rounded-3xl bg-[#181818] border border-white/12 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-[#E51E2B] text-white font-extrabold text-base flex items-center justify-center shrink-0 kamoj-keep-white">
                    {activeDriver.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-base font-extrabold text-white truncate">
                        {activeDriver.name}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#F59E0B] tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                        {displayedRating.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white/80 truncate mt-0.5">
                      {activeDriver.vehicle} · {activeDriver.plate}
                    </div>
                    <div className="text-[11px] font-semibold text-white/65 mt-0.5">
                      {activeDriver.email} · {activeDriver.city}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-[#242424] border border-[#22C55E]/40 text-[10px] font-extrabold text-[#22C55E] shrink-0">
                  Akun Asli
                </span>
              </div>

              {/* Online/Offline Switch & Compact Today's Earnings Strip */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleToggleDriverOnline}
                  className={`rounded-2xl p-3 border text-left transition-colors ${
                    online
                      ? 'bg-[#2B1518] border-[#E51E2B]/55'
                      : 'bg-[#242424] border-white/12 hover:bg-[#2C2C2C]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-white/75">Status Akun</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold kamoj-keep-white ${
                        online ? 'bg-[#16A34A] text-white' : 'bg-[#475569] text-white'
                      }`}
                    >
                      {online ? 'ONLINE' : 'OFFLINE'}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-white mt-1">
                    {online ? 'Siap Terima Order' : 'Sedang Offline'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('pendapatan')}
                  className="rounded-2xl p-3 bg-[#242424] hover:bg-[#2C2C2C] border border-white/12 text-left transition-colors"
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-white/75">
                    <span>Pendapatan Hari Ini</span>
                    <TrendingUp className="w-3.5 h-3.5 text-[#22C55E]" />
                  </div>
                  <div className="text-sm font-extrabold text-white tabular-nums mt-1">
                    {formatRupiah(totalTodayEarnings)}
                  </div>
                  <div className="text-[10px] font-semibold text-white/65 tabular-nums">
                    {totalTodayTrips} trip · Simulasi
                  </div>
                </button>
              </div>
            </section>

            {/* TAB 1: ORDER & PETA */}
            {activeTab === 'order' && (
              <div className="space-y-3.5">
                {!online ? (
                  <section className="rounded-3xl bg-[#181818] border border-white/12 p-5 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#242424] border border-white/12 flex items-center justify-center mx-auto">
                      <Power className="w-6 h-6 text-[#E51E2B]" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-white">
                        Mode Driver Sedang Offline
                      </h2>
                      <p className="text-xs font-medium text-white/75 mt-1 leading-relaxed">
                        Aktifkan status <strong>Online</strong> untuk menerima order simulasi
                        lengkap dengan notifikasi, suara ding-dong, dan getar.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleDriverOnline}
                      className="w-full min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm transition-colors kamoj-keep-white"
                    >
                      Aktifkan Status Online
                    </button>
                  </section>
                ) : lastCompletedFeedback ? (
                  /* Completed Trip + Customer Review Showcase */
                  <section className="rounded-3xl bg-[#181818] border border-white/15 p-4 space-y-3.5 animate-slide-up">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-10 h-10 rounded-2xl bg-[#22C55E] text-white flex items-center justify-center shrink-0 kamoj-keep-white">
                          <CheckCircle2 className="w-5 h-5" />
                        </span>
                        <div>
                          <h2 className="text-base font-extrabold text-white">
                            Perjalanan Selesai (Simulasi)
                          </h2>
                          <p className="text-xs font-semibold text-white/75">
                            {lastCompletedFeedback.order.id} ·{' '}
                            {lastCompletedFeedback.order.vehicleName}
                          </p>
                        </div>
                      </div>
                      <span className="text-base font-extrabold text-[#22C55E] tabular-nums">
                        +{formatRupiah(lastCompletedFeedback.order.fareOffered)}
                      </span>
                    </div>

                    {/* Customer Rating & Review Result */}
                    <div className="rounded-2xl bg-[#242424] border border-white/12 p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-white">
                          Ulasan Customer · {lastCompletedFeedback.review.customerName}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#F59E0B]">
                          {Array.from({ length: lastCompletedFeedback.review.rating }).map(
                            (_, i) => (
                              <Star key={i} className="w-3.5 h-3.5 fill-[#F59E0B]" />
                            )
                          )}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-white/85 leading-relaxed">
                        &ldquo;{lastCompletedFeedback.review.comment}&rdquo;
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {lastCompletedFeedback.review.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-md bg-[#181818] border border-white/12 text-[10.5px] font-bold text-white/85"
                          >
                            {tag}
                          </span>
                        ))}
                        <span className="text-[10.5px] font-semibold text-white/60 ml-auto self-center">
                          Simulasi
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setActiveTab('ulasan')}
                        className="min-h-[46px] rounded-2xl bg-[#242424] hover:bg-[#2F2F2F] border border-white/12 text-white font-bold text-xs transition-colors"
                      >
                        Lihat Semua Ulasan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLastCompletedFeedback(null);
                          triggerSimulatedOrder(false);
                        }}
                        className="min-h-[46px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-xs transition-colors kamoj-keep-white"
                      >
                        Terima Order Baru
                      </button>
                    </div>
                  </section>
                ) : !activeOrder ? (
                  /* Waiting for Incoming Simulated Order */
                  <section className="rounded-3xl bg-[#181818] border border-white/12 p-5 text-center space-y-3">
                    <div className="w-11 h-11 rounded-full border-[3px] border-white/20 border-t-[#E51E2B] animate-spin mx-auto" />
                    <div>
                      <h2 className="text-base font-extrabold text-white">
                        Mencari order di sekitar {activeCityLabel}...
                      </h2>
                      <p className="text-xs font-medium text-white/75 mt-1">
                        Order simulasi akan masuk sebentar lagi, atau ketuk tombol di bawah untuk
                        memicu langsung.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerSimulatedOrder(false)}
                      className="w-full min-h-[46px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors kamoj-keep-white"
                    >
                      <BellRing className="w-4 h-4" />
                      <span>Simulasi Order Masuk</span>
                    </button>
                  </section>
                ) : activeOrder.status === 'menunggu' ? (
                  /* INCOMING ORDER CARD (Terima / Tolak) */
                  <section className="rounded-3xl bg-[#181818] border-[1.5px] border-[#E51E2B]/65 p-4 space-y-3.5 shadow-xl animate-slide-up">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-[#242424] border border-white/12 flex items-center justify-center shrink-0">
                          <ServiceLineIcon service={activeOrder.service} size={26} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-extrabold text-white">
                              Order {activeOrder.vehicleName} Masuk
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#2E1417] border border-[#E51E2B]/40 text-[10px] font-extrabold text-[#FF6B74]">
                              Simulasi
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-white/70 truncate">
                            {activeOrder.id} · Penumpang: {activeOrder.customerName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-lg font-extrabold text-white tabular-nums">
                          {formatRupiah(activeOrder.fareOffered)}
                        </div>
                        <div className="text-[11px] font-bold text-white/75 tabular-nums">
                          {formatDistance(activeOrder.distanceKm)}
                        </div>
                      </div>
                    </div>

                    {/* Jemput -> Tujuan Route */}
                    <div className="rounded-2xl bg-[#242424] border border-white/12 p-3 space-y-2">
                      <div className="flex items-start gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-[#E51E2B] mt-1 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-bold text-white/65">Titik Jemput</div>
                          <div className="text-xs font-extrabold text-white leading-snug">
                            {activeOrder.pickup.name}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5 pt-1 border-t border-white/[0.06]">
                        <MapPin className="w-3.5 h-3.5 text-[#E51E2B] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-bold text-white/65">Titik Tujuan</div>
                          <div className="text-xs font-extrabold text-white leading-snug">
                            {activeOrder.destination.name}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Payment Method + Note */}
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#242424] border border-white/10">
                      <div className="flex items-center gap-2 min-w-0">
                        {activeOrder.paymentMethod === 'qris' ? (
                          <QrisBadge />
                        ) : (
                          <span className="w-7 h-7 rounded-full bg-[#22C55E] text-white flex items-center justify-center shrink-0 kamoj-keep-white">
                            <Banknote className="w-4 h-4" />
                          </span>
                        )}
                        <span className="text-xs font-extrabold text-white truncate">
                          {activeOrder.paymentMethod === 'qris'
                            ? activeOrder.paymentStatus === 'paid_simulasi'
                              ? 'Simulasi QRIS · Lunas (Simulasi)'
                              : 'Simulasi QRIS'
                            : 'Tunai di tujuan'}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-white/75 tabular-nums shrink-0">
                        {formatDistance(activeOrder.distanceKm)}
                      </span>
                    </div>

                    {activeOrder.notes && (
                      <div className="px-3 py-2 rounded-xl bg-[#242424] border border-white/10 text-xs font-medium text-white/85">
                        Catatan: {activeOrder.notes}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                      <button
                        type="button"
                        onClick={handleDeclineOrder}
                        className="min-h-[48px] rounded-2xl bg-[#2C2C2C] hover:bg-[#383838] border border-white/15 text-white font-bold text-sm flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <X className="w-4 h-4" />
                        <span>Tolak</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleAcceptOrder}
                        className="min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-[0_8px_20px_rgba(229,30,43,0.3)] transition-colors kamoj-keep-white"
                      >
                        <Check className="w-4 h-4" />
                        <span>Terima Order</span>
                      </button>
                    </div>
                  </section>
                ) : (
                  /* ACTIVE TRIP WORKFLOW: Jalan ke jemput -> Tiba -> Jalan ke tujuan -> Selesai */
                  <section className="rounded-3xl bg-[#181818] border border-white/15 p-4 space-y-3.5 animate-slide-up">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF6B74]">
                          <Navigation className="w-3.5 h-3.5" />
                          <span>
                            {activeOrder.tripStep === 'menuju_jemput'
                              ? 'Jalan ke titik jemput'
                              : activeOrder.tripStep === 'tiba_di_jemput'
                                ? 'Sudah tiba di titik jemput'
                                : 'Sedang menuju tujuan'}
                          </span>
                        </div>
                        <h2 className="text-base font-extrabold text-white mt-0.5 truncate">
                          {activeOrder.vehicleName} · {activeOrder.customerName}
                        </h2>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-extrabold text-white tabular-nums">
                          {formatRupiah(activeOrder.fareOffered)}
                        </div>
                        <div className="text-[11px] font-bold text-white/75">
                          {activeOrder.paymentMethod === 'qris' ? 'QRIS Simulasi' : 'Tunai'}
                        </div>
                      </div>
                    </div>

                    {/* 4-Step Status Progress */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {TRIP_STEPS.map((st, idx) => {
                        const done = currentStepIndex > idx;
                        const current = currentStepIndex === idx;
                        return (
                          <div
                            key={st.id}
                            className={`rounded-xl px-2 py-2 border text-center transition-colors ${
                              current
                                ? 'bg-[#2B1518] border-[#E51E2B] text-white'
                                : done
                                  ? 'bg-[#242424] border-[#22C55E]/50 text-[#22C55E]'
                                  : 'bg-[#222222] border-white/10 text-white/55'
                            }`}
                          >
                            <div className="text-[10px] font-extrabold leading-tight">
                              {st.label}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Pickup & Destination Recap */}
                    <div className="rounded-2xl bg-[#242424] border border-white/12 p-3 space-y-2">
                      <div className="flex items-start gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-[#E51E2B] mt-1 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-bold text-white/65">Jemput</div>
                          <div className="text-xs font-bold text-white truncate">
                            {activeOrder.pickup.name}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5 pt-1 border-t border-white/[0.06]">
                        <MapPin className="w-3.5 h-3.5 text-[#E51E2B] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-bold text-white/65">Tujuan</div>
                          <div className="text-xs font-bold text-white truncate">
                            {activeOrder.destination.name}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Primary Step Progression CTA */}
                    <button
                      type="button"
                      onClick={handleAdvanceTrip}
                      className="w-full min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors active:scale-[0.99] kamoj-keep-white"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {activeOrder.tripStep === 'menuju_jemput'
                          ? 'Tiba di Titik Jemput'
                          : activeOrder.tripStep === 'tiba_di_jemput'
                            ? 'Jalan ke Tujuan'
                            : 'Selesaikan Order'}
                      </span>
                    </button>
                  </section>
                )}
              </div>
            )}

            {/* TAB 2: PENDAPATAN HARI INI (SIMULASI) */}
            {activeTab === 'pendapatan' && (
              <div className="space-y-3.5">
                <section className="rounded-3xl bg-[#181818] border border-white/12 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                      <Wallet className="w-4 h-4 text-[#E51E2B]" />
                      <span>Pendapatan Hari Ini</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#2E1417] border border-[#E51E2B]/40 text-[10px] font-extrabold text-[#FF6B74]">
                      Simulasi
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#242424] border border-white/12">
                    <div className="text-xs font-semibold text-white/70">
                      Total pendapatan kotor sesi ini (Simulasi)
                    </div>
                    <div className="text-2xl font-extrabold text-white tabular-nums mt-1">
                      {formatRupiah(totalTodayEarnings)}
                    </div>
                    <div className="text-xs font-bold text-[#22C55E] mt-1 tabular-nums">
                      Estimasi bersih mitra (85%): {formatRupiah(netDriverEarnings)}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-3 rounded-2xl bg-[#242424] border border-white/10">
                      <div className="text-[10.5px] font-semibold text-white/65">Order selesai</div>
                      <div className="text-base font-extrabold text-white tabular-nums mt-0.5">
                        {totalTodayTrips} trip
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#242424] border border-white/10">
                      <div className="text-[10.5px] font-semibold text-white/65">QRIS Simulasi</div>
                      <div className="text-sm font-extrabold text-white tabular-nums mt-0.5">
                        {formatRupiah(qrisTodayTotal)}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#242424] border border-white/10">
                      <div className="text-[10.5px] font-semibold text-white/65">Tunai</div>
                      <div className="text-sm font-extrabold text-white tabular-nums mt-0.5">
                        {formatRupiah(cashTodayTotal)}
                      </div>
                    </div>
                  </div>
                </section>

                <section className="rounded-3xl bg-[#181818] border border-white/12 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-white">
                      Riwayat Order Selesai Sesi Ini
                    </h3>
                    <span className="text-[11px] font-semibold text-white/65">
                      +{completedHistory.length} baru
                    </span>
                  </div>

                  {completedHistory.length === 0 ? (
                    <div className="py-6 text-center text-xs font-medium text-white/70">
                      Belum ada trip baru yang diselesaikan pada sesi ini. Ambil order di tab
                      Order &amp; Peta untuk melihat pendapatan bertambah langsung.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {completedHistory.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-2xl bg-[#242424] border border-white/10 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">
                              {item.vehicleName} · {item.pickup.name} → {item.destination.name}
                            </div>
                            <div className="text-[11px] font-medium text-white/70 mt-0.5 tabular-nums flex items-center gap-1.5">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>
                                {item.id} · {formatDistance(item.distanceKm)} ·{' '}
                                {item.paymentMethod === 'qris' ? 'Simulasi QRIS' : 'Tunai'}
                              </span>
                            </div>
                          </div>
                          <span className="text-sm font-extrabold text-[#22C55E] tabular-nums shrink-0">
                            +{formatRupiah(item.fareOffered)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 3: ULASAN & RATING CUSTOMER UNTUK DRIVER */}
            {activeTab === 'ulasan' && (
              <div className="space-y-3.5">
                <section className="rounded-3xl bg-[#181818] border border-white/12 p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#E51E2B]" />
                      <span className="text-sm font-extrabold text-white">
                        Rating {activeDriver.name}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-white/70 mt-0.5">
                      Penilaian customer (Data contoh / Simulasi)
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="inline-flex items-center gap-1 text-xl font-extrabold text-[#F59E0B] tabular-nums">
                      <Star className="w-5 h-5 fill-[#F59E0B]" />
                      <span>{displayedRating.toFixed(2)}</span>
                    </div>
                    <div className="text-[11px] font-semibold text-white/65">
                      {driverReviewList.length} ulasan
                    </div>
                  </div>
                </section>

                <div className="space-y-2.5">
                  {driverReviewList.length === 0 ? (
                    <div className="rounded-2xl bg-[#181818] border border-white/12 p-6 text-center text-xs font-medium text-white/70">
                      Belum ada ulasan untuk akun driver ini.
                    </div>
                  ) : (
                    driverReviewList.map((rev) => (
                      <article
                        key={rev.id}
                        className="rounded-2xl bg-[#181818] border border-white/12 p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-7 h-7 rounded-full bg-[#242424] border border-white/12 flex items-center justify-center shrink-0">
                              <User className="w-3.5 h-3.5 text-white/80" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-white truncate">
                                {rev.customerName}
                              </div>
                              <div className="text-[10.5px] font-semibold text-white/65 uppercase">
                                {rev.service} · {rev.orderId}
                              </div>
                            </div>
                          </div>
                          <div className="inline-flex items-center gap-0.5 text-[#F59E0B] shrink-0">
                            {Array.from({ length: rev.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3.5 h-3.5 fill-[#F59E0B]" />
                            ))}
                          </div>
                        </div>

                        {rev.comment && (
                          <p className="text-xs font-medium text-white/85 leading-relaxed">
                            &ldquo;{rev.comment}&rdquo;
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5">
                          {rev.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded-md bg-[#242424] border border-white/10 text-[10.5px] font-bold text-white/85"
                            >
                              {tag}
                            </span>
                          ))}
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-white/60 ml-auto">
                            <Sparkles className="w-3 h-3 text-[#E51E2B]" />
                            <span>Simulasi</span>
                          </span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
