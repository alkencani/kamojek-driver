import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowLeft,
  Search,
  Star,
  Clock,
  MapPin,
  ShoppingBag,
  Plus,
  Minus,
  X,
  Tag,
  CheckCircle2,
  ChefHat,
  Bike,
  Utensils,
  Banknote,
  Wallet,
  PhoneCall,
  Trash2,
  ChevronRight,
  Info,
} from 'lucide-react';
import {
  FOOD_CATEGORIES,
  FOOD_SERVICE_FEE,
  FOOD_STATUS_STEPS,
  getRestaurantsForCity,
} from '../data/food';
import { calculateRecommendedFare } from '../data/indonesia';
import {
  CartItem,
  FoodCategory,
  FoodMenuItem,
  FoodOrder,
  FoodOrderStatus,
  FoodPaymentMethod,
  PaymentStatus,
  Place,
  RegionTariffTable,
  Restaurant,
} from '../types';
import { formatDistance, formatRupiah, haversineKm } from '../utils/format';
import { attachOsmTileLayer } from '../utils/osmTiles';
import { KAMOJ_SOCIAL_LINKS, QrisBadge, WhatsAppBrandIcon } from './Icons';
import { QrisPaymentModal } from './QrisPaymentModal';

interface FoodFlowProps {
  deliveryAddress: Place;
  activeRegionId: string;
  activeCityLabel: string;
  tariffTable: RegionTariffTable;
  cart: CartItem[];
  activeFoodOrder: FoodOrder | null;
  onCartChange: (next: CartItem[]) => void;
  onClose: () => void;
  onOpenCityPicker: () => void;
  onChangeDeliveryAddress: () => void;
  onPlaceFoodOrder: (params: {
    restaurant: Restaurant;
    items: CartItem[];
    subtotal: number;
    deliveryFee: number;
    serviceFee: number;
    total: number;
    distanceKm: number;
    etaMin: number;
    paymentMethod: FoodPaymentMethod;
    paymentStatus?: PaymentStatus;
    note?: string;
  }) => void;
  onAdvanceFoodOrderStatus: (orderId: string, nextStatus: FoodOrderStatus) => void;
  onCancelFoodOrder: (orderId: string) => void;
  onFinishViewingFoodOrder: () => void;
  onTriggerToast: (title: string, body?: string) => void;
}

type FoodViewMode = 'browse' | 'restaurant' | 'checkout' | 'tracking';

