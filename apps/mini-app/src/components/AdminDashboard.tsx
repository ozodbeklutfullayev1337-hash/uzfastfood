import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  TrendingUp,
  ShoppingBag,
  Users,
  Clock,
  Plus,
  Trash2,
  RefreshCw,
  Phone,
  MapPin,
  CheckCircle2,
  ChefHat,
  X,
} from 'lucide-react';
import { apiFetch, formatUZS, haptic } from '../lib/api';

interface AdminOrderItem {
  name?: string;
  title?: string;
  quantity?: number;
  qty?: number;
  unitPrice?: number;
  price?: number;
}

interface AdminOrder {
  id: string;
  orderNumber: number;
  customerName: string;
  phone: string;
  address: string;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  totalAmount: number;
  createdAt: string;
  items: AdminOrderItem[];
}

interface DashboardMetrics {
  todayRevenue: number;
  totalRevenue: number;
  totalOrders: number;
  avgOrderValue: number;
  pendingOrders: number;
  preparingOrders: number;
  deliveredOrders: number;
  customersCount: number;
}

interface AdminProduct {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  price: number;
  oldPrice?: number | null;
  categoryId: string;
  preparationTime: number;
  isPopular?: boolean;
  category?: { name: string };
}

interface CategoryRef {
  id: string;
  name: string;
}

interface AdminDashboardProps {
  categories: CategoryRef[];
  onCatalogChanged: () => Promise<void> | void;
  onBack: () => void;
}

