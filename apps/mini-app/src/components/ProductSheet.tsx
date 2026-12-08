import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Heart, Clock, Flame, Plus, Minus, Check, ShoppingBag } from 'lucide-react';
import { formatUZS, haptic } from '../lib/api';

export interface CustomizationOpt {
  id: string;
  name: string;
  price: number;
}

export interface ProductItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  ingredients: string[];
  calories?: number | null;
  imageUrl: string;
  categoryId: string;
  price: number;
  oldPrice?: number | null;
  isPopular?: boolean;
  isNew?: boolean;
  preparationTime: number;
  customizations?: CustomizationOpt[] | null;
}

interface ProductSheetProps {
  product: ProductItem;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
  onAddToCart: (product: ProductItem, quantity: number, customizations: CustomizationOpt[]) => void;
}

export const ProductSheet: React.FC<ProductSheetProps> = ({
  product,
  isFavorite,
  onToggleFavorite,
  onClose,
  onAddToCart,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [selectedOpts, setSelectedOpts] = useState<CustomizationOpt[]>([]);

  const options: CustomizationOpt[] = Array.isArray(product.customizations)
    ? product.customizations
    : [
        { id: 'cheese', name: "Qo'shimcha Cheddar pishloq", price: 5000 },
        { id: 'sauce', name: 'Maxsus trufel sousi', price: 4000 },
        { id: 'jalapeno', name: 'Xalapenyo qalampiri', price: 3000 },
      ];

  const toggleOption = (opt: CustomizationOpt) => {
    haptic('light');
    setSelectedOpts((prev) =>
      prev.some((o) => o.id === opt.id) ? prev.filter((o) => o.id !== opt.id) : [...prev, opt]
    );
  };

  const extrasTotal = selectedOpts.reduce((s, o) => s + o.price, 0);
  const totalPrice = (product.price + extrasTotal) * quantity;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#1E1916]/45 backdrop-blur-sm flex items-end justify-center"
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] bg-[#FAF5EE] rounded-t-3xl flex flex-col overflow-hidden shadow-warm-lg"
      >
        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto no-scrollbar pb-6">
          {/* Top Image Header */}
          <div className="relative h-64 w-full bg-[#F3E8DC]">
            <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#FAF5EE] via-transparent to-black/25" />

            {/* Top Action Buttons */}
            <div className="absolute top-4 inset-x-4 flex items-center justify-between z-10">
              <button
                onClick={onClose}
                aria-label="Yopish"
                className="w-10 h-10 rounded-full bg-white/95 backdrop-blur-md shadow-warm flex items-center justify-center text-[#1E1916] active:scale-95 transition-transform"
              >
                <X className="w-5 h-5" />
              </button>

              <button
                onClick={() => onToggleFavorite(product.id)}
                aria-label="Sevimli"
                className="w-10 h-10 rounded-full bg-white/95 backdrop-blur-md shadow-warm flex items-center justify-center active:scale-95 transition-transform"
              >
                <Heart
                  className={`w-5 h-5 ${isFavorite ? 'fill-[#F26522] text-[#F26522]' : 'text-[#1E1916]'}`}
                />
              </button>
            </div>

            {/* Time & Calories Badges */}
            <div className="absolute bottom-4 left-5 flex items-center gap-2">
              <span className="px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-warm text-xs font-bold text-[#1E1916] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#F26522]" />
                {product.preparationTime} daqiqa
              </span>
              {product.calories && (
                <span className="px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-warm text-xs font-bold text-[#1E1916] flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#F26522]" />
                  {product.calories} kkal
                </span>
              )}
            </div>
          </div>

          {/* Details Body */}
          <div className="px-5 pt-2 space-y-5">
            <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-xl font-extrabold text-[#1E1916] leading-snug">{product.name}</h2>
                <div className="text-right shrink-0">
                  {product.oldPrice && product.oldPrice > product.price && (
                    <div className="text-xs line-through text-[#7A6F67] font-semibold">
                      {formatUZS(product.oldPrice)}
                    </div>
                  )}
                  <div className="text-lg font-extrabold text-[#F26522]">{formatUZS(product.price)}</div>
                </div>
              </div>
              <p className="text-xs text-[#7A6F67] leading-relaxed mt-2">{product.description}</p>
            </div>

            {/* Ingredients */}
            {product.ingredients && product.ingredients.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold tracking-wider text-[#7A6F67] uppercase">
                  Tarkibi
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.ingredients.map((ing, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-full bg-[#F3E8DC] text-xs font-semibold text-[#8C4A27]"
                    >
                      {ing}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Add-ons / Customizations */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-extrabold tracking-wider text-[#F26522] uppercase">
                Qo‘shimcha masalliqlar
              </div>
              <div className="space-y-2">
                {options.map((opt) => {
                  const active = selectedOpts.some((o) => o.id === opt.id);
                  return (
                    <button
                      key={opt.id}
                      onClick={() => toggleOption(opt)}
                      className={`w-full p-3.5 rounded-2xl flex items-center justify-between border transition-all active:scale-[0.98] ${
                        active
                          ? 'bg-[#FFF5EF] border-[#F26522] text-[#1E1916]'
                          : 'bg-[#FFFFFF] border-[#F0E6DA] text-[#1E1916]'
                      } shadow-warm`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                            active ? 'bg-[#F26522] border-[#F26522] text-white' : 'border-[#D4C5B6]'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <span className="text-xs font-bold">{opt.name}</span>
                      </div>
                      <span className="text-xs font-extrabold text-[#F26522]">+{formatUZS(opt.price)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Fixed Bottom Action Bar */}
        <div className="p-4 bg-[#FFFFFF] border-t border-[#EFE3D5] flex items-center gap-3 shrink-0 safe-bottom">
          <div className="flex items-center gap-3 bg-[#F3E8DC] rounded-2xl px-3 py-2.5">
            <button
              onClick={() => {
                haptic('light');
                setQuantity((q) => Math.max(1, q - 1));
              }}
              className="w-7 h-7 flex items-center justify-center text-[#8C4A27] active:scale-90 transition-transform"
            >
              <Minus className="w-4 h-4 stroke-[2.5]" />
            </button>
            <span className="text-sm font-extrabold text-[#1E1916] min-w-[20px] text-center">{quantity}</span>
            <button
              onClick={() => {
                haptic('light');
                setQuantity((q) => q + 1);
              }}
              className="w-7 h-7 flex items-center justify-center text-[#8C4A27] active:scale-90 transition-transform"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              onAddToCart(product, quantity, selectedOpts);
              onClose();
            }}
            className="flex-1 py-3.5 px-5 rounded-2xl btn-brand font-extrabold text-sm flex items-center justify-between active:scale-95 transition-transform"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              Savatga qo‘shish
            </span>
            <span className="font-extrabold">{formatUZS(totalPrice)}</span>
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
};
