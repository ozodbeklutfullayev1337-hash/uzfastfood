import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { io } from 'socket.io-client';
import {
  Home,
  LayoutGrid,
  Star,
  ShoppingCart,
  User as UserIcon,
  Search,
  MapPin,
  Bell,
  ChevronDown,
  ChevronRight,
  Clock,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Award,
  Phone,
  Navigation,
  Tag,
  RotateCcw,
  Volume2,
  VolumeX,
  Flame,
  Wallet,
  ShieldCheck,
  Copy,
  Check,
  Loader2,
  Heart,
  X,
  Sparkles,
  Gift,
} from 'lucide-react';
import { apiFetch, formatUZS, haptic } from './lib/api';
import { soundFX } from './lib/sound';
import {
  GeoCoords,
  SavedAddress,
  detectExactLocation,
  loadActiveAddress,
  loadSavedAddresses,
  persistActiveAddress,
  persistSavedAddress,
  removeSavedAddress,
} from './lib/location';
import { Onboarding } from './components/Onboarding';
import { ProductItem, ProductSheet, CustomizationOpt } from './components/ProductSheet';
import { ComboBuilder } from './components/ComboBuilder';
import { StoryItem, StoryViewer } from './components/StoryViewer';
import { LocationPickerSheet } from './components/LocationPickerSheet';

interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  imageUrl: string;
}

interface CartEntry {
  uid: string;
  product: ProductItem;
  quantity: number;
  customizations: CustomizationOpt[];
  isCombo?: boolean;
  comboDetails?: string[];
  overrideUnitPrice?: number;
}

interface OrderRecord {
  id: string;
  orderNumber: number;
  totalAmount: number;
  orderStatus: string;
  address: string;
  createdAt: string;
  items: Array<{
    productId: string;
    name: string;
    imageUrl: string;
    unitPrice: number;
    quantity: number;
  }>;
}

const STORIES: StoryItem[] = [
  {
    id: 's1',
    title: "YANGI TA'M",
    badge: 'NEW DROP',
    image: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=1000&q=85',
    headline: 'Double Truffle Cheeseburger',
    description: "Ikki hissa marmar mol go'shti va maxsus trufel sousi uyg'unligi.",
    ctaText: "HOZIROQ SINAB KO'RISH",
  },
  {
    id: 's2',
    title: 'CHEGIRMALAR',
    badge: '-15% PROMO',
    image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=1000&q=85',
    headline: 'WELCOME15 promo-kodi faol!',
    description: 'Ilova orqali ilk buyurtmangizga 15% chegirma oling.',
    ctaText: "KATALOGGA O'TISH",
  },
  {
    id: 's3',
    title: 'SMART COMBO',
    badge: '10% TEJANG',
    image: 'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=1000&q=85',
    headline: "O'z Combo menyuingizni yarating",
    description: "Burger + Fri + Ichimlik tanlang va avtomatik 10% chegirmaga ega bo'ling.",
    ctaText: 'COMBO TUZISH',
  },
  {
    id: 's4',
    title: 'VIP BONUS',
    badge: '5% CASHBACK',
    image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1000&q=85',
    headline: 'Har bir xariddan 5% keshbek',
    description: "Yig'ilgan ballarni keyingi buyurtmalarda naqd puldek ishlating.",
    ctaText: "REWARDS KO'RISH",
  },
];

const TRACKING_STEPS = [
  { key: 'PENDING', label: 'Qabul qilindi' },
  { key: 'CONFIRMED', label: 'Tasdiqlandi' },
  { key: 'PREPARING', label: 'Tayyorlanmoqda' },
  { key: 'READY', label: 'Tayyor' },
  { key: 'ON_THE_WAY', label: "Yo'lda" },
  { key: 'DELIVERED', label: 'Yetkazildi' },
];

