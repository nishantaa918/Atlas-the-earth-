"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { GlobeView, type FlyRequest, type GlobeSelection } from "./GlobeView";
import { SearchBox } from "./SearchBox";
import { PlaceProfile } from "./PlaceProfile";
import { CountryProfile } from "./CountryProfile";
import { FeatureProfile } from "./FeatureProfile";
import { CompareView } from "./CompareView";
import { cityRef, countryRef, pinRef, useGeoData } from "@/lib/geodata";
import type { PlaceRef } from "@/lib/types";
import { FEATURES, featureById } from "@/data/features";
import { altitudeForBBox, pointInGeometry } from "@/lib/geo";
import { useAtlas } from "@/lib/store";
import { pushBack } from "@/lib/backStack";

function useMediaQuery(q: string) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(q);
    setM(mq.matches);
    const h = (e: MediaQueryListEvent) => setM(e.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, [q]);
  return m;
}

function parseRef(raw: string | null): PlaceRef | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as PlaceRef;
    if (typeof p.lat === "number" && typeof p.lon === "number" && typeof p.name === "string" && typeof p.id === "string" && ["city", "point", "country", "feature"].includes(p.kind)) return p;
  } catch {
    /* ignore malformed link */
  }
  return null;
}

const FEATURE_ALT: Record<string, number> = { ocean: 1.7, sea: 0.9, island: 0.6, desert: 0.8, forest: 0.8, river: 0.5, mountain: 0.35, volcano: 0.3, lake: 0.4, park: 0.4, landmark: 0.3 };

