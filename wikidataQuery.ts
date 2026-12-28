// Wikidata Query Service (SPARQL) – free, no key. Used for notable places near a coordinate.
import { cached, getText, meta } from "../http";
import type { Meta } from "@/lib/types";

export interface WdqsPlace {
  qid: string;
  label: string;
  distanceKm: number;
  url: string;
}

const QUERY = `SELECT ?item ?itemLabel ?dist WHERE {
  SERVICE wikibase:around {
    ?item wdt:P625 ?loc .
    bd:serviceParam wikibase:center "Point(%LON% %LAT%)"^^geo:wktLiteral .
    bd:serviceParam wikibase:radius "50" .
    bd:serviceParam wikibase:distance ?dist .
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} ORDER BY ?dist LIMIT 40`;

export async function nearbyPlaces(lat: number, lon: number): Promise<WdqsPlace[]> {
  const key = `wdqs:${lat.toFixed(2)},${lon.toFixed(2)}`;
  return cached(key, 24 * 3600e3, async () => {
    const q = QUERY.replace("%LAT%", lat.toFixed(4)).replace("%LON%", lon.toFixed(4));
    const txt = await getText(`https://query.wikidata.org/sparql?query=${encodeURIComponent(q)}&format=json`, {
      headers: { Accept: "application/sparql-results+json" },
      timeoutMs: 30000,
      retries: 1,
    });
    let json: { results?: { bindings?: Record<string, { value: string }>[] } };
    try {
      json = JSON.parse(txt) as typeof json;
    } catch {
      throw new Error("Wikidata Query Service returned an unexpected response");
    }
    const out: WdqsPlace[] = [];
    for (const b of json.results?.bindings ?? []) {
      const item = b.item?.value ?? "";
      const label = b.itemLabel?.value ?? "";
      const dist = parseFloat(b.dist?.value ?? "NaN");
      if (!item || !label || !Number.isFinite(dist)) continue;
      out.push({ qid: item.split("/").pop() ?? item, label, distanceKm: dist, url: item });
    }
    return out;
  });
}

export const wdqsMeta = (): Meta =>
  meta({
    provider: "Wikidata Query Service",
    dataset: "Wikidata items with coordinates within 50 km (SPARQL wikibase:around)",
    kind: "reference",
    url: "https://query.wikidata.org/",
    license: "CC0 1.0",
    units: "km (great-circle distance)",
    coverage: "Global, but Wikidata coverage is uneven – absence does not mean a place is unimportant",
    limitations: "Crowd-sourced; includes schools, hotels and other small items. Distances are to the item's coordinate point.",
  });
