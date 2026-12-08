import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Flame, Sparkles } from 'lucide-react';
import { haptic } from '../lib/api';

interface OnboardingProps {
  onComplete: () => void;
}

const SLIDES = [
  {
    id: 1,
    tag: 'THE FAST FOOD • FRESH & HOT',
    title: 'Siz xohlagan ta’m — endi yanada yaqin!',
    subtitle: '100% marmar mol go’shti, maxsus souslar va har bir luqmada haqiqiy lazzat.',
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1200&q=90',
  },
  {
    id: 2,
    tag: 'EXPRESS HOT DELIVERY',
    title: 'Sevimli taomingizni tanlang. Issiqqina yetkazamiz.',
    subtitle: 'Maxsus termo-qadoqlash texnologiyasi taomning oshxonadan chiqqan lahzadagi ta’mini saqlaydi.',
    image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1200&q=90',
  },
  {
    id: 3,
    tag: 'FAST FOOD REWARDS',
    title: 'Har bir buyurtmadan bonus ballar yig’ing!',
    subtitle: 'Ballar to’plang, maxsus aksiyalarda qatnashing va eksklyuziv chegirmalarga ega bo’ling.',
    image: 'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=1200&q=90',
  },
];

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [step, setStep] = useState(0);
  const current = SLIDES[step];

  const handleNext = () => {
    haptic('medium');
    if (step < SLIDES.length - 1) {
      setStep(step + 1);
    } else {
      localStorage.setItem('tff_onboarding_seen', '1');
      onComplete();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF5EE] text-[#1E1916] flex flex-col justify-between overflow-hidden max-w-lg mx-auto">
      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-6">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl hero-orange-gradient flex items-center justify-center text-white shadow-orange">
            <Flame className="w-5 h-5 fill-white" />
          </div>
          <span className="font-extrabold tracking-tight text-base text-[#F26522]">THE FAST FOOD</span>
        </div>
        <button
          onClick={() => {
            haptic('light');
            localStorage.setItem('tff_onboarding_seen', '1');
            onComplete();
          }}
          className="text-xs font-bold text-[#8C4A27] px-3.5 py-1.5 rounded-full bg-[#F3E8DC] active:scale-95 transition-transform"
        >
          O’tkazish
        </button>
      </div>

      {/* Hero Photo Showcase */}
      <div className="relative flex-1 flex items-center justify-center px-5 py-4 min-h-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -12 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full h-full max-h-[380px] rounded-[32px] overflow-hidden shadow-warm-lg border-4 border-white"
          >
            <img src={current.image} alt={current.title} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E1916]/40 via-transparent to-transparent" />
            <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md text-[#F26522] text-[11px] font-extrabold tracking-wider shadow-warm">
              <Sparkles className="w-3.5 h-3.5" />
              {current.tag}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Card */}
      <div className="relative z-10 px-5 pb-8 pt-2 space-y-5 safe-bottom">
        {/* Progress Indicator */}
        <div className="flex gap-2">
          {SLIDES.map((s, idx) => (
            <div
              key={s.id}
              className={`h-1.5 rounded-full transition-all duration-400 ${
                idx === step ? 'w-10 bg-[#F26522]' : idx < step ? 'w-5 bg-[#F26522]/45' : 'w-5 bg-[#E6D9CB]'
              }`}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35 }}
            className="space-y-2"
          >
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight text-[#1E1916]">
              {current.title}
            </h1>
            <p className="text-sm text-[#7A6F67] leading-relaxed">{current.subtitle}</p>
          </motion.div>
        </AnimatePresence>

        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={handleNext}
          className="w-full py-4 px-6 rounded-2xl btn-brand font-extrabold text-sm tracking-wide flex items-center justify-center gap-2.5 active:scale-95 transition-transform"
        >
          <span>{step === SLIDES.length - 1 ? 'BOSHLASH' : 'KEYINGISI'}</span>
          <ArrowRight className="w-5 h-5" />
        </motion.button>
      </div>
    </div>
  );
};
