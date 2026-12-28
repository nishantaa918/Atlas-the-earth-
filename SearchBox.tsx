"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { PlaceRef, SearchHit } from "@/lib/types";
import { fetchApi } from "@/lib/api";
import { parseCoordinates, fmtCoords, haversineKm } from "@/lib/geo";
import { cityRef, countryRef, useGeoData } from "@/lib/geodata";
import { FEATURES, CATEGORY_LABEL } from "@/data/features";
import { useAtlas } from "@/lib/store";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function score(name: string, q: string): number {
  const n = norm(name);
  if (n === q) return 0;
  if (n.startsWith(q)) return 1;
  if (n.split(/[\s-]/).some((w) => w.startsWith(q))) return 2;
  if (n.includes(q)) return 3;
  return 99;
}

export function SearchBox({
  onSelect,
  placeholder = "Search cities, countries, mountains, rivers, or coordinates…",
  autoFocus,
  compact,
  only,
}: {
  onSelect: (p: PlaceRef) => void;
  placeholder?: string;
  autoFocus?: boolean;
  compact?: boolean;
  only?: "places";
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [remote, setRemote] = useState<SearchHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const { data: geo } = useGeoData();
  const searches = useAtlas((s) => s.data.searches);
  const addSearch = useAtlas((s) => s.addSearch);
  const clearSearches = useAtlas((s) => s.clearSearches);

  // Debounced remote geocoding (GeoNames via Open-Meteo).
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 || parseCoordinates(term)) {
      setRemote([]);
      setBusy(false);
      setErr(null);
      return;
    }
    setBusy(true);
    const t = setTimeout(() => {
      fetchApi<SearchHit[]>(`/api/search?q=${encodeURIComponent(term)}`)
        .then((r) => {
          setRemote(r.data);
          setErr(r.fromCache ? "Offline or unreachable: showing a previously saved result list." : null);
        })
        .catch(() => {
          setRemote([]);
          setErr("Online place search is unavailable right now. Showing built-in countries, major cities and features only.");
        })
        .finally(() => setBusy(false));
    }, 280);
    return () => clearTimeout(t);
  }, [q]);

  const hits = useMemo<SearchHit[]>(() => {
    const term = q.trim();
    const coords = parseCoordinates(term);
    if (coords) {
      return [
        {
          kind: "point", id: `p:${coords.lat.toFixed(3)},${coords.lon.toFixed(3)}`, name: "Dropped pin", lat: coords.lat, lon: coords.lon,
          label: fmtCoords(coords.lat, coords.lon), sub: "Geographic coordinates", typeLabel: "Coordinates", source: "coordinates",
        },
      ];
    }
    const nq = norm(term);
    if (nq.length < 2) return [];
    const local: (SearchHit & { s: number })[] = [];
    if (geo) {
      for (const c of geo.countries) {
        const s = Math.min(score(c.properties.name, nq), score(c.properties.long, nq));
        const ref = countryRef(c);
        if (s < 99 && ref) local.push({ ...ref, label: c.properties.long, sub: "Country", typeLabel: "Country", source: "local", s: s - 0.5 });
      }
      if (only !== "places" || true) {
        for (const p of geo.places) {
          const s = score(p.name, nq);
          if (s < 99) local.push({ ...cityRef(p), label: p.name, sub: [p.admin1, p.country].filter(Boolean).join(", "), typeLabel: p.capital ? "Capital city" : "City", source: "local", s: s + (p.capital ? -0.2 : 0) });
        }
      }
    }
    for (const f of FEATURES) {
      const s = score(f.name, nq);
      if (s < 99)
        local.push({
          kind: "feature", id: `f:${f.id}`, name: f.name, lat: f.lat, lon: f.lon, featureId: f.id,
          label: f.name, sub: CATEGORY_LABEL[f.category], typeLabel: CATEGORY_LABEL[f.category], source: "local", s,
        });
    }
    // Merge: remote GeoNames results replace local city duplicates (same name, country, <40 km).
    const out: (SearchHit & { s: number })[] = [];
    for (const r of remote) out.push({ ...r, s: score(r.name, nq) + 0.3 });
    for (const l of local) {
      const dup = l.kind === "city" && remote.some((r) => norm(r.name) === norm(l.name) && r.cc === l.cc && haversineKm(r.lat, r.lon, l.lat, l.lon) < 40);
      if (!dup) out.push(l);
    }
    out.sort((a, b) => a.s - b.s || (b.population ?? 0) - (a.population ?? 0));
    return out.slice(0, 14);
  }, [q, remote, geo, only]);

  useEffect(() => setActive(0), [hits.length, q]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const choose = (h: SearchHit) => {
    addSearch(q.trim() || h.label);
    setOpen(false);
    setQ("");
    const { label, sub, typeLabel, source, ...ref } = h;
    void label; void sub; void typeLabel; void source;
    onSelect(ref as PlaceRef);
  };

  // Disambiguate duplicate names with extra detail.
  const dupNames = new Set<string>();
  const seen = new Set<string>();
  for (const h of hits) {
    const k = norm(h.label);
    if (seen.has(k)) dupNames.add(k);
    seen.add(k);
  }

  const showRecent = open && q.trim().length < 2 && searches.length > 0;
  const showList = open && hits.length > 0;

  return (
    <div ref={box} className="relative w-full">
      <div className="relative">
        <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.300-4.300" />
        </svg>
        <input
          className={`input !pl-10 ${compact ? "" : "shadow-lg shadow-black/30"}`}
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-label="Search places"
          placeholder={placeholder}
          value={q}
          autoFocus={autoFocus}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(hits.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter" && hits[active]) {
              e.preventDefault();
              choose(hits[active]);
            }
          }}
        />
        {busy && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">searching…</span>}
      </div>
      {(showList || showRecent || (open && err)) && (
        <div className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-[55vh] overflow-y-auto rounded-xl border border-line bg-[#080f26] p-1 shadow-2xl">
          {showRecent && (
            <div>
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="label">Recent searches</span>
                <button className="text-xs text-accent" onClick={clearSearches}>Clear</button>
              </div>
              {searches.slice(0, 6).map((s) => (
                <button key={s} className="block min-h-[40px] w-full rounded-lg px-3 text-left text-sm hover:bg-[#101b3b]" onClick={() => setQ(s)}>
                  ↺ {s}
                </button>
              ))}
            </div>
          )}
          {showList && (
            <ul id={`${id}-list`} role="listbox">
              {hits.map((h, i) => (
                <li key={`${h.id}-${i}`} role="option" aria-selected={i === active}>
                  <button
                    className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-left ${i === active ? "bg-[#14234a]" : "hover:bg-[#101b3b]"}`}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(h)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{h.label}</span>
                      <span className="block truncate text-xs text-muted">
                        {h.sub}
                        {dupNames.has(norm(h.label)) && h.kind !== "country" ? ` · ${h.lat.toFixed(2)}°, ${h.lon.toFixed(2)}°` : ""}
                        {h.population ? ` · pop. ${h.population.toLocaleString("en-US")}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{h.typeLabel}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {open && err && <p className="px-3 py-2 text-xs text-warn">{err}</p>}
          {open && !busy && q.trim().length >= 2 && hits.length === 0 && <p className="px-3 py-3 text-sm text-muted">No places found for “{q}”.</p>}
        </div>
      )}
    </div>
  );
}
