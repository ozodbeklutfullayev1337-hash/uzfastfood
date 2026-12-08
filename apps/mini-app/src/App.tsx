import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { io } from 'socket.io-client';
import {
  Home,
  LayoutGrid,
  Gift,
  ShoppingBag,
  User as UserIcon,
  Search,
  MapPin,
  Bell,
  Menu,
  SlidersHorizontal,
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
  Star,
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
import { AdminDashboard } from './components/AdminDashboard';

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
    ctaText: "BONUSLARNI KO'RISH",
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

  // Overlays & Drawers
  const [showQuickDrawer, setShowQuickDrawer] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc'>('popular');
  const [onlyDiscounts, setOnlyDiscounts] = useState(false);
  const [onlyFastPrep, setOnlyFastPrep] = useState(false);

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
    window.Telegram?.WebApp?.setHeaderColor?.('#F7F3EE');
    window.Telegram?.WebApp?.setBackgroundColor?.('#F7F3EE');

    const timer = setTimeout(() => setShowSplash(false), 1000);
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
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => (selectedCategory === 'all' ? true : p.categoryId === selectedCategory))
      .filter((p) => (onlyDiscounts ? Boolean(p.oldPrice && p.oldPrice > p.price) : true))
      .filter((p) => (onlyFastPrep ? p.preparationTime <= 15 : true))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        return Number(b.isPopular) - Number(a.isPopular);
      });
  }, [products, selectedCategory, onlyDiscounts, onlyFastPrep, searchQuery, sortBy]);

  const popularProducts = useMemo(() => {
    const pop = products.filter((p) => p.isPopular);
    return pop.length > 0 ? pop : products.slice(0, 8);
  }, [products]);

  const groupedMenuSections = useMemo(() => {
    if (selectedCategory !== 'all' || searchQuery.trim() || onlyDiscounts || onlyFastPrep || sortBy !== 'popular') {
      return null;
    }
    return categories
      .map((cat) => ({
        category: cat,
        items: products.filter((p) => p.categoryId === cat.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [categories, products, selectedCategory, searchQuery, onlyDiscounts, onlyFastPrep, sortBy]);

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

  const activeFilterCount =
    (onlyDiscounts ? 1 : 0) + (onlyFastPrep ? 1 : 0) + (sortBy !== 'popular' ? 1 : 0);

  if (showSplash) {
    return (
      <div className="fixed inset-0 z-50 bg-[#F7F3EE] flex flex-col items-center justify-center text-[#1A1614] overflow-hidden">
        <div className="absolute w-72 h-72 rounded-full bg-[#C8102E]/10 blur-[90px]" />
        <motion.div
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 text-center space-y-4"
        >
          <div className="w-20 h-20 mx-auto rounded-3xl btn-crimson flex items-center justify-center shadow-crimson">
            <Flame className="w-10 h-10 text-white fill-white" />
          </div>
          <h1 className="text-3xl tracking-tight font-extrabold text-[#C8102E]">
            THE FAST FOOD
          </h1>
          <p className="text-xs font-bold tracking-[0.22em] text-[#6E655F] uppercase">
            Yangi Tayyorlangan • Issiq Yetkazish
          </p>
        </motion.div>
      </div>
    );
  }

  if (showOnboarding) {
    return <Onboarding onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <div className="min-h-screen bg-[#F7F3EE] text-[#1A1614] pb-28 max-w-lg mx-auto relative overflow-x-hidden">
      {/* A. TOP BRAND & LIVE LOCATION HEADER */}
      <header className="sticky top-0 z-30 bg-[#F7F3EE]/95 backdrop-blur-md px-4 pt-3 pb-3 border-b border-[#EAE2D8] space-y-3">
        {/* Top Row: Hamburger + Greeting/Address/Brand + Bell & Wallet */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              onClick={() => {
                haptic('light');
                setShowQuickDrawer(true);
              }}
              aria-label="Tezkor menyu"
              className="w-[42px] h-[42px] rounded-full bg-[#EFE9E1] border border-[#EAE2D8] flex items-center justify-center text-[#1A1614] shrink-0 active:scale-95 transition-transform"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              onClick={() => {
                haptic('light');
                setShowLocationPicker(true);
              }}
              className="min-w-0 flex-1 text-left active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center gap-1 text-[11.5px] font-semibold text-[#6E655F] min-w-0">
                <span className="shrink-0">Salom!</span>
                <MapPin className="w-3 h-3 text-[#C8102E] shrink-0" />
                {isDetectingLocation && !address ? (
                  <span className="text-[#6E655F] animate-pulse truncate">
                    Manzil aniqlanmoqda...
                  </span>
                ) : locationDenied && !address ? (
                  <span className="text-[#C8102E] font-bold truncate">
                    Manzilni tanlang
                  </span>
                ) : (
                  <span className="text-[#1A1614] font-bold truncate">
                    {address || settings?.deliveryZone || 'Toshkent shahri'}
                  </span>
                )}
                <ChevronDown className="w-3.5 h-3.5 text-[#C8102E] shrink-0" />
              </div>

              <div className="text-[17px] font-extrabold tracking-tight text-[#C8102E] leading-tight mt-0.5">
                THE FAST FOOD
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                haptic('light');
                setShowNotifications(true);
              }}
              aria-label="Bildirishnomalar"
              className="relative w-[42px] h-[42px] rounded-full bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center justify-center text-[#1A1614] active:scale-95 transition-transform"
            >
              <Bell className="w-[18px] h-[18px]" />
              {(activeOrder || orders.length > 0) && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#C8102E] ring-2 ring-white" />
              )}
            </button>

            <button
              onClick={() => {
                haptic('light');
                setActiveTab('profile');
              }}
              aria-label="Hamyon va Bonuslar"
              className="relative w-[42px] h-[42px] rounded-full bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center justify-center text-[#1A1614] active:scale-95 transition-transform"
            >
              <Wallet className="w-[18px] h-[18px] text-[#C8102E]" />
              {(userProfile?.balance || 0) > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#E59A24] ring-2 ring-white" />
              )}
            </button>
          </div>
        </div>

        {/* Search & Filter Bar Row (shown on Home & Menu) */}
        {(activeTab === 'home' || activeTab === 'catalog') && (
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6E655F] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Sevimli taomingizni qidiring..."
                className="w-full pl-10 pr-9 py-3 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft text-[13px] font-medium text-[#1A1614] placeholder:text-[#6E655F] focus:outline-none focus:border-[#C8102E]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label="Qidiruvni tozalash"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E655F]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              onClick={() => {
                haptic('light');
                setShowFilterSheet(true);
              }}
              aria-label="Saralash va filtr"
              className="relative w-[46px] h-[46px] rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center justify-center text-[#1A1614] shrink-0 active:scale-95 transition-transform"
            >
              <SlidersHorizontal className="w-[18px] h-[18px]" />
              {activeFilterCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#C8102E] text-white text-[9px] font-extrabold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        )}
      </header>

      {/* LIVE ORDER TRACKING BANNER */}
      {activeOrder && activeTab !== 'admin' && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-4 mt-3.5 p-4 rounded-2xl bg-[#FFFFFF] border border-[#C8102E]/25 shadow-soft space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C8102E] animate-ping" />
              <span className="text-[11px] font-extrabold tracking-wider uppercase text-[#C8102E]">
                Jonli kuzatuv • #{activeOrder.orderNumber}
              </span>
            </div>
            <span className="text-xs font-extrabold text-[#1A1614]">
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
                    done ? 'bg-[#C8102E]' : 'bg-[#EFE9E1]'
                  }`}
                />
              );
            })}
          </div>
          <div className="text-xs text-[#6E655F] flex items-center justify-between">
            <span>
              Holat:{' '}
              <strong className="text-[#1A1614]">
                {TRACKING_STEPS.find((s) => s.key === activeOrder.orderStatus)?.label || activeOrder.orderStatus}
              </strong>
            </span>
            <span className="text-[11px] text-[#C8102E] font-bold">~25 daq</span>
          </div>
        </motion.div>
      )}

      {/* TAB 1: HOME (HERO + CATEGORIES + POPULAR + OFFER + FULL MENU IMMEDIATELY VISIBLE) */}
      {activeTab === 'home' && (
        <main className="px-4 pt-4 space-y-6">
          {/* B. HERO PROMO BANNER (Warm Beige Editorial Card) */}
          {!searchQuery.trim() && (
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl hero-beige-gradient border border-[#EAE2D8] p-5 shadow-soft overflow-hidden flex items-center justify-between gap-3"
            >
              <div className="flex-1 min-w-0 space-y-2.5">
                <span className="inline-block px-2.5 py-1 rounded-full bg-[#E2D1BE] text-[#8C2D19] text-[10px] font-extrabold uppercase tracking-wider">
                  CHEF&apos;S SPECIAL • CHEKLANGAN VAQT
                </span>

                <h2 className="text-[22px] sm:text-[24px] font-extrabold leading-[1.12] tracking-tight">
                  <span className="block text-[#1A1614]">Yangi Tayyorlangan.</span>
                  <span className="block text-[#C8102E]">Siz Uchun Mazali.</span>
                </h2>

                <p className="text-[12px] text-[#5A514B] leading-snug">
                  Marmar mol go‘shti, tiniq kartoshka fri va firmali souslar — 25 daqiqada issiq yetkazish.
                </p>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    haptic('light');
                    setActiveTab('catalog');
                  }}
                  className="mt-1 px-4 py-2.5 rounded-full btn-crimson font-extrabold text-xs inline-flex items-center gap-2 active:scale-95 transition-transform"
                >
                  <span>Buyurtma Berish</span>
                  <span className="w-5 h-5 rounded-full bg-white text-[#C8102E] flex items-center justify-center text-xs font-extrabold">
                    →
                  </span>
                </motion.button>
              </div>

              {/* Right Visual cleanly positioned without overlapping text */}
              <div className="w-[120px] h-[132px] sm:w-[136px] sm:h-[144px] shrink-0 rounded-2xl overflow-hidden shadow-soft-lg border-2 border-white/70 bg-white">
                <img
                  src="https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=700&q=90"
                  alt="Signature Combo"
                  className="w-full h-full object-cover"
                />
              </div>
            </motion.section>
          )}

          {/* C. CIRCULAR CATEGORY STRIP (Clean Brand Ring Style — NO TRUNCATION) */}
          <section className="-mx-4 px-4">
            <div className="flex gap-3.5 overflow-x-auto no-scrollbar py-1 items-start">
              <button
                onClick={() => {
                  haptic('light');
                  setSelectedCategory('all');
                }}
                className="flex flex-col items-center gap-1.5 shrink-0 min-w-[70px] max-w-[82px] active:scale-95 transition-transform"
              >
                <div
                  className={`w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-soft ${
                    selectedCategory === 'all'
                      ? 'border-2 border-[#C8102E] bg-[#FDF2F4]'
                      : 'border border-[#EAE2D8] bg-[#FFFFFF]'
                  }`}
                >
                  <Flame
                    className={`w-7 h-7 ${
                      selectedCategory === 'all' ? 'text-[#C8102E] fill-[#C8102E]/15' : 'text-[#6E655F]'
                    }`}
                  />
                </div>
                <span
                  className={`text-[11.5px] leading-tight text-center whitespace-normal break-words ${
                    selectedCategory === 'all'
                      ? 'text-[#C8102E] font-bold'
                      : 'text-[#1A1614] font-semibold'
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
                    className="flex flex-col items-center gap-1.5 shrink-0 min-w-[72px] max-w-[88px] active:scale-95 transition-transform"
                  >
                    <div
                      className={`w-16 h-16 rounded-full p-1 flex items-center justify-center overflow-hidden transition-all shadow-soft ${
                        active
                          ? 'border-2 border-[#C8102E] bg-[#FFFFFF]'
                          : 'border border-[#EAE2D8] bg-[#FFFFFF]'
                      }`}
                    >
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover rounded-full"
                      />
                    </div>
                    <span
                      className={`text-[11.5px] leading-tight text-center whitespace-normal break-words ${
                        active ? 'text-[#C8102E] font-bold' : 'text-[#1A1614] font-semibold'
                      }`}
                    >
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* D. SECTION 1: "OMMABOP TAOMLAR" (Horizontal Showcase) */}
          {!searchQuery.trim() && selectedCategory === 'all' && !onlyDiscounts && !onlyFastPrep && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[19px] font-extrabold text-[#1A1614] tracking-tight">
                  Ommabop Taomlar
                </h3>
                <button
                  onClick={() => {
                    haptic('light');
                    setActiveTab('catalog');
                  }}
                  className="text-[13px] font-bold text-[#C8102E] active:scale-95 transition-transform"
                >
                  Barchasi →
                </button>
              </div>

              <div className="-mx-4 px-4 flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {popularProducts.map((product) => (
                  <div key={product.id} className="w-[168px] shrink-0">
                    <ChickProductCard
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
          )}

          {/* E. EXCLUSIVE OFFER BANNER CARD */}
          {!searchQuery.trim() && selectedCategory === 'all' && (
            <section
              onClick={() => {
                haptic('light');
                setShowComboBuilder(true);
              }}
              className="rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] p-4 shadow-soft flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-transform"
            >
              <div className="flex-1 min-w-0 space-y-1">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#C8102E]">
                  MAXSUS TAKLIF
                </div>
                <div className="text-base font-extrabold text-[#1A1614] leading-tight">
                  25% GACHA CHEGIRMA
                </div>
                <div className="text-[11.5px] text-[#6E655F]">
                  Tanlangan kombolar uchun
                </div>
                <span className="inline-block mt-1 px-3 py-1 rounded-full bg-[#C8102E] text-white text-[11px] font-extrabold">
                  Buyurtma →
                </span>
              </div>

              <img
                src="https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=400&q=85"
                alt="Combo taklif"
                className="w-16 h-16 rounded-xl object-cover shrink-0 bg-[#F7F3EE]"
              />

              <div className="w-12 h-12 rounded-full bg-[#C8102E] text-white flex flex-col items-center justify-center shrink-0 shadow-crimson leading-none">
                <span className="text-xs font-extrabold">25%</span>
                <span className="text-[9px] font-bold uppercase mt-0.5">OFF</span>
              </div>
            </section>
          )}

          {/* D. SECTION 2: "BARCHA MENYULAR" (COMPLETE MENU IMMEDIATELY VISIBLE ON HOME) */}
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[19px] font-extrabold text-[#1A1614] tracking-tight">
                  {selectedCategory === 'all'
                    ? 'Barcha Menyular'
                    : categories.find((c) => c.id === selectedCategory)?.name || 'Menyu'}
                </h3>
                <p className="text-xs text-[#6E655F] mt-0.5">
                  {filteredProducts.length} ta mazali taom mavjud
                </p>
              </div>
              {(selectedCategory !== 'all' || activeFilterCount > 0 || searchQuery.trim()) && (
                <button
                  onClick={() => {
                    haptic('light');
                    setSelectedCategory('all');
                    setSearchQuery('');
                    setOnlyDiscounts(false);
                    setOnlyFastPrep(false);
                    setSortBy('popular');
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#EFE9E1] text-[#1A1614] text-xs font-bold"
                >
                  Hammasini ko‘rsatish
                </button>
              )}
            </div>

            {groupedMenuSections ? (
              <div className="space-y-6">
                {groupedMenuSections.map(({ category, items }) => (
                  <div key={category.id} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-5 rounded-full bg-[#C8102E]" />
                        <h4 className="text-base font-extrabold text-[#1A1614]">{category.name}</h4>
                      </div>
                      <span className="text-xs font-bold text-[#6E655F]">{items.length} ta</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {items.map((product) => (
                        <ChickProductCard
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
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] text-center space-y-2 shadow-soft">
                <p className="text-sm font-bold text-[#1A1614]">Taom topilmadi</p>
                <p className="text-xs text-[#6E655F]">
                  Qidiruv yoki filtr parametrlarini o‘zgartirib ko‘ring.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {filteredProducts.map((product) => (
                  <ChickProductCard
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
            )}
          </section>

          {/* Stories / Aksiyalar row at bottom of Home */}
          <section className="space-y-2.5">
            <h4 className="text-sm font-extrabold text-[#1A1614]">Aksiyalar va Yangiliklar</h4>
            <div className="-mx-4 px-4 flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {STORIES.map((story) => (
                <button
                  key={story.id}
                  onClick={() => {
                    haptic('light');
                    setActiveStory(story);
                  }}
                  className="flex items-center gap-2.5 p-2 pr-3.5 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft shrink-0 active:scale-95 transition-transform"
                >
                  <img
                    src={story.image}
                    alt={story.title}
                    className="w-10 h-10 rounded-xl object-cover"
                  />
                  <div className="text-left">
                    <div className="text-[10px] font-extrabold text-[#C8102E]">{story.badge}</div>
                    <div className="text-xs font-bold text-[#1A1614]">{story.title}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </main>
      )}

      {/* TAB 2: MENU / CATALOG */}
      {activeTab === 'catalog' && (
        <main className="px-4 pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#1A1614]">To‘liq menyu</h2>
            <span className="text-xs font-bold text-[#6E655F]">{filteredProducts.length} ta taom</span>
          </div>

          {/* Circular Category Strip */}
          <div className="-mx-4 px-4 flex gap-3.5 overflow-x-auto no-scrollbar py-1 items-start">
            <button
              onClick={() => {
                haptic('light');
                setSelectedCategory('all');
              }}
              className="flex flex-col items-center gap-1.5 shrink-0 min-w-[68px] max-w-[80px] active:scale-95 transition-transform"
            >
              <div
                className={`w-[60px] h-[60px] rounded-full flex items-center justify-center transition-all shadow-soft ${
                  selectedCategory === 'all'
                    ? 'border-2 border-[#C8102E] bg-[#FDF2F4]'
                    : 'border border-[#EAE2D8] bg-[#FFFFFF]'
                }`}
              >
                <Flame
                  className={`w-6 h-6 ${selectedCategory === 'all' ? 'text-[#C8102E]' : 'text-[#6E655F]'}`}
                />
              </div>
              <span
                className={`text-[11.5px] leading-tight text-center whitespace-normal break-words ${
                  selectedCategory === 'all' ? 'text-[#C8102E] font-bold' : 'text-[#1A1614] font-semibold'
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
                  className="flex flex-col items-center gap-1.5 shrink-0 min-w-[70px] max-w-[86px] active:scale-95 transition-transform"
                >
                  <div
                    className={`w-[60px] h-[60px] rounded-full p-1 flex items-center justify-center overflow-hidden transition-all shadow-soft ${
                      active
                        ? 'border-2 border-[#C8102E] bg-[#FFFFFF]'
                        : 'border border-[#EAE2D8] bg-[#FFFFFF]'
                    }`}
                  >
                    <img src={cat.imageUrl} alt={cat.name} className="w-full h-full object-cover rounded-full" />
                  </div>
                  <span
                    className={`text-[11.5px] leading-tight text-center whitespace-normal break-words ${
                      active ? 'text-[#C8102E] font-bold' : 'text-[#1A1614] font-semibold'
                    }`}
                  >
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {filteredProducts.map((product) => (
              <ChickProductCard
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
        <main className="px-4 pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#1A1614]">Savatcha</h2>
            {cart.length > 0 && (
              <button
                onClick={() => {
                  haptic('light');
                  setCart([]);
                }}
                className="text-xs font-bold text-[#C8102E]"
              >
                Tozalash
              </button>
            )}
          </div>

          <button
            onClick={() => {
              haptic('light');
              setShowLocationPicker(true);
            }}
            className="w-full p-3.5 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#FDF2F4] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-[#C8102E]" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#C8102E]">Yetkazib berish manzili</div>
                <div className="text-sm font-extrabold text-[#1A1614] truncate">
                  {address || 'Manzilni tanlang'}
                </div>
                {addressDetails && (
                  <div className="text-xs text-[#6E655F] truncate">{addressDetails}</div>
                )}
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-full bg-[#EFE9E1] text-[#1A1614] text-xs font-bold shrink-0">
              O‘zgartirish
            </span>
          </button>

          {cart.length === 0 ? (
            <div className="p-10 text-center bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft rounded-3xl space-y-3.5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FDF2F4] flex items-center justify-center">
                <ShoppingBag className="w-8 h-8 text-[#C8102E]" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-[#1A1614]">Savatchangiz bo‘sh</h3>
                <p className="text-xs text-[#6E655F]">Issiq burgerlar va mazali kombolardan tanlang!</p>
              </div>
              <button
                onClick={() => {
                  haptic('light');
                  setActiveTab('catalog');
                }}
                className="px-6 py-3 rounded-full btn-crimson text-xs font-extrabold active:scale-95 transition-transform"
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
                      className="p-3.5 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex gap-3.5 items-center"
                    >
                      <img
                        src={item.product.imageUrl}
                        alt={item.product.name}
                        className="w-20 h-20 rounded-xl object-cover shrink-0 bg-[#F7F3EE]"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-sm text-[#1A1614] leading-snug line-clamp-2">
                          {item.isCombo ? `Combo: ${item.product.name}` : item.product.name}
                        </h4>
                        {item.customizations.length > 0 && (
                          <p className="text-[11px] text-[#6E655F] line-clamp-1">
                            {item.customizations.map((c) => c.name).join(', ')}
                          </p>
                        )}
                        {item.comboDetails && (
                          <p className="text-[11px] text-[#C8102E] font-semibold line-clamp-1">
                            {item.comboDetails.join(' • ')}
                          </p>
                        )}
                        <div className="font-extrabold text-sm text-[#C8102E] mt-1">
                          {formatUZS(unit * item.quantity)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 bg-[#EFE9E1] rounded-full p-1">
                        <button
                          onClick={() => {
                            haptic('light');
                            setCart((prev) =>
                              item.quantity > 1
                                ? prev.map((c) => (c.uid === item.uid ? { ...c, quantity: c.quantity - 1 } : c))
                                : prev.filter((c) => c.uid !== item.uid)
                            );
                          }}
                          className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-[#1A1614] active:scale-90 transition-transform"
                        >
                          {item.quantity === 1 ? (
                            <Trash2 className="w-3.5 h-3.5 text-[#C8102E]" />
                          ) : (
                            <Minus className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span className="text-xs font-extrabold min-w-[18px] text-center text-[#1A1614]">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => {
                            haptic('light');
                            setCart((prev) =>
                              prev.map((c) => (c.uid === item.uid ? { ...c, quantity: c.quantity + 1 } : c))
                            );
                          }}
                          className="w-7 h-7 rounded-full bg-[#C8102E] flex items-center justify-center text-white active:scale-90 transition-transform"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#C8102E]">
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
                        className="shrink-0 flex items-center gap-2.5 bg-[#F7F3EE] border border-[#EAE2D8] p-2 pr-3.5 rounded-2xl active:scale-95 transition-transform"
                      >
                        <img src={upsell.imageUrl} alt={upsell.name} className="w-10 h-10 rounded-xl object-cover" />
                        <div className="text-left">
                          <div className="text-xs font-bold text-[#1A1614]">{upsell.name}</div>
                          <div className="text-[11px] font-extrabold text-[#C8102E]">+ {formatUZS(upsell.price)}</div>
                        </div>
                      </button>
                    ))}
                </div>
              </div>

              <div className="p-5 rounded-3xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft space-y-3.5">
                <div className="flex gap-2">
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo-kod (WELCOME15)"
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[#F7F3EE] border border-[#EAE2D8] text-xs uppercase font-bold text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
                  />
                  <button
                    onClick={handleApplyPromo}
                    className="px-4 py-2.5 rounded-xl bg-[#EFE9E1] text-[#1A1614] text-xs font-extrabold active:scale-95 transition-transform"
                  >
                    Qo‘llash
                  </button>
                </div>

                {availablePoints > 0 && (
                  <label className="flex items-center justify-between text-xs font-semibold text-[#1A1614] pt-1">
                    <span>Bonus ballarni ishlatish ({availablePoints.toLocaleString('ru-RU')} ball)</span>
                    <input
                      type="checkbox"
                      checked={useBonus}
                      onChange={(e) => setUseBonus(e.target.checked)}
                      className="w-4 h-4 accent-[#C8102E]"
                    />
                  </label>
                )}

                <div className="space-y-1.5 pt-2 border-t border-[#EFE9E1] text-xs">
                  <div className="flex justify-between text-[#6E655F]">
                    <span>Taomlar summasi:</span>
                    <span className="font-bold text-[#1A1614]">{formatUZS(cartSubtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-[#C8102E]">
                      <span>Chegirma ({appliedPromo?.code}):</span>
                      <span className="font-bold">-{formatUZS(discountAmount)}</span>
                    </div>
                  )}
                  {bonusApplied > 0 && (
                    <div className="flex justify-between text-[#C8102E]">
                      <span>Bonus ballar:</span>
                      <span className="font-bold">-{formatUZS(bonusApplied)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#6E655F]">
                    <span>Yetkazib berish:</span>
                    <span className="font-bold text-emerald-600">
                      {deliveryFee === 0 ? 'BEPUL' : formatUZS(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold pt-2 border-t border-[#EFE9E1] text-[#1A1614]">
                    <span>Jami to‘lov:</span>
                    <span className="text-[#C8102E]">{formatUZS(finalTotal)}</span>
                  </div>
                </div>

                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    haptic('light');
                    setShowCheckout(true);
                  }}
                  className="w-full py-4 rounded-full btn-crimson font-extrabold text-sm tracking-wide active:scale-95 transition-transform"
                >
                  Buyurtmani rasmiylashtirish
                </motion.button>
              </div>
            </>
          )}
        </main>
      )}

      {/* TAB 4: BONUS / REWARDS & FAVORITES */}
      {activeTab === 'rewards' && (
        <main className="px-4 pt-4 space-y-5">
          <div className="p-5 rounded-3xl btn-crimson text-white space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold tracking-widest uppercase text-white/80">
                THE FAST FOOD BONUS
              </span>
              <span className="px-3 py-1 rounded-full bg-white text-[#C8102E] text-[11px] font-extrabold flex items-center gap-1">
                <Award className="w-3.5 h-3.5" />
                {userProfile?.loyalty?.tier || 'GOLD'}
              </span>
            </div>

            <div>
              <div className="text-xs text-white/80">Mavjud bonus ballaringiz</div>
              <div className="text-4xl font-extrabold mt-0.5">
                {(userProfile?.loyalty?.points || 0).toLocaleString('ru-RU')}{' '}
                <span className="text-base font-bold text-white/85">ball</span>
              </div>
            </div>

            <div className="text-xs text-white/85 flex justify-between pt-3 border-t border-white/20">
              <span>Har bir buyurtmadan 5% keshbek</span>
              <span className="font-bold text-white">1 ball = 1 so‘m</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FDF2F4] flex items-center justify-center">
                <Tag className="w-5 h-5 text-[#C8102E]" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#1A1614]">WELCOME15</div>
                <div className="text-xs text-[#6E655F]">Birinchi buyurtmaga 15% chegirma</div>
              </div>
            </div>
            <button
              onClick={() => {
                haptic('light');
                setPromoInput('WELCOME15');
                setActiveTab('cart');
              }}
              className="px-4 py-2 rounded-full bg-[#EFE9E1] text-[#1A1614] text-xs font-extrabold active:scale-95 transition-transform"
            >
              Ishlatish
            </button>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#1A1614]">Sevimli taomlar</h3>
              <button
                onClick={() => {
                  haptic('light');
                  setActiveTab('catalog');
                }}
                className="text-xs font-bold text-[#C8102E]"
              >
                Menyu →
              </button>
            </div>

            {products.filter((p) => favoriteIds.includes(p.id)).length === 0 ? (
              <div className="p-8 text-center bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft rounded-3xl space-y-3">
                <Heart className="w-9 h-9 mx-auto text-[#C8102E]" />
                <p className="text-xs font-semibold text-[#6E655F]">
                  Hali sevimli taomlar qo‘shilmagan. Yurakcha belgisini bosib saqlang!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {products
                  .filter((p) => favoriteIds.includes(p.id))
                  .map((product) => (
                    <ChickProductCard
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
        <main className="px-4 pt-4 space-y-5">
          <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl btn-crimson text-white flex items-center justify-center font-extrabold text-lg">
                {(userProfile?.firstName || 'M')[0]}
              </div>
              <div>
                <div className="text-base font-extrabold text-[#1A1614]">
                  {userProfile?.firstName || 'Mehmon'}
                </div>
                <div className="text-xs text-[#6E655F]">
                  {userProfile?.phone || 'Telefon raqam kiritilmagan'}
                </div>
              </div>
            </div>

            <button
              onClick={() => setSoundOn(soundFX.toggle())}
              aria-label="Ovoz effekti"
              className="w-10 h-10 rounded-full bg-[#EFE9E1] flex items-center justify-center text-[#1A1614] active:scale-95 transition-transform"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>

          <div className="p-5 rounded-3xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold tracking-wider text-[#C8102E] uppercase flex items-center gap-1.5">
                <Wallet className="w-4 h-4" />
                THE FAST FOOD WALLET
              </span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-extrabold">
                HUMO AUTO-PAY
              </span>
            </div>
            <div>
              <div className="text-xs text-[#6E655F]">Ichki hisob balansi</div>
              <div className="text-3xl font-extrabold text-[#1A1614] mt-0.5">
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
              className="w-full py-3.5 rounded-full btn-crimson font-extrabold text-xs tracking-wide flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              BALANSNI TO‘LDIRISH (HUMO)
            </motion.button>
          </div>

          {userProfile?.isAdmin && (
            <button
              onClick={() => {
                haptic('light');
                setActiveTab('admin');
              }}
              className="w-full p-4 rounded-2xl bg-[#FFFFFF] border border-[#C8102E]/35 shadow-soft flex items-center justify-between active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FDF2F4] flex items-center justify-center text-[#C8102E]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <div className="text-sm font-extrabold text-[#1A1614]">Admin Panel</div>
                  <div className="text-xs text-[#6E655F]">Buyurtmalar, statistika va menyu</div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#C8102E]" />
            </button>
          )}

          <div className="space-y-3">
            <h3 className="text-lg font-extrabold text-[#1A1614]">Buyurtmalar tarixi</h3>
            {orders.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] text-center text-xs text-[#6E655F]">
                Hali buyurtmalar mavjud emas.
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-[#1A1614]">Buyurtma #{ord.orderNumber}</span>
                    <span className="px-2.5 py-1 rounded-full bg-[#FDF2F4] text-[#C8102E] text-[10px] font-extrabold">
                      {TRACKING_STEPS.find((s) => s.key === ord.orderStatus)?.label || ord.orderStatus}
                    </span>
                  </div>
                  <div className="text-xs text-[#6E655F]">
                    {ord.items.map((i) => `${i.name} x${i.quantity}`).join(', ')}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#EFE9E1]">
                    <span className="font-extrabold text-sm text-[#C8102E]">{formatUZS(ord.totalAmount)}</span>
                    <button
                      onClick={() => {
                        for (const item of ord.items) {
                          const found = products.find((p) => p.id === item.productId);
                          if (found) addToCart(found, item.quantity, []);
                        }
                        setActiveTab('cart');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EFE9E1] text-[#1A1614] text-xs font-bold active:scale-95 transition-transform"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#C8102E]" />
                      Takrorlash
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </main>
      )}

      {/* TAB 6: RESTORED ADMIN DASHBOARD */}
      {activeTab === 'admin' && userProfile?.isAdmin && (
        <AdminDashboard
          categories={categories}
          onCatalogChanged={loadBootstrap}
          onBack={() => setActiveTab('profile')}
        />
      )}

      {/* BOTTOM NAVIGATION BAR (WITH RESTORED ADMIN TAB NEXT TO PROFIL) */}
      <nav className="fixed bottom-0 inset-x-0 max-w-lg mx-auto bg-white/95 backdrop-blur-md border-t border-[#EAE2D8] shadow-[0_-4px_20px_rgba(0,0,0,0.04)] px-1.5 pt-1.5 safe-bottom z-30">
        <div className="flex items-end justify-around">
          {/* 1. Asosiy */}
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('home');
            }}
            className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 transition-colors active:scale-95 ${
              activeTab === 'home' ? 'text-[#C8102E]' : 'text-[#6E655F]'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10.5px] font-bold">Asosiy</span>
          </button>

          {/* 2. Menyu */}
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('catalog');
            }}
            className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 transition-colors active:scale-95 ${
              activeTab === 'catalog' ? 'text-[#C8102E]' : 'text-[#6E655F]'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="text-[10.5px] font-bold">Menyu</span>
          </button>

          {/* 3. Center Elevated Savat Button */}
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('cart');
            }}
            aria-label="Savat"
            className="flex-1 flex flex-col items-center gap-0.5 pb-1 active:scale-95 transition-transform"
          >
            <div className="relative -mt-6 w-[54px] h-[54px] rounded-full bg-[#C8102E] text-white border-4 border-[#F7F3EE] shadow-crimson flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#1A1614] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white">
                  {cartCount}
                </span>
              )}
            </div>
            <span className={`text-[10.5px] font-bold ${activeTab === 'cart' ? 'text-[#C8102E]' : 'text-[#6E655F]'}`}>
              Savat
            </span>
          </button>

          {/* 4. Bonus */}
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('rewards');
            }}
            className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 transition-colors active:scale-95 ${
              activeTab === 'rewards' ? 'text-[#C8102E]' : 'text-[#6E655F]'
            }`}
          >
            <Gift className="w-5 h-5" />
            <span className="text-[10.5px] font-bold">Bonus</span>
          </button>

          {/* 5. Profil */}
          <button
            onClick={() => {
              haptic('light');
              setActiveTab('profile');
            }}
            className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 transition-colors active:scale-95 ${
              activeTab === 'profile' ? 'text-[#C8102E]' : 'text-[#6E655F]'
            }`}
          >
            <UserIcon className="w-5 h-5" />
            <span className="text-[10.5px] font-bold">Profil</span>
          </button>

          {/* 6. Restored Admin Tab right next to Profil */}
          {userProfile?.isAdmin && (
            <button
              onClick={() => {
                haptic('light');
                setActiveTab('admin');
              }}
              className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 transition-colors active:scale-95 ${
                activeTab === 'admin' ? 'text-[#C8102E]' : 'text-[#6E655F]'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
              <span className="text-[10.5px] font-bold">Admin</span>
            </button>
          )}
        </div>
      </nav>

      {/* QUICK MENU DRAWER (from top-left hamburger button) */}
      <AnimatePresence>
        {showQuickDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowQuickDrawer(false)}
            className="fixed inset-0 z-50 bg-[#1A1614]/45 backdrop-blur-sm flex"
          >
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="w-[82%] max-w-[320px] h-full bg-[#F7F3EE] border-r border-[#EAE2D8] p-5 flex flex-col justify-between shadow-soft-lg"
            >
              <div className="space-y-5 overflow-y-auto no-scrollbar">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl btn-crimson flex items-center justify-center text-white">
                      <Flame className="w-5 h-5 fill-white" />
                    </div>
                    <span className="font-extrabold text-base text-[#C8102E]">THE FAST FOOD</span>
                  </div>
                  <button
                    onClick={() => setShowQuickDrawer(false)}
                    className="w-8 h-8 rounded-full bg-[#EFE9E1] flex items-center justify-center text-[#1A1614]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  {[
                    { label: 'Asosiy sahifa', icon: Home, action: () => setActiveTab('home') },
                    { label: 'To‘liq menyu', icon: LayoutGrid, action: () => setActiveTab('catalog') },
                    { label: 'Smart Combo (-10%)', icon: Sparkles, action: () => setShowComboBuilder(true) },
                    { label: 'Bonus & Sevimlilar', icon: Gift, action: () => setActiveTab('rewards') },
                    { label: 'Profil & Hamyon', icon: UserIcon, action: () => setActiveTab('profile') },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        onClick={() => {
                          haptic('light');
                          setShowQuickDrawer(false);
                          item.action();
                        }}
                        className="w-full p-3 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] flex items-center gap-3 text-sm font-bold text-[#1A1614] active:scale-[0.98] transition-transform"
                      >
                        <Icon className="w-4 h-4 text-[#C8102E]" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}

                  {userProfile?.isAdmin && (
                    <button
                      onClick={() => {
                        haptic('light');
                        setShowQuickDrawer(false);
                        setActiveTab('admin');
                      }}
                      className="w-full p-3 rounded-2xl bg-[#FDF2F4] border border-[#C8102E]/30 flex items-center gap-3 text-sm font-extrabold text-[#C8102E] active:scale-[0.98] transition-transform"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Admin Panel</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-[#EAE2D8] text-xs text-[#6E655F] space-y-1">
                <div className="font-bold text-[#1A1614]">Aloqa markazi</div>
                <div>{settings?.companyPhone || '+998 90 755 31 23'}</div>
                <div>{settings?.deliveryZone || 'Toshkent shahri'}</div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FILTER & SORT SHEET */}
      <AnimatePresence>
        {showFilterSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowFilterSheet(false)}
            className="fixed inset-0 z-50 bg-[#1A1614]/45 backdrop-blur-sm flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-[#F7F3EE] rounded-t-3xl p-5 space-y-4 shadow-soft-lg border-t border-[#EAE2D8] safe-bottom"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-[#1A1614]">Saralash va Filtrlar</h3>
                <button
                  onClick={() => setShowFilterSheet(false)}
                  className="w-9 h-9 rounded-full bg-[#EFE9E1] text-[#1A1614] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#6E655F]">
                  Saralash tartibi
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { id: 'popular', label: 'Mashhurligi bo‘yicha' },
                    { id: 'price_asc', label: 'Narx: Arzondan qimmatga' },
                    { id: 'price_desc', label: 'Narx: Qimmatdan arzonga' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        haptic('light');
                        setSortBy(opt.id as typeof sortBy);
                      }}
                      className={`p-3.5 rounded-2xl border text-left text-xs font-bold flex items-center justify-between ${
                        sortBy === opt.id
                          ? 'bg-[#FDF2F4] border-[#C8102E] text-[#C8102E]'
                          : 'bg-[#FFFFFF] border-[#EAE2D8] text-[#1A1614]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {sortBy === opt.id && <Check className="w-4 h-4" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#6E655F]">
                  Tezkor filtrlar
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      haptic('light');
                      setOnlyDiscounts(!onlyDiscounts);
                    }}
                    className={`px-4 py-2.5 rounded-full text-xs font-bold transition-all ${
                      onlyDiscounts
                        ? 'bg-[#C8102E] text-white'
                        : 'bg-[#FFFFFF] border border-[#EAE2D8] text-[#1A1614]'
                    }`}
                  >
                    % Chegirmali taomlar
                  </button>
                  <button
                    onClick={() => {
                      haptic('light');
                      setOnlyFastPrep(!onlyFastPrep);
                    }}
                    className={`px-4 py-2.5 rounded-full text-xs font-bold transition-all ${
                      onlyFastPrep
                        ? 'bg-[#C8102E] text-white'
                        : 'bg-[#FFFFFF] border border-[#EAE2D8] text-[#1A1614]'
                    }`}
                  >
                    ⚡ Tez tayyorlanadigan (≤ 15 daq)
                  </button>
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => {
                    setSortBy('popular');
                    setOnlyDiscounts(false);
                    setOnlyFastPrep(false);
                    setShowFilterSheet(false);
                  }}
                  className="px-5 py-3.5 rounded-full bg-[#EFE9E1] text-[#1A1614] text-xs font-extrabold"
                >
                  Tozalash
                </button>
                <button
                  onClick={() => setShowFilterSheet(false)}
                  className="flex-1 py-3.5 rounded-full btn-crimson text-xs font-extrabold"
                >
                  Qo‘llash ({filteredProducts.length})
                </button>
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
            className="fixed inset-0 z-50 bg-[#1A1614]/45 backdrop-blur-sm flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-[#F7F3EE] rounded-t-3xl p-5 space-y-4 shadow-soft-lg border-t border-[#EAE2D8] safe-bottom"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-[#1A1614]">Bildirishnomalar</h3>
                <button
                  onClick={() => setShowNotifications(false)}
                  className="w-9 h-9 rounded-full bg-[#EFE9E1] text-[#1A1614] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 max-h-[60vh] overflow-y-auto no-scrollbar">
                {activeOrder && (
                  <div className="p-4 rounded-2xl bg-[#FDF2F4] border border-[#C8102E]/30 space-y-1">
                    <div className="text-xs font-extrabold text-[#C8102E]">
                      Buyurtma #{activeOrder.orderNumber} jarayonda
                    </div>
                    <div className="text-xs text-[#1A1614]">
                      Holat: {TRACKING_STEPS.find((s) => s.key === activeOrder.orderStatus)?.label || activeOrder.orderStatus}
                    </div>
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#1A1614]">WELCOME15 Promo-kodi</div>
                    <div className="text-xs text-[#6E655F]">Birinchi buyurtmangizga 15% chegirma!</div>
                  </div>
                  <button
                    onClick={() => {
                      setPromoInput('WELCOME15');
                      setShowNotifications(false);
                      setActiveTab('cart');
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#EFE9E1] text-[#1A1614] text-xs font-bold"
                  >
                    Olish
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#1A1614]">Ilova tovushlari</div>
                    <div className="text-xs text-[#6E655F]">Tugma va savatcha ovoz effektlari</div>
                  </div>
                  <button
                    onClick={() => setSoundOn(soundFX.toggle())}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
                      soundOn ? 'bg-[#C8102E] text-white' : 'bg-[#EFE9E1] text-[#1A1614]'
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
            className="fixed inset-0 z-50 bg-[#1A1614]/45 backdrop-blur-sm flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-[#F7F3EE] border-t border-[#EAE2D8] rounded-t-3xl p-6 space-y-5 shadow-soft-lg safe-bottom"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-extrabold tracking-wider text-[#C8102E] uppercase">
                    AVTOMATIK TO‘LOV
                  </span>
                  <h2 className="text-xl font-extrabold text-[#1A1614]">Balansni to‘ldirish</h2>
                </div>
                <button
                  onClick={() => setShowTopUp(false)}
                  className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-[#EFE9E1] text-[#1A1614]"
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
                            ? 'bg-[#C8102E] text-white border-[#C8102E]'
                            : 'bg-[#FFFFFF] text-[#1A1614] border-[#EAE2D8]'
                        }`}
                      >
                        {amt.toLocaleString('ru-RU')}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#6E655F]">Yoki boshqa summa kiriting (so‘m)</label>
                    <input
                      type="number"
                      value={topUpAmount}
                      onChange={(e) => setTopUpAmount(Number(e.target.value))}
                      className="w-full mt-1.5 px-4 py-3.5 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] text-base font-extrabold text-[#C8102E] focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>

                  <button
                    disabled={creatingTopUp || topUpAmount < 1000}
                    onClick={startTopUp}
                    className="w-full py-4 rounded-full btn-crimson font-extrabold text-sm tracking-wide disabled:opacity-50 active:scale-95 transition-transform"
                  >
                    {creatingTopUp ? 'TAYYORLANMOQDA...' : "TO'LOV REKVIZITLARINI OLISH"}
                  </button>
                </div>
              ) : activeTopUp.status === 'COMPLETED' ? (
                <div className="py-6 text-center space-y-4">
                  <CheckCircle2 className="w-16 h-16 mx-auto text-emerald-500" />
                  <h3 className="text-2xl font-extrabold text-[#1A1614]">Balans to‘ldirildi!</h3>
                  <p className="text-xs text-[#6E655F]">
                    Hisobingizga <strong className="text-[#C8102E]">{formatUZS(activeTopUp.uniqueAmount)}</strong> avtomatik qo‘shildi.
                  </p>
                  <button
                    onClick={() => setShowTopUp(false)}
                    className="w-full py-3.5 rounded-full btn-crimson font-extrabold text-xs uppercase"
                  >
                    DAVOM ETISH
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#FDF2F4] border border-[#C8102E]/30 text-xs text-[#1A1614] leading-relaxed">
                    ⚠️ <b>Muhim:</b> To‘lov avtomatik tasdiqlanishi uchun quyidagi HUMO kartaga{' '}
                    <b>aynan ko‘rsatilgan aniq summani</b> o‘tkazing:
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[10px] text-[#6E655F] uppercase font-bold">HUMO Karta raqami</div>
                        <div className="text-base font-extrabold text-[#1A1614] tracking-wider mt-0.5">
                          {activeTopUp.cardNumber}
                        </div>
                      </div>
                      <button
                        onClick={() => copyText(activeTopUp.cardNumber.replace(/\s+/g, ''), 'card')}
                        className="px-3 py-2 rounded-xl bg-[#EFE9E1] text-[#1A1614] text-xs font-extrabold flex items-center gap-1"
                      >
                        {copiedField === 'card' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedField === 'card' ? 'Nusxalandi' : 'Nusxalash'}
                      </button>
                    </div>

                    <div className="pt-3 border-t border-[#EFE9E1] flex items-center justify-between">
                      <div>
                        <div className="text-[10px] text-[#6E655F] uppercase font-bold">O‘tkazish summasi (Aniq)</div>
                        <div className="text-xl font-extrabold text-[#C8102E] mt-0.5">
                          {formatUZS(activeTopUp.uniqueAmount)}
                        </div>
                      </div>
                      <button
                        onClick={() => copyText(String(activeTopUp.uniqueAmount), 'amount')}
                        className="px-3 py-2 rounded-xl bg-[#C8102E] text-white text-xs font-extrabold flex items-center gap-1"
                      >
                        {copiedField === 'amount' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedField === 'amount' ? 'Nusxalandi' : 'Summa'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-2.5 py-2 text-xs text-[#C8102E] font-bold">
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
            className="fixed inset-0 z-50 bg-[#1A1614]/45 backdrop-blur-sm flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[92vh] bg-[#F7F3EE] border-t border-[#EAE2D8] rounded-t-3xl p-6 overflow-y-auto no-scrollbar space-y-4 shadow-soft-lg safe-bottom"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-[#1A1614]">Buyurtmani tasdiqlash</h2>
                <button
                  onClick={() => setShowCheckout(false)}
                  className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-[#EFE9E1] text-[#1A1614]"
                >
                  Yopish
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-[#6E655F]">Ismingiz</label>
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full mt-1 px-4 py-3 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] text-sm font-semibold text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#6E655F]">Telefon raqam</label>
                  <div className="relative mt-1">
                    <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C8102E]" />
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] text-sm font-semibold text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#6E655F]">Yetkazib berish manzili</label>
                    <button
                      onClick={() => runLiveLocationDetection(true)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#C8102E]"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      {isDetectingLocation ? 'Aniqlanmoqda...' : 'GPS aniqlash'}
                    </button>
                  </div>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Ko'cha nomi va uy raqami"
                    className="w-full mt-1 px-4 py-3 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] text-sm font-semibold text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
                  />
                  {coords && (
                    <div className="text-[11px] text-emerald-700 font-semibold mt-1 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Aniq GPS koordinatalar biriktirildi
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-xs font-bold text-[#6E655F]">Kuryer uchun izoh</label>
                  <input
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Masalan: 2-kirish yo'lagi, domofon 45"
                    className="w-full mt-1 px-4 py-3 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] text-sm font-medium text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#6E655F]">To‘lov usuli</label>
                  <div className="grid grid-cols-3 gap-2 mt-1.5">
                    <button
                      onClick={() => {
                        haptic('light');
                        setPaymentMethod('BALANCE');
                      }}
                      className={`py-3 px-2 rounded-2xl text-[11px] font-extrabold border flex flex-col items-center gap-0.5 transition-all active:scale-95 ${
                        paymentMethod === 'BALANCE'
                          ? 'bg-[#C8102E] text-white border-[#C8102E]'
                          : 'bg-[#FFFFFF] text-[#1A1614] border-[#EAE2D8]'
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
                          ? 'bg-[#C8102E] text-white border-[#C8102E]'
                          : 'bg-[#FFFFFF] text-[#1A1614] border-[#EAE2D8]'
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
                          ? 'bg-[#C8102E] text-white border-[#C8102E]'
                          : 'bg-[#FFFFFF] text-[#1A1614] border-[#EAE2D8]'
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
                className="w-full py-4 rounded-full btn-crimson font-extrabold text-sm disabled:opacity-50 active:scale-95 transition-transform"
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
            className="fixed inset-0 z-50 bg-[#1A1614]/50 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className="w-full max-w-sm bg-[#F7F3EE] border border-[#EAE2D8] rounded-3xl p-7 text-center space-y-4 shadow-soft-lg"
            >
              <div className="w-16 h-16 mx-auto rounded-full bg-[#FDF2F4] flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10 text-[#C8102E]" />
              </div>
              <h3 className="text-2xl font-extrabold text-[#1A1614]">Buyurtma qabul qilindi!</h3>
              <p className="text-xs text-[#6E655F] leading-relaxed">
                Buyurtma raqamingiz: <strong className="text-[#C8102E]">#{orderSuccessModal.orderNumber}</strong>.
                Oshxonamiz taomingizni tayyorlashni boshladi!
              </p>
              <button
                onClick={() => {
                  setOrderSuccessModal(null);
                  setActiveTab('home');
                }}
                className="w-full py-3.5 rounded-full btn-crimson font-extrabold text-xs tracking-wider"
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

function ChickProductCard({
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
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="bg-[#FFFFFF] rounded-[18px] p-3 border border-[#EAE2D8] shadow-soft flex flex-col justify-between h-full"
    >
      {/* Product Photo Frame (aspect-[4/3]) */}
      <div
        onClick={onOpen}
        className="relative aspect-[4/3] rounded-xl overflow-hidden cursor-pointer bg-[#F7F3EE] group"
      >
        <img
          src={product.imageUrl}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />

        {/* Top Badge Row */}
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {discountPct > 0 ? (
            <span className="px-2 py-0.5 rounded-full bg-[#C8102E] text-white text-[9px] font-extrabold uppercase tracking-wide">
              CHEGIRMA -{discountPct}%
            </span>
          ) : product.isPopular ? (
            <span className="px-2 py-0.5 rounded-full bg-[#C8102E] text-white text-[9px] font-extrabold uppercase tracking-wide">
              BESTSELLER
            </span>
          ) : product.isNew ? (
            <span className="px-2 py-0.5 rounded-full bg-[#E59A24] text-white text-[9px] font-extrabold uppercase tracking-wide">
              OMMABOP
            </span>
          ) : null}
        </div>

        {/* Wishlist Heart */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product.id);
          }}
          aria-label="Sevimli"
          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm shadow-sm flex items-center justify-center active:scale-90 transition-transform"
        >
          <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#C8102E] text-[#C8102E]' : 'text-[#6E655F]'}`} />
        </button>
      </div>

      {/* Title, 2-Line Description & Rating/Prep */}
      <div onClick={onOpen} className="cursor-pointer mt-2.5 space-y-1 flex-1">
        <h4 className="text-[14px] font-bold text-[#1A1614] leading-snug line-clamp-2">
          {product.name}
        </h4>
        <p className="text-[11.5px] text-[#6E655F] leading-snug line-clamp-2">
          {product.description}
        </p>
        <div className="flex items-center gap-1 pt-0.5 text-[11px] font-bold">
          <Star className="w-3 h-3 fill-[#E59A24] text-[#E59A24]" />
          <span className="text-[#1A1614]">4.8</span>
          <span className="text-[#6E655F] font-semibold">• {product.preparationTime} daq</span>
        </div>
      </div>

      {/* Bottom Price & Action Row */}
      <div className="flex items-center justify-between gap-2 pt-2.5">
        <div className="min-w-0">
          {product.oldPrice && product.oldPrice > product.price && (
            <div className="text-[10px] line-through text-[#6E655F] leading-none">
              {formatUZS(product.oldPrice)}
            </div>
          )}
          <div className="text-[15px] font-extrabold text-[#C8102E] truncate">
            {formatUZS(product.price)}
          </div>
        </div>

        {cartQty > 0 ? (
          <motion.div
            layout
            className="h-8 px-1.5 rounded-full bg-[#C8102E] text-white flex items-center gap-1.5 shadow-sm shrink-0"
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
            className="w-8 h-8 rounded-full bg-[#C8102E] hover:bg-[#A50D26] text-white flex items-center justify-center shadow-sm shrink-0 active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" />
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}
