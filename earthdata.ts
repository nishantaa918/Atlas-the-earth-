// Earth-science data providers: USGS earthquakes, NOAA GML CO2, NASA GISS GISTEMP, NASA GIBS capabilities, NASA FIRMS.
import { cached, getJson, getText, meta, HttpError } from "../http";
import type { Meta } from "@/lib/types";
import { GIBS_LAYERS } from "@/data/gibs";

export interface Quake {
  id: string;
  mag: number | null;
  place: string;
  time: number;
  depthKm: number;
  lat: number;
  lon: number;
  url: string;
  tsunami: boolean;
}

export async function quakes(feed: "significant_month" | "4.5_week" | "4.5_day"): Promise<Quake[]> {
  return cached(`usgs:${feed}`, 5 * 60e3, async () => {
    const r = await getJson<{
      features: { id: string; properties: { mag: number | null; place: string; time: number; url: string; tsunami: number }; geometry: { coordinates: number[] } }[];
    }>(`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${feed}.geojson`, { timeoutMs: 15000, retries: 1 });
    return r.features.map((f) => ({
      id: f.id, mag: f.properties.mag, place: f.properties.place, time: f.properties.time,
      depthKm: f.geometry.coordinates[2], lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0],
      url: f.properties.url, tsunami: f.properties.tsunami === 1,
    }));
  });
}

export const usgsMeta = (): Meta =>
  meta({
    provider: "USGS Earthquake Hazards Program",
    dataset: "Real-time earthquake feeds (GeoJSON)",
    kind: "live",
    url: "https://earthquake.usgs.gov/earthquakes/feed/",
    license: "Public domain (USGS)",
    units: "magnitude (various scales), km depth",
    limitations: "Automatic and reviewed solutions; magnitudes and locations can be revised.",
  });

