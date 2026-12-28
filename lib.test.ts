import { describe, expect, it } from "vitest";
import { haversineKm, bearingDeg, compass, parseCoordinates, pointInGeometry, mainBBox, altitudeForBBox } from "@/lib/geo";
import { planetPosition, solveKepler } from "@/lib/astro";
import { processClimate, linearTrend } from "@/lib/climate";
import { latestQuantity, currentEntityIds, yearOfWdTime } from "@/lib/wikidata";
import * as m from "@/lib/atlasModel";
import { gibsTileUrl, GIBS_LAYERS } from "@/data/gibs";
import { FEATURES } from "@/data/features";
import { BODIES } from "@/data/planets";
import { addDays, localTimeIn, utcOffsetLabel, fmtNum } from "@/lib/format";

describe("geo", () => {
  it("computes great-circle distance (Guwahati → Delhi ≈ 1,480 km)", () => {
    const d = haversineKm(26.1844, 91.7458, 28.6139, 77.209);
    expect(d).toBeGreaterThan(1400);
    expect(d).toBeLessThan(1560);
  });
  it("returns 0 for identical points and ~20,015 km for antipodes", () => {
    expect(haversineKm(10, 10, 10, 10)).toBe(0);
    expect(haversineKm(0, 0, 0, 180)).toBeCloseTo(20015, -1);
  });
  it("computes bearings", () => {
    expect(bearingDeg(0, 0, 10, 0)).toBeCloseTo(0, 5);
    expect(compass(bearingDeg(0, 0, 0, 10))).toBe("E");
  });
  it("parses coordinate formats", () => {
    expect(parseCoordinates("26.14, 91.73")).toEqual({ lat: 26.14, lon: 91.73 });
    expect(parseCoordinates("33.86S 151.21E")).toEqual({ lat: -33.86, lon: 151.21 });
    const dms = parseCoordinates("26°8'N 91°44'E");
    expect(dms?.lat).toBeCloseTo(26.1333, 3);
    expect(dms?.lon).toBeCloseTo(91.7333, 3);
  });
  it("rejects non-coordinates and out-of-range values", () => {
    expect(parseCoordinates("Guwahati")).toBeNull();
    expect(parseCoordinates("120, 10")).toBeNull();
    expect(parseCoordinates("")).toBeNull();
  });
  it("point-in-polygon honours holes", () => {
    const g = { type: "Polygon", coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]] };
    expect(pointInGeometry(2, 2, g)).toBe(true);
    expect(pointInGeometry(5, 5, g)).toBe(false);
    expect(pointInGeometry(20, 20, g)).toBe(false);
  });
  it("bbox + altitude framing", () => {
    const g = { type: "Polygon", coordinates: [[[70, 8], [90, 8], [90, 35], [70, 35], [70, 8]]] };
    const b = mainBBox(g);
    expect(b).toEqual({ minLat: 8, maxLat: 35, minLon: 70, maxLon: 90 });
    expect(altitudeForBBox(b)).toBeGreaterThan(0.25);
  });
});

describe("astro", () => {
  it("solves Kepler's equation", () => {
    const E = solveKepler(1.0, 0.2);
    expect(E - 0.2 * Math.sin(E)).toBeCloseTo(1.0, 8);
  });
  it("places Earth about 1 AU from the Sun with a plausible longitude at J2000", () => {
    const p = planetPosition("earth", new Date("2000-01-01T12:00:00Z"));
    expect(p.r).toBeGreaterThan(0.98);
    expect(p.r).toBeLessThan(1.02);
    expect(p.lon).toBeGreaterThan(95); // ≈100° on 1 Jan 2000
    expect(p.lon).toBeLessThan(105);
  });
  it("keeps every planet within its perihelion/aphelion range", () => {
    const ranges: Record<string, [number, number]> = { mercury: [0.307, 0.467], venus: [0.718, 0.728], mars: [1.38, 1.67], jupiter: [4.95, 5.46], saturn: [9.0, 10.1], uranus: [18.3, 20.1], neptune: [29.8, 30.4] };
    for (const [id, [lo, hi]] of Object.entries(ranges)) {
      const r = planetPosition(id, new Date("2026-06-01T00:00:00Z")).r;
      expect(r, id).toBeGreaterThan(lo);
      expect(r, id).toBeLessThan(hi);
    }
  });
});

