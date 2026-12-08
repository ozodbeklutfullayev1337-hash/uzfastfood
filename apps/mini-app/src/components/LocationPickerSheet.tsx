import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Navigation, Search, X, Clock, Trash2, Check, Loader2, Home } from 'lucide-react';
import { GeoCoords, SavedAddress, searchStreets } from '../lib/location';
import { haptic } from '../lib/api';

interface LocationPickerSheetProps {
  currentAddress: string;
  currentDetails: string;
  currentCoords: GeoCoords | null;
  isDetecting: boolean;
  savedAddresses: SavedAddress[];
  profileAddresses?: Array<{ id: string; title: string; address: string }>;
  onDetectGPS: () => Promise<void>;
  onSelectAddress: (streetAddress: string, coords: GeoCoords | null, details?: string) => void;
  onDeleteSavedAddress: (id: string) => void;
  onClose: () => void;
}

export const LocationPickerSheet: React.FC<LocationPickerSheetProps> = ({
  currentAddress,
  currentDetails,
  currentCoords,
  isDetecting,
  savedAddresses,
  profileAddresses = [],
  onDetectGPS,
  onSelectAddress,
  onDeleteSavedAddress,
  onClose,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [manualStreet, setManualStreet] = useState(
    currentAddress && currentAddress !== 'Manzilni tanlang' ? currentAddress : ''
  );
  const [detailsInput, setDetailsInput] = useState(currentDetails || '');
  const [suggestions, setSuggestions] = useState<
    Array<{ id: string; streetAddress: string; subtitle: string; coords: GeoCoords }>
  >([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (currentAddress && currentAddress !== 'Manzilni tanlang') {
      setManualStreet(currentAddress);
    }
  }, [currentAddress]);

  useEffect(() => {
    const q = searchInput.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      const results = await searchStreets(q);
      setSuggestions(results);
      setSearching(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleSaveManual = () => {
    const clean = (searchInput.trim() || manualStreet.trim());
    if (!clean) return;
    haptic('medium');
    onSelectAddress(clean, currentCoords, detailsInput.trim());
    onClose();
  };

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
        className="w-full max-w-lg max-h-[90vh] bg-[#FAF5EE] rounded-t-3xl flex flex-col overflow-hidden shadow-warm-lg border-t border-[#EFE3D5]"
      >
        {/* Drag Handle & Header */}
        <div className="px-5 pt-3 pb-3 border-b border-[#EFE3D5] bg-[#FFFDF9]">
          <div className="w-10 h-1 rounded-full bg-[#DDD0C0] mx-auto mb-3" />
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#F26522]">
                Yetkazib berish manzili
              </span>
              <h2 className="text-lg font-extrabold text-[#1E1916]">Manzilni tanlang</h2>
            </div>
            <button
              onClick={onClose}
              aria-label="Yopish"
              className="w-9 h-9 rounded-full bg-[#F3E8DC] text-[#1E1916] flex items-center justify-center active:scale-95 transition-transform"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-4">
          {/* Detect Current GPS Button */}
          <motion.button
            whileTap={{ scale: 0.97 }}
            disabled={isDetecting}
            onClick={async () => {
              haptic('light');
              await onDetectGPS();
            }}
            className="w-full p-4 rounded-2xl bg-[#FFFFFF] border border-[#F0E6DA] shadow-warm flex items-center justify-between active:scale-95 transition-transform disabled:opacity-70"
          >
            <div className="flex items-center gap-3.5 text-left">
              <div className="w-11 h-11 rounded-xl bg-[#FFF5EF] border border-[#F26522]/20 flex items-center justify-center shrink-0">
                {isDetecting ? (
                  <Loader2 className="w-5 h-5 text-[#F26522] animate-spin" />
                ) : (
                  <Navigation className="w-5 h-5 text-[#F26522]" />
                )}
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#1E1916]">
                  {isDetecting ? 'Manzil aniqlanmoqda...' : 'Hozirgi joylashuvni aniqlash'}
                </div>
                <div className="text-xs text-[#7A6F67] mt-0.5">
                  Aniq ko‘cha va uy raqami (GPS)
                </div>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-full bg-[#F3E8DC] text-[#8C4A27] text-xs font-bold shrink-0">
              GPS
            </span>
          </motion.button>

          {/* Search Street Input */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#7A6F67] block">
              Ko‘cha nomi yoki manzilni qidiring
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#7A6F67] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Masalan: Amir Temur ko'chasi, 15"
                className="w-full pl-11 pr-10 py-3.5 rounded-2xl bg-[#FFFFFF] border border-[#EFE3D5] text-sm font-semibold text-[#1E1916] placeholder:text-[#7A6F67]/70 focus:outline-none focus:border-[#F26522] shadow-warm"
              />
              {searchInput && (
                <button
                  onClick={() => setSearchInput('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#7A6F67]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Search Suggestions */}
            {(searching || suggestions.length > 0) && (
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#EFE3D5] shadow-warm overflow-hidden divide-y divide-[#F3E8DC]">
                {searching && (
                  <div className="p-3.5 text-xs text-[#7A6F67] flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#F26522]" />
                    <span>Manzillar qidirilmoqda...</span>
                  </div>
                )}
                {!searching &&
                  suggestions.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        haptic('light');
                        setManualStreet(item.streetAddress);
                        setSearchInput('');
                        setSuggestions([]);
                        onSelectAddress(item.streetAddress, item.coords, detailsInput.trim());
                        onClose();
                      }}
                      className="w-full p-3.5 flex items-start gap-3 text-left hover:bg-[#FFF5EF] transition-colors"
                    >
                      <MapPin className="w-4 h-4 text-[#F26522] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#1E1916] truncate">
                          {item.streetAddress}
                        </div>
                        <div className="text-xs text-[#7A6F67] truncate">{item.subtitle}</div>
                      </div>
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Fine-tune Street & Entrance/Apartment Details */}
          <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#EFE3D5] shadow-warm space-y-3">
            <div>
              <label className="text-xs font-bold text-[#7A6F67]">Tanlangan ko‘cha / uy</label>
              <input
                value={manualStreet}
                onChange={(e) => setManualStreet(e.target.value)}
                placeholder="Ko'cha nomi va uy raqami"
                className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-[#FAF5EE] border border-[#EFE3D5] text-sm font-semibold text-[#1E1916] focus:outline-none focus:border-[#F26522]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#7A6F67]">
                Kirish, qavat, xonadon (ixtiyoriy)
              </label>
              <input
                value={detailsInput}
                onChange={(e) => setDetailsInput(e.target.value)}
                placeholder="Masalan: 2-podezd, 4-qavat, 18-xonadon"
                className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-[#FAF5EE] border border-[#EFE3D5] text-sm font-medium text-[#1E1916] focus:outline-none focus:border-[#F26522]"
              />
            </div>

            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={handleSaveManual}
              disabled={!manualStreet.trim() && !searchInput.trim()}
              className="w-full py-3 rounded-xl btn-brand text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              Manzilni tasdiqlash
            </motion.button>
          </div>

          {/* Saved / Recent Addresses */}
          {(savedAddresses.length > 0 || profileAddresses.length > 0) && (
            <div className="space-y-2.5 pt-1">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#7A6F67]">
                Saqlangan va oxirgi manzillar
              </div>

              <div className="space-y-2">
                {savedAddresses.map((addr) => {
                  const isCurrent = addr.streetAddress === currentAddress;
                  return (
                    <div
                      key={addr.id}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                        isCurrent
                          ? 'bg-[#FFF5EF] border-[#F26522]'
                          : 'bg-[#FFFFFF] border-[#EFE3D5]'
                      }`}
                    >
                      <button
                        onClick={() => {
                          haptic('light');
                          onSelectAddress(addr.streetAddress, addr.coords, addr.details || detailsInput);
                          onClose();
                        }}
                        className="flex-1 flex items-center gap-3 text-left min-w-0"
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isCurrent ? 'bg-[#F26522] text-white' : 'bg-[#F3E8DC] text-[#8C4A27]'
                          }`}
                        >
                          <Clock className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#1E1916] truncate">
                            {addr.streetAddress}
                          </div>
                          {addr.details && (
                            <div className="text-xs text-[#7A6F67] truncate">{addr.details}</div>
                          )}
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          haptic('light');
                          onDeleteSavedAddress(addr.id);
                        }}
                        aria-label="O'chirish"
                        className="w-8 h-8 rounded-full hover:bg-[#F3E8DC] flex items-center justify-center text-[#7A6F67] shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}

                {profileAddresses.map((pa) => (
                  <button
                    key={pa.id}
                    onClick={() => {
                      haptic('light');
                      onSelectAddress(pa.address, null, detailsInput);
                      onClose();
                    }}
                    className="w-full p-3.5 rounded-2xl bg-[#FFFFFF] border border-[#EFE3D5] flex items-center gap-3 text-left active:scale-95 transition-transform"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#F3E8DC] text-[#8C4A27] flex items-center justify-center shrink-0">
                      <Home className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#F26522]">{pa.title}</div>
                      <div className="text-sm font-bold text-[#1E1916] truncate">{pa.address}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
