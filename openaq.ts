// OpenAQ v3 – global air-quality measurements from ground stations.
// Requires a free API key (X-API-Key header) from https://openaq.org. Key stays server-side.
import { cached, getJson, meta, HttpError } from "../http";
import type { Meta } from "@/lib/types";

const BASE = "https://api.openaq.org/v3";

export function openaqConfigured() {
  return !!process.env.OPENAQ_API_KEY;
}

function headers() {
  const k = process.env.OPENAQ_API_KEY;
  if (!k) throw new HttpError("OpenAQ ground-station data is not configured on this server. Set OPENAQ_API_KEY (free at https://openaq.org).", 503);
  return { "X-API-Key": k };
}

export interface AqStation {
  id: number;
  name: string;
  locality?: string;
  country?: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  isMobile: boolean;
  sensors: { id: number; parameter: string; displayName: string }[];
}

export async function locationsNear(lat: number, lon: number, radiusM = 25000, limit = 10): Promise<AqStation[]> {
  const h = headers();
  return cached(`openaq:loc:${lat.toFixed(2)},${lon.toFixed(2)}:${radiusM}`, 30 * 60e3, async () => {
    const r = await getJson<{ results: Record<string, unknown>[] }>(
      `${BASE}/locations?latitude=${lat}&longitude=${lon}&radius=${radiusM}&limit=${limit}&order_by=distance`,
      { headers: h, timeoutMs: 20000 },
    );
    return r.results.map((l) => ({
      id: l.id as number,
      name: String(l.name ?? "Station"),
      locality: l.locality as string | undefined,
      country: l.country as string | undefined,
      latitude: l.latitude as number,
      longitude: l.longitude as number,
      distanceKm: ((l.distance as number | undefined) ?? 0) / 1000,
      isMobile: !!l.isMobile,
      sensors: ((l.sensors as Record<string, unknown>[]) ?? []).map((s) => ({
        id: s.id as number,
        parameter: String(s.parameter ?? ""),
        displayName: String(s.displayName ?? s.parameter ?? ""),
      })),
    }));
  });
}

export interface AqReading {
  parameter: string;
  value: number;
  unit: string;
  datetimeUtc: string;
  sensorId: number;
}

export async function latestReadings(locationId: number): Promise<AqReading[]> {
  const h = headers();
  return cached(`openaq:latest:${locationId}`, 15 * 60e3, async () => {
    const r = await getJson<{ results: Record<string, unknown>[] }>(`${BASE}/locations/${locationId}/latest`, { headers: h, timeoutMs: 20000 });
    const out: AqReading[] = [];
    for (const res of r.results ?? []) {
      for (const m of (res.measurements as Record<string, unknown>[]) ?? []) {
        const dt = (m.datetime as Record<string, unknown> | undefined)?.utc as string | undefined;
        const value = m.value as number | undefined;
        if (typeof value !== "number" || !dt) continue;
        out.push({
          parameter: String(m.parameter ?? ""),
          value,
          unit: String(m.unit ?? ""),
          datetimeUtc: dt,
          sensorId: m.sensorsId as number,
        });
      }
    }
    return out;
  });
}

export const openaqMeta = (): Meta =>
  meta({
    provider: "OpenAQ",
    dataset: "Ground air-quality monitoring stations (v3)",
    kind: "live",
    url: "https://openaq.org/",
    license: "Data from national/NGO networks via OpenAQ – see each station's source",
    units: "µg/m³ (PM2.5, PM10, O₃, NO₂, SO₂, CO), ppb for some gases",
    coverage: "Global where monitoring networks exist; sparse in many regions",
    limitations: "Requires a free OpenAQ API key. Station values are point measurements and can differ sharply from modelled grid averages (e.g. CAMS).",
  });
