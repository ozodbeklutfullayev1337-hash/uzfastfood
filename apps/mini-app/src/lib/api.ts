import { soundFX } from './sound';
const API_URL = import.meta.env.VITE_API_URL || 'https://uzfastfood.onrender.com/api';

export interface TelegramLocationData {
  latitude: number;
  longitude: number;
  horizontal_accuracy?: number;
}

export interface TelegramLocationManager {
  isInited?: boolean;
  isLocationAvailable?: boolean;
  isAccessRequested?: boolean;
  isAccessGranted?: boolean;
  init: (callback?: () => void) => void;
  getLocation: (callback: (data: TelegramLocationData | null) => void) => void;
  openSettings?: () => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData: string;
        initDataUnsafe?: {
          user?: {
            id: number;
            first_name: string;
            last_name?: string;
            username?: string;
          };
        };
        ready: () => void;
        expand: () => void;
        setHeaderColor?: (color: string) => void;
        setBackgroundColor?: (color: string) => void;
        LocationManager?: TelegramLocationManager;
        HapticFeedback?: {
          impactOccurred: (style: 'light' | 'medium' | 'heavy') => void;
          notificationOccurred: (type: 'success' | 'warning' | 'error') => void;
        };
      };
    };
  }
}

export function getTelegramHeaders(): Record<string, string> {
  const tg = window.Telegram?.WebApp;
  if (tg?.initData) {
    return { 'x-telegram-init-data': tg.initData };
  }
  return {
    'x-dev-telegram-id': '777000111',
    'x-dev-first-name': 'Ozodbek',
  };
}

export function haptic(style: 'light' | 'medium' | 'heavy' = 'light') {
  window.Telegram?.WebApp?.HapticFeedback?.impactOccurred(style);
  if (style === 'light') soundFX.playClick();
  else if (style === 'medium') soundFX.playAdd();
  else if (style === 'heavy') soundFX.playSuccess();
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...getTelegramHeaders(),
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Server xatoligi');
  }
  return data as T;
}

export function formatUZS(amount: number): string {
  return `${Math.round(amount).toLocaleString('ru-RU')} so’m`;
}
