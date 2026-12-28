// Smithsonian Open Access API – museum collections (objects, images, specimens).
// Requires a free API key from https://api.si.edu. Key stays server-side.
import { cached, getJson, meta, HttpError } from "../http";
import type { Meta } from "@/lib/types";

const BASE = "https://api.si.edu/openaccess/api/v1.0";

export function smithsonianConfigured() {
  return !!process.env.SMITHSONIAN_API_KEY;
}

export interface SiItem {
  id: string;
  title: string;
  type?: string;
  unit?: string;
  date?: string;
  image?: string;
  url: string;
  rights?: string;
}

export async function search(q: string, rows = 12): Promise<SiItem[]> {
  const k = process.env.SMITHSONIAN_API_KEY;
  if (!k) throw new HttpError("Smithsonian Open Access is not configured on this server. Set SMITHSONIAN_API_KEY (free at https://api.si.edu).", 503);
  return cached(`si:${q.toLowerCase()}:${rows}`, 24 * 3600e3, async () => {
    const r = await getJson<{ response: { rows: Record<string, unknown>[] } }>(
      `${BASE}/search?q=${encodeURIComponent(q)}&api_key=${k}&rows=${rows}`,
      { timeoutMs: 20000 },
    );
    return (r.response?.rows ?? []).map((row) => {
      const content = (row.content as Record<string, unknown> | undefined) ?? {};
      const descriptive = (content.descriptiveNonMuseum as Record<string, unknown> | undefined) ?? {};
      const title = String(descriptive.title ?? content.title ?? "Untitled object");
      const images = (content.images as Record<string, unknown>[]) ?? [];
      const img = images.find((i) => i.url);
      return {
        id: String(row.id ?? ""),
        title,
        type: content.type as string | undefined,
        unit: content.unit as string | undefined,
        date: descriptive.date as string | undefined,
        image: img?.url as string | undefined,
        url: `https://www.si.edu/object/${row.id}`,
        rights: content.rights as string | undefined,
      };
    });
  });
}

export const smithsonianMeta = (): Meta =>
  meta({
    provider: "Smithsonian Institution Open Access",
    dataset: "Smithsonian collections search API",
    kind: "reference",
    url: "https://api.si.edu/",
    license: "Per-record rights (most Smithsonian Open Access content is CC0) – see each record",
    coverage: "Smithsonian collections (19 museums, archives, research centres)",
    limitations: "Requires a free Smithsonian API key. Search is keyword-based over catalogue metadata.",
  });