describe("climate processing", () => {
  const days: string[] = [];
  const t: number[] = [];
  const p: number[] = [];
  for (let y = 1991; y <= 2020; y++)
    for (let mo = 1; mo <= 12; mo++)
      for (let d = 1; d <= 28; d++) {
        days.push(`${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
        t.push(mo); // January = 1 °C … December = 12 °C
        p.push(2);
      }
  it("computes monthly normals", () => {
    const c = processClimate(days, t, p);
    expect(c.normals[0].tMean).toBeCloseTo(1, 6);
    expect(c.normals[11].tMean).toBeCloseTo(12, 6);
    expect(c.normals[5].pTotal).toBeCloseTo(56, 6);
    expect(c.baseline).toBe("1991–2020");
  });
  it("only reports annual values for complete years", () => {
    const c = processClimate(days, t, p);
    expect(c.annual.every((a) => a.tMean === null)).toBe(true); // 28-day months are < 360 days
  });
  it("computes linear trends", () => {
    expect(linearTrend([{ x: 0, y: 0 }, { x: 1, y: 2 }, { x: 2, y: 4 }])).toBeCloseTo(2, 8);
    expect(linearTrend([{ x: 0, y: 0 }])).toBeNull();
  });
});

describe("wikidata parsing", () => {
  const q = (amount: string, year: string | null, rank: "preferred" | "normal" | "deprecated" = "normal") => ({
    rank,
    mainsnak: { datavalue: { value: { amount } } },
    qualifiers: year ? { P585: [{ datavalue: { value: { time: `+${year}-00-00T00:00:00Z` } } }] } : undefined,
  });
  it("selects the latest dated population", () => {
    expect(latestQuantity([q("+100", "2001"), q("+300", "2021"), q("+200", "2011")])).toEqual({ value: 300, year: 2021 });
  });
  it("ignores deprecated and prefers preferred rank", () => {
    expect(latestQuantity([q("+999", "2022", "deprecated"), q("+5", "2010", "preferred"), q("+7", "2020")])).toEqual({ value: 5, year: 2010 });
  });
  it("returns null with no usable data", () => {
    expect(latestQuantity([])).toBeNull();
  });
  it("parses years and filters ended entity statements", () => {
    expect(yearOfWdTime({ time: "+2020-00-00T00:00:00Z" })).toBe(2020);
    const claims = [
      { mainsnak: { datavalue: { value: { id: "Q1" } } } },
      { mainsnak: { datavalue: { value: { id: "Q2" } } }, qualifiers: { P582: [{}] } },
    ];
    expect(currentEntityIds(claims)).toEqual(["Q1"]);
  });
});

describe("My Atlas model (bookmarks, collections, notes, history)", () => {
  const item = { id: "city:1", kind: "city" as const, title: "Guwahati", subtitle: "Assam, India", data: {} };
  it("toggles a bookmark on and off", () => {
    let d = m.toggleItem(m.emptyAtlas(), item, 1);
    expect(m.isSaved(d, "city:1")).toBe(true);
    d = m.toggleItem(d, item, 2);
    expect(m.isSaved(d, "city:1")).toBe(false);
  });
  it("creates, renames, fills and deletes collections", () => {
    let d = m.toggleItem(m.emptyAtlas(), item, 1);
    d = m.createCollection(d, "  Rivers  ", "c1", 5);
    expect(d.collections[0].name).toBe("Rivers");
    d = m.addToCollection(d, "c1", "city:1", 6);
    d = m.addToCollection(d, "c1", "city:1", 7); // no duplicates
    expect(d.collections[0].itemIds).toEqual(["city:1"]);
    d = m.renameCollection(d, "c1", "Brahmaputra", 8);
    expect(d.collections[0].name).toBe("Brahmaputra");
    d = m.removeItem(d, "city:1"); // removing an item also removes it from collections
    expect(d.collections[0].itemIds).toEqual([]);
    d = m.deleteCollection(d, "c1");
    expect(d.collections).toHaveLength(0);
  });
  it("ignores empty names and unsaved items", () => {
    const d = m.createCollection(m.emptyAtlas(), "   ", "x");
    expect(d.collections).toHaveLength(0);
    const e = m.createCollection(m.emptyAtlas(), "A", "a");
    expect(m.addToCollection(e, "a", "nope").collections[0].itemIds).toEqual([]);
  });
  it("stores notes and searches saved content", () => {
    let d = m.toggleItem(m.emptyAtlas(), item, 1);
    d = m.setItemNote(d, "city:1", "Visit the Brahmaputra riverfront");
    expect(m.searchSaved(d, "riverfront")).toHaveLength(1);
    expect(m.searchSaved(d, "assam")).toHaveLength(1);
    expect(m.searchSaved(d, "zzz")).toHaveLength(0);
    d = m.upsertNote(d, { id: "n1", title: "T", body: "B" }, 3);
    d = m.upsertNote(d, { id: "n1", title: "T2", body: "B2" }, 4);
    expect(d.notes).toHaveLength(1);
    expect(d.notes[0].title).toBe("T2");
    expect(m.deleteNote(d, "n1").notes).toHaveLength(0);
  });
  it("keeps de-duplicated, bounded history and searches", () => {
    let d = m.emptyAtlas();
    for (let i = 0; i < 130; i++) d = m.pushHistory(d, { id: `h${i}`, kind: "city", title: `T${i}`, data: {} }, i);
    expect(d.history).toHaveLength(m.HISTORY_LIMIT);
    d = m.pushHistory(d, { id: "h129", kind: "city", title: "again", data: {} }, 999);
    expect(d.history[0].title).toBe("again");
    expect(d.history.filter((h) => h.id === "h129")).toHaveLength(1);
    d = m.pushSearch(m.pushSearch(d, "Guwahati"), "guwahati");
    expect(d.searches).toEqual(["guwahati"]);
    expect(m.pushSearch(d, "a").searches).toHaveLength(1);
  });
  it("persists as plain JSON (round-trips for IndexedDB)", () => {
    const d = m.createCollection(m.toggleItem(m.emptyAtlas(), item, 1), "X", "x", 2);
    expect(JSON.parse(JSON.stringify(d))).toEqual(d);
  });
});

describe("data catalogues", () => {
  it("builds GIBS tile URLs for daily, monthly and static layers", () => {
    const daily = GIBS_LAYERS.find((l) => l.time === "daily")!;
    expect(gibsTileUrl(daily, "2025-03-04")).toContain("/2025-03-04/GoogleMapsCompatible_Level");
    const monthly = GIBS_LAYERS.find((l) => l.time === "monthly")!;
    expect(gibsTileUrl(monthly, "2025-03-17")).toContain("/2025-03-01/");
    const stat = GIBS_LAYERS.find((l) => l.time === "static")!;
    expect(gibsTileUrl(stat)).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });
  it("has unique feature ids with valid coordinates", () => {
    const ids = new Set(FEATURES.map((f) => f.id));
    expect(ids.size).toBe(FEATURES.length);
    for (const f of FEATURES) {
      expect(Math.abs(f.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(f.lon)).toBeLessThanOrEqual(180);
    }
  });
  it("has all solar system bodies with sourced facts", () => {
    expect(BODIES.filter((b) => b.type === "planet")).toHaveLength(8);
    for (const b of BODIES) {
      expect(b.factSheet).toMatch(/^https:\/\//);
      expect(b.physical.length).toBeGreaterThan(2);
    }
  });
});

describe("formatting", () => {
  it("adds days across month boundaries", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });
  it("formats offsets, local times and numbers", () => {
    expect(utcOffsetLabel(19800)).toBe("UTC+05:30");
    expect(localTimeIn("Asia/Kolkata", new Date("2026-01-01T00:00:00Z"))).toContain("05:30");
    expect(fmtNum(null)).toBe("—");
    expect(fmtNum(1234567)).toBe("1,234,567");
  });
});
