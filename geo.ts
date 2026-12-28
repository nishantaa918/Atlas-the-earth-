// Geographic helpers (pure functions; unit-tested).

export const EARTH_RADIUS_KM = 6371.0088;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function bearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
  const x =
    Math.cos(rad(lat1)) * Math.sin(rad(lat2)) -
    Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export function compass(bearing: number): string {
  return COMPASS[Math.round((((bearing % 360) + 360) % 360) / 22.5) % 16];
}

export function fmtLat(lat: number): string {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? "N" : "S"}`;
}
export function fmtLon(lon: number): string {
  return `${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? "E" : "W"}`;
}
export function fmtCoords(lat: number, lon: number): string {
  return `${fmtLat(lat)}, ${fmtLon(lon)}`;
}

/**
 * Parses coordinate strings such as "26.14, 91.73", "26.14N 91.73E",
 * "-33.86 151.21" or "26°8'N 91°44'E". Returns null when not coordinates.
 */
export function parseCoordinates(input: string): { lat: number; lon: number } | null {
  const s = input.trim();
  if (!s) return null;
  const dms =
    /^(\d{1,2})[°\s]+(\d{1,2})['′\s]+(?:(\d{1,2}(?:\.\d+)?)["″\s]*)?([NS])[\s,;]+(\d{1,3})[°\s]+(\d{1,2})['′\s]+(?:(\d{1,2}(?:\.\d+)?)["″\s]*)?([EW])$/i.exec(
      s,
    );
  if (dms) {
    const lat = (+dms[1] + +dms[2] / 60 + (dms[3] ? +dms[3] : 0) / 3600) * (dms[4].toUpperCase() === "S" ? -1 : 1);
    const lon = (+dms[5] + +dms[6] / 60 + (dms[7] ? +dms[7] : 0) / 3600) * (dms[8].toUpperCase() === "W" ? -1 : 1);
    return valid(lat, lon);
  }
  const dec =
    /^([+-]?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?[\s,;]+([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?$/i.exec(s);
  if (dec) {
    let lat = parseFloat(dec[1]);
    let lon = parseFloat(dec[3]);
    if (dec[2] && dec[2].toUpperCase() === "S") lat = -Math.abs(lat);
    if (dec[4] && dec[4].toUpperCase() === "W") lon = -Math.abs(lon);
    return valid(lat, lon);
  }
  return null;
}

function valid(lat: number, lon: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

type Ring = number[][];
function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export interface PolyGeometry {
  type: string;
  coordinates: unknown;
}

export function pointInGeometry(lat: number, lon: number, g: PolyGeometry): boolean {
  const polys: Ring[][] =
    g.type === "Polygon" ? [g.coordinates as Ring[]] : g.type === "MultiPolygon" ? (g.coordinates as Ring[][]) : [];
  for (const poly of polys) {
    if (!inRing(lon, lat, poly[0])) continue;
    let hole = false;
    for (let k = 1; k < poly.length; k++) if (inRing(lon, lat, poly[k])) hole = true;
    if (!hole) return true;
  }
  return false;
}

export interface BBox {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

/** Bounding box of the largest polygon (by bbox area) – a robust "centre" for multi-part countries. */
export function mainBBox(g: PolyGeometry): BBox {
  const polys: Ring[][] =
    g.type === "Polygon" ? [g.coordinates as Ring[]] : g.type === "MultiPolygon" ? (g.coordinates as Ring[][]) : [];
  let best: BBox | null = null;
  let bestArea = -1;
  for (const poly of polys) {
    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    for (const [lon, lat] of poly[0]) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
    }
    const area = (maxLat - minLat) * (maxLon - minLon);
    if (area > bestArea) {
      bestArea = area;
      best = { minLat, maxLat, minLon, maxLon };
    }
  }
  return best ?? { minLat: 0, maxLat: 0, minLon: 0, maxLon: 0 };
}

/** Choose a globe camera altitude (in globe radii) to frame a bbox. */
export function altitudeForBBox(b: BBox): number {
  const span = Math.max(b.maxLat - b.minLat, (b.maxLon - b.minLon) * Math.cos(rad((b.minLat + b.maxLat) / 2)));
  return Math.min(2.2, Math.max(0.25, span / 45));
}