type AppTab = 'home' | 'catalog' | 'cart' | 'rewards' | 'profile' | 'admin';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [soundOn, setSoundOn] = useState(() => soundFX.isEnabled());
  const [showOnboarding, setShowOnboarding] = useState(() => !localStorage.getItem('tff_onboarding_seen'));
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [settings, setSettings] = useState<{
    companyName: string;
    companyPhone: string;
    deliveryZone: string;
    deliveryFee: number;
    freeDeliveryThreshold: number;
  } | null>(null);

  const [userProfile, setUserProfile] = useState<{
    telegramId?: string;
    balance?: number;
    isAdmin?: boolean;
    firstName: string;
    phone?: string;
    loyalty?: { points: number; tier: string; totalSpent: number };
    addresses?: Array<{ id: string; title: string; address: string }>;
  } | null>(null);

  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [cart, setCart] = useState<CartEntry[]>([]);

  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [showComboBuilder, setShowComboBuilder] = useState(false);
  const [activeStory, setActiveStory] = useState<StoryItem | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [orderSuccessModal, setOrderSuccessModal] = useState<OrderRecord | null>(null);

  // Overlays for Header Search, Notifications, and Live Location Picker
  const [showSearchOverlay, setShowSearchOverlay] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc'>('popular');
  const [onlyDiscounts, setOnlyDiscounts] = useState(false);

  // Real-time Location & Checkout States
  const initialActive = useMemo(() => loadActiveAddress(), []);
  const [address, setAddress] = useState<string>(initialActive?.streetAddress || '');
  const [addressDetails, setAddressDetails] = useState<string>(initialActive?.details || '');
  const [coords, setCoords] = useState<GeoCoords | null>(initialActive?.coords || null);
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(true);
  const [locationDenied, setLocationDenied] = useState<boolean>(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() => loadSavedAddresses());

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [comment, setComment] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD_ON_DELIVERY' | 'BALANCE'>('CASH');
  const [showTopUp, setShowTopUp] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState(1000);
  const [activeTopUp, setActiveTopUp] = useState<{
    id: string;
    uniqueAmount: number;
    cardNumber: string;
    cardHolder: string;
    status: string;
  } | null>(null);
  const [creatingTopUp, setCreatingTopUp] = useState(false);
  const [copiedField, setCopiedField] = useState<'card' | 'amount' | null>(null);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountAmount: number } | null>(null);
  const [useBonus, setUseBonus] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const runLiveLocationDetection = async (manualTrigger = false) => {
    setIsDetectingLocation(true);
    setLocationDenied(false);
    try {
      const result = await detectExactLocation();
      setCoords(result.coords);
      setAddress(result.streetAddress);
      setLocationDenied(false);
      persistActiveAddress({
        streetAddress: result.streetAddress,
        details: addressDetails,
        coords: result.coords,
      });
      const updated = persistSavedAddress({
        label: 'Hozirgi joylashuv',
        streetAddress: result.streetAddress,
        details: addressDetails,
        coords: result.coords,
      });
      setSavedAddresses(updated);
      if (manualTrigger) {
        haptic('light');
      }
    } catch {
      if (!address) {
        setLocationDenied(true);
      }
    } finally {
      setIsDetectingLocation(false);
    }
  };

  const handleSelectAddress = (streetAddress: string, nextCoords: GeoCoords | null, details = '') => {
    setAddress(streetAddress);
    setCoords(nextCoords);
    setAddressDetails(details);
    setLocationDenied(false);
    persistActiveAddress({ streetAddress, details, coords: nextCoords });
    const updated = persistSavedAddress({
      label: 'Tanlangan manzil',
      streetAddress,
      details,
      coords: nextCoords,
    });
    setSavedAddresses(updated);
    haptic('light');
  };

  const handleDeleteSavedAddress = (id: string) => {
    setSavedAddresses(removeSavedAddress(id));
  };

  const loadBootstrap = async () => {
    try {
      const data = await apiFetch<{
        settings: typeof settings;
        categories: CategoryItem[];
        products: ProductItem[];
        user: {
          telegramId?: string;
          balance?: number;
          isAdmin?: boolean;
          firstName: string;
          phone?: string;
          loyalty?: { points: number; tier: string; totalSpent: number };
          favorites?: Array<{ productId: string }>;
          addresses?: Array<{ id: string; title: string; address: string }>;
        } | null;
      }>('/bootstrap');

      setSettings(data.settings);
      setCategories(data.categories);
      setProducts(data.products);
      if (data.user) {
        setUserProfile(data.user);
        setCustomerName(data.user.firstName || '');
        if (data.user.phone) setPhone(data.user.phone);
        setFavoriteIds((data.user.favorites || []).map((f) => f.productId));
      }
    } catch (err) {
      console.error('Bootstrap error:', err);
    }
  };

  const loadOrders = async () => {
    try {
      const res = await apiFetch<{ orders: OrderRecord[] }>('/my/orders');
      setOrders(res.orders);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    window.Telegram?.WebApp?.ready();
    window.Telegram?.WebApp?.expand();
    window.Telegram?.WebApp?.setHeaderColor?.('#FAF5EE');
    window.Telegram?.WebApp?.setBackgroundColor?.('#FAF5EE');

    const timer = setTimeout(() => setShowSplash(false), 1100);
    loadBootstrap();
    loadOrders();
    runLiveLocationDetection(false);

    const wsUrl = import.meta.env.VITE_WS_URL || 'https://uzfastfood.onrender.com';
    const socket = io(wsUrl);
    socket.on('order:updated', () => loadOrders());
    socket.on('wallet:updated', (ev: { requestId?: string; newBalance?: number }) => {
      loadBootstrap();
      setActiveTopUp((prev) => (prev && prev.id === ev.requestId ? { ...prev, status: 'COMPLETED' } : prev));
      haptic('heavy');
    });
    socket.on('catalog:updated', () => loadBootstrap());

    return () => {
      clearTimeout(timer);
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!activeTopUp || activeTopUp.status === 'COMPLETED') return;
    const iv = setInterval(async () => {
      try {
        const res = await apiFetch<{ request: { status: string }; balance: number }>(`/wallet/topup/${activeTopUp.id}`);
        if (res.request?.status === 'COMPLETED') {
          setActiveTopUp((prev) => (prev ? { ...prev, status: 'COMPLETED' } : null));
          loadBootstrap();
          haptic('heavy');
        }
      } catch {
        // ignore
      }
    }, 4000);
    return () => clearInterval(iv);
  }, [activeTopUp]);

  const [adminOrders, setAdminOrders] = useState<any[]>([]);
  const loadAdminOrders = async () => {
    try {
      const res = await apiFetch<{ orders: any[] }>('/admin/orders');
      setAdminOrders(res.orders || []);
    } catch {
      // ignore
    }
  };
  const updateAdminOrderStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/admin/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      haptic('medium');
      loadAdminOrders();
    } catch {
      // ignore
    }
  };

  const startTopUp = async () => {
    setCreatingTopUp(true);
    try {
      const res = await apiFetch<{
        request: { id: string; uniqueAmount: number; status: string };
        cardNumber: string;
        cardHolder: string;
      }>('/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({ amount: topUpAmount }),
      });
      setActiveTopUp({
        id: res.request.id,
        uniqueAmount: res.request.uniqueAmount,
        cardNumber: res.cardNumber,
        cardHolder: res.cardHolder,
        status: res.request.status,
      });
      haptic('medium');
    } catch (e: any) {
      alert(e.message || 'Xatolik yuz berdi');
    } finally {
      setCreatingTopUp(false);
    }
  };

  const copyText = (val: string, field: 'card' | 'amount') => {
    navigator.clipboard?.writeText(val);
    setCopiedField(field);
    haptic('light');
    setTimeout(() => setCopiedField(null), 2000);
  };

  const addToCart = (
    product: ProductItem,
    quantity = 1,
    customizations: CustomizationOpt[] = [],
    isCombo = false,
    comboDetails?: string[],
    overrideUnitPrice?: number
  ) => {
    haptic('light');
    const uid = `${product.id}_${customizations.map((c) => c.id).join('-')}_${isCombo ? 'combo' : 'std'}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.uid === uid);
      if (existing) {
        return prev.map((i) => (i.uid === uid ? { ...i, quantity: i.quantity + quantity } : i));
      }
      return [...prev, { uid, product, quantity, customizations, isCombo, comboDetails, overrideUnitPrice }];
    });
  };

  const decrementProductInCart = (productId: string) => {
    haptic('light');
    setCart((prev) => {
      const idx = [...prev].reverse().findIndex((i) => i.product.id === productId);
      if (idx === -1) return prev;
      const realIdx = prev.length - 1 - idx;
      const target = prev[realIdx];
      if (target.quantity <= 1) {
        return prev.filter((_, i) => i !== realIdx);
      }
      return prev.map((item, i) => (i === realIdx ? { ...item, quantity: item.quantity - 1 } : item));
    });
  };

  const getProductCartQty = (productId: string) => {
    return cart.filter((i) => i.product.id === productId).reduce((sum, i) => sum + i.quantity, 0);
  };

  const toggleFavorite = async (productId: string) => {
    haptic('light');
    setFavoriteIds((prev) => (prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]));
    try {
      await apiFetch(`/my/favorites/${productId}`, { method: 'POST' });
    } catch {
      // ignore
    }
  };

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => (selectedCategory === 'all' ? true : p.categoryId === selectedCategory))
      .filter((p) => (onlyDiscounts ? Boolean(p.oldPrice && p.oldPrice > p.price) : true))
      .filter((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        return Number(b.isPopular) - Number(a.isPopular);
      });
  }, [products, selectedCategory, onlyDiscounts, searchQuery, sortBy]);

  const homeShowcaseProducts = useMemo(() => {
    if (selectedCategory === 'all') {
      const pop = products.filter((p) => p.isPopular);
      return pop.length > 0 ? pop : products.slice(0, 8);
    }
    return products.filter((p) => p.categoryId === selectedCategory);
  }, [products, selectedCategory]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 6);
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.quantity, 0), [cart]);

  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, item) => {
      const extras = item.customizations.reduce((s, c) => s + c.price, 0);
      const unit = item.overrideUnitPrice ?? item.product.price + extras;
      return sum + unit * item.quantity;
    }, 0);
  }, [cart]);

  const discountAmount = appliedPromo?.discountAmount || 0;
  const availablePoints = userProfile?.loyalty?.points || 0;
  const bonusApplied = useBonus ? Math.min(availablePoints, Math.max(0, cartSubtotal - discountAmount)) : 0;
  const freeThreshold = settings?.freeDeliveryThreshold ?? 100000;
  const deliveryFee =
    cartSubtotal === 0 || cartSubtotal - discountAmount >= freeThreshold ? 0 : settings?.deliveryFee ?? 15000;
  const finalTotal = Math.max(0, cartSubtotal - discountAmount - bonusApplied + deliveryFee);

  const activeOrder = orders.find((o) => !['DELIVERED', 'CANCELLED'].includes(o.orderStatus));

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    try {
      const res = await apiFetch<{ code: string; discountAmount: number }>('/promotions/validate', {
        method: 'POST',
        body: JSON.stringify({ code: promoInput, subtotal: cartSubtotal }),
      });
      setAppliedPromo(res);
      haptic('medium');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Promo-kod yaroqsiz');
    }
  };

  const submitOrder = async () => {
    const cleanAddress = address.trim();
    if (!customerName.trim() || phone.trim().length < 9 || cleanAddress.length < 3) {
      alert("Iltimos, ism, telefon raqam va yetkazib berish manzilini to'liq kiriting");
      if (cleanAddress.length < 3) {
        setShowLocationPicker(true);
      }
      return;
    }
    const formattedAddress = addressDetails.trim()
      ? `${cleanAddress} (${addressDetails.trim()})`
      : cleanAddress;

    setSubmittingOrder(true);
    try {
      const idempotencyKey = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const payload = {
        idempotencyKey,
        customerName,
        phone,
        address: formattedAddress,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        comment,
        paymentMethod,
        promoCode: appliedPromo?.code,
        useBonusPoints: bonusApplied,
        items: cart.map((c) => ({
          productId: c.product.id,
          quantity: c.quantity,
          customizations: c.customizations,
          isCombo: c.isCombo,
          comboDetails: c.comboDetails,
        })),
      };

      const res = await apiFetch<{ order: OrderRecord }>('/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setCart([]);
      setAppliedPromo(null);
      setUseBonus(false);
      setShowCheckout(false);
      setOrderSuccessModal(res.order);
      loadOrders();
      loadBootstrap();
      haptic('heavy');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Buyurtma yuborishda xatolik');
    } finally {
      setSubmittingOrder(false);
    }
  };

  if (showSplash) {
    return (
      <div className="fixed inset-0 z-50 bg-[#FAF5EE] flex flex-col items-center justify-center text-[#1E1916] overflow-hidden">
        <div className="absolute w-72 h-72 rounded-full bg-[#F26522]/15 blur-[90px]" />
        <motion.div
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 text-center space-y-4"
        >
          <div className="w-20 h-20 mx-auto rounded-3xl hero-orange-gradient flex items-center justify-center shadow-orange">
            <Flame className="w-10 h-10 text-white fill-white" />
          </div>
          <h1 className="text-3xl tracking-tight font-extrabold text-[#F26522]">
            THE FAST FOOD
          </h1>
          <p className="text-xs font-bold tracking-[0.25em] text-[#7A6F67] uppercase">
            Hot-N-Ready Express Delivery
          </p>
        </motion.div>
      </div>
    );
  }

  if (showOnboarding) {
    return <Onboarding onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <div className="min-h-screen bg-[#FAF5EE] text-[#1E1916] pb-32 max-w-lg mx-auto relative overflow-x-hidden">
      {/* A. TOP HEADER & LIVE DELIVERY BAR */}
      <header className="sticky top-0 z-30 bg-[#FAF5EE]/92 backdrop-blur-md px-5 pt-3.5 pb-3 border-b border-[#EFE3D5]/70 space-y-3">
        {/* Top Row: Brand Logo + Notification Bell */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('home');
            }}
            className="flex items-center gap-2.5 active:scale-95 transition-transform"
          >
            <div className="w-10 h-10 rounded-2xl hero-orange-gradient flex items-center justify-center shadow-orange shrink-0">
              <Flame className="w-5 h-5 text-white fill-white" />
            </div>
            <span className="font-extrabold tracking-tight text-lg text-[#F26522]">
              THE FAST FOOD
            </span>
          </button>

          <button
            onClick={() => {
              haptic('light');
              setShowNotifications(true);
            }}
            aria-label="Bildirishnomalar"
            className="relative w-11 h-11 rounded-full bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm flex items-center justify-center text-[#1E1916] active:scale-95 transition-transform"
          >
            <Bell className="w-5 h-5" />
            {(activeOrder || orders.length > 0) && (
              <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-[#F26522] ring-2 ring-white" />
            )}
          </button>
        </div>

        {/* Second Row: Live Street Delivery Address + Standalone Search Trigger */}
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => {
              haptic('light');
              setShowLocationPicker(true);
            }}
            className="flex items-center gap-2.5 text-left min-w-0 flex-1 active:scale-[0.98] transition-transform"
          >
            <div className="w-9 h-9 rounded-full bg-[#F3E8DC] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4 text-[#F26522]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold text-[#F26522] leading-none">
                Deliver to
              </div>
              <div className="flex items-center gap-1 mt-1 min-w-0">
                {isDetectingLocation && !address ? (
                  <span className="text-sm font-bold text-[#7A6F67] animate-pulse truncate">
                    Manzil aniqlanmoqda...
                  </span>
                ) : locationDenied && !address ? (
                  <span className="text-sm font-extrabold text-[#F26522] truncate">
                    Manzilni tanlang
                  </span>
                ) : (
                  <span className="text-sm font-extrabold text-[#1E1916] truncate">
                    {address || settings?.deliveryZone || 'Toshkent shahri'}
                  </span>
                )}
                <ChevronDown className="w-4 h-4 text-[#F26522] shrink-0" />
              </div>
            </div>
          </button>

          <button
            onClick={() => {
              haptic('light');
              setShowSearchOverlay(true);
            }}
            aria-label="Qidirish"
            className="w-11 h-11 rounded-full bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm flex items-center justify-center text-[#1E1916] shrink-0 active:scale-95 transition-transform"
          >
            <Search className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* LIVE ORDER TRACKING BANNER */}
      {activeOrder && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-5 mt-4 p-4 rounded-2xl bg-[#FFFFFF] border border-[#F26522]/30 shadow-warm space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F26522] animate-ping" />
              <span className="text-[11px] font-extrabold tracking-wider uppercase text-[#F26522]">
                Jonli kuzatuv • #{activeOrder.orderNumber}
              </span>
            </div>
            <span className="text-xs font-extrabold text-[#1E1916]">
              {formatUZS(activeOrder.totalAmount)}
            </span>
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            {TRACKING_STEPS.map((st, idx) => {
              const currentIdx = TRACKING_STEPS.findIndex((s) => s.key === activeOrder.orderStatus);
              const done = idx <= currentIdx;
              return (
                <div
                  key={st.key}
                  className={`h-1.5 rounded-full transition-all ${
                    done ? 'bg-[#F26522]' : 'bg-[#F3E8DC]'
                  }`}
                />
              );
            })}
          </div>
          <div className="text-xs text-[#7A6F67] flex items-center justify-between">
            <span>
              Holat:{' '}
              <strong className="text-[#1E1916]">
                {TRACKING_STEPS.find((s) => s.key === activeOrder.orderStatus)?.label || activeOrder.orderStatus}
              </strong>
            </span>
            <span className="text-[11px] text-[#F26522] font-bold">~25 daq</span>
          </div>
        </motion.div>
      )}

      {/* TAB 1: HOME */}
      {activeTab === 'home' && (
        <main className="px-5 pt-4 space-y-6">
          {/* B. HERO PROMO BANNER (Full-Width Rounded Card) */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative rounded-3xl hero-orange-gradient p-5 sm:p-6 overflow-hidden shadow-orange min-h-[184px] flex items-center"
          >
            {/* Subtle warm highlight circles */}
            <div className="pointer-events-none absolute -top-10 -left-10 w-36 h-36 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-12 right-10 w-40 h-40 rounded-full bg-[#FF7A33]/40 blur-xl" />

            <div className="relative z-10 max-w-[60%] space-y-2.5">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-extrabold uppercase tracking-wider">
                HOT & FRESH • -10% COMBO
              </span>
              <h2 className="text-[22px] sm:text-2xl font-extrabold uppercase leading-[1.08] tracking-tight text-white">
                HOT-N-READY BURGERS
              </h2>
              <p className="text-xs font-medium text-[#FFE4D6] leading-snug">
                Marmar mol go‘shti va 25 daqiqada issiq yetkazib berish.
              </p>
              <div className="pt-1 flex items-center gap-2">
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    haptic('light');
                    setActiveTab('catalog');
                  }}
                  className="px-4 py-2.5 rounded-full bg-[#FFFFFF] text-[#F26522] font-extrabold text-xs shadow-md active:scale-95 transition-transform inline-flex items-center gap-1"
                >
                  <span>Order Now</span>
                  <span>→</span>
                </motion.button>
              </div>
            </div>

            {/* Right Visual Bleeding Slightly Off Right Edge */}
            <div className="pointer-events-none absolute -right-5 -bottom-3 w-40 h-40 sm:w-44 sm:h-44">
              <img
                src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=90"
                alt="Hot-N-Ready Burger"
                className="w-full h-full object-cover rounded-full border-4 border-white/25 drop-shadow-[0_18px_28px_rgba(60,18,0,0.45)]"
              />
            </div>
          </motion.section>

          {/* C. HORIZONTAL CATEGORY STRIP (3D-Style Soft Containers) */}
          <section className="-mx-5 px-5">
            <div className="flex gap-3 overflow-x-auto no-scrollbar py-1">
              <button
                onClick={() => {
                  haptic('light');
                  setSelectedCategory('all');
                }}
                className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
              >
                <div
                  className={`w-[68px] h-[68px] rounded-2xl flex items-center justify-center transition-all shadow-warm ${
                    selectedCategory === 'all'
                      ? 'border-2 border-[#F26522] bg-[#FFF5EF]'
                      : 'border border-[#F0E6DA] bg-[#FFFFFF]'
                  }`}
                >
                  <Flame className={`w-7 h-7 ${selectedCategory === 'all' ? 'text-[#F26522] fill-[#F26522]/20' : 'text-[#8C4A27]'}`} />
                </div>
                <span
                  className={`text-xs font-semibold text-center max-w-[72px] truncate ${
                    selectedCategory === 'all' ? 'text-[#F26522] font-bold' : 'text-[#1E1916]'
                  }`}
                >
                  Barchasi
                </span>
              </button>

              {categories.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => {
                      haptic('light');
                      setSelectedCategory(cat.id);
                    }}
                    className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
                  >
                    <div
                      className={`w-[68px] h-[68px] rounded-2xl p-1.5 flex items-center justify-center overflow-hidden transition-all shadow-warm ${
                        active
                          ? 'border-2 border-[#F26522] bg-[#FFF5EF]'
                          : 'border border-[#F0E6DA] bg-[#FFFFFF]'
                      }`}
                    >
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover rounded-xl"
                      />
                    </div>
                    <span
                      className={`text-xs font-semibold text-center max-w-[74px] truncate ${
                        active ? 'text-[#F26522] font-bold' : 'text-[#1E1916]'
                      }`}
                    >
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* D. "POPULAR ITEMS" HORIZONTAL SLIDER */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[20px] font-extrabold text-[#1E1916] tracking-tight">
                {selectedCategory === 'all'
                  ? 'Popular Items'
                  : categories.find((c) => c.id === selectedCategory)?.name || 'Menu'}
              </h3>
              <button
                onClick={() => {
                  haptic('light');
                  setActiveTab('catalog');
                }}
                className="text-[14px] font-semibold text-[#F26522] flex items-center gap-0.5 active:scale-95 transition-transform"
              >
                <span>View All →</span>
              </button>
            </div>

            <div className="-mx-5 px-5 flex gap-3.5 overflow-x-auto no-scrollbar pb-2">
              {homeShowcaseProducts.map((product) => (
                <div key={product.id} className="w-[172px] shrink-0">
                  <ProductCard
                    product={product}
                    cartQty={getProductCartQty(product.id)}
                    isFavorite={favoriteIds.includes(product.id)}
                    onToggleFavorite={toggleFavorite}
                    onOpen={() => setSelectedProduct(product)}
                    onQuickAdd={() => addToCart(product, 1, [])}
                    onDecrement={() => decrementProductInCart(product.id)}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* E. LOYALTY / REWARDS BANNER CARD */}
          <section className="rounded-2xl bg-[#FFFDF9] border border-[#EFE3D5] p-4 shadow-warm flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#FFF5EF] border border-[#F26522]/20 flex items-center justify-center shrink-0">
              <Gift className="w-6 h-6 text-[#F26522]" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-extrabold text-[#F26522]">Fast Food Rewards</h4>
              <p className="text-xs text-[#5C524B] leading-snug mt-0.5">
                Earn points with every order and get exclusive offers!
              </p>
            </div>
            <button
              onClick={() => {
                haptic('light');
                setActiveTab('rewards');
              }}
              className="px-3.5 py-2 rounded-full bg-[#F3E8DC] text-[#8C4A27] text-xs font-extrabold shrink-0 active:scale-95 transition-transform"
            >
              Join Now
            </button>
          </section>

          {/* Smart Combo Builder Banner + Quick Stories */}
          <section className="space-y-3">
            <motion.div
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                haptic('light');
                setShowComboBuilder(true);
              }}
              className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm flex items-center justify-between cursor-pointer active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl hero-orange-gradient flex items-center justify-center text-white shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-extrabold text-[#F26522] uppercase tracking-wider">
                    Smart Combo • -10%
                  </div>
                  <div className="text-sm font-extrabold text-[#1E1916]">
                    O‘z Combo setingizni tuzing
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#F26522] shrink-0" />
            </motion.div>

            {/* Aksiyalar / Stories strip */}
            <div className="flex gap-3 overflow-x-auto no-scrollbar pt-1">
              {STORIES.map((story) => (
                <button
                  key={story.id}
                  onClick={() => {
                    haptic('light');
                    setActiveStory(story);
                  }}
                  className="flex items-center gap-2.5 p-2 pr-3.5 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm shrink-0 active:scale-95 transition-transform"
                >
                  <img
                    src={story.image}
                    alt={story.title}
                    className="w-10 h-10 rounded-xl object-cover"
                  />
                  <div className="text-left">
                    <div className="text-[10px] font-extrabold text-[#F26522]">{story.badge}</div>
                    <div className="text-xs font-bold text-[#1E1916]">{story.title}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </main>
      )}

      {/* TAB 2: MENU / CATALOG (2-Column Grid) */}
      {activeTab === 'catalog' && (
        <main className="px-5 pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#1E1916]">To‘liq menyu</h2>
            <span className="text-xs font-bold text-[#7A6F67]">{filteredProducts.length} ta taom</span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#7A6F67] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Taom nomini izlang..."
              className="w-full pl-11 pr-10 py-3.5 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm text-sm font-medium text-[#1E1916] placeholder:text-[#7A6F67] focus:outline-none focus:border-[#F26522]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#7A6F67]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Strip */}
          <div className="-mx-5 px-5 flex gap-3 overflow-x-auto no-scrollbar py-1">
            <button
              onClick={() => {
                haptic('light');
                setSelectedCategory('all');
              }}
              className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
            >
              <div
                className={`w-[62px] h-[62px] rounded-2xl flex items-center justify-center transition-all shadow-warm ${
                  selectedCategory === 'all'
                    ? 'border-2 border-[#F26522] bg-[#FFF5EF]'
                    : 'border border-[#F0E6DA] bg-[#FFFFFF]'
                }`}
              >
                <Flame className={`w-6 h-6 ${selectedCategory === 'all' ? 'text-[#F26522]' : 'text-[#8C4A27]'}`} />
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  selectedCategory === 'all' ? 'text-[#F26522] font-bold' : 'text-[#1E1916]'
                }`}
              >
                Barchasi
              </span>
            </button>
            {categories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    haptic('light');
                    setSelectedCategory(cat.id);
                  }}
                  className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
                >
                  <div
                    className={`w-[62px] h-[62px] rounded-2xl p-1 flex items-center justify-center overflow-hidden transition-all shadow-warm ${
                      active
                        ? 'border-2 border-[#F26522] bg-[#FFF5EF]'
                        : 'border border-[#F0E6DA] bg-[#FFFFFF]'
                    }`}
                  >
                    <img src={cat.imageUrl} alt={cat.name} className="w-full h-full object-cover rounded-xl" />
                  </div>
                  <span
                    className={`text-[11px] font-semibold max-w-[68px] truncate ${
                      active ? 'text-[#F26522] font-bold' : 'text-[#1E1916]'
                    }`}
                  >
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => {
                haptic('light');
                setOnlyDiscounts(!onlyDiscounts);
              }}
              className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all active:scale-95 ${
                onlyDiscounts
                  ? 'bg-[#F26522] text-white shadow-orange'
                  : 'bg-[#F3E8DC] text-[#8C4A27]'
              }`}
            >
              % Chegirmalar
            </button>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'popular' | 'price_asc' | 'price_desc')}
              className="px-3.5 py-2 rounded-full text-xs font-bold bg-[#FFFFFF] border border-[#F0E6DA] text-[#1E1916] shadow-warm focus:outline-none"
            >
              <option value="popular">Mashhurlik bo‘yicha</option>
              <option value="price_asc">Arzonroq avval</option>
              <option value="price_desc">Qimmatroq avval</option>
            </select>
          </div>

          {/* 2-Column Grid */}
          <div className="grid grid-cols-2 gap-3.5">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                cartQty={getProductCartQty(product.id)}
                isFavorite={favoriteIds.includes(product.id)}
                onToggleFavorite={toggleFavorite}
                onOpen={() => setSelectedProduct(product)}
                onQuickAdd={() => addToCart(product, 1, [])}
                onDecrement={() => decrementProductInCart(product.id)}
              />
            ))}
          </div>
        </main>
      )}

      {/* TAB 3: CART */}
      {activeTab === 'cart' && (
        <main className="px-5 pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#1E1916]">Savatcha</h2>
            {cart.length > 0 && (
              <button
                onClick={() => {
                  haptic('light');
                  setCart([]);
                }}
                className="text-xs font-bold text-[#F26522]"
              >
                Tozalash
              </button>
            )}
          </div>

          {/* Synced Live Delivery Address Card */}
          <button
            onClick={() => {
              haptic('light');
              setShowLocationPicker(true);
            }}
            className="w-full p-3.5 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#FFF5EF] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-[#F26522]" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#F26522]">Yetkazib berish manzili</div>
                <div className="text-sm font-extrabold text-[#1E1916] truncate">
                  {address || 'Manzilni tanlang'}
                </div>
                {addressDetails && (
                  <div className="text-xs text-[#7A6F67] truncate">{addressDetails}</div>
                )}
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-full bg-[#F3E8DC] text-[#8C4A27] text-xs font-bold shrink-0">
              O‘zgartirish
            </span>
          </button>

          {cart.length === 0 ? (
            <div className="p-10 text-center bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm rounded-3xl space-y-3.5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FFF5EF] flex items-center justify-center">
                <ShoppingCart className="w-8 h-8 text-[#F26522]" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-[#1E1916]">Savatchangiz bo‘sh</h3>
                <p className="text-xs text-[#7A6F67]">Issiq burgerlar va mazali kombolardan tanlang!</p>
              </div>
              <button
                onClick={() => {
                  haptic('light');
                  setActiveTab('catalog');
                }}
                className="px-6 py-3 rounded-full btn-brand text-xs font-extrabold active:scale-95 transition-transform"
              >
                Menyuni ochish
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {cart.map((item) => {
                  const extras = item.customizations.reduce((s, c) => s + c.price, 0);
                  const unit = item.overrideUnitPrice ?? item.product.price + extras;
                  return (
                    <div
                      key={item.uid}
                      className="p-3.5 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm flex gap-3.5 items-center"
                    >
                      <img
                        src={item.product.imageUrl}
                        alt={item.product.name}
                        className="w-20 h-20 rounded-xl object-cover shrink-0 bg-[#FAF5EE]"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-sm text-[#1E1916] truncate">
                          {item.isCombo ? `Combo: ${item.product.name}` : item.product.name}
                        </h4>
                        {item.customizations.length > 0 && (
                          <p className="text-[11px] text-[#7A6F67] truncate">
                            {item.customizations.map((c) => c.name).join(', ')}
                          </p>
                        )}
                        {item.comboDetails && (
                          <p className="text-[11px] text-[#F26522] font-semibold truncate">
                            {item.comboDetails.join(' • ')}
                          </p>
                        )}
                        <div className="font-extrabold text-sm text-[#F26522] mt-1">
                          {formatUZS(unit * item.quantity)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 bg-[#F3E8DC] rounded-full p-1">
                        <button
                          onClick={() => {
                            haptic('light');
                            setCart((prev) =>
                              item.quantity > 1
                                ? prev.map((c) => (c.uid === item.uid ? { ...c, quantity: c.quantity - 1 } : c))
                                : prev.filter((c) => c.uid !== item.uid)
                            );
                          }}
                          className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-[#1E1916] active:scale-90 transition-transform"
                        >
                          {item.quantity === 1 ? (
                            <Trash2 className="w-3.5 h-3.5 text-[#F26522]" />
                          ) : (
                            <Minus className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span className="text-xs font-extrabold min-w-[18px] text-center text-[#1E1916]">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => {
                            haptic('light');
                            setCart((prev) =>
                              prev.map((c) => (c.uid === item.uid ? { ...c, quantity: c.quantity + 1 } : c))
                            );
                          }}
                          className="w-7 h-7 rounded-full bg-[#F26522] flex items-center justify-center text-white active:scale-90 transition-transform"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Smart Upsell */}
              <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#EFE3D5] shadow-warm space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#F26522]">
                  Qo‘shimcha taomlar
                </div>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar">
                  {products
                    .filter((p) => ['cola', 'fries', 'milkshake', 'fanta'].some((s) => p.name.toLowerCase().includes(s)))
                    .slice(0, 4)
                    .map((upsell) => (
                      <button
                        key={upsell.id}
                        onClick={() => addToCart(upsell, 1, [])}
                        className="shrink-0 flex items-center gap-2.5 bg-[#FFFFFF] border border-[#F0E6DA] p-2 pr-3.5 rounded-2xl shadow-warm active:scale-95 transition-transform"
                      >
                        <img src={upsell.imageUrl} alt={upsell.name} className="w-10 h-10 rounded-xl object-cover" />
                        <div className="text-left">
                          <div className="text-xs font-bold text-[#1E1916]">{upsell.name}</div>
                          <div className="text-[11px] font-extrabold text-[#F26522]">+ {formatUZS(upsell.price)}</div>
                        </div>
                      </button>
                    ))}
                </div>
              </div>

              {/* Summary & Promo */}
              <div className="p-5 rounded-3xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm space-y-3.5">
                <div className="flex gap-2">
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo-kod (WELCOME15)"
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[#FAF5EE] border border-[#EFE3D5] text-xs uppercase font-bold text-[#1E1916] focus:outline-none focus:border-[#F26522]"
                  />
                  <button
                    onClick={handleApplyPromo}
                    className="px-4 py-2.5 rounded-xl bg-[#F3E8DC] text-[#8C4A27] text-xs font-extrabold active:scale-95 transition-transform"
                  >
                    Qo‘llash
                  </button>
                </div>

                {availablePoints > 0 && (
                  <label className="flex items-center justify-between text-xs font-semibold text-[#1E1916] pt-1">
                    <span>Bonus ballarni ishlatish ({availablePoints.toLocaleString('ru-RU')} ball)</span>
                    <input
                      type="checkbox"
                      checked={useBonus}
                      onChange={(e) => setUseBonus(e.target.checked)}
                      className="w-4 h-4 accent-[#F26522]"
                    />
                  </label>
                )}

                <div className="space-y-1.5 pt-2 border-t border-[#F3E8DC] text-xs">
                  <div className="flex justify-between text-[#7A6F67]">
                    <span>Taomlar summasi:</span>
                    <span className="font-bold text-[#1E1916]">{formatUZS(cartSubtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-[#F26522]">
                      <span>Chegirma ({appliedPromo?.code}):</span>
                      <span className="font-bold">-{formatUZS(discountAmount)}</span>
                    </div>
                  )}
                  {bonusApplied > 0 && (
                    <div className="flex justify-between text-[#F26522]">
                      <span>Bonus ballar:</span>
                      <span className="font-bold">-{formatUZS(bonusApplied)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#7A6F67]">
                    <span>Yetkazib berish:</span>
                    <span className="font-bold text-emerald-600">
                      {deliveryFee === 0 ? 'BEPUL' : formatUZS(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold pt-2 border-t border-[#F3E8DC] text-[#1E1916]">
                    <span>Jami to‘lov:</span>
                    <span className="text-[#F26522]">{formatUZS(finalTotal)}</span>
                  </div>
                </div>

                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    haptic('light');
                    setShowCheckout(true);
                  }}
                  className="w-full py-4 rounded-2xl btn-brand font-extrabold text-sm tracking-wide active:scale-95 transition-transform"
                >
                  Buyurtmani rasmiylashtirish
                </motion.button>
              </div>
            </>
          )}
        </main>
      )}

      {/* TAB 4: REWARDS & FAVORITES */}
      {activeTab === 'rewards' && (
        <main className="px-5 pt-4 space-y-6">
          {/* Rewards Hero Card */}
          <div className="p-5 rounded-3xl hero-orange-gradient text-white shadow-orange space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold tracking-widest uppercase text-[#FFE4D6]">
                FAST FOOD REWARDS
              </span>
              <span className="px-3 py-1 rounded-full bg-white text-[#F26522] text-[11px] font-extrabold flex items-center gap-1">
                <Award className="w-3.5 h-3.5" />
                {userProfile?.loyalty?.tier || 'GOLD MEMBER'}
              </span>
            </div>

            <div>
              <div className="text-xs text-[#FFE4D6]">Mavjud bonus ballaringiz</div>
              <div className="text-4xl font-extrabold mt-0.5">
                {(userProfile?.loyalty?.points || 0).toLocaleString('ru-RU')}{' '}
                <span className="text-base font-bold text-[#FFE4D6]">ball</span>
              </div>
            </div>

            <div className="text-xs text-[#FFE4D6] flex justify-between pt-3 border-t border-white/20">
              <span>5% keshbek har bir buyurtmadan</span>
              <span className="font-bold text-white">1 ball = 1 so‘m</span>
            </div>
          </div>

          {/* Promo Code Card */}
          <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FFF5EF] flex items-center justify-center">
                <Tag className="w-5 h-5 text-[#F26522]" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#1E1916]">WELCOME15</div>
                <div className="text-xs text-[#7A6F67]">Birinchi buyurtmaga 15% chegirma</div>
              </div>
            </div>
            <button
              onClick={() => {
                haptic('light');
                setPromoInput('WELCOME15');
                setActiveTab('cart');
              }}
              className="px-4 py-2 rounded-full bg-[#F3E8DC] text-[#8C4A27] text-xs font-extrabold active:scale-95 transition-transform"
            >
              Ishlatish
            </button>
          </div>

          {/* Favorites Section */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#1E1916]">Sevimli taomlar</h3>
              <button
                onClick={() => {
                  haptic('light');
                  setActiveTab('catalog');
                }}
                className="text-xs font-bold text-[#F26522]"
              >
                Menyu →
              </button>
            </div>

            {products.filter((p) => favoriteIds.includes(p.id)).length === 0 ? (
              <div className="p-8 text-center bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm rounded-3xl space-y-3">
                <Heart className="w-9 h-9 mx-auto text-[#F26522]" />
                <p className="text-xs font-semibold text-[#7A6F67]">
                  Hali sevimli taomlar qo‘shilmagan. Yurakcha belgisini bosib saqlang!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5">
                {products
                  .filter((p) => favoriteIds.includes(p.id))
                  .map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      cartQty={getProductCartQty(product.id)}
                      isFavorite={true}
                      onToggleFavorite={toggleFavorite}
                      onOpen={() => setSelectedProduct(product)}
                      onQuickAdd={() => addToCart(product, 1, [])}
                      onDecrement={() => decrementProductInCart(product.id)}
                    />
                  ))}
              </div>
            )}
          </section>
        </main>
      )}

      {/* TAB 5: PROFILE */}
      {activeTab === 'profile' && (
        <main className="px-5 pt-4 space-y-5">
          {/* User Header Card */}
          <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl hero-orange-gradient text-white flex items-center justify-center font-extrabold text-lg">
                {(userProfile?.firstName || 'M')[0]}
              </div>
              <div>
                <div className="text-base font-extrabold text-[#1E1916]">
                  {userProfile?.firstName || 'Mehmon'}
                </div>
                <div className="text-xs text-[#7A6F67]">
                  {userProfile?.phone || 'Telefon raqam kiritilmagan'}
                </div>
              </div>
            </div>

            <button
              onClick={() => setSoundOn(soundFX.toggle())}
              aria-label="Ovoz effekti"
              className="w-10 h-10 rounded-full bg-[#F3E8DC] flex items-center justify-center text-[#8C4A27] active:scale-95 transition-transform"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>

          {/* HUMO HAMYON BALANSI */}
          <div className="p-5 rounded-3xl bg-[#FFFDF9] border border-[#EFE3D5] shadow-warm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold tracking-wider text-[#F26522] uppercase flex items-center gap-1.5">
                <Wallet className="w-4 h-4" />
                THE FAST FOOD WALLET
              </span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-extrabold">
                HUMO AUTO-PAY
              </span>
            </div>
            <div>
              <div className="text-xs text-[#7A6F67]">Ichki hisob balansi</div>
              <div className="text-3xl font-extrabold text-[#1E1916] mt-0.5">
                {formatUZS(userProfile?.balance || 0)}
              </div>
            </div>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                haptic('light');
                setActiveTopUp(null);
                setShowTopUp(true);
              }}
              className="w-full py-3.5 rounded-2xl btn-brand font-extrabold text-xs tracking-wide flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              BALANSNI TO‘LDIRISH (HUMO)
            </motion.button>
          </div>

          {/* Admin Access (preserved) */}
          {userProfile?.isAdmin && (
            <button
              onClick={() => {
                haptic('light');
                setActiveTab('admin');
                loadAdminOrders();
              }}
              className="w-full p-4 rounded-2xl bg-[#FFFFFF] border border-[#F26522]/40 shadow-warm flex items-center justify-between active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF5EF] flex items-center justify-center text-[#F26522]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <div className="text-sm font-extrabold text-[#1E1916]">Admin Panel</div>
                  <div className="text-xs text-[#7A6F67]">Buyurtmalarni boshqarish</div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#F26522]" />
            </button>
          )}

          {/* Orders History */}
          <div className="space-y-3">
            <h3 className="text-lg font-extrabold text-[#1E1916]">Buyurtmalar tarixi</h3>
            {orders.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] text-center text-xs text-[#7A6F67]">
                Hali buyurtmalar mavjud emas.
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-[#1E1916]">Buyurtma #{ord.orderNumber}</span>
                    <span className="px-2.5 py-1 rounded-full bg-[#FFF5EF] text-[#F26522] text-[10px] font-extrabold">
                      {TRACKING_STEPS.find((s) => s.key === ord.orderStatus)?.label || ord.orderStatus}
                    </span>
                  </div>
                  <div className="text-xs text-[#7A6F67]">
                    {ord.items.map((i) => `${i.name} x${i.quantity}`).join(', ')}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#F3E8DC]">
                    <span className="font-extrabold text-sm text-[#F26522]">{formatUZS(ord.totalAmount)}</span>
                    <button
                      onClick={() => {
                        for (const item of ord.items) {
                          const found = products.find((p) => p.id === item.productId);
                          if (found) addToCart(found, item.quantity, []);
                        }
                        setActiveTab('cart');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F3E8DC] text-[#8C4A27] text-xs font-bold active:scale-95 transition-transform"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#F26522]" />
                      Takrorlash
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </main>
      )}

      {/* ADMIN TAB (preserved if userProfile?.isAdmin) */}
      {activeTab === 'admin' && userProfile?.isAdmin && (
        <main className="px-5 pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#1E1916]">Admin Buyurtmalar</h2>
            <button
              onClick={() => setActiveTab('profile')}
              className="px-3.5 py-1.5 rounded-full bg-[#F3E8DC] text-[#8C4A27] text-xs font-bold"
            >
              Orqaga
            </button>
          </div>
          <div className="space-y-3">
            {adminOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-sm text-[#1E1916]">
                    #{ord.orderNumber} • {ord.customerName}
                  </span>
                  <span className="text-xs font-extrabold text-[#F26522]">
                    {formatUZS(ord.totalAmount)}
                  </span>
                </div>
                <div className="text-xs text-[#7A6F67]">{ord.address}</div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {TRACKING_STEPS.map((st) => (
                    <button
                      key={st.key}
                      onClick={() => updateAdminOrderStatus(ord.id, st.key)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        ord.orderStatus === st.key
                          ? 'bg-[#F26522] text-white'
                          : 'bg-[#F3E8DC] text-[#8C4A27]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* F. FLOATING BOTTOM NAVIGATION BAR (5-Slot Pill Dock) */}
      <div className="fixed bottom-0 inset-x-0 max-w-lg mx-auto px-3 pb-3 safe-bottom z-30 pointer-events-none">
        <nav className="pointer-events-auto bg-white/95 backdrop-blur-md border border-[#EFE3D5] rounded-full px-2.5 py-2 flex items-center justify-between shadow-dock">
          {/* 1. Home */}
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('home');
            }}
            className={`transition-all active:scale-95 ${
              activeTab === 'home'
                ? 'bg-[#F26522] text-white rounded-full px-4 py-2.5 flex items-center gap-1.5 shadow-orange'
                : 'flex flex-col items-center gap-0.5 px-3 py-1 text-[#7A6F67]'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className={`text-[11px] font-bold ${activeTab === 'home' ? 'text-white' : ''}`}>Home</span>
          </button>

          {/* 2. Menu */}
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('catalog');
            }}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-2xl transition-all active:scale-95 ${
              activeTab === 'catalog' ? 'text-[#F26522]' : 'text-[#7A6F67]'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="text-[11px] font-bold">Menu</span>
          </button>

          {/* 3. Center Elevated Cart Button */}
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('cart');
            }}
            aria-label="Savatcha"
            className="relative -mt-6 w-[54px] h-[54px] rounded-full hero-orange-gradient text-white border-4 border-[#FAF5EE] shadow-orange flex items-center justify-center active:scale-90 transition-transform shrink-0"
          >
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#1E1916] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white">
                {cartCount}
              </span>
            )}
          </button>

          {/* 4. Rewards */}
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('rewards');
            }}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-2xl transition-all active:scale-95 ${
              activeTab === 'rewards' ? 'text-[#F26522]' : 'text-[#7A6F67]'
            }`}
          >
            <Star className={`w-5 h-5 ${activeTab === 'rewards' ? 'fill-[#F26522]/20' : ''}`} />
            <span className="text-[11px] font-bold">Rewards</span>
          </button>

          {/* 5. Profile */}
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('profile');
            }}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-2xl transition-all active:scale-95 ${
              activeTab === 'profile' || activeTab === 'admin' ? 'text-[#F26522]' : 'text-[#7A6F67]'
            }`}
          >
            <UserIcon className="w-5 h-5" />
            <span className="text-[11px] font-bold">Profile</span>
          </button>
        </nav>
      </div>

      {/* INSTANT SEARCH OVERLAY */}
      <AnimatePresence>
        {showSearchOverlay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowSearchOverlay(false)}
            className="fixed inset-0 z-50 bg-[#1E1916]/45 backdrop-blur-sm flex items-start justify-center pt-4 px-4"
          >
            <motion.div
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-[#FAF5EE] rounded-3xl p-4 shadow-warm-lg border border-[#EFE3D5] max-h-[80vh] flex flex-col gap-3"
            >
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#F26522] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Burger, pizza, ichimlik izlash..."
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] text-sm font-semibold text-[#1E1916] focus:outline-none focus:border-[#F26522]"
                  />
                </div>
                <button
                  onClick={() => setShowSearchOverlay(false)}
                  className="w-11 h-11 rounded-2xl bg-[#F3E8DC] text-[#8C4A27] flex items-center justify-center active:scale-95 transition-transform"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-y-auto no-scrollbar space-y-2">
                {searchResults.length === 0 ? (
                  <p className="text-center text-xs text-[#7A6F67] py-6">Hech narsa topilmadi</p>
                ) : (
                  searchResults.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => {
                        setShowSearchOverlay(false);
                        setSelectedProduct(p);
                      }}
                      className="p-2.5 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] flex items-center justify-between gap-3 cursor-pointer active:scale-[0.98] transition-transform"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#FAF5EE]"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#1E1916] truncate">{p.name}</div>
                          <div className="text-xs font-extrabold text-[#F26522]">{formatUZS(p.price)}</div>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          addToCart(p, 1, []);
                        }}
                        className="w-8 h-8 rounded-full bg-[#F26522] text-white flex items-center justify-center shrink-0 active:scale-90 transition-transform"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* NOTIFICATIONS & UPDATES SHEET */}
      <AnimatePresence>
        {showNotifications && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowNotifications(false)}
            className="fixed inset-0 z-50 bg-[#1E1916]/45 backdrop-blur-sm flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-[#FAF5EE] rounded-t-3xl p-5 space-y-4 shadow-warm-lg border-t border-[#EFE3D5] safe-bottom"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-[#1E1916]">Bildirishnomalar</h3>
                <button
                  onClick={() => setShowNotifications(false)}
                  className="w-9 h-9 rounded-full bg-[#F3E8DC] text-[#8C4A27] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 max-h-[60vh] overflow-y-auto no-scrollbar">
                {activeOrder && (
                  <div className="p-4 rounded-2xl bg-[#FFF5EF] border border-[#F26522]/30 space-y-1">
                    <div className="text-xs font-extrabold text-[#F26522]">
                      Buyurtma #{activeOrder.orderNumber} jarayonda
                    </div>
                    <div className="text-xs text-[#1E1916]">
                      Holat: {TRACKING_STEPS.find((s) => s.key === activeOrder.orderStatus)?.label || activeOrder.orderStatus}
                    </div>
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#1E1916]">WELCOME15 Promo-kodi</div>
                    <div className="text-xs text-[#7A6F67]">Birinchi buyurtmangizga 15% chegirma!</div>
                  </div>
                  <button
                    onClick={() => {
                      setPromoInput('WELCOME15');
                      setShowNotifications(false);
                      setActiveTab('cart');
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#F3E8DC] text-[#8C4A27] text-xs font-bold"
                  >
                    Olish
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#1E1916]">Ilova tovushlari</div>
                    <div className="text-xs text-[#7A6F67]">Tugma va savatcha ovoz effektlari</div>
                  </div>
                  <button
                    onClick={() => setSoundOn(soundFX.toggle())}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
                      soundOn ? 'bg-[#F26522] text-white' : 'bg-[#F3E8DC] text-[#8C4A27]'
                    }`}
                  >
                    {soundOn ? 'Yoqilgan' : "O'chirilgan"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* REAL-TIME LOCATION PICKER BOTTOM SHEET */}
      <AnimatePresence>
        {showLocationPicker && (
          <LocationPickerSheet
            currentAddress={address}
            currentDetails={addressDetails}
            currentCoords={coords}
            isDetecting={isDetectingLocation}
            savedAddresses={savedAddresses}
            profileAddresses={userProfile?.addresses || []}
            onDetectGPS={() => runLiveLocationDetection(true)}
            onSelectAddress={handleSelectAddress}
            onDeleteSavedAddress={handleDeleteSavedAddress}
            onClose={() => setShowLocationPicker(false)}
          />
        )}
      </AnimatePresence>

      {/* HUMO BALANS TO'LDIRISH MODALI */}
      <AnimatePresence>
        {showTopUp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowTopUp(false)}
            className="fixed inset-0 z-50 bg-[#1E1916]/45 backdrop-blur-sm flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-[#FAF5EE] border-t border-[#EFE3D5] rounded-t-3xl p-6 space-y-5 shadow-warm-lg safe-bottom"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-extrabold tracking-wider text-[#F26522] uppercase">
                    AVTOMATIK TO‘LOV
                  </span>
                  <h2 className="text-xl font-extrabold text-[#1E1916]">Balansni to‘ldirish</h2>
                </div>
                <button
                  onClick={() => setShowTopUp(false)}
                  className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-[#F3E8DC] text-[#8C4A27]"
                >
                  Yopish
                </button>
              </div>

              {!activeTopUp ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    {[25000, 50000, 100000, 150000, 200000, 300000].map((amt) => (
                      <button
                        key={amt}
                        onClick={() => {
                          haptic('light');
                          setTopUpAmount(amt);
                        }}
                        className={`py-3 rounded-2xl text-xs font-extrabold border transition-all active:scale-95 ${
                          topUpAmount === amt
                            ? 'bg-[#F26522] text-white border-[#F26522] shadow-orange'
                            : 'bg-[#FFFFFF] text-[#1E1916] border-[#F0E6DA]'
                        }`}
                      >
                        {amt.toLocaleString('ru-RU')}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#7A6F67]">Yoki boshqa summa kiriting (so‘m)</label>
                    <input
                      type="number"
                      value={topUpAmount}
                      onChange={(e) => setTopUpAmount(Number(e.target.value))}
                      className="w-full mt-1.5 px-4 py-3.5 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] text-base font-extrabold text-[#F26522] focus:outline-none focus:border-[#F26522]"
                    />
                  </div>

                  <button
                    disabled={creatingTopUp || topUpAmount < 1000}
                    onClick={startTopUp}
                    className="w-full py-4 rounded-2xl btn-brand font-extrabold text-sm tracking-wide disabled:opacity-50 active:scale-95 transition-transform"
                  >
                    {creatingTopUp ? 'TAYYORLANMOQDA...' : "TO'LOV REKVIZITLARINI OLISH"}
                  </button>
                </div>
              ) : activeTopUp.status === 'COMPLETED' ? (
                <div className="py-6 text-center space-y-4">
                  <CheckCircle2 className="w-16 h-16 mx-auto text-emerald-500" />
                  <h3 className="text-2xl font-extrabold text-[#1E1916]">Balans to‘ldirildi!</h3>
                  <p className="text-xs text-[#7A6F67]">
                    Hisobingizga <strong className="text-[#F26522]">{formatUZS(activeTopUp.uniqueAmount)}</strong> avtomatik qo‘shildi.
                  </p>
                  <button
                    onClick={() => setShowTopUp(false)}
                    className="w-full py-3.5 rounded-2xl btn-brand font-extrabold text-xs uppercase"
                  >
                    DAVOM ETISH
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#FFF5EF] border border-[#F26522]/30 text-xs text-[#1E1916] leading-relaxed">
                    ⚠️ <b>Muhim:</b> To‘lov avtomatik tasdiqlanishi uchun quyidagi HUMO kartaga{' '}
                    <b>aynan ko‘rsatilgan aniq summani</b> o‘tkazing:
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[10px] text-[#7A6F67] uppercase font-bold">HUMO Karta raqami</div>
                        <div className="text-base font-extrabold text-[#1E1916] tracking-wider mt-0.5">
                          {activeTopUp.cardNumber}
                        </div>
                      </div>
                      <button
                        onClick={() => copyText(activeTopUp.cardNumber.replace(/\s+/g, ''), 'card')}
                        className="px-3 py-2 rounded-xl bg-[#F3E8DC] text-[#8C4A27] text-xs font-extrabold flex items-center gap-1"
                      >
                        {copiedField === 'card' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedField === 'card' ? 'Nusxalandi' : 'Nusxalash'}
                      </button>
                    </div>

                    <div className="pt-3 border-t border-[#F3E8DC] flex items-center justify-between">
                      <div>
                        <div className="text-[10px] text-[#7A6F67] uppercase font-bold">O‘tkazish summasi (Aniq)</div>
                        <div className="text-xl font-extrabold text-[#F26522] mt-0.5">
                          {formatUZS(activeTopUp.uniqueAmount)}
                        </div>
                      </div>
                      <button
                        onClick={() => copyText(String(activeTopUp.uniqueAmount), 'amount')}
                        className="px-3 py-2 rounded-xl bg-[#F26522] text-white text-xs font-extrabold flex items-center gap-1"
                      >
                        {copiedField === 'amount' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedField === 'amount' ? 'Nusxalandi' : 'Summa'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-2.5 py-2 text-xs text-[#F26522] font-bold">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>@HUMOcardbot orqali to‘lov kutilmoqda...</span>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CHECKOUT MODAL */}
      <AnimatePresence>
        {showCheckout && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCheckout(false)}
            className="fixed inset-0 z-50 bg-[#1E1916]/45 backdrop-blur-sm flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[92vh] bg-[#FAF5EE] border-t border-[#EFE3D5] rounded-t-3xl p-6 overflow-y-auto no-scrollbar space-y-4 shadow-warm-lg safe-bottom"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-[#1E1916]">Buyurtmani tasdiqlash</h2>
                <button
                  onClick={() => setShowCheckout(false)}
                  className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-[#F3E8DC] text-[#8C4A27]"
                >
                  Yopish
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-[#7A6F67]">Ismingiz</label>
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full mt-1 px-4 py-3 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] text-sm font-semibold text-[#1E1916] focus:outline-none focus:border-[#F26522]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#7A6F67]">Telefon raqam</label>
                  <div className="relative mt-1">
                    <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F26522]" />
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] text-sm font-semibold text-[#1E1916] focus:outline-none focus:border-[#F26522]"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#7A6F67]">Yetkazib berish manzili</label>
                    <button
                      onClick={() => runLiveLocationDetection(true)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#F26522]"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      {isDetectingLocation ? 'Aniqlanmoqda...' : 'GPS aniqlash'}
                    </button>
                  </div>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Ko'cha nomi va uy raqami"
                    className="w-full mt-1 px-4 py-3 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] text-sm font-semibold text-[#1E1916] focus:outline-none focus:border-[#F26522]"
                  />
                  {coords && (
                    <div className="text-[11px] text-emerald-700 font-semibold mt-1 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Aniq GPS koordinatalar biriktirildi
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-xs font-bold text-[#7A6F67]">Kuryer uchun izoh</label>
                  <input
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Masalan: 2-kirish yo'lagi, domofon 45"
                    className="w-full mt-1 px-4 py-3 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] text-sm font-medium text-[#1E1916] focus:outline-none focus:border-[#F26522]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#7A6F67]">To‘lov usuli</label>
                  <div className="grid grid-cols-3 gap-2 mt-1.5">
                    <button
                      onClick={() => {
                        haptic('light');
                        setPaymentMethod('BALANCE');
                      }}
                      className={`py-3 px-2 rounded-2xl text-[11px] font-extrabold border flex flex-col items-center gap-0.5 transition-all active:scale-95 ${
                        paymentMethod === 'BALANCE'
                          ? 'bg-[#F26522] text-white border-[#F26522] shadow-orange'
                          : 'bg-[#FFFFFF] text-[#1E1916] border-[#F0E6DA]'
                      }`}
                    >
                      <span>Balansdan</span>
                      <span className="text-[9px] opacity-85">{formatUZS(userProfile?.balance || 0)}</span>
                    </button>
                    <button
                      onClick={() => {
                        haptic('light');
                        setPaymentMethod('CASH');
                      }}
                      className={`py-3 rounded-2xl text-xs font-extrabold border transition-all active:scale-95 ${
                        paymentMethod === 'CASH'
                          ? 'bg-[#F26522] text-white border-[#F26522] shadow-orange'
                          : 'bg-[#FFFFFF] text-[#1E1916] border-[#F0E6DA]'
                      }`}
                    >
                      Naqd pul
                    </button>
                    <button
                      onClick={() => {
                        haptic('light');
                        setPaymentMethod('CARD_ON_DELIVERY');
                      }}
                      className={`py-3 rounded-2xl text-xs font-extrabold border transition-all active:scale-95 ${
                        paymentMethod === 'CARD_ON_DELIVERY'
                          ? 'bg-[#F26522] text-white border-[#F26522] shadow-orange'
                          : 'bg-[#FFFFFF] text-[#1E1916] border-[#F0E6DA]'
                      }`}
                    >
                      Karta (Kuryer)
                    </button>
                  </div>
                </div>
              </div>

              <button
                disabled={submittingOrder}
                onClick={submitOrder}
                className="w-full py-4 rounded-2xl btn-brand font-extrabold text-sm disabled:opacity-50 active:scale-95 transition-transform"
              >
                {submittingOrder ? 'YUBORILMOQDA...' : `TASDIQLASH • ${formatUZS(finalTotal)}`}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ORDER SUCCESS MODAL */}
      <AnimatePresence>
        {orderSuccessModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#1E1916]/50 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className="w-full max-w-sm bg-[#FAF5EE] border border-[#EFE3D5] rounded-3xl p-7 text-center space-y-4 shadow-warm-lg"
            >
              <div className="w-16 h-16 mx-auto rounded-full bg-[#FFF5EF] flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10 text-[#F26522]" />
              </div>
              <h3 className="text-2xl font-extrabold text-[#1E1916]">Buyurtma qabul qilindi!</h3>
              <p className="text-xs text-[#7A6F67] leading-relaxed">
                Buyurtma raqamingiz: <strong className="text-[#F26522]">#{orderSuccessModal.orderNumber}</strong>.
                Oshxonamiz taomingizni tayyorlashni boshladi!
              </p>
              <button
                onClick={() => {
                  setOrderSuccessModal(null);
                  setActiveTab('home');
                }}
                className="w-full py-3.5 rounded-2xl btn-brand font-extrabold text-xs tracking-wider"
              >
                JONLI KUZATISHGA O‘TISH
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedProduct && (
          <ProductSheet
            product={selectedProduct}
            isFavorite={favoriteIds.includes(selectedProduct.id)}
            onToggleFavorite={toggleFavorite}
            onClose={() => setSelectedProduct(null)}
            onAddToCart={(p, q, c) => addToCart(p, q, c)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showComboBuilder && (
          <ComboBuilder
            products={products}
            onClose={() => setShowComboBuilder(false)}
            onAddCombo={(main, details, price) => addToCart(main, 1, [], true, details, price)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeStory && (
          <StoryViewer
            story={activeStory}
            onClose={() => setActiveStory(null)}
            onAction={() => setActiveTab('catalog')}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function ProductCard({
  product,
  cartQty,
  isFavorite,
  onToggleFavorite,
  onOpen,
  onQuickAdd,
  onDecrement,
}: {
  product: ProductItem;
  cartQty: number;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onOpen: () => void;
  onQuickAdd: () => void;
  onDecrement: () => void;
}) {
  const discountPct =
    product.oldPrice && product.oldPrice > product.price
      ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
      : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="bg-[#FFFFFF] rounded-[20px] p-3 border border-[#F0E6DA] shadow-warm flex flex-col justify-between h-full"
    >
      {/* Top Studio Photo Backdrop */}
      <div
        onClick={onOpen}
        className="relative aspect-square rounded-xl overflow-hidden cursor-pointer bg-[#FAF5EE] group"
      >
        <img
          src={product.imageUrl}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />

        {(discountPct > 0 || product.isNew) && (
          <div className="absolute top-2 left-2 flex flex-col gap-1">
            {discountPct > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#F26522] text-white text-[10px] font-extrabold">
                -{discountPct}%
              </span>
            )}
            {product.isNew && (
              <span className="px-2 py-0.5 rounded-full bg-[#1E1916] text-white text-[10px] font-extrabold">
                NEW
              </span>
            )}
          </div>
        )}

        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product.id);
          }}
          aria-label="Sevimli"
          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm shadow-sm flex items-center justify-center active:scale-90 transition-transform"
        >
          <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#F26522] text-[#F26522]' : 'text-[#7A6F67]'}`} />
        </button>

        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-white/90 backdrop-blur-sm text-[10px] font-bold text-[#1E1916] flex items-center gap-1">
          <Clock className="w-2.5 h-2.5 text-[#F26522]" />
          {product.preparationTime} daq
        </span>
      </div>

      {/* Middle Title & Subtitle */}
      <div onClick={onOpen} className="cursor-pointer mt-2.5 space-y-1 flex-1">
        <h4 className="text-[15px] font-bold text-[#1E1916] leading-snug line-clamp-2">{product.name}</h4>
        <p className="text-[11px] text-[#7A6F67] line-clamp-1">{product.description}</p>
      </div>

      {/* Bottom Row: Bold Orange Price + Morphing Quick-Add Button */}
      <div className="flex items-center justify-between gap-2 pt-3">
        <div className="min-w-0">
          {product.oldPrice && product.oldPrice > product.price && (
            <div className="text-[10px] line-through text-[#7A6F67] leading-none">
              {formatUZS(product.oldPrice)}
            </div>
          )}
          <div className="text-[15px] font-extrabold text-[#F26522] truncate">
            {formatUZS(product.price)}
          </div>
        </div>

        {cartQty > 0 ? (
          <motion.div
            layout
            className="h-8 px-1.5 rounded-full bg-[#F26522] text-white flex items-center gap-1.5 shadow-orange shrink-0"
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDecrement();
              }}
              aria-label="Kamaytirish"
              className="w-6 h-6 rounded-full hover:bg-white/20 flex items-center justify-center active:scale-90 transition-transform"
            >
              <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
            <span className="text-xs font-extrabold min-w-[14px] text-center">{cartQty}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onQuickAdd();
              }}
              aria-label="Ko'paytirish"
              className="w-6 h-6 rounded-full hover:bg-white/20 flex items-center justify-center active:scale-90 transition-transform"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </motion.div>
        ) : (
          <motion.button
            layout
            whileTap={{ scale: 0.9 }}
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdd();
            }}
            aria-label="Qo'shish"
            className="w-8 h-8 rounded-full bg-[#F26522] text-white flex items-center justify-center shadow-orange shrink-0 active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" />
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}
