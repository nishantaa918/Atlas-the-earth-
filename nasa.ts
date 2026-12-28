// NASA Open APIs (api.nasa.gov) + JPL SSD + NASA Image & Video Library + EONET.
// Key: NASA_API_KEY (free at https://api.nasa.gov). Falls back to the rate-limited public DEMO_KEY.
import { cached, getJson, meta } from "../http";
import type { Meta } from "@/lib/types";

const KEY = () => process.env.NASA_API_KEY || "DEMO_KEY";
export const keyMode = () => (process.env.NASA_API_KEY ? "configured key" : "DEMO_KEY (shared, heavily rate-limited)");

export interface Apod {
  date: string;
  title: string;
  explanation: string;
  mediaType: string;
  url: string;
  hdurl?: string;
  thumbnailUrl?: string;
  copyright?: string;
}

export async function apod(date?: string): Promise<Apod> {
  const d = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
  return cached(`apod:${d ?? "today"}`, 30 * 60e3, async () => {
    const r = await getJson<{
      date: string; title: string; explanation: string; media_type: string; url: string; hdurl?: string; thumbnail_url?: string; copyright?: string;
    }>(`https://api.nasa.gov/planetary/apod?api_key=${KEY()}&thumbs=true${d ? `&date=${d}` : ""}`, { timeoutMs: 12000, retries: 1 });
    return {
      date: r.date, title: r.title, explanation: r.explanation, mediaType: r.media_type, url: r.url,
      hdurl: r.hdurl, thumbnailUrl: r.thumbnail_url, copyright: r.copyright?.trim(),
    };
  });
}

export const apodMeta = (observedAt?: string): Meta =>
  meta({
    provider: "NASA APOD",
    dataset: "Astronomy Picture of the Day",
    kind: "educational",
    url: "https://apod.nasa.gov/apod/astropix.html",
    license: "NASA content is generally public domain; some APOD images are copyrighted by their authors (credited when present).",
    observedAt,
    publishedAt: observedAt,
    limitations: `Requests use ${keyMode()}.`,
  });

export interface NeoItem {
  id: string;
  name: string;
  date: string;
  hazardous: boolean;
  diameterMinM: number;
  diameterMaxM: number;
  missKm: number;
  missLunar: number;
  velocityKms: number;
  magnitudeH: number;
  url: string;
}

export async function neoFeed(start: string, end: string): Promise<NeoItem[]> {
  return cached(`neo:${start}:${end}`, 3600e3, async () => {
    const r = await getJson<{
      near_earth_objects: Record<string, {
        id: string; name: string; nasa_jpl_url: string; absolute_magnitude_h: number; is_potentially_hazardous_asteroid: boolean;
        estimated_diameter: { meters: { estimated_diameter_min: number; estimated_diameter_max: number } };
        close_approach_data: { close_approach_date: string; relative_velocity: { kilometers_per_second: string }; miss_distance: { kilometers: string; lunar: string } }[];
      }[]>;
    }>(`https://api.nasa.gov/neo/rest/v1/feed?start_date=${start}&end_date=${end}&api_key=${KEY()}`, { timeoutMs: 20000, retries: 1 });
    const out: NeoItem[] = [];
    for (const [date, list] of Object.entries(r.near_earth_objects)) {
      for (const n of list) {
        const ca = n.close_approach_data[0];
        out.push({
          id: n.id, name: n.name.replace(/[()]/g, "").trim(), date, hazardous: n.is_potentially_hazardous_asteroid,
          diameterMinM: n.estimated_diameter.meters.estimated_diameter_min,
          diameterMaxM: n.estimated_diameter.meters.estimated_diameter_max,
          missKm: parseFloat(ca.miss_distance.kilometers), missLunar: parseFloat(ca.miss_distance.lunar),
          velocityKms: parseFloat(ca.relative_velocity.kilometers_per_second), magnitudeH: n.absolute_magnitude_h, url: n.nasa_jpl_url,
        });
      }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date) || a.missKm - b.missKm);
  });
}

export const neoMeta = (): Meta =>
  meta({
    provider: "NASA NeoWs (Center for Near Earth Object Studies)",
    dataset: "Near Earth Object Web Service – feed",
    kind: "reference",
    url: "https://api.nasa.gov/",
    license: "Public domain (NASA)",
    units: "km, lunar distances, km/s, metres (diameter estimates)",
    limitations: `Diameters are estimates derived from absolute magnitude H and an assumed albedo range. Requests use ${keyMode()}.`,
  });

export interface CloseApproach {
  designation: string;
  date: string;
  distAu: number;
  distLunar: number;
  vRelKms: number;
  magnitudeH: number | null;
}

