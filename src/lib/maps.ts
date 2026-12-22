export interface ParsedCoordinates {
  latitude: number;
  longitude: number;
  resolvedUrl?: string;
}

export const DEFAULT_STORE_SETTING = {
  id: "default",
  storeName: "Warkop Kita",
  address: "Jl. Melawai Raya No. 24, Kebayoran Baru, Jakarta Selatan",
  openingHours: "Setiap Hari, 07:00 – 22:00 WIB",
  phone: "+62 812-3456-7890",
  whatsappNumber: "6281234567890",
  email: "halo@warkopkita.com",
  mapsUrl: "https://www.google.com/maps?q=-6.2442,106.7991",
  latitude: -6.2442,
  longitude: 106.7991,
};

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Mengekstrak koordinat (latitude, longitude) dari berbagai format link Google Maps
 * maupun input koordinat mentah seperti "-6.2442, 106.7991".
 */
export function extractCoordinatesFromText(
  input: string
): ParsedCoordinates | null {
  const raw = input.trim();
  if (!raw) return null;

  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }

  // 1. Pin persis pada Google Maps URL: !3d-6.2442!4d106.7991
  const bangMatch = decoded.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
  if (bangMatch) {
    const lat = Number(bangMatch[1]);
    const lng = Number(bangMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng };
    }
  }

  // 2. Format /@lat,lng,zoom
  const atMatch = decoded.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng };
    }
  }

  // 3. Query params: ?q=lat,lng | ?ll=lat,lng | ?query=lat,lng | destination=lat,lng
  const queryMatch = decoded.match(
    /[?&](?:q|query|ll|destination|center)=(-?\d{1,2}\.\d+)[,\s+]+(-?\d{1,3}\.\d+)/i
  );
  if (queryMatch) {
    const lat = Number(queryMatch[1]);
    const lng = Number(queryMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng };
    }
  }

  // 4. Format /search/lat,+lng atau /place/lat,lng
  const pathMatch = decoded.match(
    /\/(?:search|place)\/(-?\d{1,2}\.\d+)[,\s+]+(-?\d{1,3}\.\d+)/i
  );
  if (pathMatch) {
    const lat = Number(pathMatch[1]);
    const lng = Number(pathMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng };
    }
  }

  // 5. Koordinat langsung: "-6.2442, 106.7991"
  const plainMatch = decoded.match(
    /^\s*(-?\d{1,2}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)\s*$/
  );
  if (plainMatch) {
    const lat = Number(plainMatch[1]);
    const lng = Number(plainMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng };
    }
  }

  return null;
}

export function isAllowedGoogleMapsHost(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return (
      host === "maps.app.goo.gl" ||
      host === "goo.gl" ||
      host === "maps.google.com" ||
      host === "www.google.com" ||
      host === "google.com" ||
      host === "www.google.co.id" ||
      host === "google.co.id"
    );
  } catch {
    return false;
  }
}

export function buildGoogleMapsEmbedUrl(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
  fallbackAddress?: string
): string {
  if (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    isValidLatLng(latitude, longitude)
  ) {
    return `https://maps.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`;
  }
  const query = encodeURIComponent(fallbackAddress || "Jakarta Selatan");
  return `https://maps.google.com/maps?q=${query}&z=15&output=embed`;
}

export function buildGoogleMapsOpenUrl(
  mapsUrl: string | null | undefined,
  latitude: number | null | undefined,
  longitude: number | null | undefined,
  fallbackAddress?: string
): string {
  if (mapsUrl && mapsUrl.trim().startsWith("http")) {
    return mapsUrl.trim();
  }
  if (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    isValidLatLng(latitude, longitude)
  ) {
    return `https://www.google.com/maps?q=${latitude},${longitude}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    fallbackAddress || "Warkop Kita"
  )}`;
}