export function ExploreView() {
  const { data: geo, error } = useGeoData();
  const [sel, setSel] = useState<PlaceRef | null>(null);
  const [fly, setFly] = useState<FlyRequest | null>(null);
  const [layers, setLayers] = useState({ cities: true, features: true, borders: true });
  const [compare, setCompare] = useState<{ a: PlaceRef | null } | null>(null);
  const [full, setFull] = useState(false);
  const [noGL, setNoGL] = useState(false);
  const desktop = useMediaQuery("(min-width: 768px)");
  const visit = useAtlas((s) => s.visit);

  const open = useCallback(
    (p: PlaceRef) => {
      setSel(p);
      setFull(false);
      let alt = 0.45;
      if (p.kind === "country" && geo) {
        const c = geo.countries.find((x) => x.properties.a3 === p.cc);
        alt = c ? altitudeForBBox(c.bbox) : 0.9;
      } else if (p.kind === "city") alt = 0.3;
      else if (p.kind === "feature") alt = FEATURE_ALT[featureById(p.featureId ?? "")?.category ?? "landmark"] ?? 0.4;
      setFly({ lat: p.kind === "country" ? p.lat : p.lat - (desktop ? 0 : alt * 6), lon: p.lon, altitude: alt, nonce: Date.now() });
      visit({
        id: p.id,
        kind: p.kind === "country" ? "country" : p.kind === "feature" ? "feature" : p.kind === "city" ? "city" : "point",
        title: p.longName ?? p.name,
        subtitle: [p.admin1, p.country].filter(Boolean).join(", ") || undefined,
        data: { place: p },
      });
      try {
        window.history.replaceState(null, "", `/?p=${encodeURIComponent(JSON.stringify(p))}`);
      } catch {
        /* non-critical */
      }
    },
    [geo, visit, desktop],
  );

  const close = useCallback(() => {
    setSel(null);
    try {
      window.history.replaceState(null, "", "/");
    } catch {
      /* non-critical */
    }
  }, []);

  // Open a place passed in the URL (from My Atlas, Earth, etc.).
  useEffect(() => {
    if (!geo) return;
    const p = parseRef(new URLSearchParams(window.location.search).get("p"));
    if (p) open(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo]);

  useEffect(() => {
    if (!sel) return;
    return pushBack(close);
  }, [sel, close]);
  useEffect(() => {
    if (!compare) return;
    return pushBack(() => setCompare(null));
  }, [compare]);

  const selection = useMemo<GlobeSelection | null>(() => (sel ? { lat: sel.lat, lon: sel.lon, label: sel.longName ?? sel.name, a3: sel.kind === "country" ? sel.cc : null } : null), [sel]);

  const handlers = useMemo(
    () => ({
      onCountry: (c: NonNullable<ReturnType<typeof countryRef>> extends infer _ ? Parameters<typeof countryRef>[0] : never) => {
        const r = countryRef(c);
        if (r) open(r);
        else open({ ...pinRef(c.center.lat, c.center.lon, c.properties.name), name: c.properties.name });
      },
      onCity: (p: Parameters<typeof cityRef>[0]) => open(cityRef(p)),
      onFeature: (f: (typeof FEATURES)[number]) => open({ kind: "feature", id: `f:${f.id}`, name: f.name, lat: f.lat, lon: f.lon, featureId: f.id }),
      onPoint: (lat: number, lon: number) => {
        const c = geo?.countries.find((x) => pointInGeometry(lat, lon, x.geometry));
        open(pinRef(lat, lon, c?.properties.name));
      },
    }),
    [open, geo],
  );

  const profile = sel ? (
    sel.kind === "country" ? (
      <CountryProfile key={sel.id} place={sel} onClose={close} onCompare={() => setCompare({ a: sel })} onOpenPlace={open} />
    ) : sel.kind === "feature" ? (
      <FeatureProfile key={sel.id} place={sel} onClose={close} onCompare={() => setCompare({ a: sel })} />
    ) : (
      <PlaceProfile key={sel.id} place={sel} onClose={close} onCompare={() => setCompare({ a: sel })} />
    )
  ) : null;

  return (
    <div className="relative flex h-full overflow-hidden">
      <div className="relative min-w-0 flex-1">
        {geo ? (
          <GlobeView
            countries={geo.countries}
            places={geo.places}
            features={FEATURES}
            layers={layers}
            selection={selection}
            fly={fly}
            onCountry={handlers.onCountry}
            onCity={handlers.onCity}
            onFeature={handlers.onFeature}
            onPoint={handlers.onPoint}
            onNoWebGL={() => setNoGL(true)}
          />
        ) : (
          <div className="grid h-full place-items-center text-sm text-muted">{error ? "Could not load geographic datasets." : "Loading Earth…"}</div>
        )}

        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3">
          <div className="pointer-events-auto mx-auto w-full max-w-xl">
            <SearchBox onSelect={open} autoFocus={false} />
          </div>
          <div className="pointer-events-auto mx-auto flex w-full max-w-xl flex-wrap items-center gap-1.5">
            <button className="chip" aria-pressed={layers.cities} onClick={() => setLayers((l) => ({ ...l, cities: !l.cities }))}>● Cities</button>
            <button className="chip" aria-pressed={layers.features} onClick={() => setLayers((l) => ({ ...l, features: !l.features }))}>▲ Features</button>
            <button className="chip" aria-pressed={layers.borders} onClick={() => setLayers((l) => ({ ...l, borders: !l.borders }))}>▭ Borders</button>
            <button className="chip" onClick={() => setCompare({ a: sel })}>⇄ Compare</button>
            <button className="chip" onClick={() => setFly({ lat: 22, lon: 80, altitude: 2.6, nonce: Date.now() })}>⟲ Reset view</button>
          </div>
        </div>

        {!sel && (
          <p className="pointer-events-none absolute bottom-3 left-3 right-3 z-10 text-center text-xs text-muted md:text-left">
            Drag to rotate · pinch or scroll to zoom · tap a country, a <span className="text-[#7fe7f5]">cyan city</span> or an <span className="text-warn">amber feature</span>. Try searching “Guwahati”.
          </p>
        )}

        {noGL && geo && (
          <div className="absolute inset-x-0 bottom-0 top-28 z-10 overflow-y-auto p-4">
            <p className="label mb-2">Explore without 3D</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {geo.places.filter((p) => p.capital).sort((a, b) => b.pop - a.pop).slice(0, 24).map((p) => (
                <button key={p.name} className="btn justify-start" onClick={() => open(cityRef(p))}>{p.name}</button>
              ))}
            </div>
          </div>
        )}
      </div>

      {sel && desktop && (
        <aside className="relative z-20 w-[440px] shrink-0 overflow-y-auto border-l border-line bg-panel" aria-label="Location profile">
          {profile}
        </aside>
      )}
      {sel && !desktop && (
        <aside
          className="absolute inset-x-0 bottom-0 z-30 flex flex-col rounded-t-2xl border-t border-line bg-panel shadow-[0_-12px_40px_rgba(0,0,0,0.5)]"
          style={{ height: full ? "88%" : "50%" }}
          aria-label="Location profile"
        >
          <button className="grid h-7 w-full shrink-0 place-items-center" onClick={() => setFull((f) => !f)} aria-label={full ? "Collapse panel" : "Expand panel"}>
            <span className="h-1.5 w-12 rounded-full bg-[#33466f]" />
          </button>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{profile}</div>
        </aside>
      )}

      {compare && <CompareView initialA={compare.a} onClose={() => setCompare(null)} />}
    </div>
  );
}
