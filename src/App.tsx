import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
  Search,
  MapPin,
  ArrowLeft,
  Plus,
  Minus,
  ChevronRight,
  SlidersHorizontal,
  Banknote,
  Users,
  Info,
  X,
  PhoneCall,
  CheckCircle2,
  Star,
  Pencil,
  ShieldCheck,
  Sun,
  Moon,
  LocateFixed,
  Loader2,
} from 'lucide-react';
import {
  DEFAULT_INDONESIA_TARIFFS,
  PARCEL_SIZES,
  VEHICLE_OPTIONS,
  calculateRecommendedFare,
  estimateDurationMinutes,
  findNearestRegion,
  getEffectiveTariffTable,
  getRegionById,
  getSimulatedDriverPool,
  normalizeVehicleId,
  sanitizeTariffOverrides,
} from './data/indonesia';
import { DESIGN_CATALOG, DESIGN_SERVICE_PACKAGES } from './data/design';
import { EBOOK_CATALOG } from './data/ebooks';
import { VIDEO_CATALOG, VIDEO_SERVICE_PACKAGES } from './data/videos';
import {
  DEFAULT_ADMIN_DRIVERS,
  DEFAULT_ADMIN_PROMOS,
  DEFAULT_ADMIN_SEED_ORDERS,
} from './data/admin';
import {
  AdminDriver,
  AdminPromo,
  AdminSeedOrder,
  AdminUnifiedOrderStatus,
  AppNotification,
  BookingStage,
  CartItem,
  Coordinates,
  CourierDetails,
  DesignItem,
  DesignOrder,
  DesignOrderStatus,
  DesignServicePackage,
  DriverOffer,
  EbookItem,
  FoodOrder,
  FoodOrderStatus,
  FoodPaymentMethod,
  PaymentMethod,
  Place,
  RegionCity,
  RegionTariffTable,
  Restaurant,
  RideOrder,
  SidebarPage,
  UserProfile,
  VehicleId,
  VideoItem,
  VideoServicePackage,
} from './types';
import {
  formatDistance,
  formatRupiah,
  haversineKm,
  loadStorage,
  roundToStep,
  saveStorage,
} from './utils/format';
import {
  KAMOJ_SOCIAL_LINKS,
  KamOjEmblem,
  KamOjekLogo,
  QrisBadge,
  ServiceLineIcon,
  VehicleIcon,
  WhatsAppBrandIcon,
} from './components/Icons';
import { MapView } from './components/MapView';
import { OnboardingFlow, OnboardingStep } from './components/OnboardingFlow';
import { RouteSearchModal } from './components/RouteSearchModal';
import { SidebarDrawer } from './components/SidebarDrawer';
import { CourierDetailsSheet, CourierPromoBanner } from './components/CourierFlow';
import { DriverBidsSheet } from './components/DriverBidsSheet';
import { SecondaryViews } from './components/SecondaryViews';
import { CityPickerModal } from './components/CityPickerModal';
import { FoodFlow } from './components/FoodFlow';
import { DesignFlow } from './components/DesignFlow';
import { AdminDashboard } from './components/AdminDashboard';
import { getAuthToken, isBackendConfigured, kamojekApi, setAuthToken } from './lib/api';
import { useTheme } from './hooks/useTheme';

const DEFAULT_USER: UserProfile = {
  name: '',
  email: '',
  phone: '',
  rating: 5.0,
  tripCount: 0,
  hasPasskey: false,
  locationEnabled: false,
  onboardingDone: false,
  loggedIn: false,
};

const INITIAL_PICKUP: Place = {
  id: 'city-jakarta',
  name: 'Pusat Jakarta',
  address: 'Jakarta, DKI Jakarta',
  lat: -6.2088,
  lng: 106.8456,
  category: 'Pusat Kota',
};

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-welcome',
    title: 'Selamat datang di KamOjek',
    body: 'Tawar tarif perjalanan sesuai kesepakatan dengan driver di kota mana pun di Indonesia.',
    time: new Date().toISOString(),
    read: false,
  },
];

const DEFAULT_COURIER: CourierDetails = {
  dropMode: 'bangunan',
  pickupPhotoNote: '',
  senderPhone: '',
  destPhotoNote: '',
  receiverPhone: '',
  extraStop: '',
  parcelSize: 'S',
  tags: ['Paket'],
  comment: '',
};

const STORAGE_KEYS = {
  user: 'kamoj_v3_user',
  orders: 'kamoj_v3_orders',
  savedPlaces: 'kamoj_v3_saved_places',
  notifications: 'kamoj_v3_notifications',
  driverOnline: 'kamoj_v3_driver_online',
  autoLocationEnabled: 'kamoj_v3_auto_location_enabled',
  regionId: 'kamoj_v3_region_id',
  cityLabel: 'kamoj_v3_city_label',
  citySelected: 'kamoj_v3_city_selected',
  pickup: 'kamoj_v3_pickup',
  tariffOverrides: 'kamoj_v3_tariff_overrides',
  foodCart: 'kamoj_v3_food_cart',
  foodOrders: 'kamoj_v3_food_orders',
  activeFoodOrderId: 'kamoj_v3_active_food_order_id',
  designOrders: 'kamoj_v3_design_orders',
  adminLoggedIn: 'kamoj_v3_admin_logged_in',
  adminName: 'kamoj_v3_admin_name',
  adminSeedOrders: 'kamoj_v3_admin_seed_orders',
  adminDrivers: 'kamoj_v3_admin_drivers',
  adminPromos: 'kamoj_v3_admin_promos',
  designCatalog: 'kamoj_v3_design_catalog',
  designServices: 'kamoj_v3_design_services',
  ebookCatalog: 'kamoj_v3_ebook_catalog',
  videoCatalog: 'kamoj_v3_video_catalog',
  videoServices: 'kamoj_v3_video_services',
  foodServiceFee: 'kamoj_v3_food_service_fee',
};

function isAdminRouteLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.replace(/\/+$/, '').toLowerCase();
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return (
    hash === '#/admin' ||
    hash.startsWith('#/admin/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/')
  );
}

