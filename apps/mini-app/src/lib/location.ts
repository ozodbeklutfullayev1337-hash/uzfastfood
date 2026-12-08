export interface GeoCoords {
  lat: number;
  lng: number;
}

export interface SavedAddress {
  id: string;
  label: string;
  streetAddress: string;
  details?: string;
  coords: GeoCoords | null;
  updatedAt: number;
}

export interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  footway?: string;
  residential?: string;
  path?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  city_district?: string;
  borough?: string;
  village?: string;
  town?: string;
  city?: string;
  state?: string;
  postcode?: string;
  country?: string;
  amenity?: string;
  building?: string;
}

export interface NominatimResult {
  place_id?: number;
  display_name?: string;
  lat: string;
  lon: string;
  address?: NominatimAddress;
}

const SAVED_ADDRESSES_KEY = 'tff_saved_addresses_v1';
const ACTIVE_ADDRESS_KEY = 'tff_active_address_v1';

export function formatStreetAddress(addr?: NominatimAddress, fallbackDisplayName?: string): string {
  if (!addr) {
    if (!fallbackDisplayName) return 'Toshkent shahri';
    // Strip postal code and country if using display_name fallback
    const parts = fallbackDisplayName
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !/^\d{5,6}$/.test(s) && !/o['ʻ’]?zbekiston|uzbekistan/i.test(s));
    return parts.slice(0, 2).join(', ') || 'Toshkent shahri';
  }

  const street =
    addr.road ||
    addr.pedestrian ||
    addr.residential ||
    addr.footway ||
    addr.path ||
    addr.amenity ||
    addr.building;

  const house = addr.house_number;

  if (street) {
    return house ? `${street}, ${house}` : street;
  }

  const area = addr.neighbourhood || addr.quarter || addr.suburb || addr.city_district || addr.borough || addr.village;
  const city = addr.city || addr.town || addr.state;

  if (area && city && !area.toLowerCase().includes(city.toLowerCase())) {
    return `${area}, ${city}`;
  }
  if (area) return area;
  if (city) return city;

  if (fallbackDisplayName) {
    const parts = fallbackDisplayName
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !/^\d{5,6}$/.test(s) && !/o['ʻ’]?zbekiston|uzbekistan/i.test(s));
    return parts.slice(0, 2).join(', ') || 'Toshkent shahri';
  }

  return 'Toshkent shahri';
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&accept-language=uz&addressdetails=1`;

    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) throw new Error('Reverse geocode failed');
    const data = (await res.json()) as NominatimResult;
    return formatStreetAddress(data.address, data.display_name);
  } catch {
    return `Toshkent sh. (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  }
}

export async function searchStreets(query: string): Promise<Array<{ id: string; streetAddress: string; subtitle: string; coords: GeoCoords }>> {
  const clean = query.trim();
  if (clean.length < 2) return [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
      clean
    )}&countrycodes=uz&accept-language=uz&addressdetails=1&limit=6`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) return [];
    const list = (await res.json()) as NominatimResult[];
    return list.map((item, idx) => {
      const streetAddress = formatStreetAddress(item.address, item.display_name);
      const areaParts = [
        item.address?.neighbourhood || item.address?.suburb || item.address?.city_district,
        item.address?.city || item.address?.town || item.address?.state,
      ].filter(Boolean);
      return {
        id: String(item.place_id ?? idx),
        streetAddress,
        subtitle: areaParts.join(', ') || 'Oʻzbekiston',
        coords: { lat: Number(item.lat), lng: Number(item.lon) },
      };
    });
  } catch {
    return [];
  }
}

function getBrowserHighAccuracyCoords(): Promise<GeoCoords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      (err) => {
        reject(err);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  });
}

function getTelegramLocationCoords(): Promise<GeoCoords | null> {
  return new Promise((resolve) => {
    const lm = window.Telegram?.WebApp?.LocationManager;
    if (!lm || typeof lm.init !== 'function' || typeof lm.getLocation !== 'function') {
      resolve(null);
      return;
    }

    let settled = false;
    const finish = (val: GeoCoords | null) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    const timeoutId = setTimeout(() => finish(null), 5000);

    const requestFromManager = () => {
      if (lm.isLocationAvailable === false) {
        clearTimeout(timeoutId);
        finish(null);
        return;
      }
      try {
        lm.getLocation((loc) => {
          clearTimeout(timeoutId);
          if (loc && typeof loc.latitude === 'number' && typeof loc.longitude === 'number') {
            finish({ lat: loc.latitude, lng: loc.longitude });
          } else {
            finish(null);
          }
        });
      } catch {
        clearTimeout(timeoutId);
        finish(null);
      }
    };

    if (lm.isInited) {
      requestFromManager();
    } else {
      try {
        lm.init(() => requestFromManager());
      } catch {
        clearTimeout(timeoutId);
        finish(null);
      }
    }
  });
}

export async function detectExactLocation(): Promise<{ coords: GeoCoords; streetAddress: string }> {
  let resolvedCoords = await getTelegramLocationCoords();
  if (!resolvedCoords) {
    resolvedCoords = await getBrowserHighAccuracyCoords();
  }
  const streetAddress = await reverseGeocode(resolvedCoords.lat, resolvedCoords.lng);
  return { coords: resolvedCoords, streetAddress };
}

export function loadSavedAddresses(): SavedAddress[] {
  try {
    const raw = localStorage.getItem(SAVED_ADDRESSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedAddress(entry: Omit<SavedAddress, 'id' | 'updatedAt'>): SavedAddress[] {
  const current = loadSavedAddresses();
  const normalized = entry.streetAddress.trim().toLowerCase();
  const filtered = current.filter((a) => a.streetAddress.trim().toLowerCase() !== normalized);
  const next: SavedAddress[] = [
    {
      ...entry,
      id: `addr_${Date.now()}`,
      updatedAt: Date.now(),
    },
    ...filtered,
  ].slice(0, 6);
  try {
    localStorage.setItem(SAVED_ADDRESSES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function removeSavedAddress(id: string): SavedAddress[] {
  const next = loadSavedAddresses().filter((a) => a.id !== id);
  try {
    localStorage.setItem(SAVED_ADDRESSES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadActiveAddress(): { streetAddress: string; details: string; coords: GeoCoords | null } | null {
  try {
    const raw = localStorage.getItem(ACTIVE_ADDRESS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function persistActiveAddress(data: { streetAddress: string; details: string; coords: GeoCoords | null }) {
  try {
    localStorage.setItem(ACTIVE_ADDRESS_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}