/** FDSN event service: earthquakes in an arbitrary time window (historical queries). */
export async function quakesInRange(start: string, end: string, minMag = 4.5, limit = 200): Promise<Quake[]> {
  return cached(`usgs:fdsn:${start}:${end}:${minMag}:${limit}`, 10 * 60e3, async () => {
    const r = await getJson<{
      features: { id: string; properties: { mag: number | null; place: string; time: number; url: string; tsunami: number }; geometry: { coordinates: number[] } }[];
    }>(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${start}&endtime=${end}&minmagnitude=${minMag}&limit=${limit}&orderby=time`, { timeoutMs: 20000, retries: 1 });
    return r.features.map((f) => ({
      id: f.id, mag: f.properties.mag, place: f.properties.place, time: f.properties.time,
      depthKm: f.geometry.coordinates[2], lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0],
      url: f.properties.url, tsunami: f.properties.tsunami === 1,
    }));
  });
}

export const usgsFdsnMeta = (): Meta =>
  meta({
    provider: "USGS FDSN Event Service",
    dataset: "Earthquake event query (time window, minimum magnitude)",
    kind: "historical",
    url: "https://earthquake.usgs.gov/fdsnws/event/1/",
    license: "Public domain (USGS)",
    units: "magnitude, km depth",
    limitations: "Catalogue completeness varies with magnitude and era; older events may be revised or removed.",
  });

export interface Co2Point { t: number; ppm: number; trend: number | null }

export async function co2Monthly(): Promise<Co2Point[]> {
  return cached("noaa-co2", 12 * 3600e3, async () => {
    const txt = await getText("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv", { timeoutMs: 20000, retries: 1 });
    const out: Co2Point[] = [];
    for (const line of txt.split("\n")) {
      if (!line || line.startsWith("#") || line.startsWith("year")) continue;
      const c = line.split(",");
      const t = parseFloat(c[2]);
      const ppm = parseFloat(c[3]);
      const trend = parseFloat(c[4]);
      if (Number.isFinite(t) && Number.isFinite(ppm) && ppm > 0) out.push({ t, ppm, trend: trend > 0 ? trend : null });
    }
    if (!out.length) throw new HttpError("Could not parse NOAA CO2 file", 502);
    return out;
  });
}

export const co2Meta = (last?: string): Meta =>
  meta({
    provider: "NOAA Global Monitoring Laboratory",
    dataset: "Mauna Loa atmospheric CO₂, monthly mean",
    kind: "historical",
    url: "https://gml.noaa.gov/ccgg/trends/",
    license: "NOAA GML data use policy (free to use with citation)",
    observedAt: last,
    units: "ppm (dry-air mole fraction)",
    coverage: "Single station (Mauna Loa, Hawaiʻi) – representative of well-mixed global background",
    limitations: "One station, not a global average (NOAA also publishes a global marine-surface mean).",
  });

export interface GissPoint { year: number; anomaly: number }

export async function gistemp(): Promise<GissPoint[]> {
  return cached("gistemp", 24 * 3600e3, async () => {
    const txt = await getText("https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv", { timeoutMs: 20000, retries: 1 });
    const out: GissPoint[] = [];
    for (const line of txt.split("\n")) {
      const c = line.split(",");
      if (!/^\d{4}$/.test(c[0])) continue;
      const v = parseFloat(c[13]);
      if (Number.isFinite(v)) out.push({ year: +c[0], anomaly: v });
    }
    if (!out.length) throw new HttpError("Could not parse GISTEMP file", 502);
    return out;
  });
}

export const gistempMeta = (last?: string): Meta =>
  meta({
    provider: "NASA Goddard Institute for Space Studies",
    dataset: "GISTEMP v4 – global land-ocean temperature index (annual J–D)",
    kind: "historical",
    url: "https://data.giss.nasa.gov/gistemp/",
    license: "Public domain (NASA) – cite GISTEMP Team",
    observedAt: last,
    units: "°C anomaly relative to 1951–1980 mean",
    coverage: "Global",
    limitations: "Anomalies, not absolute temperatures. Current-year value is incomplete until the year ends.",
  });

export interface GibsRange { start: string; end: string; period: string }

export async function gibsCapabilities(): Promise<Record<string, GibsRange | null>> {
  return cached("gibs-caps", 6 * 3600e3, async () => {
    const xml = await getText("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/wmts.cgi?SERVICE=WMTS&request=GetCapabilities", { timeoutMs: 45000, retries: 1 });
    const out: Record<string, GibsRange | null> = {};
    const wanted = new Set(GIBS_LAYERS.map((l) => l.id));
    const chunks = xml.split("<Layer>");
    for (const ch of chunks) {
      const m = /<ows:Identifier>([^<]+)<\/ows:Identifier>/.exec(ch);
      if (!m || !wanted.has(m[1])) continue;
      const dim = /<Dimension>([\s\S]*?)<\/Dimension>/.exec(ch);
      if (!dim) {
        out[m[1]] = { start: "", end: "", period: "" };
        continue;
      }
      const vals = [...dim[1].matchAll(/<Value>([^<]+)<\/Value>/g)].map((v) => v[1].split("/"));
      if (!vals.length) continue;
      const starts = vals.map((v) => v[0]).sort();
      const ends = vals.map((v) => v[1] ?? v[0]).sort();
      out[m[1]] = { start: starts[0], end: ends[ends.length - 1], period: vals[vals.length - 1][2] ?? "P1D" };
    }
    for (const l of GIBS_LAYERS) if (!(l.id in out)) out[l.id] = null;
    return out;
  });
}

export const gibsMeta = (): Meta =>
  meta({
    provider: "NASA GIBS (Global Imagery Browse Services) – Worldview imagery",
    dataset: "GIBS WMTS (EPSG:3857) and WMS",
    kind: "historical",
    url: "https://nasa-gibs.github.io/gibs-api-docs/",
    license: "NASA EOSDIS data are free and open; attribute NASA EOSDIS GIBS / Worldview and the instrument team",
    limitations: "Imagery is browse-quality (lossy JPEG/PNG), daily layers have gaps (swath edges, clouds, polar night). Date ranges come live from the GIBS capabilities document.",
  });

export interface FirmsPoint { lat: number; lon: number; brightness: number | null; frp: number | null; date: string; time: string; confidence: string }

export function firmsConfigured() {
  return !!process.env.FIRMS_MAP_KEY;
}

export async function firms(west: number, south: number, east: number, north: number, days = 1): Promise<FirmsPoint[]> {
  const key = process.env.FIRMS_MAP_KEY;
  if (!key) throw new HttpError("NASA FIRMS is not configured on this server (set FIRMS_MAP_KEY – free at https://firms.modaps.eosdis.nasa.gov/api/map_key/).", 503);
  return cached(`firms:${west},${south},${east},${north}:${days}`, 15 * 60e3, async () => {
    const txt = await getText(
      `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_SNPP_NRT/${west},${south},${east},${north}/${days}`,
      { timeoutMs: 30000 },
    );
    const lines = txt.trim().split("\n");
    if (lines.length < 2) return [];
    const h = lines[0].split(",");
    const ix = (n: string) => h.indexOf(n);
    return lines.slice(1, 2001).map((l) => {
      const c = l.split(",");
      const b = parseFloat(c[ix("bright_ti4")]);
      const f = parseFloat(c[ix("frp")]);
      return {
        lat: parseFloat(c[ix("latitude")]), lon: parseFloat(c[ix("longitude")]),
        brightness: Number.isFinite(b) ? b : null, frp: Number.isFinite(f) ? f : null,
        date: c[ix("acq_date")], time: c[ix("acq_time")], confidence: c[ix("confidence")],
      };
    });
  });
}

export const firmsMeta = (): Meta =>
  meta({
    provider: "NASA FIRMS (LANCE)",
    dataset: "VIIRS S-NPP 375 m active fire detections (NRT)",
    kind: "live",
    url: "https://firms.modaps.eosdis.nasa.gov/",
    license: "NASA open data; requires a free MAP_KEY",
    limitations: "Thermal anomalies include non-wildfire heat sources (flares, industry); confidence flags apply.",
  });