function FoodRouteMiniMap({
  restaurant,
  destination,
}: {
  restaurant: { lat: number; lng: number; name: string };
  destination: Place;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, {
      center: [destination.lat, destination.lng],
      zoom: 13,
      zoomControl: false,
      attributionControl: true,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
    });
    map.attributionControl.setPrefix(false);
    const cleanupTiles = attachOsmTileLayer(map, 19);

    const restoIcon = L.divIcon({
      className: 'kamoj-food-pin',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<div style="width:28px;height:28px;border-radius:999px;background:#E51E2B;border:2.5px solid #FFFFFF;display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:900;box-shadow:0 4px 14px rgba(229,30,43,0.45);">R</div>`,
    });
    const destIcon = L.divIcon({
      className: 'kamoj-food-dest',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
      html: `<div style="width:22px;height:22px;border-radius:999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(15,23,42,0.35);"></div>`,
    });

    const pts: [number, number][] = [
      [restaurant.lat, restaurant.lng],
      [destination.lat, destination.lng],
    ];
    L.polyline(pts, { color: '#FFFFFF', weight: 7, opacity: 0.9 }).addTo(map);
    L.polyline(pts, { color: '#E51E2B', weight: 4, dashArray: '6 6' }).addTo(map);
    L.marker([restaurant.lat, restaurant.lng], { icon: restoIcon }).addTo(map);
    L.marker([destination.lat, destination.lng], { icon: destIcon }).addTo(map);

    map.fitBounds(L.latLngBounds(pts), { padding: [32, 32], maxZoom: 15 });
    const t = window.setTimeout(() => map.invalidateSize({ animate: false }), 150);

    return () => {
      window.clearTimeout(t);
      cleanupTiles();
      map.remove();
    };
  }, [restaurant.lat, restaurant.lng, destination.lat, destination.lng]);

  return (
    <div
      ref={ref}
      className="w-full h-40 rounded-2xl overflow-hidden border border-white/15 bg-[#e9edf0]"
      aria-label="Peta pengantaran OpenStreetMap KamOjek Food"
    />
  );
}

export function FoodFlow({
  deliveryAddress,
  activeRegionId,
  activeCityLabel,
  tariffTable,
  cart,
  activeFoodOrder,
  onCartChange,
  onClose,
  onOpenCityPicker,
  onChangeDeliveryAddress,
  onPlaceFoodOrder,
  onAdvanceFoodOrderStatus,
  onCancelFoodOrder,
  onFinishViewingFoodOrder,
  onTriggerToast,
}: FoodFlowProps) {
  const [view, setView] = useState<FoodViewMode>(activeFoodOrder ? 'tracking' : 'browse');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FoodCategory>('Semua');
  const [promoOnly, setPromoOnly] = useState(false);
  const [selectedRestoId, setSelectedRestoId] = useState<string | null>(
    cart[0]?.restaurantId || null
  );

  // Item customization sheet state
  const [customItem, setCustomItem] = useState<{
    restaurant: Restaurant;
    item: FoodMenuItem;
  } | null>(null);
  const [variantIdx, setVariantIdx] = useState(0);
  const [spicyLevel, setSpicyLevel] = useState('');
  const [itemNote, setItemNote] = useState('');
  const [itemQty, setItemQty] = useState(1);

  // Checkout state
  const [paymentMethod, setPaymentMethod] = useState<FoodPaymentMethod>('tunai');
  const [orderNote, setOrderNote] = useState('');
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [qrisRefCode, setQrisRefCode] = useState('');

  // Anchor restaurants around user's active GPS/city coordinates
  const restaurants = useMemo(
    () =>
      getRestaurantsForCity(activeRegionId, activeCityLabel, {
        lat: deliveryAddress.lat,
        lng: deliveryAddress.lng,
      }),
    [activeRegionId, activeCityLabel, deliveryAddress.lat, deliveryAddress.lng]
  );

  // Jump automatically to tracking view when a new FoodOrder is created
  useEffect(() => {
    if (activeFoodOrder && activeFoodOrder.status !== 'dibatalkan') {
      setView('tracking');
    }
  }, [activeFoodOrder?.id]);

  // Auto-advance demo food order status every ~6.5s so users see real progression
  useEffect(() => {
    if (!activeFoodOrder) return;
    const orderIdx = FOOD_STATUS_STEPS.findIndex((s) => s.id === activeFoodOrder.status);
    if (orderIdx < 0 || orderIdx >= FOOD_STATUS_STEPS.length - 1) return;
    const nextStep = FOOD_STATUS_STEPS[orderIdx + 1];
    const t = window.setTimeout(() => {
      onAdvanceFoodOrderStatus(activeFoodOrder.id, nextStep.id);
    }, 6500);
    return () => window.clearTimeout(t);
  }, [activeFoodOrder?.id, activeFoodOrder?.status, onAdvanceFoodOrderStatus]);

  const selectedRestaurant = useMemo(
    () => restaurants.find((r) => r.id === selectedRestoId) || null,
    [restaurants, selectedRestoId]
  );

  const getDeliveryFeeForResto = (resto: Restaurant) => {
    const dist = Math.max(0.8, haversineKm(deliveryAddress, resto) * 1.28);
    const fee = calculateRecommendedFare('food', dist, 0, tariffTable);
    return { dist, fee };
  };

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return restaurants.filter((r) => {
      if (promoOnly && !r.promo) return false;
      if (selectedCategory !== 'Semua' && !r.categories.includes(selectedCategory)) {
        return false;
      }
      if (!q) return true;
      const inResto =
        r.name.toLowerCase().includes(q) ||
        r.tagline.toLowerCase().includes(q) ||
        r.categories.some((c) => c.toLowerCase().includes(q));
      const inMenu = r.menu.some(
        (m) => m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q)
      );
      return inResto || inMenu;
    });
  }, [restaurants, searchQuery, selectedCategory, promoOnly]);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const cartRestaurant = useMemo(
    () =>
      cart.length > 0
        ? restaurants.find((r) => r.id === cart[0].restaurantId) || null
        : null,
    [cart, restaurants]
  );

  const cartDeliveryInfo = useMemo(() => {
    if (!cartRestaurant) return { dist: 0, fee: 0 };
    return getDeliveryFeeForResto(cartRestaurant);
  }, [cartRestaurant, deliveryAddress.lat, deliveryAddress.lng, tariffTable]);

  const cartTotal = cartSubtotal + cartDeliveryInfo.fee + (cart.length > 0 ? FOOD_SERVICE_FEE : 0);

  const openCustomize = (restaurant: Restaurant, item: FoodMenuItem) => {
    setCustomItem({ restaurant, item });
    setVariantIdx(0);
    setSpicyLevel(item.spicyLevels?.[1] || item.spicyLevels?.[0] || '');
    setItemNote('');
    setItemQty(1);
  };

  const handleConfirmAddItem = () => {
    if (!customItem) return;
    const { restaurant, item } = customItem;
    const variant = item.variants?.[variantIdx];
    const unitPrice = item.price + (variant?.extraPrice || 0);
    const cartKey = `${restaurant.id}|${item.id}|${variant?.label || ''}|${spicyLevel}|${itemNote.trim()}`;

    // Single-restaurant cart safety check
    let baseCart = cart;
    if (cart.length > 0 && cart[0].restaurantId !== restaurant.id) {
      baseCart = [];
      onTriggerToast('Keranjang diperbarui', `Diganti ke menu dari ${restaurant.name}.`);
    }

    const existing = baseCart.find((c) => c.cartKey === cartKey);
    const nextCart = existing
      ? baseCart.map((c) =>
          c.cartKey === cartKey ? { ...c, quantity: c.quantity + itemQty } : c
        )
      : [
          ...baseCart,
          {
            cartKey,
            restaurantId: restaurant.id,
            restaurantName: restaurant.name,
            itemId: item.id,
            name: item.name,
            unitPrice,
            quantity: itemQty,
            image: item.image,
            variantLabel: variant?.label,
            spicyLevel: spicyLevel || undefined,
            note: itemNote.trim() || undefined,
          },
        ];
    onCartChange(nextCart);
    setCustomItem(null);
    onTriggerToast('Ditambahkan ke keranjang', `${itemQty}× ${item.name}`);
  };

  const handleUpdateCartQty = (cartKey: string, delta: number) => {
    const next = cart
      .map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
      .filter((c) => c.quantity > 0);
    onCartChange(next);
  };

  const submitFoodOrder = (method: FoodPaymentMethod, paymentStatus: PaymentStatus) => {
    if (!cartRestaurant || cart.length === 0) return;
    onPlaceFoodOrder({
      restaurant: cartRestaurant,
      items: cart,
      subtotal: cartSubtotal,
      deliveryFee: cartDeliveryInfo.fee,
      serviceFee: FOOD_SERVICE_FEE,
      total: cartTotal,
      distanceKm: cartDeliveryInfo.dist,
      etaMin: cartRestaurant.etaMin + Math.round(cartDeliveryInfo.dist * 2),
      paymentMethod: method,
      paymentStatus,
      note: orderNote.trim() || undefined,
    });
    setOrderNote('');
  };

  const handleCheckoutSubmit = () => {
    if (!cartRestaurant || cart.length === 0) return;
    if (paymentMethod === 'qris') {
      setQrisRefCode(`KMF-${Date.now().toString().slice(-6)}`);
      setQrisModalOpen(true);
      return;
    }
    submitFoodOrder(paymentMethod, 'unpaid');
  };

  const currentStepIdx = activeFoodOrder
    ? FOOD_STATUS_STEPS.findIndex((s) => s.id === activeFoodOrder.status)
    : -1;

  return (
    <div className="fixed inset-0 z-[820] bg-[#141414] flex flex-col overflow-hidden animate-fade-in">
      {/* Top Bar */}
      <header className="px-4 pt-4 pb-3 border-b border-white/[0.06] bg-[#181818] shrink-0">
        <div className="max-w-[780px] mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (view === 'checkout') {
                setView(selectedRestaurant ? 'restaurant' : 'browse');
              } else if (view === 'restaurant') {
                setView('browse');
              } else if (view === 'tracking') {
                if (activeFoodOrder?.status === 'selesai') {
                  onFinishViewingFoodOrder();
                }
                onClose();
              } else {
                onClose();
              }
            }}
            aria-label="Kembali"
            className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-white tracking-tight truncate">
                {view === 'browse' && 'KamOjek Food'}
                {view === 'restaurant' && (selectedRestaurant?.name || 'Restoran')}
                {view === 'checkout' && 'Keranjang & Checkout'}
                {view === 'tracking' && 'Status Pesanan Food'}
              </h1>
            </div>
            {view === 'browse' && (
              <button
                type="button"
                onClick={onOpenCityPicker}
                className="inline-flex items-center gap-1 text-xs font-semibold text-white/70 hover:text-white mt-0.5 max-w-full"
              >
                <MapPin className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
                <span className="truncate">Antar ke {deliveryAddress.name} · {activeCityLabel}</span>
                <ChevronRight className="w-3 h-3 shrink-0" />
              </button>
            )}
          </div>

          {view !== 'checkout' && view !== 'tracking' && (
            <button
              type="button"
              onClick={() => setView('checkout')}
              aria-label="Buka keranjang Food"
              className="relative w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0 transition-colors"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E51E2B] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums border border-[#181818]">
                  {cartCount}
                </span>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Main Scrollable Area */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-[780px] mx-auto px-4 py-4 pb-28 space-y-4">
          {/* BROWSE RESTAURANTS */}
          {view === 'browse' && (
            <>
              {/* Demo Data Notice */}
              <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#241618] border border-[#E51E2B]/30 text-xs text-white/80 leading-relaxed">
                <Info className="w-4 h-4 text-[#FF6B74] shrink-0 mt-0.5" />
                <span>
                  Menampilkan <strong>data contoh restoran</strong> di sekitar <strong>{activeCityLabel}</strong>. Ongkir dihitung otomatis dari tarif wilayah Food (bisa diubah di menu <strong>Tarif & wilayah</strong>).
                </span>
              </div>

              {/* Active food order resume banner */}
              {activeFoodOrder && activeFoodOrder.status !== 'selesai' && activeFoodOrder.status !== 'dibatalkan' && (
                <button
                  type="button"
                  onClick={() => setView('tracking')}
                  className="w-full p-4 rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white flex items-center justify-between gap-3 text-left shadow-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white/85">Pesanan sedang berjalan</div>
                    <div className="text-sm font-extrabold truncate mt-0.5">
                      {activeFoodOrder.restaurantName} · {FOOD_STATUS_STEPS[currentStepIdx]?.label}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 shrink-0" />
                </button>
              )}

              {/* Search Bar */}
              <div className="flex items-center gap-3 px-4 min-h-[50px] rounded-2xl bg-[#242424] border border-white/8 focus-within:border-[#E51E2B] transition-colors">
                <Search className="w-4 h-4 text-white/55 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari makanan, minuman, atau restoran..."
                  className="flex-1 bg-transparent text-sm font-medium text-white placeholder:text-white/40 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setSearchQuery('')}
                    className="text-white/50 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Categories + Promo toggle */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setPromoOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    promoOnly
                      ? 'bg-[#E51E2B] text-white'
                      : 'bg-[#262626] text-white/80 hover:bg-[#323232]'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>Promo</span>
                </button>
                {FOOD_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-white text-[#111111]'
                          : 'bg-[#262626] text-white/80 hover:bg-[#323232]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Restaurant Grid */}
              {filteredRestaurants.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <Utensils className="w-9 h-9 text-white/25 mx-auto" />
                  <p className="text-sm font-semibold text-white/75">
                    Restoran atau menu tidak ditemukan
                  </p>
                  <p className="text-xs text-white/45">
                    Coba kata kunci lain atau ubah kategori makanan.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {filteredRestaurants.map((resto) => {
                    const { dist, fee } = getDeliveryFeeForResto(resto);
                    return (
                      <button
                        key={resto.id}
                        type="button"
                        onClick={() => {
                          setSelectedRestoId(resto.id);
                          setView('restaurant');
                        }}
                        className="group rounded-3xl bg-[#1E1E1E] hover:bg-[#252525] border border-white/[0.07] overflow-hidden text-left transition-all active:scale-[0.99] flex flex-col"
                      >
                        <div className="relative h-36 bg-[#1C1C1C] overflow-hidden">
                          <img
                            src={resto.image}
                            alt={resto.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform"
                          />
                          {resto.promo && (
                            <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E51E2B] text-white text-[10px] font-extrabold shadow-md">
                              <Tag className="w-3 h-3" />
                              {resto.promo}
                            </span>
                          )}
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <h3 className="text-[15px] font-extrabold text-white leading-snug line-clamp-1">
                              {resto.name}
                            </h3>
                            <p className="text-xs text-white/60 mt-0.5 line-clamp-1">
                              {resto.tagline}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs">
                            <span className="inline-flex items-center gap-1 text-white font-bold tabular-nums">
                              <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                              {resto.rating.toFixed(1)}
                              <span className="text-white/45 font-medium">· {resto.etaMin} mnt</span>
                            </span>
                            <span className="text-[#FF6B74] font-bold tabular-nums whitespace-nowrap">
                              {formatDistance(dist)} · {formatRupiah(fee)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* RESTAURANT MENU VIEW */}
          {view === 'restaurant' && selectedRestaurant && (() => {
            const { dist, fee } = getDeliveryFeeForResto(selectedRestaurant);
            return (
              <>
                {/* Hero Header Card */}
                <div className="rounded-3xl bg-[#1E1E1E] border border-white/[0.08] overflow-hidden">
                  <div className="relative h-44 bg-[#1C1C1C]">
                    <img
                      src={selectedRestaurant.image}
                      alt={selectedRestaurant.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                    {selectedRestaurant.promo && (
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E51E2B] text-white text-xs font-extrabold shadow-md">
                        <Tag className="w-3.5 h-3.5" />
                        {selectedRestaurant.promo}
                      </span>
                    )}
                  </div>
                  <div className="p-4 space-y-2">
                    <h2 className="text-xl font-extrabold text-white tracking-tight">
                      {selectedRestaurant.name}
                    </h2>
                    <p className="text-xs text-white/60">
                      {selectedRestaurant.tagline} · {selectedRestaurant.address}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs pt-1 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-bold text-white">
                        <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                        {selectedRestaurant.rating.toFixed(1)} ({selectedRestaurant.reviews})
                      </span>
                      <span className="inline-flex items-center gap-1 text-white/75">
                        <Clock className="w-3.5 h-3.5" />
                        ±{selectedRestaurant.etaMin} mnt
                      </span>
                      <span className="text-[#FF6B74] font-bold">
                        {formatDistance(dist)} · Ongkir {formatRupiah(fee)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Menu Items */}
                <div className="space-y-2.5">
                  <h3 className="text-base font-extrabold text-white px-1">Daftar menu</h3>
                  {selectedRestaurant.menu.map((item) => {
                    const inCartQty = cart
                      .filter(
                        (c) => c.restaurantId === selectedRestaurant.id && c.itemId === item.id
                      )
                      .reduce((sum, c) => sum + c.quantity, 0);
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-2xl bg-[#1E1E1E] border border-white/[0.07] flex items-center gap-3.5"
                      >
                        <img
                          src={item.image}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-20 h-20 rounded-xl bg-[#1C1C1C] object-contain shrink-0 border border-white/5"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-extrabold text-white leading-snug">
                              {item.name}
                            </span>
                            {item.popular && (
                              <span className="text-[10px] font-bold text-[#FF6B74]">
                                Favorit
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-white/55 mt-0.5 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                          <div className="flex items-center justify-between gap-2 mt-2.5">
                            <span className="text-sm font-extrabold text-white tabular-nums">
                              {formatRupiah(item.price)}
                            </span>
                            <button
                              type="button"
                              onClick={() => openCustomize(selectedRestaurant, item)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold transition-colors active:scale-95 ${
                                inCartQty > 0
                                  ? 'bg-[#E51E2B] text-white'
                                  : 'bg-white text-[#111111] hover:bg-neutral-200'
                              }`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>{inCartQty > 0 ? `Tambah (${inCartQty})` : 'Tambah'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}

          {/* CHECKOUT / CART */}
          {view === 'checkout' && (
            <>
              {cart.length === 0 ? (
                <div className="py-20 text-center space-y-3">
                  <ShoppingBag className="w-10 h-10 text-white/25 mx-auto" />
                  <p className="text-sm font-semibold text-white/75">Keranjang masih kosong</p>
                  <button
                    type="button"
                    onClick={() => setView('browse')}
                    className="px-5 py-2.5 rounded-2xl bg-[#E51E2B] text-white font-bold text-sm"
                  >
                    Cari restoran
                  </button>
                </div>
              ) : (
                <>
                  {/* Delivery Address */}
                  <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-white/[0.08] flex items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <MapPin className="w-5 h-5 text-[#E51E2B] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-[11px] text-white/50">Alamat pengantaran</div>
                        <div className="text-sm font-bold text-white truncate mt-0.5">
                          {deliveryAddress.name}
                        </div>
                        <div className="text-xs text-white/55 truncate">
                          {deliveryAddress.address}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onChangeDeliveryAddress}
                      className="px-3.5 py-2 rounded-xl bg-[#2A2A2A] hover:bg-[#363636] text-xs font-bold text-white shrink-0"
                    >
                      Ubah
                    </button>
                  </div>

                  {/* Cart Items */}
                  <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                      <span className="text-sm font-extrabold text-white truncate">
                        {cart[0].restaurantName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRestoId(cart[0].restaurantId);
                          setView('restaurant');
                        }}
                        className="text-xs font-bold text-[#FF6B74] hover:underline shrink-0"
                      >
                        + Tambah menu
                      </button>
                    </div>

                    {cart.map((c) => (
                      <div key={c.cartKey} className="flex items-start gap-3 py-1">
                        <img
                          src={c.image}
                          alt={c.name}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-xl bg-[#1C1C1C] object-contain shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-white leading-snug">
                            {c.name}
                          </div>
                          {(c.variantLabel || c.spicyLevel) && (
                            <div className="text-xs text-white/55 mt-0.5">
                              {[c.variantLabel, c.spicyLevel].filter(Boolean).join(' · ')}
                            </div>
                          )}
                          {c.note && (
                            <div className="text-xs text-[#FF6B74]/90 mt-0.5 italic">
                              Catatan: {c.note}
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 mt-2">
                            <span className="text-sm font-extrabold text-white tabular-nums">
                              {formatRupiah(c.unitPrice * c.quantity)}
                            </span>
                            <div className="inline-flex items-center gap-2 bg-[#2A2A2A] rounded-full px-2 py-1">
                              <button
                                type="button"
                                aria-label="Kurangi jumlah"
                                onClick={() => handleUpdateCartQty(c.cartKey, -1)}
                                className="w-6 h-6 rounded-full bg-[#3A3A3A] flex items-center justify-center text-white"
                              >
                                {c.quantity === 1 ? (
                                  <Trash2 className="w-3 h-3 text-red-400" />
                                ) : (
                                  <Minus className="w-3 h-3" />
                                )}
                              </button>
                              <span className="text-xs font-extrabold text-white tabular-nums min-w-[16px] text-center">
                                {c.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label="Tambah jumlah"
                                onClick={() => handleUpdateCartQty(c.cartKey, 1)}
                                className="w-6 h-6 rounded-full bg-[#E51E2B] flex items-center justify-center text-white"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Note to driver / restaurant */}
                  <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-white/[0.08]">
                    <label htmlFor="food-order-note" className="block text-xs font-bold text-white/75 mb-1.5">
                      Catatan untuk driver / pengantaran (opsional)
                    </label>
                    <input
                      id="food-order-note"
                      type="text"
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder="Contoh: Pagar hitam depan warung, minta sendok"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#262626] text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[#E51E2B]/60"
                    />
                  </div>

                  {/* Payment Method */}
                  <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-white/[0.08] space-y-2.5">
                    <div className="text-sm font-extrabold text-white">Metode pembayaran</div>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('tunai')}
                      className={`w-full p-3 rounded-xl border-2 flex items-center gap-3 text-left transition-colors ${
                        paymentMethod === 'tunai'
                          ? 'bg-[#2E1417] border-[#E51E2B]'
                          : 'bg-[#262626] border-transparent'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-full bg-[#22C55E]/20 text-[#22C55E] flex items-center justify-center shrink-0">
                        <Banknote className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-white">Tunai</div>
                        <div className="text-xs text-white/55">Bayar langsung ke driver saat pesanan tiba</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('qris')}
                      className={`w-full p-3 rounded-xl border-2 flex items-center gap-3 text-left transition-colors ${
                        paymentMethod === 'qris'
                          ? 'bg-[#2E1417] border-[#E51E2B]'
                          : 'bg-[#262626] border-transparent'
                      }`}
                    >
                      <QrisBadge />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-white">Simulasi Bayar QRIS</div>
                        <div className="text-xs text-white/55">Simulasi QRIS — bukan pembayaran nyata</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('saldo')}
                      className={`w-full p-3 rounded-xl border-2 flex items-center gap-3 text-left transition-colors ${
                        paymentMethod === 'saldo'
                          ? 'bg-[#2E1417] border-[#E51E2B]'
                          : 'bg-[#262626] border-transparent'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-full bg-[#E51E2B]/20 text-[#FF6B74] flex items-center justify-center shrink-0">
                        <Wallet className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-white">Saldo KamOjek</div>
                        <div className="text-xs text-white/55">Simulasi — belum tersambung backend saldo</div>
                      </div>
                    </button>
                  </div>

                  {/* Cost Breakdown */}
                  <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-white/[0.08] space-y-2 text-sm tabular-nums">
                    <div className="flex justify-between text-white/75">
                      <span>Subtotal ({cartCount} item)</span>
                      <span>{formatRupiah(cartSubtotal)}</span>
                    </div>
                    <div className="flex justify-between text-white/75">
                      <span>
                        Ongkir ({formatDistance(cartDeliveryInfo.dist)} · {activeCityLabel})
                      </span>
                      <span>{formatRupiah(cartDeliveryInfo.fee)}</span>
                    </div>
                    <div className="flex justify-between text-white/75">
                      <span>Biaya layanan</span>
                      <span>{formatRupiah(FOOD_SERVICE_FEE)}</span>
                    </div>
                    <div className="flex justify-between text-base font-extrabold text-white pt-2 border-t border-white/[0.08]">
                      <span>Total pembayaran</span>
                      <span>{formatRupiah(cartTotal)}</span>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* ORDER TRACKING */}
          {view === 'tracking' && activeFoodOrder && (
            <div className="space-y-4">
              {/* Mini map */}
              <FoodRouteMiniMap
                restaurant={{
                  lat: activeFoodOrder.restaurantCoords.lat,
                  lng: activeFoodOrder.restaurantCoords.lng,
                  name: activeFoodOrder.restaurantName,
                }}
                destination={activeFoodOrder.deliveryAddress}
              />

              {/* Status card */}
              <div className="p-5 rounded-3xl bg-[#1E1E1E] border border-white/[0.08] space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#FF6B74]">
                      {activeFoodOrder.id} · {activeFoodOrder.regionName}
                    </div>
                    <h2 className="text-xl font-extrabold text-white mt-0.5">
                      {activeFoodOrder.status === 'dibatalkan'
                        ? 'Pesanan dibatalkan'
                        : FOOD_STATUS_STEPS[currentStepIdx]?.label}
                    </h2>
                    <p className="text-xs text-white/60 mt-0.5">
                      {activeFoodOrder.status === 'selesai'
                        ? 'Terima kasih sudah memesan lewat KamOjek Food.'
                        : activeFoodOrder.status === 'dibatalkan'
                          ? 'Pesanan ini telah dibatalkan.'
                          : `Estimasi tiba ±${activeFoodOrder.etaMin} menit`}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base font-extrabold text-white tabular-nums">
                      {formatRupiah(activeFoodOrder.total)}
                    </div>
                    <div className="text-[11px] uppercase text-white/50">
                      {activeFoodOrder.paymentMethod}
                      {activeFoodOrder.paymentStatus === 'paid_simulasi' ? ' · Lunas (Simulasi)' : ''}
                    </div>
                  </div>
                </div>

                {/* Progress steps */}
                {activeFoodOrder.status !== 'dibatalkan' && (
                  <div className="space-y-3 pt-2">
                    {FOOD_STATUS_STEPS.map((st, idx) => {
                      const done = idx <= currentStepIdx;
                      const current = idx === currentStepIdx;
                      const IconComp =
                        st.id === 'diterima'
                          ? CheckCircle2
                          : st.id === 'disiapkan'
                            ? ChefHat
                            : st.id === 'diambil'
                              ? ShoppingBag
                              : st.id === 'diantar'
                                ? Bike
                                : CheckCircle2;
                      return (
                        <div key={st.id} className="flex items-start gap-3">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                              current
                                ? 'bg-[#E51E2B] text-white'
                                : done
                                  ? 'bg-[#2E1417] text-[#FF6B74]'
                                  : 'bg-[#2A2A2A] text-white/35'
                            }`}
                          >
                            <IconComp className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 pt-0.5">
                            <div
                              className={`text-sm font-bold ${
                                done ? 'text-white' : 'text-white/45'
                              }`}
                            >
                              {st.label}
                            </div>
                            <div className="text-xs text-white/50">{st.desc}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Handy demo advance button so user can test every stage instantly */}
                {activeFoodOrder.status !== 'selesai' &&
                  activeFoodOrder.status !== 'dibatalkan' &&
                  currentStepIdx < FOOD_STATUS_STEPS.length - 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onAdvanceFoodOrderStatus(
                          activeFoodOrder.id,
                          FOOD_STATUS_STEPS[currentStepIdx + 1].id
                        )
                      }
                      className="w-full min-h-[44px] rounded-xl bg-[#2A2A2A] hover:bg-[#363636] text-xs font-bold text-white/90 transition-colors"
                    >
                      Lanjutkan status ke: {FOOD_STATUS_STEPS[currentStepIdx + 1].label} (demo)
                    </button>
                  )}
              </div>

              {/* Driver card */}
              <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-white/15 space-y-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-[#E51E2B] flex items-center justify-center font-extrabold text-white shrink-0 kamoj-keep-white">
                    {activeFoodOrder.driverName.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                      <span className="truncate">{activeFoodOrder.driverName}</span>
                      <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
                      <span className="tabular-nums font-bold text-white">
                        {activeFoodOrder.driverRating.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-white/85 truncate mt-0.5 tabular-nums">
                      {activeFoodOrder.driverVehicle} · {activeFoodOrder.driverPlate} ·{' '}
                      {formatDistance(activeFoodOrder.distanceKm)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={KAMOJ_SOCIAL_LINKS.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp KamOjek"
                    className="min-h-[44px] px-3 rounded-xl bg-[#2A2A2A] hover:bg-[#363636] border border-white/15 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                  >
                    <WhatsAppBrandIcon size={18} />
                    <span>Chat Driver</span>
                  </a>
                  <a
                    href="tel:081234567890"
                    aria-label="Telepon driver"
                    className="min-h-[44px] px-3 rounded-xl bg-[#2A2A2A] hover:bg-[#363636] border border-white/15 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                  >
                    <PhoneCall className="w-4 h-4 text-[#E51E2B]" />
                    <span>Telepon</span>
                  </a>
                </div>
              </div>

              {/* Order summary */}
              <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-white/15 space-y-2 text-xs">
                <div className="font-extrabold text-white text-sm">
                  {activeFoodOrder.restaurantName}
                </div>
                <div className="text-white/80">
                  Antar ke: {activeFoodOrder.deliveryAddress.name} ({activeFoodOrder.deliveryAddress.address})
                </div>
                <div className="divide-y divide-white/[0.08] pt-1">
                  {activeFoodOrder.items.map((it) => (
                    <div key={it.cartKey} className="py-1.5 flex justify-between gap-2 text-white/90">
                      <span className="truncate">
                        {it.quantity}× {it.name}
                        {it.variantLabel ? ` (${it.variantLabel})` : ''}
                      </span>
                      <span className="tabular-nums font-semibold shrink-0">
                        {formatRupiah(it.unitPrice * it.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                {activeFoodOrder.status === 'diterima' ? (
                  <button
                    type="button"
                    onClick={() => {
                      onCancelFoodOrder(activeFoodOrder.id);
                      setView('browse');
                    }}
                    className="min-h-[48px] rounded-2xl bg-[#3A2020] hover:bg-[#4A2828] text-[#FCA5A5] font-bold text-sm"
                  >
                    Batalkan pesanan
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeFoodOrder.status === 'selesai') onFinishViewingFoodOrder();
                      setView('browse');
                    }}
                    className="min-h-[48px] rounded-2xl bg-[#2A2A2A] hover:bg-[#363636] text-white font-bold text-sm"
                  >
                    Pesan lagi
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (activeFoodOrder.status === 'selesai') onFinishViewingFoodOrder();
                    onClose();
                  }}
                  className="min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm"
                >
                  Ke Beranda
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Sticky Bottom Bar for Cart Preview or Checkout CTA */}
      {view !== 'checkout' && view !== 'tracking' && cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#141414] via-[#141414]/95 to-transparent pointer-events-none">
          <div className="max-w-[780px] mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => setView('checkout')}
              className="w-full min-h-[56px] px-5 rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white flex items-center justify-between gap-3 shadow-[0_12px_32px_rgba(229,30,43,0.4)] transition-colors active:scale-[0.99]"
            >
              <div className="text-left min-w-0">
                <div className="text-sm font-extrabold">
                  {cartCount} item di keranjang
                </div>
                <div className="text-[11px] text-white/85 truncate">
                  {cart[0].restaurantName}
                </div>
              </div>
              <span className="text-base font-extrabold tabular-nums shrink-0">
                {formatRupiah(cartSubtotal)} →
              </span>
            </button>
          </div>
        </div>
      )}

      {view === 'checkout' && cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 p-4 bg-[#181818] border-t border-white/[0.08]">
          <div className="max-w-[780px] mx-auto">
            <button
              type="button"
              onClick={handleCheckoutSubmit}
              className="w-full min-h-[56px] px-5 rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-base flex items-center justify-between gap-3 transition-colors active:scale-[0.99]"
            >
              <span>
                {paymentMethod === 'qris' ? 'Bayar QRIS (Simulasi)' : 'Pesan Sekarang'}
              </span>
              <span className="tabular-nums">{formatRupiah(cartTotal)}</span>
            </button>
          </div>
        </div>
      )}

      {/* ITEM CUSTOMIZATION MODAL */}
      {customItem && (
        <div className="fixed inset-0 z-[1100] bg-black/70 backdrop-blur-xs flex items-end lg:items-center justify-center animate-fade-in">
          <div className="w-full max-w-[460px] max-h-[90vh] bg-[#1E1E1E] rounded-t-3xl lg:rounded-3xl border-t lg:border border-white/10 flex flex-col overflow-hidden animate-slide-up">
            <div className="relative h-40 bg-[#1C1C1C] shrink-0">
              <img
                src={customItem.item.image}
                alt={customItem.item.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setCustomItem(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/65 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <h3 className="text-lg font-extrabold text-white">{customItem.item.name}</h3>
                <p className="text-xs text-white/60 mt-1 leading-relaxed">
                  {customItem.item.description}
                </p>
                <div className="text-base font-extrabold text-[#FF6B74] mt-2 tabular-nums">
                  {formatRupiah(customItem.item.price)}
                </div>
              </div>

              {/* Variants */}
              {customItem.item.variants && customItem.item.variants.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-white">Pilih varian</div>
                  <div className="space-y-1.5">
                    {customItem.item.variants.map((v, idx) => (
                      <button
                        key={v.label}
                        type="button"
                        onClick={() => setVariantIdx(idx)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-semibold transition-colors ${
                          variantIdx === idx
                            ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                            : 'bg-[#262626] border-transparent text-white/80'
                        }`}
                      >
                        <span>{v.label}</span>
                        <span className="tabular-nums text-white/70">
                          {v.extraPrice > 0 ? `+${formatRupiah(v.extraPrice)}` : 'Gratis'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Spicy level */}
              {customItem.item.spicyLevels && customItem.item.spicyLevels.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-white">Level pedas</div>
                  <div className="flex flex-wrap gap-2">
                    {customItem.item.spicyLevels.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSpicyLevel(lvl)}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors ${
                          spicyLevel === lvl
                            ? 'bg-[#E51E2B] text-white'
                            : 'bg-[#262626] text-white/80'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Note */}
              <div className="space-y-1.5">
                <label htmlFor="food-item-note" className="block text-xs font-extrabold text-white">
                  Catatan pesanan (opsional)
                </label>
                <input
                  id="food-item-note"
                  type="text"
                  maxLength={120}
                  value={itemNote}
                  onChange={(e) => setItemNote(e.target.value)}
                  placeholder="Mis. tanpa daun bawang, sambal dipisah"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#262626] text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[#E51E2B]/60"
                />
              </div>
            </div>

            <div className="p-4 border-t border-white/[0.08] bg-[#1A1A1A] flex items-center gap-3 shrink-0">
              <div className="inline-flex items-center gap-2.5 bg-[#2A2A2A] rounded-2xl px-2.5 py-2">
                <button
                  type="button"
                  aria-label="Kurangi"
                  onClick={() => setItemQty((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 rounded-xl bg-[#383838] flex items-center justify-center text-white"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-sm font-extrabold text-white tabular-nums min-w-[20px] text-center">
                  {itemQty}
                </span>
                <button
                  type="button"
                  aria-label="Tambah"
                  onClick={() => setItemQty((q) => q + 1)}
                  className="w-8 h-8 rounded-xl bg-[#E51E2B] flex items-center justify-center text-white"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleConfirmAddItem}
                className="flex-1 min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm tabular-nums"
              >
                Tambah ·{' '}
                {formatRupiah(
                  (customItem.item.price +
                    (customItem.item.variants?.[variantIdx]?.extraPrice || 0)) *
                    itemQty
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SIMULASI BAYAR QRIS (FOOD) */}
      <QrisPaymentModal
        open={qrisModalOpen}
        title={cartRestaurant ? `KamOjek Food · ${cartRestaurant.name}` : 'KamOjek Food'}
        subtitle={`${cartCount} item pesanan makanan`}
        amount={cartTotal}
        referenceCode={qrisRefCode || 'KMF-SIM'}
        allowSwitchToCash
        cashButtonLabel="Ganti ke Tunai"
        onConfirmPaid={() => {
          setQrisModalOpen(false);
          submitFoodOrder('qris', 'paid_simulasi');
          onTriggerToast('QRIS Simulasi berhasil', 'Pesanan Food diteruskan ke restoran.');
        }}
        onSwitchToCash={() => {
          setQrisModalOpen(false);
          setPaymentMethod('tunai');
          submitFoodOrder('tunai', 'unpaid');
          onTriggerToast('Beralih ke Tunai', 'Pesanan Food dibuat dengan metode Tunai.');
        }}
        onCancel={() => setQrisModalOpen(false)}
      />
    </div>
  );
}