function clearAdminRouteLocation(): void {
  if (typeof window === 'undefined') return;
  const cleanHash = window.location.hash.toLowerCase().startsWith('#/admin')
    ? ''
    : window.location.hash;
  const cleanPath =
    window.location.pathname.toLowerCase() === '/admin' ||
    window.location.pathname.toLowerCase().startsWith('/admin/')
      ? '/'
      : window.location.pathname;
  if (cleanHash !== window.location.hash || cleanPath !== window.location.pathname) {
    window.history.replaceState(null, '', `${cleanPath}${window.location.search}${cleanHash}`);
  }
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<UserProfile>(() => loadStorage(STORAGE_KEYS.user, DEFAULT_USER));
  const [orders, setOrders] = useState<RideOrder[]>(() => {
    const raw = loadStorage<RideOrder[]>(STORAGE_KEYS.orders, []);
    if (!Array.isArray(raw)) return [];
    return raw.map((o) => {
      const normalized = normalizeVehicleId(o.vehicleId);
      const vehicleName =
        normalized === 'mobil' ? 'Mobil' : normalized === 'kurir' ? 'Kurir' : 'Motor';
      return {
        ...o,
        vehicleId: normalized,
        vehicleName: o.vehicleId === normalized ? o.vehicleName : vehicleName,
      };
    });
  });
  const [savedPlaces, setSavedPlaces] = useState<Place[]>(() =>
    loadStorage(STORAGE_KEYS.savedPlaces, [])
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    loadStorage(STORAGE_KEYS.notifications, INITIAL_NOTIFICATIONS)
  );
  const [driverOnline, setDriverOnline] = useState<boolean>(() =>
    loadStorage(STORAGE_KEYS.driverOnline, false)
  );
  const [autoLocationEnabled, setAutoLocationEnabled] = useState<boolean>(() =>
    loadStorage(STORAGE_KEYS.autoLocationEnabled, false)
  );
  const [autoLocationBusy, setAutoLocationBusy] = useState(false);
  const [autoLocationError, setAutoLocationError] = useState<string | null>(null);
  const [activeRegionId, setActiveRegionId] = useState<string>(() =>
    loadStorage(STORAGE_KEYS.regionId, 'jakarta')
  );
  const [activeCityLabel, setActiveCityLabel] = useState<string>(() => {
    const saved = loadStorage<string>(STORAGE_KEYS.cityLabel, 'Jakarta');
    return !saved || saved === 'Indonesia' ? 'Jakarta' : saved;
  });
  const [citySelected, setCitySelected] = useState<boolean>(() =>
    loadStorage(STORAGE_KEYS.citySelected, false)
  );
  const [tariffOverrides, setTariffOverrides] = useState<
    Record<string, Partial<RegionTariffTable>>
  >(() => sanitizeTariffOverrides(loadStorage(STORAGE_KEYS.tariffOverrides, {})));

  // Navigation & overlay state
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !user.onboardingDone);
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>('welcome');
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [stage, setStage] = useState<BookingStage>(() =>
    isAdminRouteLocation() ? 'admin' : 'home'
  );
  const [routeFocusField, setRouteFocusField] = useState<'pickup' | 'destination'>('destination');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [secondaryPage, setSecondaryPage] = useState<SidebarPage | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [autoAcceptNearest, setAutoAcceptNearest] = useState(false);
  const [quietRide, setQuietRide] = useState(false);

  // Booking state
  const [pickup, setPickup] = useState<Place>(() => {
    const saved = loadStorage<Place>(STORAGE_KEYS.pickup, INITIAL_PICKUP);
    if (!saved || saved.id === 'indonesia-overview' || !Number.isFinite(saved.lat) || !Number.isFinite(saved.lng)) {
      return INITIAL_PICKUP;
    }
    return saved;
  });
  const [destination, setDestination] = useState<Place | null>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleId>('motor');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [isFallbackRoute, setIsFallbackRoute] = useState<boolean>(false);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number>(0);
  const [routeDurationMin, setRouteDurationMin] = useState<number>(0);
  const [customFare, setCustomFare] = useState<number | null>(null);
  const [courierDetails, setCourierDetails] = useState<CourierDetails>(DEFAULT_COURIER);

  // Active bidding & trip state
  const [isDraggingPickupPin, setIsDraggingPickupPin] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [driverOffers, setDriverOffers] = useState<DriverOffer[]>([]);
  const [toast, setToast] = useState<{ id: number; title: string; body?: string } | null>(null);
  const bidTimersRef = useRef<number[]>([]);

  // Food state
  const [foodCart, setFoodCart] = useState<CartItem[]>(() => loadStorage(STORAGE_KEYS.foodCart, []));
  const [foodOrders, setFoodOrders] = useState<FoodOrder[]>(() =>
    loadStorage(STORAGE_KEYS.foodOrders, [])
  );
  const [activeFoodOrderId, setActiveFoodOrderId] = useState<string | null>(() =>
    loadStorage(STORAGE_KEYS.activeFoodOrderId, null)
  );
  const returnToFoodRef = useRef(false);

  // Design state (localStorage simulation)
  const [designOrders, setDesignOrders] = useState<DesignOrder[]>(() =>
    loadStorage(STORAGE_KEYS.designOrders, [])
  );
  const [designInitialTab, setDesignInitialTab] = useState<
    'jual' | 'jasa' | 'ebook' | 'video' | 'jasa_video' | 'pesanan'
  >('jual');

  // Admin & shared editable catalog state
  // When backend API is configured, always require fresh server login (role = 'admin', JWT in memory only)
  const [adminLoggedIn, setAdminLoggedIn] = useState<boolean>(() =>
    isBackendConfigured() ? false : loadStorage(STORAGE_KEYS.adminLoggedIn, false)
  );
  const [adminName, setAdminName] = useState<string>(() =>
    loadStorage(STORAGE_KEYS.adminName, 'Admin KamOj')
  );
  const [adminSeedOrders, setAdminSeedOrders] = useState<AdminSeedOrder[]>(() =>
    loadStorage(STORAGE_KEYS.adminSeedOrders, DEFAULT_ADMIN_SEED_ORDERS)
  );
  const [adminDrivers, setAdminDrivers] = useState<AdminDriver[]>(() =>
    loadStorage(STORAGE_KEYS.adminDrivers, DEFAULT_ADMIN_DRIVERS)
  );
  const [adminPromos, setAdminPromos] = useState<AdminPromo[]>(() =>
    loadStorage(STORAGE_KEYS.adminPromos, DEFAULT_ADMIN_PROMOS)
  );
  const [designCatalog, setDesignCatalog] = useState<DesignItem[]>(() => {
    const saved = loadStorage<DesignItem[]>(STORAGE_KEYS.designCatalog, DESIGN_CATALOG);
    if (!Array.isArray(saved)) return DESIGN_CATALOG;
    return saved.map((item) => {
      if (item.originalPrice !== undefined && item.promoPrice !== undefined) return item;
      const sample = DESIGN_CATALOG.find((d) => d.id === item.id);
      if (!sample) return item;
      return {
        ...item,
        originalPrice: item.originalPrice ?? sample.originalPrice,
        promoPrice: item.promoPrice ?? sample.promoPrice ?? item.price,
      };
    });
  });
  const [designServices, setDesignServices] = useState<DesignServicePackage[]>(() => {
    const saved = loadStorage<DesignServicePackage[]>(
      STORAGE_KEYS.designServices,
      DESIGN_SERVICE_PACKAGES
    );
    if (!Array.isArray(saved)) return DESIGN_SERVICE_PACKAGES;
    return saved.map((pkg) => {
      if (pkg.originalPriceMin !== undefined && pkg.originalPriceMax !== undefined) return pkg;
      const sample = DESIGN_SERVICE_PACKAGES.find((s) => s.id === pkg.id);
      if (!sample) return pkg;
      return {
        ...pkg,
        originalPriceMin: pkg.originalPriceMin ?? sample.originalPriceMin,
        originalPriceMax: pkg.originalPriceMax ?? sample.originalPriceMax,
      };
    });
  });
  const [ebookCatalog, setEbookCatalog] = useState<EbookItem[]>(() => {
    const saved = loadStorage<EbookItem[]>(STORAGE_KEYS.ebookCatalog, EBOOK_CATALOG);
    if (!Array.isArray(saved)) return EBOOK_CATALOG;
    return saved.map((item) => {
      if (item.originalPrice !== undefined && item.promoPrice !== undefined) return item;
      const sample = EBOOK_CATALOG.find((e) => e.id === item.id);
      if (!sample) return item;
      return {
        ...item,
        originalPrice: item.originalPrice ?? sample.originalPrice,
        promoPrice: item.promoPrice ?? sample.promoPrice ?? item.price,
      };
    });
  });
  const [videoCatalog, setVideoCatalog] = useState<VideoItem[]>(() =>
    loadStorage(STORAGE_KEYS.videoCatalog, VIDEO_CATALOG)
  );
  const [videoServices, setVideoServices] = useState<VideoServicePackage[]>(() =>
    loadStorage(STORAGE_KEYS.videoServices, VIDEO_SERVICE_PACKAGES)
  );
  const [foodServiceFee, setFoodServiceFee] = useState<number>(() =>
    loadStorage(STORAGE_KEYS.foodServiceFee, 2000)
  );

  // Persist user data
  useEffect(() => saveStorage(STORAGE_KEYS.user, user), [user]);
  useEffect(() => saveStorage(STORAGE_KEYS.orders, orders), [orders]);
  useEffect(() => saveStorage(STORAGE_KEYS.savedPlaces, savedPlaces), [savedPlaces]);
  useEffect(() => saveStorage(STORAGE_KEYS.notifications, notifications), [notifications]);
  useEffect(() => saveStorage(STORAGE_KEYS.driverOnline, driverOnline), [driverOnline]);
  useEffect(
    () => saveStorage(STORAGE_KEYS.autoLocationEnabled, autoLocationEnabled),
    [autoLocationEnabled]
  );
  useEffect(() => saveStorage(STORAGE_KEYS.regionId, activeRegionId), [activeRegionId]);
  useEffect(() => saveStorage(STORAGE_KEYS.cityLabel, activeCityLabel), [activeCityLabel]);
  useEffect(() => saveStorage(STORAGE_KEYS.citySelected, citySelected), [citySelected]);
  useEffect(() => saveStorage(STORAGE_KEYS.pickup, pickup), [pickup]);
  useEffect(() => saveStorage(STORAGE_KEYS.tariffOverrides, tariffOverrides), [tariffOverrides]);
  useEffect(() => saveStorage(STORAGE_KEYS.foodCart, foodCart), [foodCart]);
  useEffect(() => saveStorage(STORAGE_KEYS.foodOrders, foodOrders), [foodOrders]);
  useEffect(() => saveStorage(STORAGE_KEYS.activeFoodOrderId, activeFoodOrderId), [activeFoodOrderId]);
  useEffect(() => saveStorage(STORAGE_KEYS.designOrders, designOrders), [designOrders]);
  useEffect(() => {
    if (!isBackendConfigured()) {
      saveStorage(STORAGE_KEYS.adminLoggedIn, adminLoggedIn);
    }
  }, [adminLoggedIn]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminName, adminName), [adminName]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminSeedOrders, adminSeedOrders), [adminSeedOrders]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminDrivers, adminDrivers), [adminDrivers]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminPromos, adminPromos), [adminPromos]);
  useEffect(() => saveStorage(STORAGE_KEYS.designCatalog, designCatalog), [designCatalog]);
  useEffect(() => saveStorage(STORAGE_KEYS.designServices, designServices), [designServices]);
  useEffect(() => saveStorage(STORAGE_KEYS.ebookCatalog, ebookCatalog), [ebookCatalog]);
  useEffect(() => saveStorage(STORAGE_KEYS.videoCatalog, videoCatalog), [videoCatalog]);
  useEffect(() => saveStorage(STORAGE_KEYS.videoServices, videoServices), [videoServices]);
  useEffect(() => saveStorage(STORAGE_KEYS.foodServiceFee, foodServiceFee), [foodServiceFee]);

  // Listen for separate hidden Admin route (#/admin or /admin)
  useEffect(() => {
    const syncAdminRoute = () => {
      if (isAdminRouteLocation()) {
        setSidebarOpen(false);
        setSecondaryPage(null);
        setCityPickerOpen(false);
        setStage('admin');
      } else {
        setStage((curr) => (curr === 'admin' ? 'home' : curr));
      }
    };
    window.addEventListener('hashchange', syncAdminRoute);
    window.addEventListener('popstate', syncAdminRoute);
    return () => {
      window.removeEventListener('hashchange', syncAdminRoute);
      window.removeEventListener('popstate', syncAdminRoute);
    };
  }, []);

  // Auto-detect GPS on mount when user enabled auto-location OR has not selected a city yet
  useEffect(() => {
    if (stage === 'admin' || showOnboarding) return;
    if (!autoLocationEnabled && citySelected) return;
    if (!navigator.geolocation) {
      if (!citySelected) setCityPickerOpen(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUser((prev) => ({ ...prev, locationEnabled: true }));
        applyGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }, false);
      },
      () => {
        if (!citySelected) setCityPickerOpen(true);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Helper toast notification (matches screenshot 20 style)
  const pushToast = (title: string, body?: string) => {
    const id = Date.now();
    setToast({ id, title, body });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3600);
  };

  const pushAppNotification = (title: string, body: string) => {
    const item: AppNotification = {
      id: `n-${Date.now()}`,
      title,
      body,
      time: new Date().toISOString(),
      read: false,
    };
    setNotifications((prev) => [item, ...prev].slice(0, 30));
    pushToast(title, body);
  };

  // Fetch road route from free public OSRM with instant straight-line fallback
  useEffect(() => {
    if (!destination) {
      setRouteCoords([]);
      setIsFallbackRoute(false);
      setRouteDistanceKm(0);
      setRouteDurationMin(0);
      return;
    }

    const fallbackLine: [number, number][] = [
      [pickup.lat, pickup.lng],
      [destination.lat, destination.lng],
    ];
    const fallbackDist = Math.max(0.6, haversineKm(pickup, destination) * 1.28);
    setRouteDistanceKm(fallbackDist);
    setRouteDurationMin(estimateDurationMinutes(fallbackDist, selectedVehicle));
    setRouteCoords(fallbackLine);
    setIsFallbackRoute(true);

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 6000);
    const url = `https://router.project-osrm.org/route/v1/driving/${pickup.lng},${pickup.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;

    fetch(url, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('OSRM failed'))))
      .then((data) => {
        if (cancelled) return;
        const route = data?.routes?.[0];
        if (!route) return;
        const coords: [number, number][] = (route.geometry?.coordinates || []).map(
          ([lng, lat]: [number, number]) => [lat, lng]
        );
        if (coords.length >= 2) {
          setRouteCoords(coords);
          setIsFallbackRoute(false);
          const km = (route.distance || 0) / 1000;
          const min = Math.max(2, Math.round((route.duration || 0) / 60));
          if (km > 0) setRouteDistanceKm(km);
          setRouteDurationMin(min);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setRouteCoords(fallbackLine);
        setIsFallbackRoute(true);
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [
    pickup.lat,
    pickup.lng,
    destination?.id,
    destination?.lat,
    destination?.lng,
    selectedVehicle,
  ]);

  const activeRegion = useMemo(() => getRegionById(activeRegionId), [activeRegionId]);

  const effectiveTariffTable = useMemo(
    () => getEffectiveTariffTable(activeRegionId, tariffOverrides),
    [activeRegionId, tariffOverrides]
  );

  const activeVehicleObj = useMemo(() => {
    const base = VEHICLE_OPTIONS.find((v) => v.id === selectedVehicle) || VEHICLE_OPTIONS[0];
    const t = effectiveTariffTable[base.id];
    return { ...base, ...t };
  }, [selectedVehicle, effectiveTariffTable]);

  const parcelExtra = useMemo(() => {
    if (selectedVehicle !== 'kurir') return 0;
    return PARCEL_SIZES.find((s) => s.id === courierDetails.parcelSize)?.extra || 0;
  }, [selectedVehicle, courierDetails.parcelSize]);

  const recommendedFare = useMemo(() => {
    const km = routeDistanceKm || 2.5;
    return calculateRecommendedFare(selectedVehicle, km, parcelExtra, effectiveTariffTable);
  }, [selectedVehicle, routeDistanceKm, parcelExtra, effectiveTariffTable]);

  const currentFare = customFare ?? recommendedFare;

  const activeOrder = useMemo(
    () => orders.find((o) => o.id === activeOrderId) || null,
    [orders, activeOrderId]
  );

  // Sync active order status from backend when connected to a real server order (UUID)
  useEffect(() => {
    if (!activeOrderId || !isBackendConfigured() || !getAuthToken()) return;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      activeOrderId
    );
    if (!isUuid) return;

    const mapServerStatus = (
      s: 'baru' | 'diterima' | 'menuju_jemput' | 'berjalan' | 'selesai' | 'dibatalkan'
    ): RideOrder['status'] => {
      if (s === 'baru') return 'mencari';
      if (s === 'diterima' || s === 'menuju_jemput') return 'menuju_jemput';
      if (s === 'berjalan') return 'dalam_perjalanan';
      return s;
    };

    const poll = () => {
      kamojekApi
        .getOrderStatus(activeOrderId)
        .then((res) => {
          const nextStatus = mapServerStatus(res.status);
          setOrders((prev) =>
            prev.map((o) => (o.id === activeOrderId ? { ...o, status: nextStatus } : o))
          );
          if (nextStatus === 'menuju_jemput' || nextStatus === 'dalam_perjalanan') {
            setStage('active_trip');
          }
        })
        .catch(() => {
          // Ignore transient polling failures
        });
    };

    poll();
    const timer = window.setInterval(poll, 5000);
    return () => window.clearInterval(timer);
  }, [activeOrderId]);

  const activeFoodOrder = useMemo(
    () => foodOrders.find((o) => o.id === activeFoodOrderId) || null,
    [foodOrders, activeFoodOrderId]
  );

  const hasOngoingFoodOrder = Boolean(
    activeFoodOrder &&
      activeFoodOrder.status !== 'selesai' &&
      activeFoodOrder.status !== 'dibatalkan'
  );

  const foodCartCount = useMemo(
    () => foodCart.reduce((acc, item) => acc + item.quantity, 0),
    [foodCart]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Clean up simulated bid timers
  const clearBidTimers = () => {
    bidTimersRef.current.forEach((id) => window.clearTimeout(id));
    bidTimersRef.current = [];
  };

  useEffect(() => () => clearBidTimers(), []);

  // Reverse-geocode GPS coords to update real Indonesian city label & nearest region
  const applyGpsCoords = async (coords: Coordinates, notify = true) => {
    const matched = findNearestRegion(coords);
    setActiveRegionId(matched?.id || 'default');
    setCitySelected(true);
    setPickup({
      id: 'gps-live',
      name: 'Lokasi Anda',
      address: `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
      lat: coords.lat,
      lng: coords.lng,
      category: 'GPS',
    });
    if (matched) {
      setActiveCityLabel(matched.name);
    }
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lng}&zoom=17&accept-language=id&countrycodes=id`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('rev failed');
      const data = await res.json();
      const addr = data?.address || {};
      const street =
        addr.road || addr.neighbourhood || addr.suburb || addr.village || 'Lokasi Anda';
      const city =
        addr.city || addr.town || addr.county || addr.state_district || matched?.name || 'Indonesia';
      const area = [addr.suburb || addr.city_district, city, addr.state]
        .filter((v, i, arr) => v && arr.indexOf(v) === i)
        .slice(0, 2)
        .join(', ');
      setActiveCityLabel(city);
      setPickup({
        id: 'gps-live',
        name: street,
        address: area || 'Indonesia',
        lat: coords.lat,
        lng: coords.lng,
        category: 'GPS',
      });
      if (notify) {
        pushToast('Lokasi terdeteksi', `${city} · Tarif menyesuaikan wilayah.`);
      }
    } catch {
      if (!matched) {
        setActiveCityLabel('Lokasi GPS');
      }
      if (notify) {
        pushToast('Lokasi GPS aktif', matched ? matched.name : 'Tarif default Indonesia dipakai.');
      }
    }
  };

  // Spawn simulated incoming driver offers matching regional plate prefix
  const startDriverBidSimulation = (
    vehicleId: VehicleId,
    offeredPrice: number,
    orderIdOverride?: string
  ) => {
    const targetOrderId = orderIdOverride ?? activeOrderId;
    clearBidTimers();
    setDriverOffers([]);

    const shuffled = [...getSimulatedDriverPool(activeRegionId)].sort(() => Math.random() - 0.5);
    const isCar = vehicleId === 'mobil';

    const makeOffer = (idx: number, priceOverride?: number, badge?: DriverOffer['badge']): DriverOffer => {
      const drv = shuffled[idx % shuffled.length];
      const durationMs = 28000;
      return {
        id: `offer-${Date.now()}-${idx}`,
        driverName: drv.name,
        rating: drv.rating,
        trips: drv.trips,
        vehicleModel: isCar ? drv.mobil : drv.motor,
        plateNumber: drv.plate,
        badge: badge ?? (drv.platinum ? 'Pengemudi Platinum' : undefined),
        price: priceOverride ?? offeredPrice,
        etaMin: idx + 1 + Math.floor(Math.random() * 2),
        avatarInitials: drv.initials,
        avatarColor: drv.color,
        expiresAt: Date.now() + durationMs,
        durationMs,
        status: 'active',
      };
    };

    // Offer 1 arrives fast (matches user fare)
    const t1 = window.setTimeout(() => {
      const offer = makeOffer(0, offeredPrice, 'Tarif Anda');
      if (autoAcceptNearest) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === targetOrderId
              ? {
                  ...o,
                  fareOffered: offer.price,
                  status: 'menuju_jemput',
                  driverName: offer.driverName,
                  driverVehicle: offer.vehicleModel,
                  driverPlate: offer.plateNumber,
                  driverRating: offer.rating,
                }
              : o
          )
        );
        setStage('active_trip');
        pushAppNotification(
          'Driver otomatis ditemukan',
          `${offer.driverName} (${offer.vehicleModel}) menerima tarif ${formatRupiah(offer.price)}.`
        );
        return;
      }
      setDriverOffers((prev) => [offer, ...prev]);
    }, 1400);

    // Offer 2 arrives slightly higher or matching
    const t2 = window.setTimeout(() => {
      const bump = roundToStep(offeredPrice + (Math.random() > 0.5 ? 2000 : 0), 100);
      const badge = bump === offeredPrice ? 'Tarif Anda' : 'Pengemudi Platinum';
      setDriverOffers((prev) => [...prev, makeOffer(1, bump, badge)]);
    }, 3200);

    // Reminder notification if still searching after 14s (matches screenshot 20!)
    const t3 = window.setTimeout(() => {
      pushToast('KamOjek', 'Masih mencari perjalanan?');
    }, 14000);

    bidTimersRef.current = [t1, t2, t3];
  };

  // Handlers
  const handleOnboardingComplete = (
    updates: Partial<UserProfile>,
    coords?: Coordinates,
    openCityPicker = false
  ) => {
    setUser((prev) => ({ ...prev, ...updates }));
    setShowOnboarding(false);
    if (coords) {
      applyGpsCoords(coords, true);
    } else if (openCityPicker) {
      setCityPickerOpen(true);
    }
  };

  const requestAutoLocation = (options?: { closePickerOnSuccess?: boolean }) => {
    if (autoLocationBusy) return;
    setAutoLocationError(null);

    if (!navigator.geolocation) {
      const msg =
        'Browser atau perangkat ini belum mendukung deteksi GPS. Silakan pilih kota manual.';
      setAutoLocationEnabled(false);
      setAutoLocationError(msg);
      setUser((prev) => ({ ...prev, locationEnabled: false }));
      pushToast('GPS tidak tersedia', 'Silakan pilih kota secara manual.');
      return;
    }

    setAutoLocationBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setAutoLocationBusy(false);
        setAutoLocationEnabled(true);
        setAutoLocationError(null);
        setUser((prev) => ({ ...prev, locationEnabled: true }));
        if (options?.closePickerOnSuccess) {
          setCityPickerOpen(false);
        }
        applyGpsCoords(
          { lat: pos.coords.latitude, lng: pos.coords.longitude },
          true
        );
      },
      (err) => {
        setAutoLocationBusy(false);
        setAutoLocationEnabled(false);
        setUser((prev) => ({ ...prev, locationEnabled: false }));
        const msg =
          err?.code === 1
            ? 'Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser/HP Anda, atau pilih kota manual.'
            : err?.code === 2
              ? 'Sinyal GPS sedang tidak tersedia. Pastikan GPS aktif atau pilih kota manual.'
              : 'Waktu pencarian lokasi GPS habis. Coba ketuk lagi atau pilih kota manual.';
        setAutoLocationError(msg);
        pushToast('Pencarian lokasi otomatis gagal', msg);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  const handleToggleAutoLocation = (closePickerOnSuccess = false) => {
    if (autoLocationEnabled) {
      setAutoLocationEnabled(false);
      setAutoLocationError(null);
      setUser((prev) => ({ ...prev, locationEnabled: false }));
      pushToast(
        'Pencarian lokasi otomatis dimatikan',
        'Anda tetap bisa memilih kota atau menggeser pin jemput manual.'
      );
      return;
    }
    requestAutoLocation({ closePickerOnSuccess });
  };

  const handleRecenter = () => {
    requestAutoLocation({ closePickerOnSuccess: false });
  };

  const handleSelectPresetRegion = (region: RegionCity) => {
    setActiveRegionId(region.id);
    setActiveCityLabel(region.name);
    setCitySelected(true);
    setDestination(null);
    setCustomFare(null);
    setPickup({
      id: `city-${region.id}`,
      name: `Pusat ${region.name}`,
      address: `${region.name}, ${region.province}`,
      lat: region.center.lat,
      lng: region.center.lng,
      category: 'Pusat Kota',
    });
    setCityPickerOpen(false);
    pushToast(`Wilayah diatur ke ${region.name}`, 'Peta & tarif sudah disesuaikan.');
  };

  const handleSelectCustomCity = (name: string, province: string, coords: Coordinates) => {
    const matched = findNearestRegion(coords);
    setActiveRegionId(matched?.id || 'default');
    setActiveCityLabel(name);
    setCitySelected(true);
    setDestination(null);
    setCustomFare(null);
    setPickup({
      id: `custom-city-${Date.now()}`,
      name,
      address: province || 'Indonesia',
      lat: coords.lat,
      lng: coords.lng,
      category: 'Kota',
    });
    setCityPickerOpen(false);
    pushToast(
      `Wilayah diatur ke ${name}`,
      matched ? `Tarif preset ${matched.name} dipakai.` : 'Menggunakan Tarif Default Indonesia.'
    );
  };

  const handleSelectVehicle = (id: VehicleId) => {
    if (id === 'food') {
      setStage('food');
      return;
    }
    setSelectedVehicle(id);
    setCustomFare(null);
    if (id === 'kurir') {
      setStage('courier_map');
    } else if (stage === 'courier_map') {
      setStage('home');
    }
  };

  const handleSelectDestination = (place: Place) => {
    setDestination(place);
    setCustomFare(null);
    if (selectedVehicle === 'kurir') {
      setStage('courier_details');
    } else {
      setStage('fare_offer');
    }
  };

  const handleToggleSavePlace = (place: Place) => {
    setSavedPlaces((prev) => {
      const exists = prev.some((p) => p.id === place.id);
      if (exists) {
        pushToast('Dihapus dari alamat tersimpan');
        return prev.filter((p) => p.id !== place.id);
      }
      pushToast('Disimpan ke Alamat saya', place.name);
      return [place, ...prev];
    });
  };

  const handleAdjustFare = (delta: number) => {
    const min = activeVehicleObj.minFare;
    const next = Math.max(min, roundToStep(currentFare + delta, 500));
    setCustomFare(next);
    if (stage === 'driver_bids' && activeOrderId) {
      setOrders((prev) =>
        prev.map((o) => (o.id === activeOrderId ? { ...o, fareOffered: next } : o))
      );
      startDriverBidSimulation(selectedVehicle, next);
    }
  };

  const handleCreateOrder = (overrideCourier?: CourierDetails) => {
    if (!destination) return;
    const fare = currentFare + (overrideCourier ? PARCEL_SIZES.find((s) => s.id === overrideCourier.parcelSize)?.extra || 0 : 0);
    const orderId = `KMO-${Date.now().toString().slice(-6)}`;
    const newOrder: RideOrder = {
      id: orderId,
      createdAt: new Date().toISOString(),
      vehicleId: selectedVehicle,
      vehicleName: activeVehicleObj.name,
      pickup,
      destination,
      distanceKm: routeDistanceKm || haversineKm(pickup, destination) * 1.25,
      durationMin: routeDurationMin || 8,
      fareOffered: fare,
      paymentMethod,
      status: 'mencari',
      regionName: activeCityLabel,
      courier: overrideCourier,
    };

    setOrders((prev) => [newOrder, ...prev]);
    setActiveOrderId(orderId);
    setStage('driver_bids');
    pushAppNotification(
      'Permintaan dikirim',
      `Mencari driver ${activeVehicleObj.name} dengan tarif ${formatRupiah(fare)}.`
    );

    // Optional real backend sync when VITE_API_URL is configured and user has an active session token.
    // Falls back seamlessly to local simulation mode otherwise.
    if (
      isBackendConfigured() &&
      getAuthToken() &&
      (selectedVehicle === 'motor' || selectedVehicle === 'mobil' || selectedVehicle === 'kurir')
    ) {
      kamojekApi
        .createOrder({
          serviceType: selectedVehicle,
          regionCode: activeRegionId || 'default',
          paymentMethod,
          pickup: {
            name: pickup.name,
            address: pickup.address,
            lat: pickup.lat,
            lng: pickup.lng,
          },
          destination: {
            name: destination.name,
            address: destination.address,
            lat: destination.lat,
            lng: destination.lng,
          },
          parcelSize: overrideCourier?.parcelSize,
          notes: overrideCourier?.comment,
        })
        .then(({ order: serverOrder }) => {
          setOrders((prev) =>
            prev.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    id: serverOrder.id,
                    fareOffered: serverOrder.total_amount,
                    distanceKm: serverOrder.distance_km || o.distanceKm,
                  }
                : o
            )
          );
          setActiveOrderId(serverOrder.id);
          pushToast('Order tersimpan di server', `Kode: ${serverOrder.order_code}`);
        })
        .catch(() => {
          // Preview stays functional in local simulation mode if backend is unreachable
          pushToast('Mode simulasi aktif', 'Backend tidak terjangkau; order dilanjutkan lokal.');
          startDriverBidSimulation(selectedVehicle, fare, orderId);
        });
      return;
    }

    startDriverBidSimulation(selectedVehicle, fare, orderId);
  };

  const handleAcceptOffer = (offer: DriverOffer) => {
    clearBidTimers();
    if (!activeOrderId) return;
    setOrders((prev) =>
      prev.map((o) =>
        o.id === activeOrderId
          ? {
              ...o,
              fareOffered: offer.price,
              status: 'menuju_jemput',
              driverName: offer.driverName,
              driverVehicle: offer.vehicleModel,
              driverPlate: offer.plateNumber,
              driverRating: offer.rating,
            }
          : o
      )
    );
    setStage('active_trip');
    pushAppNotification(
      'Driver menuju lokasi Anda',
      `${offer.driverName} (${offer.vehicleModel}) tiba dalam ±${offer.etaMin} menit.`
    );
  };

  const handleDeclineOffer = (offerId: string) => {
    setDriverOffers((prev) =>
      prev.map((o) => (o.id === offerId ? { ...o, status: 'declined' } : o))
    );
  };

  const handleCancelRequest = (reason: string) => {
    clearBidTimers();
    if (activeOrderId) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === activeOrderId
            ? { ...o, status: 'dibatalkan', cancelReason: reason }
            : o
        )
      );
    }
    setActiveOrderId(null);
    setDriverOffers([]);
    setStage('home');
    pushToast('Permintaan dibatalkan', reason);
  };

  const handleCompleteTrip = () => {
    if (!activeOrderId) return;
    setOrders((prev) =>
      prev.map((o) => (o.id === activeOrderId ? { ...o, status: 'selesai' } : o))
    );
    setUser((prev) => ({ ...prev, tripCount: prev.tripCount + 1 }));
    pushAppNotification('Perjalanan selesai', 'Terima kasih telah menggunakan KamOjek!');
    setActiveOrderId(null);
    setDestination(null);
    setCustomFare(null);
    setStage('home');
  };

  const handleStartIntercity = (r: { from: string; to: string; distanceKm: number; estPrice: number }) => {
    const destLandmark =
      (activeRegion?.suggestedPlaces || []).find((l) =>
        l.name.toLowerCase().includes(r.to.toLowerCase().split(' ')[0])
      ) || null;
    if (destLandmark) {
      setSelectedVehicle('mobil');
      setDestination(destLandmark);
      setCustomFare(r.estPrice);
      setStage('fare_offer');
      return;
    }
    // Otherwise let user pick exact destination via nationwide search
    setSelectedVehicle('mobil');
    setCustomFare(r.estPrice);
    setRouteFocusField('destination');
    setStage('route_search');
    pushToast(`Rute ${r.from} → ${r.to}`, 'Ketik alamat tujuan spesifik untuk estimasi akurat.');
  };

  // Food handlers
  const handlePlaceFoodOrder = (params: {
    restaurant: Restaurant;
    items: CartItem[];
    subtotal: number;
    deliveryFee: number;
    serviceFee: number;
    total: number;
    distanceKm: number;
    etaMin: number;
    paymentMethod: FoodPaymentMethod;
    note?: string;
  }) => {
    const pool = getSimulatedDriverPool(activeRegionId);
    const drv = pool[Math.floor(Math.random() * pool.length)];
    const orderId = `KMF-${Date.now().toString().slice(-6)}`;
    const newOrder: FoodOrder = {
      id: orderId,
      createdAt: new Date().toISOString(),
      restaurantId: params.restaurant.id,
      restaurantName: params.restaurant.name,
      restaurantCoords: {
        lat: params.restaurant.lat,
        lng: params.restaurant.lng,
      },
      items: params.items,
      deliveryAddress: pickup,
      regionName: activeCityLabel,
      subtotal: params.subtotal,
      deliveryFee: params.deliveryFee,
      serviceFee: params.serviceFee,
      total: params.total,
      distanceKm: params.distanceKm,
      etaMin: params.etaMin,
      paymentMethod: params.paymentMethod,
      status: 'diterima',
      note: params.note,
      driverName: drv.name,
      driverVehicle: drv.motor,
      driverPlate: drv.plate,
      driverRating: drv.rating,
    };
    setFoodOrders((prev) => [newOrder, ...prev]);
    setActiveFoodOrderId(orderId);
    setFoodCart([]);
    pushAppNotification(
      'Pesanan Food diterima',
      `${params.restaurant.name} sedang memproses pesanan ${formatRupiah(params.total)}.`
    );
  };

  const handleAdvanceFoodOrderStatus = (orderId: string, nextStatus: FoodOrderStatus) => {
    const target = foodOrders.find((o) => o.id === orderId);
    setFoodOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );
    if (!target) return;
    if (nextStatus === 'disiapkan') {
      pushToast('Pesanan sedang disiapkan', `${target.restaurantName} menyiapkan makanan Anda.`);
    } else if (nextStatus === 'diambil') {
      pushToast('Driver mengambil pesanan', `${target.driverName || 'Driver KamOjek'} sudah di restoran.`);
    } else if (nextStatus === 'diantar') {
      pushAppNotification(
        'Pesanan sedang diantar',
        `${target.driverName || 'Driver'} menuju alamat Anda di ${target.deliveryAddress.name}.`
      );
    } else if (nextStatus === 'selesai') {
      setUser((prev) => ({ ...prev, tripCount: prev.tripCount + 1 }));
      pushAppNotification(
        'Pesanan Food selesai',
        `Selamat menikmati hidangan dari ${target.restaurantName}!`
      );
    }
  };

  const handleCancelFoodOrder = (orderId: string) => {
    setFoodOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'dibatalkan' } : o))
    );
    setActiveFoodOrderId(null);
    pushToast('Pesanan Food dibatalkan');
  };

  // Design handlers (localStorage simulation)
  const activeDesignOrders = useMemo(
    () =>
      designOrders.filter(
        (o) => o.status === 'menunggu_konfirmasi' || o.status === 'diproses'
      ),
    [designOrders]
  );
  const latestActiveDesignOrder = activeDesignOrders[0] || null;

  const handleOpenDesign = (
    tab: 'jual' | 'jasa' | 'ebook' | 'video' | 'jasa_video' | 'pesanan' = 'jual'
  ) => {
    setDesignInitialTab(tab);
    setStage('desain');
  };

  const handleCreateDesignOrder = (
    input: Omit<DesignOrder, 'id' | 'createdAt' | 'status' | 'isSample'>
  ): DesignOrder => {
    const prefix =
      input.kind === 'jual_ebook'
        ? 'KME'
        : input.kind === 'jual_video'
          ? 'KMV'
          : input.kind === 'jasa_video'
            ? 'KMJV'
            : input.kind === 'jual_desain'
              ? 'KMD'
              : 'KMJ';
    const order: DesignOrder = {
      ...input,
      id: `${prefix}-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      status: 'menunggu_konfirmasi',
      isSample: true,
    };
    setDesignOrders((prev) => [order, ...prev]);
    const label =
      input.kind === 'jual_ebook'
        ? 'Ebook'
        : input.kind === 'jual_video'
          ? 'Video'
          : input.kind === 'jasa_video'
            ? 'Jasa Video'
            : 'Desain';
    pushAppNotification(
      `Pesanan ${label} dibuat (simulasi)`,
      `${order.id} · ${order.title} — status menunggu konfirmasi.`
    );
    return order;
  };

  const handleAdvanceDesignOrderStatus = (orderId: string, nextStatus: DesignOrderStatus) => {
    const target = designOrders.find((o) => o.id === orderId);
    setDesignOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );
    if (!target) return;
    if (nextStatus === 'diproses') {
      pushToast('Status diperbarui (Demo)', `${target.id} sekarang Diproses.`);
    } else if (nextStatus === 'selesai') {
      const doneLabel =
        target.kind === 'jual_ebook'
          ? 'Ebook'
          : target.kind === 'jual_video' || target.kind === 'jasa_video'
            ? 'Video'
            : 'Desain';
      pushAppNotification(
        `Pesanan ${doneLabel} selesai (simulasi)`,
        `${target.id} · ${target.title} ditandai selesai.`
      );
    }
  };

  const handleCancelDesignOrder = (orderId: string) => {
    setDesignOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'dibatalkan' } : o))
    );
    pushToast('Pesanan dibatalkan');
  };

  const quickSuggestions: Place[] = useMemo(() => {
    if (activeRegion?.suggestedPlaces?.length) {
      return activeRegion.suggestedPlaces.slice(0, 4);
    }
    return savedPlaces.slice(0, 4);
  }, [activeRegion, savedPlaces]);

  return (
    <div className="relative w-full h-[100dvh] bg-[#141414] text-white overflow-hidden select-none sm:select-auto">
      {/* FULL-VIEWPORT INTERACTIVE BRIGHT OPENSTREETMAP */}
      <MapView
        pickup={pickup}
        destination={destination}
        locationEnabled={user.locationEnabled}
        citySelected={citySelected}
        activeCityLabel={activeCityLabel}
        stage={stage}
        selectedVehicle={selectedVehicle}
        activeOrder={activeOrder}
        routeCoords={routeCoords}
        isFallbackRoute={isFallbackRoute}
        onPickupChange={setPickup}
        onPickupCardClick={() => {
          setRouteFocusField('pickup');
          setStage('route_search');
        }}
        onRecenter={handleRecenter}
        onDraggingChange={setIsDraggingPickupPin}
      />

      {/* TOP NOTIFICATION TOAST (matches screenshot 20) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[1400] w-[min(380px,92vw)] rounded-2xl bg-[#262626]/95 backdrop-blur-md border border-white/12 px-4 py-3 shadow-[0_14px_38px_rgba(0,0,0,0.6)] flex items-start gap-3 transition-opacity duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <KamOjEmblem className="w-8 h-8 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-white leading-tight">{toast.title}</div>
            {toast.body && (
              <div className="text-xs text-white/75 mt-0.5 leading-snug">{toast.body}</div>
            )}
          </div>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setToast(null)}
            className="text-white/45 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TOP LEFT HAMBURGER MENU / BACK BUTTON */}
      {stage === 'home' || stage === 'courier_map' ? (
        <div
          className={`fixed top-4 left-4 z-[600] flex items-center gap-3 transition-opacity duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (stage === 'courier_map') {
                setSelectedVehicle('motor');
                setStage('home');
              } else {
                setSidebarOpen(true);
              }
            }}
            aria-label={stage === 'courier_map' ? 'Kembali ke beranda' : 'Buka menu KamOjek'}
            className="relative w-12 h-12 rounded-full bg-[#1F1F1F]/95 backdrop-blur-md text-white border border-white/12 shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex items-center justify-center hover:bg-[#2C2C2C] active:scale-95 transition-all"
          >
            {stage === 'courier_map' ? (
              <ArrowLeft className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
            {stage === 'home' && unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#EF4444] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-[#141414]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Desktop subtle brand lockup */}
          <div className="hidden lg:flex items-center px-3.5 py-2 rounded-full bg-[#1F1F1F]/90 backdrop-blur-md border border-white/10 shadow-lg">
            <KamOjekLogo className="scale-90 origin-left" />
          </div>

          {/* Active city selector pill */}
          <button
            type="button"
            onClick={() => setCityPickerOpen(true)}
            className="flex items-center gap-1.5 px-3.5 h-10 rounded-full bg-[#1F1F1F]/95 backdrop-blur-md border border-white/12 shadow-lg text-xs font-bold text-white hover:bg-[#2C2C2C] transition-colors max-w-[175px]"
          >
            <MapPin className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
            <span className="truncate">{activeCityLabel}</span>
          </button>
        </div>
      ) : null}

      {/* Clear Theme Toggle Button (top-right, home only — clean customer header) */}
      {stage === 'home' && (
        <div
          className={`fixed top-4 right-4 z-[600] flex items-center transition-opacity duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
            title={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
            className="h-10 px-3.5 rounded-full bg-[#1F1F1F]/95 backdrop-blur-md border border-white/12 shadow-lg text-xs font-bold text-white hover:bg-[#2C2C2C] flex items-center gap-1.5 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
            )}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
          </button>
        </div>
      )}

      {/* Orange Auto-Location Button (below header on home/map; hidden while dragging pin) */}
      {stage === 'home' && (
        <div
          className={`fixed top-[70px] inset-x-4 lg:left-5 lg:right-auto z-[590] flex justify-center lg:justify-start pointer-events-none transition-opacity duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <button
            type="button"
            disabled={autoLocationBusy}
            onClick={() => handleToggleAutoLocation(false)}
            aria-pressed={autoLocationEnabled}
            title={
              autoLocationEnabled
                ? 'Ketuk untuk mematikan pencarian lokasi otomatis'
                : 'Aktifkan pencarian lokasi otomatis dengan GPS'
            }
            className={`kamoj-keep-white ${
              isDraggingPickupPin ? 'pointer-events-none' : 'pointer-events-auto'
            } min-h-[42px] px-4 rounded-full text-white text-xs sm:text-[13px] font-extrabold shadow-[0_8px_22px_rgba(15,23,42,0.28)] border border-white/30 flex items-center gap-2 transition-all active:scale-[0.98] disabled:opacity-80 ${
              autoLocationEnabled
                ? 'bg-[#16A34A] hover:bg-[#15803D]'
                : 'bg-[#F97316] hover:bg-[#EA580C]'
            }`}
          >
            {autoLocationBusy ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
            ) : autoLocationEnabled ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <LocateFixed className="w-4 h-4 shrink-0" />
            )}
            <span className="truncate">
              {autoLocationBusy
                ? 'Mendeteksi lokasi...'
                : autoLocationEnabled
                  ? 'Pencarian lokasi otomatis aktif'
                  : 'Aktifkan pencarian lokasi otomatis'}
            </span>
          </button>
        </div>
      )}

      {/* HOME BOTTOM SHEET / DESKTOP DOCK (matches screenshots 7 & 11) */}
      {stage === 'home' && (
        <section
          aria-label="Pilih kendaraan dan tujuan"
          className={`fixed inset-x-0 bottom-0 lg:inset-x-auto lg:left-5 lg:bottom-5 lg:w-[410px] z-[650] bg-[#181818] lg:bg-[#181818]/98 backdrop-blur-md rounded-t-[28px] lg:rounded-[28px] border-t lg:border border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.55)] pt-2.5 pb-4 px-4 max-h-[58dvh] lg:max-h-[82dvh] flex flex-col transition-all duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'
          }`}
        >
          {/* Handle bar (mobile) */}
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3 lg:hidden" aria-hidden="true" />

          {/* Ongoing Food order banner */}
          {hasOngoingFoodOrder && activeFoodOrder && (
            <button
              type="button"
              onClick={() => setStage('food')}
              className="w-full mb-2.5 px-3.5 py-2.5 rounded-2xl bg-[#2E1417] border border-[#E51E2B]/60 flex items-center justify-between gap-2.5 text-left hover:bg-[#3A191D] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-[#E51E2B] text-white flex items-center justify-center shrink-0">
                  <ServiceLineIcon service="food" size={18} strokeWidth={2} accent={false} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">
                    Pesanan Food aktif · {activeFoodOrder.restaurantName}
                  </div>
                  <div className="text-[11px] text-[#FF8A92] capitalize">
                    Status: {activeFoodOrder.status} · Ketuk untuk lacak
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-white/70 shrink-0" />
            </button>
          )}

          {/* Ongoing Design order banner */}
          {latestActiveDesignOrder && (
            <button
              type="button"
              onClick={() => handleOpenDesign('pesanan')}
              className="w-full mb-2.5 px-3.5 py-2.5 rounded-2xl bg-[#241618] border border-white/15 flex items-center justify-between gap-2.5 text-left hover:bg-[#2F1B1E] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-[#E51E2B] text-white flex items-center justify-center shrink-0">
                  <ServiceLineIcon service="desain" size={18} strokeWidth={2} accent={false} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">
                    {latestActiveDesignOrder.kind === 'jual_ebook'
                      ? 'Pesanan Ebook'
                      : latestActiveDesignOrder.kind === 'jual_video'
                        ? 'Pesanan Video'
                        : latestActiveDesignOrder.kind === 'jasa_video'
                          ? 'Pesanan Jasa Video'
                          : 'Pesanan Desain'}{' '}
                    · {latestActiveDesignOrder.title}
                  </div>
                  <div className="text-[11px] text-white/70 truncate">
                    {latestActiveDesignOrder.id} ·{' '}
                    {latestActiveDesignOrder.status === 'diproses'
                      ? 'Diproses'
                      : 'Menunggu konfirmasi'}{' '}
                    (simulasi)
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-white/70 shrink-0" />
            </button>
          )}

          {/* Primary 5 Equal Services: Motor, Mobil, Kurir, Food, Desain */}
          <div className="grid grid-cols-5 gap-2 pb-1.5">
            {(['motor', 'mobil', 'kurir', 'food'] as VehicleId[]).map((vid) => {
              const v = VEHICLE_OPTIONS.find((item) => item.id === vid);
              if (!v) return null;
              const active = vid !== 'food' && selectedVehicle === v.id;
              const showFoodBadge = vid === 'food' && (hasOngoingFoodOrder || foodCartCount > 0);
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => handleSelectVehicle(v.id)}
                  className={`relative h-[74px] flex flex-col items-center justify-center gap-1.5 px-1 py-2 rounded-2xl transition-colors ${
                    active
                      ? 'bg-[#2E1417] text-white border-[1.5px] border-[#E51E2B]'
                      : vid === 'food' && hasOngoingFoodOrder
                        ? 'bg-[#2A1517] text-white border border-[#E51E2B]/65'
                        : 'bg-white/[0.04] text-white hover:bg-white/[0.08] border border-white/[0.08]'
                  }`}
                >
                  {showFoodBadge && (
                    <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E51E2B] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-[#181818] leading-none tabular-nums shadow-sm">
                      {hasOngoingFoodOrder ? '•' : foodCartCount}
                    </span>
                  )}
                  <span className="w-7 h-7 flex items-center justify-center">
                    <ServiceLineIcon service={v.id} size={26} strokeWidth={1.9} />
                  </span>
                  <span className="text-[11px] font-bold leading-none whitespace-nowrap">
                    {v.shortName}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handleOpenDesign('jual')}
              className={`relative h-[74px] flex flex-col items-center justify-center gap-1.5 px-1 py-2 rounded-2xl transition-colors ${
                latestActiveDesignOrder
                  ? 'bg-[#2A1517] text-white border border-[#E51E2B]/65'
                  : 'bg-white/[0.04] text-white hover:bg-white/[0.08] border border-white/[0.08]'
              }`}
            >
              {activeDesignOrders.length > 0 && (
                <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E51E2B] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-[#181818] leading-none tabular-nums shadow-sm">
                  {activeDesignOrders.length}
                </span>
              )}
              <span className="w-7 h-7 flex items-center justify-center">
                <ServiceLineIcon service="desain" size={26} strokeWidth={1.9} />
              </span>
              <span className="text-[11px] font-bold leading-none whitespace-nowrap">Desain</span>
            </button>
          </div>

          {/* Search trigger ("Mau pergi kemana hari ini?") */}
          <button
            type="button"
            onClick={() => {
              setRouteFocusField('destination');
              setStage('route_search');
            }}
            className="w-full min-h-[54px] mt-2 px-4 rounded-2xl bg-[#272727] hover:bg-[#313131] flex items-center gap-3 text-left transition-colors"
          >
            <Search className="w-5 h-5 text-white/85 shrink-0" />
            <span className="text-[17px] font-semibold text-white/90 truncate">
              Mau pergi kemana hari ini?
            </span>
          </button>

          {/* Suggested destinations (local to active city, or nationwide prompt) */}
          <div className="mt-2 overflow-y-auto divide-y divide-white/[0.06] flex-1">
            {quickSuggestions.length === 0 ? (
              <div className="py-4 px-2 text-xs text-white/55 text-center leading-relaxed">
                Ketik alamat, jalan, mall, stasiun, atau bandara di mana saja di Indonesia lewat kolom pencarian di atas.
              </div>
            ) : (
              quickSuggestions.map((place) => {
                const dist = haversineKm(pickup, place);
                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => handleSelectDestination(place)}
                    className="w-full flex items-center gap-3.5 py-3 px-1 hover:bg-white/[0.04] rounded-xl transition-colors text-left"
                  >
                    <MapPin className="w-5 h-5 text-white/55 shrink-0" />
                    <span className="flex-1 text-[15px] font-semibold text-white truncate">
                      {place.name}
                    </span>
                    {(user.locationEnabled || citySelected) && (
                      <span className="text-xs font-medium text-white/55 tabular-nums whitespace-nowrap shrink-0">
                        {formatDistance(dist)}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* COURIER MAP SHEET (matches screenshot 18) */}
      {stage === 'courier_map' && (
        <section
          aria-label="Pengantaran oleh kurir"
          className={`fixed inset-x-0 bottom-0 lg:inset-x-auto lg:left-5 lg:bottom-5 lg:w-[410px] z-[650] bg-[#181818] rounded-t-[28px] lg:rounded-[28px] border-t lg:border border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.55)] pt-2.5 pb-5 px-4 space-y-3.5 transition-all duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'
          }`}
        >
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto lg:hidden" aria-hidden="true" />
          <h2 className="text-[22px] font-extrabold text-white tracking-tight">
            Pengantaran oleh kurir
          </h2>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                setRouteFocusField('pickup');
                setStage('route_search');
              }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#242424] hover:bg-[#2D2D2D] text-left transition-colors"
            >
              <span className="w-4 h-4 rounded-full border-[4px] border-[#E51E2B] shrink-0" />
              <span className="text-[15px] font-semibold text-white truncate">{pickup.name}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRouteFocusField('destination');
                setStage('route_search');
              }}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#242424] hover:bg-[#2D2D2D] text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Search className="w-4 h-4 text-white/65 shrink-0" />
                <span className="text-[15px] text-white/75 truncate">
                  {destination ? destination.name : 'Ke · Tambahkan perhentian'}
                </span>
              </div>
              <Plus className="w-5 h-5 text-white/70 shrink-0" />
            </button>
          </div>

          <CourierPromoBanner onClick={() => setStage('courier_details')} />

          <button
            type="button"
            onClick={() => setStage('courier_details')}
            className="w-full min-h-[54px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-[16px] shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors active:scale-[0.99]"
          >
            Masukkan detail
          </button>
        </section>
      )}

      {/* FARE OFFER / VEHICLE SELECTION SHEET (matches screenshot 12) */}
      {stage === 'fare_offer' && destination && (
        <>
          {/* Top Route Summary Pill */}
          <div
            className={`fixed top-4 inset-x-4 lg:left-5 lg:right-auto lg:w-[410px] z-[660] flex items-start gap-2.5 transition-opacity duration-200 ease-out ${
              isDraggingPickupPin ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setDestination(null);
                setCustomFare(null);
                setStage('home');
              }}
              aria-label="Kembali ke beranda"
              className="w-11 h-11 rounded-full bg-[#1F1F1F]/95 border border-white/12 shadow-lg flex items-center justify-center text-white shrink-0 hover:bg-[#2E2E2E]"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setRouteFocusField('destination');
                setStage('route_search');
              }}
              className="flex-1 bg-[#1E1E1E]/95 backdrop-blur-md border border-white/10 rounded-2xl px-4 py-2.5 shadow-xl text-left hover:bg-[#282828] transition-colors min-w-0"
            >
              <div className="flex items-center gap-2.5 text-sm text-white/90">
                <span className="w-3 h-3 rounded-full border-[3px] border-white shrink-0" />
                <span className="truncate font-medium">{pickup.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-1.5 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
                  <span className="font-bold text-white truncate">{destination.name}</span>
                  <span className="text-xs text-white/55 whitespace-nowrap shrink-0 tabular-nums">
                    ~{routeDurationMin} mnt
                  </span>
                </div>
                <Plus className="w-4 h-4 text-white/60 shrink-0" />
              </div>
            </button>
          </div>

          {/* Bottom Fare Bidding Panel */}
          <section
            aria-label="Pilih kendaraan dan tawar tarif"
            className={`fixed inset-x-0 bottom-0 lg:inset-x-auto lg:left-5 lg:bottom-5 lg:w-[410px] z-[660] bg-[#181818] rounded-t-[28px] lg:rounded-[28px] border-t lg:border border-white/10 shadow-[0_-14px_45px_rgba(0,0,0,0.65)] pt-2.5 pb-4 px-4 flex flex-col max-h-[60dvh] lg:max-h-[76dvh] transition-all duration-200 ease-out ${
              isDraggingPickupPin ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'
            }`}
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3 lg:hidden" aria-hidden="true" />

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
              {/* Selected Vehicle Card + Fare Stepper */}
              <div className="rounded-3xl bg-[#242424] border border-white/[0.08] p-4 space-y-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#181818] border border-white/[0.08] flex items-center justify-center shrink-0">
                    <VehicleIcon id={activeVehicleObj.id} size={30} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg font-extrabold text-white">
                        {activeVehicleObj.name}
                      </span>
                      <Info className="w-4 h-4 text-white/45" />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-white/75 mt-0.5 tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      <span>{activeVehicleObj.capacity}</span>
                      <span>·</span>
                      <span>{activeVehicleObj.etaBaseMin} mnt</span>
                      <span>·</span>
                      <span>{formatDistance(routeDistanceKm)}</span>
                    </div>
                    <p className="text-xs text-white/60 mt-1">{activeVehicleObj.tagline}</p>
                  </div>
                  <Pencil className="w-4 h-4 text-white/45 shrink-0 mt-1" />
                </div>

                {/* Fare Bidding Stepper (- Rp12.900 +) */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    aria-label="Kurangi tarif Rp500"
                    onClick={() => handleAdjustFare(-500)}
                    className="w-12 h-12 rounded-full bg-[#363636] hover:bg-[#444444] text-white flex items-center justify-center active:scale-95 transition-all shrink-0"
                  >
                    <Minus className="w-5 h-5" />
                  </button>

                  <div className="text-center min-w-0">
                    <div className="text-[28px] font-extrabold text-white tracking-tight tabular-nums leading-none">
                      {formatRupiah(currentFare)}
                    </div>
                    <div className="text-xs text-white/55 mt-1.5">
                      {customFare === null || customFare === recommendedFare
                        ? 'Tarif yang direkomendasikan'
                        : customFare < recommendedFare
                          ? 'Penawaran lebih hemat'
                          : 'Peluang lebih cepat diterima'}
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label="Tambah tarif Rp500"
                    onClick={() => handleAdjustFare(500)}
                    className="w-12 h-12 rounded-full bg-[#363636] hover:bg-[#444444] text-white flex items-center justify-center active:scale-95 transition-all shrink-0"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Other vehicle options */}
              {VEHICLE_OPTIONS.filter(
                (v) => v.id !== selectedVehicle && v.id !== 'kurir' && v.id !== 'food'
              ).map((v) => {
                const est = calculateRecommendedFare(
                  v.id,
                  routeDistanceKm || 2.5,
                  0,
                  effectiveTariffTable
                );
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVehicle(v.id);
                      setCustomFare(null);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-white/[0.05] text-left transition-colors"
                  >
                    <span className="w-11 h-11 rounded-2xl bg-[#242424] border border-white/[0.08] flex items-center justify-center shrink-0">
                      <VehicleIcon id={v.id} size={26} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[15px] font-bold text-white">{v.name}</div>
                      <div className="text-xs text-white/60 tabular-nums">
                        {v.capacity} kursi · {v.etaBaseMin} mnt · {v.tagline}
                      </div>
                    </div>
                    <span className="text-base font-extrabold text-white tabular-nums shrink-0">
                      ~{formatRupiah(est)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Payment Row + Primary CTA ("Cari driver") */}
            <div className="pt-3 mt-2 border-t border-white/[0.08] space-y-3 shrink-0">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(true)}
                className="w-full flex items-center justify-between gap-3 py-1 hover:opacity-90 transition-opacity"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {paymentMethod === 'qris' ? (
                    <QrisBadge />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-[#22C55E]/20 text-[#22C55E] flex items-center justify-center shrink-0">
                      <Banknote className="w-4 h-4" />
                    </span>
                  )}
                  <span className="text-sm font-semibold text-white truncate">
                    {paymentMethod === 'qris'
                      ? 'Pembayaran instan dengan QRIS'
                      : 'Pembayaran tunai langsung ke driver'}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-white/50 shrink-0" />
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Pilih metode pembayaran"
                  onClick={() => setPaymentModalOpen(true)}
                  className="w-12 h-14 rounded-2xl bg-[#262626] hover:bg-[#323232] flex items-center justify-center text-[#22C55E] shrink-0 transition-colors"
                >
                  <Banknote className="w-6 h-6" />
                </button>

                <button
                  type="button"
                  onClick={() => handleCreateOrder()}
                  className="flex-1 min-h-[56px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-[17px] shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors active:scale-[0.99]"
                >
                  Cari driver
                </button>

                <button
                  type="button"
                  aria-label="Pengaturan pencarian"
                  onClick={() => setFilterModalOpen(true)}
                  className="w-12 h-14 rounded-2xl bg-[#262626] hover:bg-[#323232] flex items-center justify-center text-white shrink-0 transition-colors"
                >
                  <SlidersHorizontal className="w-5 h-5" />
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ACTIVE TRIP TRACKING CARD */}
      {stage === 'active_trip' && activeOrder && (
        <section
          aria-label="Perjalanan aktif"
          className="fixed inset-x-0 bottom-0 lg:inset-x-auto lg:left-5 lg:bottom-5 lg:w-[410px] z-[700] bg-[#1A1A1A] rounded-t-[28px] lg:rounded-[28px] border-t lg:border border-white/10 shadow-[0_-14px_45px_rgba(0,0,0,0.65)] p-5 space-y-4 animate-slide-up"
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF6B74]">
                <ShieldCheck className="w-4 h-4" />
                <span>Driver menuju titik jemput</span>
              </div>
              <h2 className="text-xl font-extrabold text-white mt-0.5 tabular-nums">
                Tiba dalam ±3 mnt
              </h2>
            </div>
            <div className="text-right">
              <div className="text-lg font-extrabold text-white tabular-nums">
                {formatRupiah(activeOrder.fareOffered)}
              </div>
              <div className="text-xs text-white/55">{activeOrder.paymentMethod.toUpperCase()}</div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#242424]">
            <div className="w-12 h-12 rounded-full bg-[#E51E2B] flex items-center justify-center font-extrabold text-white shrink-0">
              {(activeOrder.driverName || 'D').charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                <span className="truncate">{activeOrder.driverName || 'Driver KamOjek'}</span>
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                <span className="tabular-nums">{(activeOrder.driverRating || 4.9).toFixed(2)}</span>
              </div>
              <div className="text-xs text-white/70 truncate mt-0.5">
                {activeOrder.driverVehicle} · {activeOrder.driverPlate}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={KAMOJ_SOCIAL_LINKS.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp KamOjek"
              className="min-h-[48px] rounded-2xl bg-[#2A2A2A] hover:bg-[#353535] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <WhatsAppBrandIcon size={20} />
              <span>Chat Driver</span>
            </a>
            <a
              href="tel:081234567890"
              className="min-h-[48px] rounded-2xl bg-[#2A2A2A] hover:bg-[#353535] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <PhoneCall className="w-4 h-4 text-[#E51E2B]" />
              <span>Telepon</span>
            </a>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => handleCancelRequest('Dibatalkan penumpang')}
              className="min-h-[50px] rounded-2xl bg-[#3A2020] hover:bg-[#4A2828] text-[#FCA5A5] font-bold text-sm transition-colors"
            >
              Batalkan
            </button>
            <button
              type="button"
              onClick={handleCompleteTrip}
              className="min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Selesai</span>
            </button>
          </div>
        </section>
      )}

      {/* ROUTE SEARCH MODAL */}
      {stage === 'route_search' && (
        <RouteSearchModal
          pickup={pickup}
          suggestedPlaces={activeRegion?.suggestedPlaces || []}
          activeCityLabel={activeCityLabel}
          hasCityCenter={user.locationEnabled || citySelected}
          initialDestination={destination}
          savedPlaces={savedPlaces}
          focusField={routeFocusField}
          onClose={() => {
            if (returnToFoodRef.current) {
              returnToFoodRef.current = false;
              setStage('food');
              return;
            }
            setStage(selectedVehicle === 'kurir' ? 'courier_map' : 'home');
          }}
          onSelectPickup={(p) => {
            setPickup(p);
            setCitySelected(true);
            const matched = findNearestRegion(p);
            if (matched) {
              setActiveRegionId(matched.id);
              setActiveCityLabel(matched.name);
            }
            if (returnToFoodRef.current) {
              returnToFoodRef.current = false;
              setStage('food');
            }
          }}
          onSelectDestination={handleSelectDestination}
          onToggleSavePlace={handleToggleSavePlace}
          onShowOnMap={() => {
            if (returnToFoodRef.current) {
              returnToFoodRef.current = false;
              setStage('food');
              return;
            }
            setStage(selectedVehicle === 'kurir' ? 'courier_map' : 'home');
          }}
        />
      )}

      {/* KAMOJEK FOOD FLOW */}
      {stage === 'food' && (
        <FoodFlow
          deliveryAddress={pickup}
          activeRegionId={activeRegionId}
          activeCityLabel={activeCityLabel}
          tariffTable={effectiveTariffTable}
          cart={foodCart}
          activeFoodOrder={activeFoodOrder}
          onCartChange={setFoodCart}
          onClose={() => {
            returnToFoodRef.current = false;
            setStage('home');
          }}
          onOpenCityPicker={() => setCityPickerOpen(true)}
          onChangeDeliveryAddress={() => {
            returnToFoodRef.current = true;
            setRouteFocusField('pickup');
            setStage('route_search');
          }}
          onPlaceFoodOrder={handlePlaceFoodOrder}
          onAdvanceFoodOrderStatus={handleAdvanceFoodOrderStatus}
          onCancelFoodOrder={handleCancelFoodOrder}
          onFinishViewingFoodOrder={() => {
            setActiveFoodOrderId(null);
          }}
          onTriggerToast={pushToast}
        />
      )}

      {/* KAMOJEK DESAIN FLOW */}
      {stage === 'desain' && (
        <DesignFlow
          user={user}
          designOrders={designOrders}
          designCatalog={designCatalog}
          designServices={designServices}
          ebookCatalog={ebookCatalog}
          videoCatalog={videoCatalog}
          videoServices={videoServices}
          initialTab={designInitialTab}
          onClose={() => setStage('home')}
          onCreateDesignOrder={handleCreateDesignOrder}
          onAdvanceDesignOrderStatus={handleAdvanceDesignOrderStatus}
          onCancelDesignOrder={handleCancelDesignOrder}
          onTriggerToast={pushToast}
        />
      )}

      {/* ADMIN DASHBOARD (SEPARATE FULL-SCREEN AREA, SIMULATED AUTH) */}
      {stage === 'admin' && (
        <AdminDashboard
          adminLoggedIn={adminLoggedIn}
          adminName={adminName}
          theme={theme}
          onToggleTheme={toggleTheme}
          onAdminLogin={(name) => {
            setAdminName(name);
            setAdminLoggedIn(true);
            pushToast(
              isBackendConfigured() ? 'Login Admin berhasil' : 'Masuk Admin (Simulasi)',
              isBackendConfigured()
                ? 'Sesi admin aktif terverifikasi dari backend.'
                : 'Data disimpan lokal di perangkat Anda.'
            );
          }}
          onAdminLogout={() => {
            setAuthToken(null);
            setAdminLoggedIn(false);
            clearAdminRouteLocation();
            setStage('home');
            pushToast('Keluar dari Admin');
          }}
          onExitToApp={() => {
            clearAdminRouteLocation();
            setStage('home');
          }}
          rideOrders={orders}
          foodOrders={foodOrders}
          designOrders={designOrders}
          onUpdateRideOrderStatus={(id, status: AdminUnifiedOrderStatus) => {
            const mapped: RideOrder['status'] =
              status === 'selesai'
                ? 'selesai'
                : status === 'dibatalkan'
                  ? 'dibatalkan'
                  : status === 'baru'
                    ? 'mencari'
                    : 'dalam_perjalanan';
            setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: mapped } : o)));
          }}
          onUpdateFoodOrderStatus={(id, status: AdminUnifiedOrderStatus) => {
            const mapped: FoodOrder['status'] =
              status === 'selesai'
                ? 'selesai'
                : status === 'dibatalkan'
                  ? 'dibatalkan'
                  : status === 'baru'
                    ? 'diterima'
                    : 'disiapkan';
            setFoodOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: mapped } : o)));
          }}
          onUpdateDesignOrderStatus={(id, status: AdminUnifiedOrderStatus) => {
            const mapped: DesignOrder['status'] =
              status === 'selesai'
                ? 'selesai'
                : status === 'dibatalkan'
                  ? 'dibatalkan'
                  : status === 'baru'
                    ? 'menunggu_konfirmasi'
                    : 'diproses';
            setDesignOrders((prev) =>
              prev.map((o) => (o.id === id ? { ...o, status: mapped } : o))
            );
          }}
          seedOrders={adminSeedOrders}
          onUpdateSeedOrderStatus={(id, status) => {
            setAdminSeedOrders((prev) =>
              prev.map((o) => (o.id === id ? { ...o, status } : o))
            );
          }}
          drivers={adminDrivers}
          onDriversChange={setAdminDrivers}
          designCatalog={designCatalog}
          onDesignCatalogChange={setDesignCatalog}
          designServices={designServices}
          onDesignServicesChange={setDesignServices}
          ebookCatalog={ebookCatalog}
          onEbookCatalogChange={setEbookCatalog}
          videoCatalog={videoCatalog}
          onVideoCatalogChange={setVideoCatalog}
          videoServices={videoServices}
          onVideoServicesChange={setVideoServices}
          defaultTariffs={
            tariffOverrides.default
              ? { ...DEFAULT_INDONESIA_TARIFFS, ...tariffOverrides.default }
              : DEFAULT_INDONESIA_TARIFFS
          }
          foodServiceFee={foodServiceFee}
          onSaveDefaultTariffs={(table, fee) => {
            setTariffOverrides((prev) => ({ ...prev, default: table }));
            setFoodServiceFee(fee);
          }}
          onResetDefaultTariffs={() => {
            setTariffOverrides((prev) => {
              const next = { ...prev };
              delete next.default;
              return next;
            });
            setFoodServiceFee(2000);
          }}
          promos={adminPromos}
          onPromosChange={setAdminPromos}
        />
      )}

      {/* COURIER DETAILS SHEET */}
      {stage === 'courier_details' && (
        <CourierDetailsSheet
          pickup={pickup}
          destination={destination}
          senderDefaultPhone={user.phone}
          estimatedFare={calculateRecommendedFare(
            'kurir',
            routeDistanceKm || 3,
            0,
            effectiveTariffTable
          )}
          initialDetails={courierDetails}
          onBack={() => setStage('courier_map')}
          onPickDestination={() => {
            setRouteFocusField('destination');
            setStage('route_search');
          }}
          onSubmitOrder={(details) => {
            setCourierDetails(details);
            handleCreateOrder(details);
          }}
        />
      )}

      {/* DRIVER BIDS SHEET */}
      {stage === 'driver_bids' && (
        <DriverBidsSheet
          offers={driverOffers}
          fareOffered={currentFare}
          activeCityLabel={activeCityLabel}
          onAcceptOffer={handleAcceptOffer}
          onDeclineOffer={handleDeclineOffer}
          onCancelRequest={handleCancelRequest}
          onAdjustFare={handleAdjustFare}
        />
      )}

      {/* PAYMENT METHOD MODAL */}
      {paymentModalOpen && (
        <div className="fixed inset-0 z-[1050] bg-black/65 backdrop-blur-xs flex items-end lg:items-center justify-center animate-fade-in">
          <div className="w-full max-w-[420px] bg-[#1E1E1E] rounded-t-3xl lg:rounded-3xl p-5 border-t lg:border border-white/10 space-y-3 animate-slide-up">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-extrabold text-white">Metode pembayaran</h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setPaymentModalOpen(false)}
                className="w-9 h-9 rounded-full bg-[#2D2D2D] flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('qris');
                setPaymentModalOpen(false);
              }}
              className={`w-full p-4 rounded-2xl border-2 flex items-center gap-3 text-left transition-colors ${
                paymentMethod === 'qris'
                  ? 'bg-[#2E1417] border-[#E51E2B]'
                  : 'bg-[#262626] border-transparent hover:bg-[#2F2F2F]'
              }`}
            >
              <QrisBadge />
              <div className="flex-1">
                <div className="text-sm font-bold text-white">QRIS Instan</div>
                <div className="text-xs text-white/60">Bayar lewat e-wallet atau mobile banking</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('tunai');
                setPaymentModalOpen(false);
              }}
              className={`w-full p-4 rounded-2xl border-2 flex items-center gap-3 text-left transition-colors ${
                paymentMethod === 'tunai'
                  ? 'bg-[#2E1417] border-[#E51E2B]'
                  : 'bg-[#262626] border-transparent hover:bg-[#2F2F2F]'
              }`}
            >
              <span className="w-8 h-8 rounded-full bg-[#22C55E]/20 text-[#22C55E] flex items-center justify-center shrink-0">
                <Banknote className="w-4 h-4" />
              </span>
              <div className="flex-1">
                <div className="text-sm font-bold text-white">Tunai</div>
                <div className="text-xs text-white/60">Bayar langsung ke driver saat tiba</div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* FILTER / OPTIONS MODAL */}
      {filterModalOpen && (
        <div className="fixed inset-0 z-[1050] bg-black/65 backdrop-blur-xs flex items-end lg:items-center justify-center animate-fade-in">
          <div className="w-full max-w-[420px] bg-[#1E1E1E] rounded-t-3xl lg:rounded-3xl p-5 border-t lg:border border-white/10 space-y-4 animate-slide-up">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white">Preferensi perjalanan</h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setFilterModalOpen(false)}
                className="w-9 h-9 rounded-full bg-[#2D2D2D] flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[#262626] cursor-pointer">
              <div>
                <div className="text-sm font-bold text-white">Terima otomatis tawaran terdekat</div>
                <div className="text-xs text-white/55">Jika tarif sesuai penawaran Anda</div>
              </div>
              <input
                type="checkbox"
                checked={autoAcceptNearest}
                onChange={(e) => setAutoAcceptNearest(e.target.checked)}
                className="w-5 h-5 accent-[#E51E2B]"
              />
            </label>
            <label className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[#262626] cursor-pointer">
              <div>
                <div className="text-sm font-bold text-white">Perjalanan tenang</div>
                <div className="text-xs text-white/55">Beri tahu driver agar mengurangi obrolan</div>
              </div>
              <input
                type="checkbox"
                checked={quietRide}
                onChange={(e) => setQuietRide(e.target.checked)}
                className="w-5 h-5 accent-[#E51E2B]"
              />
            </label>
            <button
              type="button"
              onClick={() => setFilterModalOpen(false)}
              className="w-full min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm"
            >
              Simpan preferensi
            </button>
          </div>
        </div>
      )}

      {/* SIDEBAR DRAWER */}
      <SidebarDrawer
        open={sidebarOpen}
        user={user}
        unreadCount={unreadCount}
        driverOnline={driverOnline}
        activeCityLabel={activeCityLabel}
        theme={theme}
        onToggleTheme={toggleTheme}
        onClose={() => setSidebarOpen(false)}
        onGoHome={() => {
          setSelectedVehicle('motor');
          setStage('home');
        }}
        onOpenCourier={() => {
          setSelectedVehicle('kurir');
          setStage('courier_map');
        }}
        onOpenFood={() => setStage('food')}
        onOpenDesign={() => handleOpenDesign('jual')}
        onOpenCityPicker={() => setCityPickerOpen(true)}
        onOpenPage={(p) => setSecondaryPage(p)}
      />

      {/* SECONDARY PAGES */}
      {secondaryPage && (
        <SecondaryViews
          page={secondaryPage}
          user={user}
          orders={orders}
          foodOrders={foodOrders}
          designOrders={designOrders}
          savedPlaces={savedPlaces}
          notifications={notifications}
          driverOnline={driverOnline}
          activeRegionId={activeRegionId}
          activeCityLabel={activeCityLabel}
          tariffOverrides={tariffOverrides}
          onClose={() => setSecondaryPage(null)}
          onRemoveSavedPlace={(id) =>
            setSavedPlaces((prev) => prev.filter((p) => p.id !== id))
          }
          onPickSavedPlace={(place) => handleSelectDestination(place)}
          onMarkNotificationsRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onUpdateUser={(updates) => setUser((prev) => ({ ...prev, ...updates }))}
          onSaveTariffOverride={(regionKey, table) => {
            setTariffOverrides((prev) => ({ ...prev, [regionKey]: table }));
          }}
          onResetTariffOverride={(regionKey) => {
            setTariffOverrides((prev) => {
              const next = { ...prev };
              delete next[regionKey];
              return next;
            });
          }}
          onOpenCityPicker={() => setCityPickerOpen(true)}
          onResetOnboarding={() => {
            setSecondaryPage(null);
            setOnboardingStep('welcome');
            setShowOnboarding(true);
          }}
          onToggleDriverOnline={() => {
            setDriverOnline((v) => {
              const next = !v;
              pushToast(next ? 'Mode pengemudi aktif' : 'Mode pengemudi offline');
              return next;
            });
          }}
          onDriverAcceptOrder={(orderId) => {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === orderId
                  ? { ...o, status: 'menuju_jemput', driverName: user.name || 'Anda' }
                  : o
              )
            );
            pushToast('Order diambil!', 'Segera menuju titik penjemputan.');
          }}
          onDriverCompleteOrder={(orderId) => {
            setOrders((prev) =>
              prev.map((o) => (o.id === orderId ? { ...o, status: 'selesai' } : o))
            );
            pushToast('Order selesai!', 'Terima kasih sudah melayani penumpang KamOjek.');
          }}
          onStartIntercity={handleStartIntercity}
          onTriggerToast={(msg) => pushToast(msg)}
        />
      )}

      {/* MANUAL CITY / REGION PICKER MODAL */}
      {cityPickerOpen && stage !== 'admin' && (
        <CityPickerModal
          activeRegionId={activeRegionId}
          activeCityLabel={activeCityLabel}
          autoLocationEnabled={autoLocationEnabled}
          autoLocationBusy={autoLocationBusy}
          autoLocationError={autoLocationError}
          onClose={() => setCityPickerOpen(false)}
          onToggleAutoLocation={() => handleToggleAutoLocation(true)}
          onSelectPreset={handleSelectPresetRegion}
          onSelectCustomCity={handleSelectCustomCity}
        />
      )}

      {/* ONBOARDING & AUTH OVERLAY */}
      {showOnboarding && stage !== 'admin' && (
        <OnboardingFlow
          initialStep={onboardingStep}
          user={user}
          onComplete={handleOnboardingComplete}
          onOpenSupport={() => {
            setShowOnboarding(false);
            setSecondaryPage('dukungan');
          }}
        />
      )}
    </div>
  );
}
