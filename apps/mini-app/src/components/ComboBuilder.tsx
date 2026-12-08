import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Check, X } from 'lucide-react';
import { ProductItem } from './ProductSheet';
import { formatUZS, haptic } from '../lib/api';

interface ComboBuilderProps {
  products: ProductItem[];
  onClose: () => void;
  onAddCombo: (mainProduct: ProductItem, comboDetails: string[], totalDiscountedPrice: number) => void;
}

export const ComboBuilder: React.FC<ComboBuilderProps> = ({ products, onClose, onAddCombo }) => {
  const burgers = products.filter((p) => p.price >= 26000 && p.price <= 85000);
  const fries = products.filter(
    (p) => p.name.toLowerCase().includes('fries') || p.name.toLowerCase().includes('nuggets') || p.name.toLowerCase().includes('fri')
  );
  const drinks = products.filter(
    (p) => p.price <= 15000 || p.name.toLowerCase().includes('milkshake') || p.name.toLowerCase().includes('cola')
  );

  const [selectedMain, setSelectedMain] = useState<ProductItem | null>(burgers[0] || products[0] || null);
  const [selectedSide, setSelectedSide] = useState<ProductItem | null>(fries[0] || null);
  const [selectedDrink, setSelectedDrink] = useState<ProductItem | null>(drinks[0] || null);
  const [sauce, setSauce] = useState('Issiq pishloqli sous');

  const rawTotal = (selectedMain?.price || 0) + (selectedSide?.price || 0) + (selectedDrink?.price || 0);
  const finalPrice = Math.round(rawTotal * 0.9);

  const handleConfirm = () => {
    if (!selectedMain) return;
    haptic('heavy');
    const details = [
      `Asosiy: ${selectedMain.name}`,
      selectedSide ? `Garnir: ${selectedSide.name}` : '',
      selectedDrink ? `Ichimlik: ${selectedDrink.name}` : '',
      `Sous: ${sauce}`,
    ].filter(Boolean);

    onAddCombo(selectedMain, details, finalPrice);
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#1A1614]/45 backdrop-blur-sm flex items-end justify-center"
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] bg-[#F7F3EE] rounded-t-3xl flex flex-col overflow-hidden shadow-soft-lg"
      >
        <div className="p-5 bg-[#FFFFFF] border-b border-[#EAE2D8] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-[#C8102E] text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              SMART COMBO • -10% TEJAMKORLIK
            </div>
            <h2 className="text-xl font-extrabold text-[#1A1614] mt-0.5">O’z Combo menyuingizni tuzing</h2>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#EFE9E1] text-[#1A1614] flex items-center justify-center active:scale-95 transition-transform"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto no-scrollbar space-y-6 pb-8">
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6E655F]">
              1. Asosiy taomni tanlang
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {(burgers.length > 0 ? burgers : products).slice(0, 6).map((item) => {
                const active = selectedMain?.id === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      haptic('light');
                      setSelectedMain(item);
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all active:scale-95 ${
                      active
                        ? 'bg-[#FDF2F4] border-[#C8102E] shadow-soft'
                        : 'bg-[#FFFFFF] border-[#EAE2D8]'
                    }`}
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-24 object-cover rounded-xl mb-2 bg-[#F7F3EE]"
                    />
                    <div className="font-bold text-xs text-[#1A1614] line-clamp-2">{item.name}</div>
                    <div className="text-xs text-[#C8102E] font-extrabold mt-0.5">{formatUZS(item.price)}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {fries.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6E655F]">
                2. Fri yoki Snacks
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {fries.map((item) => {
                  const active = selectedSide?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        haptic('light');
                        setSelectedSide(item);
                      }}
                      className={`p-3 rounded-2xl border text-left transition-all active:scale-95 ${
                        active
                          ? 'bg-[#FDF2F4] border-[#C8102E] shadow-soft'
                          : 'bg-[#FFFFFF] border-[#EAE2D8]'
                      }`}
                    >
                      <div className="font-bold text-xs text-[#1A1614] line-clamp-2">{item.name}</div>
                      <div className="text-xs font-extrabold text-[#C8102E] mt-1">{formatUZS(item.price)}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {drinks.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6E655F]">
                3. Ichimlik tanlang
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {drinks.map((item) => {
                  const active = selectedDrink?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        haptic('light');
                        setSelectedDrink(item);
                      }}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-all active:scale-95 ${
                        active
                          ? 'bg-[#FDF2F4] border-[#C8102E] shadow-soft'
                          : 'bg-[#FFFFFF] border-[#EAE2D8]'
                      }`}
                    >
                      <span className="font-bold text-xs text-[#1A1614] text-left">{item.name}</span>
                      {active && <Check className="w-4 h-4 text-[#C8102E] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6E655F]">
              4. Maxsus sous (Bepul)
            </h3>
            <div className="flex flex-wrap gap-2">
              {['Issiq pishloqli sous', 'Firmali BBQ sous', 'Trufelli mayonez', 'Achchiq Chili'].map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    haptic('light');
                    setSauce(s);
                  }}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all active:scale-95 ${
                    sauce === s
                      ? 'bg-[#C8102E] text-white'
                      : 'bg-[#EFE9E1] text-[#1A1614] border border-[#EAE2D8]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 bg-[#FFFFFF] border-t border-[#EAE2D8] safe-bottom">
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={handleConfirm}
            className="w-full py-4 rounded-full btn-crimson font-extrabold text-sm flex items-center justify-between px-6 active:scale-95 transition-transform"
          >
            <span>COMBO QO’SHISH (-10%)</span>
            <div className="text-right">
              <span className="line-through text-xs text-white/75 mr-2">{formatUZS(rawTotal)}</span>
              <span>{formatUZS(finalPrice)}</span>
            </div>
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
};
