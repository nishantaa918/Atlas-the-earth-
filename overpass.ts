// OpenStreetMap via the Overpass API (ODbL). Used for nearby rivers, lakes, peaks and landmarks.
import { cached, getText, meta, HttpError } from "../http";
import type { Meta } from "@/lib/types";
import { haversineKm, bearingDeg, compass } from "@/lib/geo";

export interface NearbyFeature {
  name: string;
  type: "river" | "lake" | "peak" | "volcano" | "landmark";
  distanceKm: number;
  direction: string;
  elevation?: number;
  wikipedia?: string;
  osmUrl: string;
}

interface El {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export async function nearby(lat: number, lon: number): Promise<NearbyFeature[]> {
  const key = `ovp:${lat.toFixed(2)},${lon.toFixed(2)}`;
  return cached(key, 24 * 3600e3, async () => {
    const q = `[out:json][timeout:25];(
      way["waterway"="river"]["name"](around:30000,${lat},${lon});
      relation["waterway"="river"]["name"](around:30000,${lat},${lon});
      nwr["natural"="water"]["name"](around:30000,${lat},${lon});
      nwr["natural"="peak"]["name"](around:60000,${lat},${lon});
      nwr["natural"="volcano"]["name"](around:100000,${lat},${lon});
      nwr["tourism"="attraction"]["wikidata"]["name"](around:15000,${lat},${lon});
      nwr["historic"]["wikidata"]["name"](around:15000,${lat},${lon});
    );out center tags 400;`;
    let txt: string | null = null;
    let err: unknown;
    for (const host of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) {
      try {
        txt = await getText(host, {
          method: "POST",
          body: `data=${encodeURIComponent(q)}`,
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          timeoutMs: 30000,
          retries: 0,
        });
        break;
      } catch (e) {
        err = e;
      }
    }
    if (txt == null) throw err instanceof Error ? err : new HttpError("Overpass unavailable", 502);
    let json: { elements: El[] };
    try {
      json = JSON.parse(txt) as { elements: El[] };
    } catch {
      throw new HttpError("Overpass returned an unexpected response (server busy)", 502);
    }
    const seen = new Set<string>();
    const out: NearbyFeature[] = [];
    for (const e of json.elements) {
      const t = e.tags ?? {};
      const c = e.center ?? (e.lat != null && e.lon != null ? { lat: e.lat, lon: e.lon } : null);
      if (!c || !t.name) continue;
      let type: NearbyFeature["type"];
      if (t.waterway === "river") type = "river";
      else if (t.natural === "water") type = "lake";
      else if (t.natural === "peak") type = "peak";
      else if (t.natural === "volcano") type = "volcano";
      else type = "landmark";
      const k = `${type}:${t.name.toLowerCase()}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const ele = t.ele ? parseFloat(t.ele) : NaN;
      out.push({
        name: t.name,
        type,
        distanceKm: haversineKm(lat, lon, c.lat, c.lon),
        direction: compass(bearingDeg(lat, lon, c.lat, c.lon)),
        elevation: Number.isFinite(ele) ? ele : undefined,
        wikipedia: t.wikipedia,
        osmUrl: `https://www.openstreetmap.org/${e.type}/${e.id}`,
      });
    }
    out.sort((a, b) => a.distanceKm - b.distanceKm);
    const cap: Record<string, number> = { river: 6, lake: 6, peak: 6, volcano: 3, landmark: 10 };
    const count: Record<string, number> = {};
    return out.filter((f) => (count[f.type] = (count[f.type] ?? 0) + 1) <= cap[f.type]);
  });
}

export const overpassMeta = (): Meta =>
  meta({
    provider: "OpenStreetMap (Overpass API)",
    dataset: "OSM named rivers, water bodies, peaks, volcanoes and Wikidata-tagged attractions",
    kind: "reference",
    url: "https://www.openstreetmap.org",
    license: "ODbL 1.0 – © OpenStreetMap contributors",
    units: "km (great-circle distance to the feature's centre point)",
    limitations: "Community-mapped; coverage varies by region. Rivers/lakes are measured to a representative centre point, so the true nearest distance may be smaller.",
  });
