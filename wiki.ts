// Wikipedia (CC BY-SA) + Wikidata (CC0) providers.
import { cached, getJson, meta } from "../http";
import type { Meta } from "@/lib/types";
import { currentEntityIds, latestQuantity, type WdClaim, type DatedQuantity } from "@/lib/wikidata";
import { haversineKm } from "@/lib/geo";

const WP = "https://en.wikipedia.org";
const WD = "https://www.wikidata.org/w/api.php";

export interface WikiSummary {
  title: string;
  description?: string;
  extract: string;
  image?: string;
  pageUrl: string;
  qid?: string;
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function trimExtract(text: string, max = 1100): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const i = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"));
  return (i > 300 ? cut.slice(0, i + 1) : cut) + (i > 300 ? "" : "…");
}

export async function summaryByTitle(title: string): Promise<(WikiSummary & { type: string }) | null> {
  return cached(`wps:${title}`, 24 * 3600e3, async () => {
    try {
      const r = await getJson<{
        type: string;
        title: string;
        description?: string;
        extract?: string;
        thumbnail?: { source: string };
        originalimage?: { source: string };
        content_urls?: { desktop?: { page?: string } };
        wikibase_item?: string;
      }>(`${WP}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}?redirect=true`, { timeoutMs: 8000 });
      if (!r.extract) return null;
      return {
        type: r.type,
        title: r.title,
        description: r.description,
        extract: trimExtract(r.extract),
        image: r.thumbnail?.source ?? r.originalimage?.source,
        pageUrl: r.content_urls?.desktop?.page ?? `${WP}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
        qid: r.wikibase_item,
      };
    } catch (e) {
      if ((e as { status?: number }).status === 404) return null;
      throw e;
    }
  });
}

/** "History of X" article summary, when a dedicated article exists. */
export async function historyOf(name: string): Promise<WikiSummary | null> {
  try {
    const s = await summaryByTitle(`History of ${name}`);
    if (!s || s.type !== "standard" || !/^history of/i.test(s.title)) return null;
    return s;
  } catch {
    return null;
  }
}

export interface PlaceQuery {
  name: string;
  admin1?: string;
  country?: string;
  lat: number;
  lon: number;
}

/** Finds the Wikipedia article for a place and verifies it by coordinates (guards against homonyms). */
export async function findPlacePage(q: PlaceQuery): Promise<WikiSummary | null> {
  const key = `wpp:${norm(q.name)}:${q.lat.toFixed(2)},${q.lon.toFixed(2)}`;
  return cached(key, 24 * 3600e3, async () => {
    const search = [q.name, q.admin1, q.country].filter(Boolean).join(" ");
    const url =
      `${WP}/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(search)}&gsrlimit=8` +
      `&prop=coordinates|pageimages|extracts|pageprops&colimit=max&piprop=thumbnail&pithumbsize=900` +
      `&exintro=1&explaintext=1&exlimit=max&ppprop=wikibase_item`;
    const r = await getJson<{
      query?: {
        pages?: Record<
          string,
          {
            title: string;
            extract?: string;
            thumbnail?: { source: string };
            coordinates?: { lat: number; lon: number }[];
            pageprops?: { wikibase_item?: string };
          }
        >;
      };
    }>(url, { timeoutMs: 9000 });
    const pages = Object.values(r.query?.pages ?? {});
    const needle = norm(q.name);
    let best: { score: number; p: (typeof pages)[number] } | null = null;
    for (const p of pages) {
      const c = p.coordinates?.[0];
      if (!c || !p.extract) continue;
      if (!norm(p.title).includes(needle)) continue;
      const d = haversineKm(q.lat, q.lon, c.lat, c.lon);
      if (d > 60) continue;
      const score = d + (norm(p.title) === needle ? 0 : 10);
      if (!best || score < best.score) best = { score, p };
    }
    if (!best) return null;
    return {
      title: best.p.title,
      extract: trimExtract(best.p.extract ?? ""),
      image: best.p.thumbnail?.source,
      pageUrl: `${WP}/wiki/${encodeURIComponent(best.p.title.replace(/ /g, "_"))}`,
      qid: best.p.pageprops?.wikibase_item,
    };
  });
}

export const wikiMeta = (observedAt?: string): Meta =>
  meta({
    provider: "Wikipedia",
    dataset: "Wikipedia article introduction",
    kind: "educational",
    url: "https://en.wikipedia.org",
    license: "CC BY-SA 4.0 – text & images from Wikipedia / Wikimedia Commons (see article for image credits)",
    observedAt,
    limitations: "Community-edited encyclopaedia; verify critical facts against primary sources.",
  });

async function wdClaims(qid: string, prop: string): Promise<WdClaim[]> {
  return cached(`wdc:${qid}:${prop}`, 12 * 3600e3, async () => {
    const r = await getJson<{ claims?: Record<string, WdClaim[]> }>(
      `${WD}?action=wbgetclaims&entity=${qid}&property=${prop}&format=json`,
      { timeoutMs: 8000 },
    );
    return r.claims?.[prop] ?? [];
  });
}

export async function wdLabels(ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const key = `wdl:${ids.join(",")}`;
  return cached(key, 7 * 86400e3, async () => {
    const out: Record<string, string> = {};
    for (let i = 0; i < ids.length; i += 40) {
      const chunk = ids.slice(i, i + 40);
      const r = await getJson<{ entities?: Record<string, { labels?: { en?: { value: string } } }> }>(
        `${WD}?action=wbgetentities&ids=${chunk.join("|")}&props=labels&languages=en&format=json`,
        { timeoutMs: 8000 },
      );
      for (const [id, e] of Object.entries(r.entities ?? {})) if (e.labels?.en) out[id] = e.labels.en.value;
    }
    return out;
  });
}

export async function population(qid: string): Promise<DatedQuantity | null> {
  return latestQuantity(await wdClaims(qid, "P1082"));
}

export async function elevationOfItem(qid: string): Promise<number | null> {
  const q = latestQuantity(await wdClaims(qid, "P2044"));
  return q ? q.value : null;
}

export async function entityList(qid: string, prop: string, limit = 60): Promise<string[]> {
  const ids = currentEntityIds(await wdClaims(qid, prop)).slice(0, limit);
  const labels = await wdLabels(ids);
  return ids.map((id) => labels[id]).filter(Boolean);
}

export async function highestPoint(qid: string): Promise<{ name: string; elevation: number | null } | null> {
  const ids = currentEntityIds(await wdClaims(qid, "P610"));
  if (!ids.length) return null;
  const [labels, elev] = await Promise.all([wdLabels([ids[0]]), elevationOfItem(ids[0]).catch(() => null)]);
  return labels[ids[0]] ? { name: labels[ids[0]], elevation: elev } : null;
}

export const wikidataMeta = (): Meta =>
  meta({
    provider: "Wikidata",
    dataset: "Wikidata structured statements",
    kind: "reference",
    url: "https://www.wikidata.org",
    license: "CC0 1.0",
    limitations: "Crowd-sourced statements with their own reference years; the year shown is that of the statement.",
  });
