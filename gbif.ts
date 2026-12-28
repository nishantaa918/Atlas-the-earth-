// GBIF Biodiversity API (https://www.gbif.org/developers) – free, no key required.
// Species search, species details and occurrence counts near a location.
import { cached, getJson, meta } from "../http";
import type { Meta } from "@/lib/types";

const GBIF = "https://api.gbif.org/v1";

export interface GbifSpecies {
  key: number;
  nubKey?: number;
  scientificName: string;
  canonicalName?: string;
  rank?: string;
  kingdom?: string;
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  genus?: string;
  species?: string;
  authorship?: string;
  taxonomicStatus?: string;
  numOccurrences?: number;
  gbifUrl: string;
}

export async function searchSpecies(q: string, limit = 8): Promise<GbifSpecies[]> {
  return cached(`gbif:sp:${q.toLowerCase()}:${limit}`, 24 * 3600e3, async () => {
    const r = await getJson<{ results: Record<string, unknown>[] }>(`${GBIF}/species/search?q=${encodeURIComponent(q)}&limit=${limit}`, { timeoutMs: 12000 });
    return r.results.map((s) => ({
      key: s.key as number,
      nubKey: s.nubKey as number | undefined,
      scientificName: String(s.scientificName ?? s.canonicalName ?? q),
      canonicalName: s.canonicalName as string | undefined,
      rank: s.rank as string | undefined,
      kingdom: s.kingdom as string | undefined,
      phylum: s.phylum as string | undefined,
      class: s.class as string | undefined,
      order: s.order as string | undefined,
      family: s.family as string | undefined,
      genus: s.genus as string | undefined,
      species: s.species as string | undefined,
      authorship: s.authorship as string | undefined,
      taxonomicStatus: s.taxonomicStatus as string | undefined,
      numOccurrences: s.numOccurrences as number | undefined,
      gbifUrl: `https://www.gbif.org/species/${s.key}`,
    }));
  });
}

export async function speciesByKey(key: number): Promise<GbifSpecies | null> {
  return cached(`gbif:spk:${key}`, 24 * 3600e3, async () => {
    try {
      const s = await getJson<Record<string, unknown>>(`${GBIF}/species/${key}`, { timeoutMs: 12000 });
      return {
        key: s.key as number,
        nubKey: s.nubKey as number | undefined,
        scientificName: String(s.scientificName ?? ""),
        canonicalName: s.canonicalName as string | undefined,
        rank: s.rank as string | undefined,
        kingdom: s.kingdom as string | undefined,
        phylum: s.phylum as string | undefined,
        class: s.class as string | undefined,
        order: s.order as string | undefined,
        family: s.family as string | undefined,
        genus: s.genus as string | undefined,
        species: s.species as string | undefined,
        authorship: s.authorship as string | undefined,
        taxonomicStatus: s.taxonomicStatus as string | undefined,
        numOccurrences: s.numOccurrences as number | undefined,
        gbifUrl: `https://www.gbif.org/species/${key}`,
      };
    } catch {
      return null;
    }
  });
}

export interface OccurrenceSummary {
  total: number;
  byBasis: { basis: string; count: number }[];
  byYear: { year: number; count: number }[];
  recent: { species: string; date?: string; country?: string; locality?: string; gbifUrl: string }[];
}

interface GbifFacet {
  field: string;
  counts: { name: string; count: number }[];
}

export async function occurrencesNear(lat: number, lon: number, halfDeg = 0.5): Promise<OccurrenceSummary> {
  const key = `gbif:occ:${lat.toFixed(2)},${lon.toFixed(2)}:${halfDeg}`;
  return cached(key, 24 * 3600e3, async () => {
    const bbox = `decimalLatitude=${(lat - halfDeg).toFixed(3)},${(lat + halfDeg).toFixed(3)}&decimalLongitude=${(lon - halfDeg).toFixed(3)},${(lon + halfDeg).toFixed(3)}`;
    const [main, basis, years] = await Promise.all([
      getJson<{ count: number; results: Record<string, unknown>[] }>(`${GBIF}/occurrence/search?${bbox}&limit=12&sort=lastInterpreted`, { timeoutMs: 20000 }),
      getJson<{ facets?: GbifFacet[] }>(`${GBIF}/occurrence/search?${bbox}&limit=1&facet=basisOfRecord&facetLimit=10`, { timeoutMs: 20000 }).catch((): { facets?: GbifFacet[] } => ({})),
      getJson<{ facets?: GbifFacet[] }>(`${GBIF}/occurrence/search?${bbox}&limit=1&facet=year&facetLimit=15`, { timeoutMs: 20000 }).catch((): { facets?: GbifFacet[] } => ({})),
    ]);
    const recent = main.results
      .filter((r) => r.scientificName)
      .map((r) => ({
        species: String(r.scientificName),
        date: (r.eventDate as string | undefined) ?? (r.year ? String(r.year) : undefined),
        country: r.country as string | undefined,
        locality: (r.locality as string | undefined) ?? (r.stateProvince as string | undefined),
        gbifUrl: `https://www.gbif.org/occurrence/${r.key}`,
      }));
    return {
      total: main.count,
      byBasis: (basis.facets?.[0]?.counts ?? []).map((f) => ({ basis: f.name, count: f.count })),
      byYear: (years.facets?.[0]?.counts ?? []).map((f) => ({ year: parseInt(f.name, 10), count: f.count })).filter((y) => Number.isFinite(y.year)).sort((a, b) => a.year - b.year),
      recent,
    };
  });
}

export async function occurrencesOfSpecies(scientificName: string, country?: string): Promise<number | null> {
  return cached(`gbif:occs:${scientificName}:${country ?? ""}`, 24 * 3600e3, async () => {
    try {
      const r = await getJson<{ count: number }>(
        `${GBIF}/occurrence/search?scientificName=${encodeURIComponent(scientificName)}&limit=0${country ? `&country=${country}` : ""}`,
        { timeoutMs: 20000 },
      );
      return r.count;
    } catch {
      return null;
    }
  });
}

export const gbifMeta = (): Meta =>
  meta({
    provider: "GBIF (Global Biodiversity Information Facility)",
    dataset: "Species backbone & occurrence records",
    kind: "reference",
    url: "https://www.gbif.org/developers",
    license: "CC BY 4.0 for GBIF-mediated data (individual datasets carry their own licences – see each record)",
    units: "record counts",
    coverage: "Global (occurrence density varies by region and dataset)",
    limitations:
      "Occurrence counts reflect sampling and digitisation effort, not true abundance. A high count means 'often recorded', not 'common'. Records are contributed by many institutions with varying quality.",
  });
