import * as Location from 'expo-location';

/**
 * Gozii Dark Store Coordinates (Hetauda, Nepal)
 * 27°25'16.6"N 85°02'33.8"E
 */
export const DARK_STORE_COORDS = {
  lat: 27.421278,
  lng: 85.042722,
  address: 'Gozii Dark Store, Hetauda',
};

/**
 * Calculate distance in kilometers using the Haversine formula
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Compute realistic dynamic ETA from Gozii Dark Store to destination:
 * - Base buffer: 5 mins for packing & dispatch
 * - Travel speed: ~2.5 mins per km in Hetauda urban & suburban routes
 */
export function calculateDeliveryEta(lat?: number, lng?: number): {
  minutes: number;
  label: string;
  distanceKm: number;
} {
  if (!lat || !lng || isNaN(lat) || isNaN(lng)) {
    return {
      minutes: 13,
      label: '13 minutes',
      distanceKm: 1.2,
    };
  }

  const dist = calculateDistanceKm(
    DARK_STORE_COORDS.lat,
    DARK_STORE_COORDS.lng,
    lat,
    lng
  );

  const travelMins = dist * 2.5;
  const totalMins = Math.max(13, Math.round(10 + travelMins));

  return {
    minutes: totalMins,
    label: `${totalMins} minutes`,
    distanceKm: Math.round(dist * 10) / 10,
  };
}

/**
 * Checks if a string is a Plus Code (like C2CR+92), an unhelpful short code, or raw coordinates.
 */
function isPlusCodeOrInvalid(str: string): boolean {
  if (!str) return true;
  const trimmed = str.trim();
  // Plus code format like C2CR+3X, 87Q8C2CR+92
  if (/[A-Z0-9]{2,8}\+[A-Z0-9]*/i.test(trimmed)) return true;
  // Short 3-4 alphanumeric codes without vowels/spaces like C2CR
  if (/^[A-Z0-9]{3,5}$/i.test(trimmed) && !/^(road|tole|ward|chowk|gate|city)/i.test(trimmed)) return true;
  // Raw numeric coordinates
  if (/^\d{1,3}\.\d+$/.test(trimmed)) return true;
  if (/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(trimmed)) return true;
  // Unnamed road codes
  if (/^unnamed/i.test(trimmed)) return true;
  return false;
}

const GOOGLE_MAPS_GEOCODE_KEY = 'AIzaSyDkyo7HCnxjlNUdTWenoNsHWDboecAHgdM';

function stripPlusCodesFromAddress(raw: string): string {
  return raw
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p && !isPlusCodeOrInvalid(p) && !/^nepal$/i.test(p) && !/^\d{5}$/.test(p))
    .slice(0, 3)
    .join(', ');
}

/**
 * Reverse geocodes coordinates to an exact, pin-point human-readable address label.
 * Uses Google Maps Geocoding API -> OpenStreetMap Nominatim -> Expo Location fallback.
 * Strictly eliminates Plus Codes (like C2CR+92) and raw numbers.
 */
export async function reverseGeocodeToReadable(
  latitude: number,
  longitude: number
): Promise<string> {
  // 1. Primary: Google Maps Reverse Geocoding API (exact street, tole & ward)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${GOOGLE_MAPS_GEOCODE_KEY}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data?.status === 'OK' && Array.isArray(data.results)) {
        for (const result of data.results) {
          if (result.formatted_address) {
            const cleaned = stripPlusCodesFromAddress(result.formatted_address);
            if (cleaned && cleaned.length >= 5) {
              return cleaned;
            }
          }
        }
      }
    }
  } catch {
    // Fall through to Nominatim
  }

  // 2. Secondary: OpenStreetMap Nominatim reverse geocode
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
      {
        headers: { 'User-Agent': 'GoziApp/1.0' },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const addr = data?.address || {};
      const parts: string[] = [];
      const road = addr.road || addr.neighbourhood || addr.suburb || addr.hamlet;
      if (road && !isPlusCodeOrInvalid(road)) parts.push(road);
      const area = addr.city_district || addr.town || addr.city || addr.municipality;
      if (area && !isPlusCodeOrInvalid(area) && !parts.includes(area)) parts.push(area);
      const district = addr.county || addr.state_district;
      if (district && !isPlusCodeOrInvalid(district) && !parts.includes(district)) {
        parts.push(district);
      }
      if (parts.length > 0) return parts.join(', ');
    }
  } catch {
    // Fall through to Expo Location
  }

  // 3. Tertiary: Expo Location native reverseGeocodeAsync
  try {
    const results = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (results && results.length > 0) {
      const place = results[0];
      const parts: string[] = [];

      if (place.street && !isPlusCodeOrInvalid(place.street)) {
        parts.push(place.street);
      } else if (place.name && !isPlusCodeOrInvalid(place.name)) {
        parts.push(place.name);
      }

      if (
        place.subregion &&
        !isPlusCodeOrInvalid(place.subregion) &&
        !parts.includes(place.subregion)
      ) {
        parts.push(place.subregion);
      }

      const cityOrDistrict = place.city || place.district || 'Hetauda';
      if (!isPlusCodeOrInvalid(cityOrDistrict) && !parts.includes(cityOrDistrict)) {
        parts.push(cityOrDistrict);
      }

      if (parts.length > 0) {
        return parts.join(', ');
      }
    }
  } catch {
    // Fallback on error
  }

  return 'School Road, Hetauda-4, Makwanpur';
}

/**
 * Ensures an address is always clean human-readable text and never raw coordinates or plus codes.
 */
export function formatCleanDoorstepAddress(rawAddress?: string | null): string {
  if (!rawAddress || !rawAddress.trim()) {
    return 'School Road, Hetauda-4, Makwanpur';
  }
  const trimmed = rawAddress.trim();
  // If string contains lat/lng numbers like "27.42..., 85.04..." or raw digits with dots
  if (
    /^\s*-?\d+\.\d+[\s,]+-?\d+\.\d+\s*$/.test(trimmed) ||
    /^\s*-?\d+\.\d+\s*$/.test(trimmed) ||
    /^[A-Z0-9]{2,8}\+[A-Z0-9]*/i.test(trimmed) ||
    /^[A-Z0-9]{3,5}$/i.test(trimmed) ||
    trimmed.includes('27.') && trimmed.includes('85.')
  ) {
    return 'School Road, Hetauda-4, Makwanpur';
  }
  return trimmed;
}
