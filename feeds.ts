// RSS/Atom feed aggregation for DISCOVER (NASA, NASA Earth Observatory, NASA Science).
import { XMLParser } from "fast-xml-parser";
import { cached, getText, meta } from "../http";
import type { Meta } from "@/lib/types";

export type DiscoverCategory = "Earth observation" | "Astronomy" | "NASA missions" | "Environmental events" | "Geology" | "Science stories";

export interface DiscoverItem {
  id: string;
  title: string;
  summary: string;
  image?: string;
  published: string;
  source: string;
  url: string;
  category: DiscoverCategory;
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", processEntities: true, htmlEntities: true });

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#8217;|&rsquo;/g, "’")
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
    .replace(/&#8211;|&ndash;/g, "–")
    .replace(/&amp;/g, "&")
    .replace(/&hellip;|&#8230;/g, "…")
    .replace(/\s+/g, " ")
    .replace(/The post .* appeared first on .*$/i, "")
    .trim();
}

const arr = <T,>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const text = (x: unknown): string => (typeof x === "string" ? x : x && typeof x === "object" && "#text" in x ? String((x as Record<string, unknown>)["#text"]) : "");

function firstImage(item: Record<string, unknown>): string | undefined {
  const enc = item["enclosure"] as { "@_url"?: string; "@_type"?: string } | undefined;
  if (enc?.["@_url"] && (enc["@_type"] ?? "").startsWith("image")) return enc["@_url"];
  const mc = arr(item["media:content"] as { "@_url"?: string } | { "@_url"?: string }[] | undefined)[0];
  if (mc?.["@_url"]) return mc["@_url"];
  const mt = item["media:thumbnail"] as { "@_url"?: string } | undefined;
  if (mt?.["@_url"]) return mt["@_url"];
  const html = text(item["content:encoded"]) || text(item["description"]);
  const m = /<img[^>]+src=["']([^"']+)["']/i.exec(html);
  return m?.[1];
}

function cleanUrl(u?: string): string | undefined {
  return u ? u.replace(/&#038;|&amp;/g, "&") : u;
}

async function fetchRss(url: string, source: string, limit: number, classify: (title: string, cats: string[]) => DiscoverCategory): Promise<DiscoverItem[]> {
  const xml = await getText(url, { timeoutMs: 20000, retries: 1 });
  const doc = parser.parse(xml) as { rss?: { channel?: { item?: Record<string, unknown> | Record<string, unknown>[] } } };
  const items = arr(doc.rss?.channel?.item).slice(0, limit);
  return items.map((it) => {
    const title = stripHtml(text(it["title"]));
    const cats = arr(it["category"] as unknown).map((c) => text(c));
    let desc = stripHtml(text(it["description"]) || text(it["content:encoded"])).slice(0, 360);
    if (/^APOD/i.test(title) || /Discover the cosmos/i.test(desc)) desc = "NASA's Astronomy Picture of the Day. Open the original page for the full image and the astronomer's explanation.";
    const pub = new Date(text(it["pubDate"]));
    return {
      id: `${source}:${text(it["guid"]) || text(it["link"])}`,
      title,
      summary: desc,
      image: cleanUrl(firstImage(it)),
      published: Number.isNaN(pub.getTime()) ? "" : pub.toISOString(),
      source,
      url: text(it["link"]),
      category: classify(title, cats),
    };
  });
}

const ASTRO = /astro|universe|galax|exoplanet|black hole|hubble|webb|telescope|star|nebula|comet|asteroid|solar system|sun\b|solar|jupiter|saturn|mars|moon|lunar|venus|mercury|neptune|uranus/i;

export async function nasaNews(): Promise<DiscoverItem[]> {
  return cached("feed:nasa", 30 * 60e3, () =>
    fetchRss("https://www.nasa.gov/feed/", "NASA", 24, (t, c) => (ASTRO.test(`${t} ${c.join(" ")}`) ? "Astronomy" : /earth|climate|ocean|landsat|satellite/i.test(`${t} ${c.join(" ")}`) ? "Earth observation" : "NASA missions")),
  );
}

export async function earthObservatory(): Promise<DiscoverItem[]> {
  return cached("feed:eo", 60 * 60e3, async () => {
    const items = await fetchRss("https://earthobservatory.nasa.gov/feeds/earth-observatory.rss", "NASA Earth Observatory", 18, (t) =>
      /fire|flood|storm|cyclone|hurricane|typhoon|drought|smoke|dust|eruption/i.test(t) ? "Environmental events" : /volcan|earthquake|glacier|geolog/i.test(t) ? "Geology" : "Earth observation",
    );
    return items;
  });
}

export const feedMetas = (): Meta[] => [
  meta({ provider: "NASA", dataset: "NASA news RSS (nasa.gov/feed)", kind: "educational", url: "https://www.nasa.gov/feed/", license: "NASA content is generally public domain; see each article's credits" }),
  meta({ provider: "NASA Earth Observatory", dataset: "Earth Observatory RSS", kind: "educational", url: "https://earthobservatory.nasa.gov", license: "NASA imagery is generally public domain; see each article's credits" }),
];