const ORDER_STATUSES = [
  { key: 'PENDING', label: 'Kutilmoqda' },
  { key: 'CONFIRMED', label: 'Tasdiqlandi' },
  { key: 'PREPARING', label: 'Tayyorlanmoqda' },
  { key: 'READY', label: 'Tayyor' },
  { key: 'ON_THE_WAY', label: "Yo'lda" },
  { key: 'DELIVERED', label: 'Yetkazildi' },
  { key: 'CANCELLED', label: 'Bekor qilindi' },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  categories,
  onCatalogChanged,
  onBack,
}) => {
  const [subTab, setSubTab] = useState<'orders' | 'stats' | 'menu'>('orders');
  const [orderFilter, setOrderFilter] = useState<'active' | 'all'>('active');
  const [loading, setLoading] = useState(false);

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [topProducts, setTopProducts] = useState<Array<{ name: string; count: number; revenue: number }>>([]);
  const [adminProducts, setAdminProducts] = useState<AdminProduct[]>([]);

  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newImage, setNewImage] = useState('');
  const [newCatId, setNewCatId] = useState(categories[0]?.id || '');
  const [newPrep, setNewPrep] = useState('15');
  const [newPopular, setNewPopular] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);

  useEffect(() => {
    if (!newCatId && categories.length > 0) {
      setNewCatId(categories[0].id);
    }
  }, [categories, newCatId]);

  const fetchAllAdminData = async () => {
    setLoading(true);
    try {
      const [ordRes, dashRes, prodRes] = await Promise.all([
        apiFetch<{ orders: AdminOrder[] }>('/admin/orders'),
        apiFetch<{ metrics: DashboardMetrics; topProducts: Array<{ name: string; count: number; revenue: number }> }>('/admin/dashboard'),
        apiFetch<{ products: AdminProduct[] }>('/admin/products'),
      ]);
      setOrders(ordRes.orders || []);
      setMetrics(dashRes.metrics || null);
      setTopProducts(dashRes.topProducts || []);
      setAdminProducts(prodRes.products || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllAdminData();
  }, []);

  const handleStatusChange = async (orderId: string, status: string) => {
    try {
      haptic('medium');
      await apiFetch(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, orderStatus: status } : o)));
      fetchAllAdminData();
    } catch (err: any) {
      alert(err?.message || 'Holatni yangilashda xatolik');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPrice || !newCatId) {
      alert('Taom nomi, narxi va kategoriyasini kiriting');
      return;
    }
    setSavingProduct(true);
    try {
      await apiFetch('/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim() || "Yangi tayyorlangan mazali taom",
          price: Number(newPrice),
          imageUrl:
            newImage.trim() ||
            'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=85',
          categoryId: newCatId,
          preparationTime: Number(newPrep) || 15,
          isPopular: newPopular,
        }),
      });
      haptic('heavy');
      setNewName('');
      setNewDesc('');
      setNewPrice('');
      setNewImage('');
      setShowAddProduct(false);
      await fetchAllAdminData();
      await onCatalogChanged();
    } catch (err: any) {
      alert(err?.message || 'Taom qo‘shishda xatolik');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (productId: string, name: string) => {
    if (!confirm(`"${name}" taomini menyudan o‘chirmoqchimisiz?`)) return;
    try {
      haptic('medium');
      await apiFetch(`/admin/products/${productId}`, { method: 'DELETE' });
      setAdminProducts((prev) => prev.filter((p) => p.id !== productId));
      await onCatalogChanged();
    } catch (err: any) {
      alert(err?.message || 'O‘chirishda xatolik');
    }
  };

  const visibleOrders =
    orderFilter === 'active'
      ? orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.orderStatus))
      : orders;

  const activeCount = (metrics?.pendingOrders || 0) + (metrics?.preparingOrders || 0);

  return (
    <main className="px-4 pt-4 space-y-4">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#C8102E]">
            Boshqaruv Markazi
          </span>
          <h2 className="text-xl font-extrabold text-[#1A1614]">Admin Dashboard</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              haptic('light');
              fetchAllAdminData();
            }}
            aria-label="Yangilash"
            className="w-10 h-10 rounded-full bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center justify-center text-[#1A1614] active:scale-95 transition-transform"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#C8102E]' : ''}`} />
          </button>
          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-full bg-[#EFE9E1] text-[#1A1614] text-xs font-bold active:scale-95 transition-transform"
          >
            Chiqish
          </button>
        </div>
      </div>

      {/* Top Quick KPI Strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3.5 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6E655F]">Bugungi tushum</span>
            <span className="w-7 h-7 rounded-xl bg-[#FDF2F4] flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5 text-[#C8102E]" />
            </span>
          </div>
          <div className="text-lg font-extrabold text-[#C8102E] mt-1">
            {formatUZS(metrics?.todayRevenue || 0)}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6E655F]">Faol buyurtmalar</span>
            <span className="w-7 h-7 rounded-xl bg-[#FEF7E6] flex items-center justify-center">
              <Clock className="w-3.5 h-3.5 text-[#E59A24]" />
            </span>
          </div>
          <div className="text-lg font-extrabold text-[#1A1614] mt-1">
            {activeCount} ta{' '}
            <span className="text-xs font-semibold text-[#6E655F]">
              ({metrics?.pendingOrders || 0} yangi)
            </span>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#EFE9E1] border border-[#EAE2D8]">
        {[
          { id: 'orders', label: 'Buyurtmalar' },
          { id: 'stats', label: 'Statistika' },
          { id: 'menu', label: 'Menyu' },
        ].map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                haptic('light');
                setSubTab(t.id as typeof subTab);
              }}
              className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                active
                  ? 'bg-[#C8102E] text-white shadow-sm'
                  : 'text-[#6E655F]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: ORDERS */}
      {subTab === 'orders' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setOrderFilter('active')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                orderFilter === 'active'
                  ? 'bg-[#1A1614] text-white'
                  : 'bg-[#FFFFFF] border border-[#EAE2D8] text-[#6E655F]'
              }`}
            >
              Faol ({orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.orderStatus)).length})
            </button>
            <button
              onClick={() => setOrderFilter('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                orderFilter === 'all'
                  ? 'bg-[#1A1614] text-white'
                  : 'bg-[#FFFFFF] border border-[#EAE2D8] text-[#6E655F]'
              }`}
            >
              Barchasi ({orders.length})
            </button>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] text-center text-xs font-semibold text-[#6E655F]">
              Hozircha bu bo‘limda buyurtmalar yo‘q.
            </div>
          ) : (
            visibleOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[#1A1614]">
                        #{ord.orderNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#FDF2F4] text-[#C8102E] text-[10px] font-extrabold">
                        {ORDER_STATUSES.find((s) => s.key === ord.orderStatus)?.label || ord.orderStatus}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#1A1614] mt-1">
                      {ord.customerName}
                    </div>
                  </div>
                  <span className="text-sm font-extrabold text-[#C8102E]">
                    {formatUZS(ord.totalAmount)}
                  </span>
                </div>

                <div className="space-y-1 text-xs text-[#6E655F]">
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#C8102E]" />
                    <span>{ord.phone}</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C8102E] shrink-0 mt-0.5" />
                    <span>{ord.address}</span>
                  </div>
                </div>

                {Array.isArray(ord.items) && ord.items.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-[#F7F3EE] text-xs font-semibold text-[#1A1614]">
                    {ord.items
                      .map((it) => `${it.name || it.title || 'Taom'} × ${it.quantity || it.qty || 1}`)
                      .join(', ')}
                  </div>
                )}

                {/* One-tap Status Toggles */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {ORDER_STATUSES.map((st) => {
                    const isCur = ord.orderStatus === st.key;
                    return (
                      <button
                        key={st.key}
                        onClick={() => handleStatusChange(ord.id, st.key)}
                        className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold transition-all active:scale-95 ${
                          isCur
                            ? 'bg-[#C8102E] text-white shadow-sm'
                            : 'bg-[#EFE9E1] text-[#1A1614]'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SUBTAB 2: STATS */}
      {subTab === 'stats' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft">
              <div className="text-[11px] font-bold text-[#6E655F]">Umumiy tushum</div>
              <div className="text-base font-extrabold text-[#1A1614] mt-1">
                {formatUZS(metrics?.totalRevenue || 0)}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft">
              <div className="text-[11px] font-bold text-[#6E655F]">O‘rtacha chek</div>
              <div className="text-base font-extrabold text-[#C8102E] mt-1">
                {formatUZS(metrics?.avgOrderValue || 0)}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FDF2F4] flex items-center justify-center text-[#C8102E]">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-[#6E655F]">Jami buyurtma</div>
                <div className="text-sm font-extrabold text-[#1A1614]">{metrics?.totalOrders || 0} ta</div>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FEF7E6] flex items-center justify-center text-[#E59A24]">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-[#6E655F]">Mijozlar</div>
                <div className="text-sm font-extrabold text-[#1A1614]">{metrics?.customersCount || 0} nafar</div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#1A1614] uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4 text-[#C8102E]" />
              Eng mashhur taomlar
            </div>
            {topProducts.length === 0 ? (
              <p className="text-xs text-[#6E655F]">Ma’lumotlar hali yetarli emas</p>
            ) : (
              <div className="divide-y divide-[#EFE9E1]">
                {topProducts.map((tp, idx) => (
                  <div key={idx} className="py-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1A1614]">
                      {idx + 1}. {tp.name}
                    </span>
                    <span className="font-extrabold text-[#C8102E]">{tp.count} ta</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: MENU MANAGEMENT */}
      {subTab === 'menu' && (
        <div className="space-y-3">
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              haptic('light');
              setShowAddProduct(!showAddProduct);
            }}
            className="w-full py-3.5 rounded-2xl btn-crimson font-extrabold text-xs tracking-wide flex items-center justify-center gap-2"
          >
            {showAddProduct ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAddProduct ? 'Formani yopish' : 'Yangi taom qo‘shish'}
          </motion.button>

          {showAddProduct && (
            <form
              onSubmit={handleCreateProduct}
              className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#C8102E]">
                <ChefHat className="w-4 h-4" />
                Yangi menyu taomi
              </div>

              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Taom nomi (masalan: Spicy Chicken Burger)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F3EE] border border-[#EAE2D8] text-xs font-semibold text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
              />
              <textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Qisqacha tarkibi va ta’rifi"
                rows={2}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F3EE] border border-[#EAE2D8] text-xs font-medium text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="Narxi (so'm)"
                  className="px-3.5 py-2.5 rounded-xl bg-[#F7F3EE] border border-[#EAE2D8] text-xs font-semibold text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
                />
                <input
                  type="number"
                  value={newPrep}
                  onChange={(e) => setNewPrep(e.target.value)}
                  placeholder="Tayyorlash (daq)"
                  className="px-3.5 py-2.5 rounded-xl bg-[#F7F3EE] border border-[#EAE2D8] text-xs font-semibold text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
                />
              </div>
              <select
                value={newCatId}
                onChange={(e) => setNewCatId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F3EE] border border-[#EAE2D8] text-xs font-bold text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <input
                value={newImage}
                onChange={(e) => setNewImage(e.target.value)}
                placeholder="Rasm URL (ixtiyoriy)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F3EE] border border-[#EAE2D8] text-xs font-medium text-[#1A1614] focus:outline-none focus:border-[#C8102E]"
              />
              <label className="flex items-center gap-2 text-xs font-bold text-[#1A1614]">
                <input
                  type="checkbox"
                  checked={newPopular}
                  onChange={(e) => setNewPopular(e.target.checked)}
                  className="w-4 h-4 accent-[#C8102E]"
                />
                Ommabop taomlar qatorida ko‘rsatish
              </label>
              <button
                type="submit"
                disabled={savingProduct}
                className="w-full py-3 rounded-xl btn-crimson text-xs font-extrabold disabled:opacity-50"
              >
                {savingProduct ? 'Saqlanmoqda...' : 'Saqlash va menyuga qo‘shish'}
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {adminProducts.map((prod) => (
              <div
                key={prod.id}
                className="p-3 rounded-2xl bg-[#FFFFFF] border border-[#EAE2D8] shadow-soft flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={prod.imageUrl}
                    alt={prod.name}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 bg-[#F7F3EE]"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#1A1614] truncate">{prod.name}</div>
                    <div className="text-[11px] text-[#6E655F]">
                      {prod.category?.name || 'Menyu'} • {prod.preparationTime} daq
                    </div>
                    <div className="text-xs font-extrabold text-[#C8102E] mt-0.5">
                      {formatUZS(prod.price)}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteProduct(prod.id, prod.name)}
                  aria-label="O'chirish"
                  className="w-9 h-9 rounded-full bg-[#FDF2F4] text-[#C8102E] flex items-center justify-center shrink-0 active:scale-90 transition-transform"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
};