export async function closeApproaches(days = 60, maxAu = 0.05, limit = 25): Promise<CloseApproach[]> {
  return cached(`cad:${days}:${maxAu}:${limit}`, 3600e3, async () => {
    const r = await getJson<{ fields: string[]; data: string[][] }>(
      `https://ssd-api.jpl.nasa.gov/cad.api?dist-max=${maxAu}&date-min=now&date-max=%2B${days}&sort=date&limit=${limit}`,
      { timeoutMs: 15000, retries: 1 },
    );
    const ix = (f: string) => r.fields.indexOf(f);
    return r.data.map((row) => ({
      designation: row[ix("des")],
      date: row[ix("cd")],
      distAu: parseFloat(row[ix("dist")]),
      distLunar: (parseFloat(row[ix("dist")]) * 149597870.7) / 384400,
      vRelKms: parseFloat(row[ix("v_rel")]),
      magnitudeH: row[ix("h")] ? parseFloat(row[ix("h")]) : null,
    }));
  });
}

export const cadMeta = (): Meta =>
  meta({
    provider: "NASA/JPL SBDB Close-Approach Data API",
    dataset: "Upcoming close approaches (≤0.05 AU, next 60 days)",
    kind: "forecast",
    url: "https://ssd-api.jpl.nasa.gov/doc/cad.html",
    license: "Public domain (NASA/JPL)",
    units: "lunar distances (1 LD = 384,400 km), km/s",
    limitations: "Predicted from current orbit solutions; uncertainties grow for poorly observed objects. No API key required.",
  });

export interface NasaImage {
  nasaId: string;
  title: string;
  description: string;
  date: string;
  thumb: string;
  center?: string;
  url: string;
}

export async function imageSearch(q: string, page = 1): Promise<NasaImage[]> {
  return cached(`nasaimg:${q}:${page}`, 6 * 3600e3, async () => {
    const r = await getJson<{
      collection: { items: { data: { nasa_id: string; title: string; description?: string; date_created: string; center?: string }[]; links?: { href: string; rel: string }[] }[] };
    }>(`https://images-api.nasa.gov/search?q=${encodeURIComponent(q)}&media_type=image&page=${page}&page_size=24`, { timeoutMs: 15000 });
    return r.collection.items
      .filter((i) => i.links?.[0] && i.data[0])
      .map((i) => ({
        nasaId: i.data[0].nasa_id,
        title: i.data[0].title,
        description: (i.data[0].description ?? "").slice(0, 400),
        date: i.data[0].date_created,
        thumb: i.links![0].href.replace(/^http:/, "https:"),
        center: i.data[0].center,
        url: `https://images.nasa.gov/details/${encodeURIComponent(i.data[0].nasa_id)}`,
      }));
  });
}

export const imageMeta = (): Meta =>
  meta({
    provider: "NASA Image and Video Library",
    dataset: "images.nasa.gov",
    kind: "educational",
    url: "https://images.nasa.gov",
    license: "NASA media is generally not copyrighted; check each item's credit line (https://www.nasa.gov/nasa-brand-center/images-and-media/).",
    limitations: "Search results are keyword-based; relevance varies.",
  });

export interface EonetEvent {
  id: string;
  title: string;
  category: string;
  categoryId: string;
  date: string;
  lat: number;
  lon: number;
  link: string;
  source?: string;
  closed: boolean;
}

export async function eonet(category?: string, days = 30, limit = 120): Promise<EonetEvent[]> {
  return cached(`eonet:${category ?? "all"}:${days}:${limit}`, 15 * 60e3, async () => {
    const r = await getJson<{
      events: {
        id: string; title: string; closed: string | null; link: string;
        categories: { id: string; title: string }[];
        sources?: { id: string; url: string }[];
        geometry: { date: string; type: string; coordinates: number[] | number[][][] }[];
      }[];
    }>(`https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=${days}&limit=${limit}${category ? `&category=${category}` : ""}`, { timeoutMs: 20000, retries: 1 });
    const out: EonetEvent[] = [];
    for (const e of r.events) {
      const g = e.geometry[e.geometry.length - 1];
      if (!g) continue;
      let lon: number, lat: number;
      if (g.type === "Point") [lon, lat] = g.coordinates as number[];
      else {
        const ring = (g.coordinates as number[][][])[0];
        if (!ring?.length) continue;
        lon = ring.reduce((s, p) => s + p[0], 0) / ring.length;
        lat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      }
      out.push({
        id: e.id, title: e.title, category: e.categories[0]?.title ?? "Event", categoryId: e.categories[0]?.id ?? "",
        date: g.date, lat, lon, link: e.sources?.[0]?.url ?? e.link, source: e.sources?.[0]?.id, closed: !!e.closed,
      });
    }
    return out.sort((a, b) => b.date.localeCompare(a.date));
  });
}

export const eonetMeta = (): Meta =>
  meta({
    provider: "NASA EONET (Earth Observatory Natural Event Tracker)",
    dataset: "Open natural events, last 30 days",
    kind: "live",
    url: "https://eonet.gsfc.nasa.gov",
    license: "Public domain (NASA); each event links to its originating agency",
    coverage: "Global",
    limitations: "Curated event metadata aggregated from partner sources; not an exhaustive record of every event. Positions are indicative (polygons shown at their centroid).",
  });
