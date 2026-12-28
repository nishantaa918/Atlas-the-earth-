"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SatelliteMap, type MapMarker, type MapView, type Overlays } from "./SatelliteMap";
import { SearchBox } from "./SearchBox";
import { SaveButton } from "./SaveButton";
import { Async, KindBadge, Section, SourceFooter, Stat, Unavailable } from "./ui";
import { AnnualTrendChart, ClimateNormalsChart, Co2Chart, GistempChart } from "./charts";
import { ClimateStats, aqiBand } from "./PlaceProfile";
import { GIBS_LAYERS, REGIONS, SECTION_GROUPS, type GibsLayer } from "@/data/gibs";
import { FEATURES } from "@/data/features";
import { qs, useApi, fetchApi } from "@/lib/api";
import { addDays, fmtDate, fmtNum, isoDay } from "@/lib/format";
import type { PlaceRef } from "@/lib/types";
import type { ClimateSummary } from "@/lib/climate";
import type { Weather, AirQuality } from "@/server/providers/openmeteo";
import type { EonetEvent } from "@/server/providers/nasa";
import type { Quake, FirmsPoint } from "@/server/providers/earthdata";
import { fmtCoords } from "@/lib/geo";

type Caps = Record<string, { start: string; end: string; period: string } | null>;
type SectionId = "satellite" | "atmosphere" | "oceans" | "land" | "wildfires" | "climate" | "events";

const SECTIONS: { id: SectionId; label: string; blurb: string }[] = [
  { id: "satellite", label: "Satellite imagery", blurb: "Daily true-colour views of Earth from NASA/NOAA satellites. Pick a date, compare two dates side by side, and zoom to your region." },
  { id: "atmosphere", label: "Atmosphere", blurb: "Aerosols, pollutants, cloud and air temperature from satellite instruments and reanalysis. Select a layer to see what each measures and its limits." },
  { id: "oceans", label: "Oceans", blurb: "Sea-surface temperature, sea ice and ocean context. Warm and cold currents, upwelling and El Niño patterns appear in the temperature layer." },
  { id: "land", label: "Land & vegetation", blurb: "Vegetation greenness (NDVI), land-surface temperature and night lights – indicators of seasons, drought, heat and human presence." },
  { id: "wildfires", label: "Wildfires", blurb: "VIIRS active-fire detections over daily true-colour imagery, plus open fire events tracked by NASA EONET. Smoke plumes are visible in the imagery." },
  { id: "climate", label: "Climate", blurb: "Long-term records: global temperature (NASA GISTEMP), atmospheric CO₂ (NOAA) and any place's 75-year temperature history (ERA5)." },
  { id: "events", label: "Events & geology", blurb: "Open natural events from NASA EONET and recent earthquakes from USGS, mapped with links to the original agencies." },
];

const EVENT_CATS = [
  { id: "", label: "All" }, { id: "wildfires", label: "Wildfires" }, { id: "severeStorms", label: "Storms" }, { id: "volcanoes", label: "Volcanoes" },
  { id: "floods", label: "Floods" }, { id: "seaLakeIce", label: "Sea & lake ice" }, { id: "dustHaze", label: "Dust & haze" },
];
const CAT_COLOR: Record<string, string> = { wildfires: "#ff8a3d", severeStorms: "#4aa8ff", volcanoes: "#ff5d6c", floods: "#2dd4e6", seaLakeIce: "#c8e6ff", dustHaze: "#d8b365", drought: "#f2b45a" };

const clampStr = (s: string, lo: string, hi: string) => (s < lo ? lo : s > hi ? hi : s);

function shift(date: string, dir: 1 | -1, monthly: boolean): string {
  if (!monthly) return addDays(date, dir);
  const d = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + dir);
  return isoDay(d);
}

export function EarthView() {
  const [section, setSection] = useState<SectionId>("satellite");
  const [layerBy, setLayerBy] = useState<Record<string, string>>({});
  const [date, setDate] = useState("");
  const [cmp, setCmp] = useState<string | null>(null);
  const [overlays, setOverlays] = useState<Overlays>({ coast: false, labels: true, fires: false });
  const [view, setView] = useState<MapView>({ lat: 20, lon: 10, zoom: 2 });
  const [probe, setProbe] = useState<{ lat: number; lon: number } | null>(null);
  const [evCat, setEvCat] = useState("");
  const [quakes, setQuakes] = useState(true);
  const caps = useApi<Caps>("/api/earth/gibs");

  // Deep links: /earth?lat=&lon=&z=&layer=&date=&section=
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const lat = parseFloat(p.get("lat") ?? "");
    const lon = parseFloat(p.get("lon") ?? "");
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      setView({ lat, lon, zoom: Math.min(11, Math.max(2, parseFloat(p.get("z") ?? "7") || 7)) });
      setProbe({ lat, lon });
    }
    const layer = p.get("layer");
    const lyr = GIBS_LAYERS.find((l) => l.id === layer);
    if (lyr) {
      const sec = (Object.keys(SECTION_GROUPS) as SectionId[]).find((s) => SECTION_GROUPS[s].includes(lyr.group)) ?? "satellite";
      setSection(sec);
      setLayerBy({ [sec]: lyr.id });
    }
    const d = p.get("date");
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) setDate(d);
    const s = p.get("section") as SectionId | null;
    if (s && SECTIONS.some((x) => x.id === s)) setSection(s);
  }, []);

  const isMap = section !== "climate";
  const groups = SECTION_GROUPS[section] ?? [];
  const layers = useMemo(
    () => GIBS_LAYERS.filter((l) => groups.includes(l.group) && (caps.status !== "ok" || caps.data?.[l.id] !== null)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [section, caps.status, caps.data],
  );
  const layer: GibsLayer | null = (isMap && section !== "events" ? (layers.find((l) => l.id === layerBy[section]) ?? layers[0]) : null) ?? null;
  const range = layer ? caps.data?.[layer.id] : null;
  const yesterday = addDays(isoDay(new Date()), -1);
  const maxDate = range?.end || yesterday;
  const minDate = range?.start || "2000-02-24";
  const latestUsable = layer && layer.time === "daily" ? clampStr(addDays(maxDate, -1), minDate, maxDate) : maxDate; // newest day is often still incomplete
  const eff = date ? clampStr(date, minDate, maxDate) : latestUsable;
  const monthly = layer?.time === "monthly";
  const cmpEff = cmp && layer && layer.time !== "static" ? clampStr(cmp, minDate, maxDate) : null;

  const events = useApi<EonetEvent[]>(section === "wildfires" ? "/api/earth/events?category=wildfires" : section === "events" ? `/api/earth/events${evCat ? `?category=${evCat}` : ""}` : null);
  const quakeState = useApi<Quake[]>(section === "events" && quakes ? "/api/earth/quakes?feed=4.5_week" : null);
  const [firms, setFirms] = useState<{ pts?: FirmsPoint[]; err?: string; busy?: boolean }>({});

  const markers = useMemo<MapMarker[]>(() => {
    const out: MapMarker[] = [];
    for (const e of events.data ?? []) out.push({ id: e.id, lat: e.lat, lon: e.lon, title: `${e.title} (${e.category}, ${fmtDate(e.date)})`, color: CAT_COLOR[e.categoryId] ?? "#f2b45a", radius: 7, href: e.link });
    if (section === "events") for (const q of quakeState.data ?? []) out.push({ id: q.id, lat: q.lat, lon: q.lon, title: `M ${q.mag?.toFixed(1)} · ${q.place} · depth ${q.depthKm.toFixed(0)} km`, color: "#e8eefb", radius: Math.max(4, (q.mag ?? 4) * 1.4), href: q.url });
    if (section === "wildfires") for (const f of firms.pts ?? []) out.push({ id: `${f.lat},${f.lon},${f.time}`, lat: f.lat, lon: f.lon, title: `Active fire detection ${f.date} ${f.time} UTC${f.frp != null ? ` · FRP ${f.frp} MW` : ""}`, color: "#ff3d2e", radius: 3 });
    return out;
  }, [events.data, quakeState.data, firms.pts, section]);

  useEffect(() => setFirms({}), [section]);

  const onSection = (s: SectionId) => {
    setSection(s);
    setCmp(null);
    setOverlays((o) => ({ ...o, fires: s === "wildfires" }));
    if (s === "wildfires") setLayerBy((b) => ({ ...b, wildfires: "VIIRS_NOAA20_CorrectedReflectance_TrueColor" }));
  };

  const place = (p: PlaceRef) => {
    setView({ lat: p.lat, lon: p.lon, zoom: p.kind === "country" ? 5 : p.kind === "feature" ? 6 : 9 });
    setProbe({ lat: p.lat, lon: p.lon });
  };

  const loadFirms = async () => {
    setFirms({ busy: true });
    const span = 360 / Math.pow(2, view.zoom);
    const q = qs({ west: Math.max(-180, view.lon - span).toFixed(2), east: Math.min(180, view.lon + span).toFixed(2), south: Math.max(-90, view.lat - span / 2).toFixed(2), north: Math.min(90, view.lat + span / 2).toFixed(2) });
    try {
      const r = await fetchApi<FirmsPoint[]>(`/api/earth/firms?${q}`);
      setFirms({ pts: r.data });
    } catch (e) {
      setFirms({ err: e instanceof Error ? e.message : "FIRMS request failed" });
    }
  };

  const info = SECTIONS.find((s) => s.id === section)!;

  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 border-b border-line px-3 pb-2 pt-3 md:px-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-tight">Earth science centre</h1>
          <p className="hidden text-xs text-muted md:block">NASA GIBS · NASA EONET · USGS · NOAA · NASA GISS · Copernicus ERA5</p>
        </div>
        <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Earth sections">
          {SECTIONS.map((s) => (
            <button key={s.id} role="tab" aria-selected={section === s.id} aria-pressed={section === s.id} className={`chip ${section === s.id ? "on" : ""}`} onClick={() => onSection(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
      </header>

      {section === "climate" ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 md:p-5">
          <ClimatePanel blurb={info.blurb} />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
          <div className="relative h-[54vh] shrink-0 md:h-auto md:flex-1">
            {caps.status === "loading" ? (
              <div className="grid h-full place-items-center text-sm text-muted">Loading NASA imagery catalogue…</div>
            ) : (
              <SatelliteMap layer={layer} date={eff} compareDate={cmpEff} overlays={overlays} view={view} onView={setView} onPick={(lat, lon) => setProbe({ lat, lon })} markers={markers} probe={probe} />
            )}
          </div>
          <aside className="w-full space-y-3 p-3 md:w-[400px] md:shrink-0 md:overflow-y-auto md:border-l md:border-line md:p-4" aria-label="Layer controls and information">
            <p className="text-sm text-muted">{info.blurb}</p>
            <SearchBox onSelect={place} placeholder="Go to a place…" compact />
            <div className="flex flex-wrap gap-1.5">
              {REGIONS.map((r) => (
                <button key={r.name} className="chip" onClick={() => setView({ lat: r.lat, lon: r.lon, zoom: r.zoom })}>{r.name}</button>
              ))}
            </div>

            {section !== "events" && layer && (
              <Section title="Layer & date">
                <div className="space-y-3">
                  <label className="block">
                    <span className="label">Imagery layer</span>
                    <select className="input mt-1" value={layer.id} onChange={(e) => setLayerBy((b) => ({ ...b, [section]: e.target.value }))}>
                      {layers.map((l) => (<option key={l.id} value={l.id}>{l.title}</option>))}
                    </select>
                  </label>
                  {layer.time !== "static" ? (
                    <div>
                      <span className="label">Observation date {monthly ? "(monthly product)" : ""}</span>
                      <div className="mt-1 flex items-center gap-1.5">
                        <button className="btn !px-3" aria-label="Previous" onClick={() => setDate(clampStr(shift(eff, -1, monthly), minDate, maxDate))}>‹</button>
                        <input type="date" className="input" min={minDate} max={maxDate} value={eff} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Observation date" />
                        <button className="btn !px-3" aria-label="Next" onClick={() => setDate(clampStr(shift(eff, 1, monthly), minDate, maxDate))}>›</button>
                      </div>
                      <p className="mt-1 text-xs text-muted">Available {range ? `${range.start} → ${range.end}` : "dates unknown (catalogue unreachable)"}.{" "}<button className="text-accent underline" onClick={() => setDate("")}>Jump to latest</button></p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <button className={`chip ${cmp ? "on" : ""}`} aria-pressed={!!cmp} onClick={() => setCmp(cmp ? null : clampStr(addDays(eff, -365), minDate, maxDate))}>⇆ Compare with another date</button>
                        {cmp && [["1 week", 7], ["1 month", 30], ["1 year", 365], ["5 years", 1826]].map(([l, d]) => (
                          <button key={l as string} className="chip" onClick={() => setCmp(clampStr(addDays(eff, -(d as number)), minDate, maxDate))}>{l} before</button>
                        ))}
                      </div>
                      {cmp && (
                        <div className="mt-2">
                          <span className="label">“Before” date</span>
                          <input type="date" className="input mt-1" min={minDate} max={maxDate} value={cmpEff ?? ""} onChange={(e) => e.target.value && setCmp(e.target.value)} aria-label="Comparison date" />
                          <p className="mt-1 text-xs text-muted">Maps are synchronised – pan or zoom either one. Seasonal and weather differences are expected between dates.</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-muted">This is a static reference mosaic – it has no observation date.</p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <button className="chip" aria-pressed={overlays.labels} onClick={() => setOverlays((o) => ({ ...o, labels: !o.labels }))}>Place labels</button>
                    <button className="chip" aria-pressed={overlays.coast} onClick={() => setOverlays((o) => ({ ...o, coast: !o.coast }))}>Coastlines</button>
                    <button className="chip" aria-pressed={overlays.fires} onClick={() => setOverlays((o) => ({ ...o, fires: !o.fires }))}>🔥 Active fires</button>
                  </div>
                  <SaveButton
                    item={{
                      id: `obs:${layer.id}:${layer.time === "static" ? "static" : eff}:${view.lat.toFixed(1)},${view.lon.toFixed(1)}:${Math.round(view.zoom)}`,
                      kind: "observation",
                      title: layer.title,
                      subtitle: `${layer.time === "static" ? "reference mosaic" : eff} · ${fmtCoords(view.lat, view.lon)}`,
                      data: { layerId: layer.id, date: eff, lat: view.lat, lon: view.lon, zoom: view.zoom },
                    }}
                  />
                </div>
              </Section>
            )}

            {layer && section !== "events" && (
              <Section title="About this layer" subtitle={layer.instrument}>
                <div className="space-y-2.5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <KindBadge kind={layer.kind} />
                    <span className="text-xs text-muted">{layer.time === "static" ? "No observation date" : `Showing ${monthly ? "month of" : "observations from"} ${monthly ? eff.slice(0, 7) : eff}`}</span>
                  </div>
                  <p className="leading-relaxed text-ink/90">{layer.what}</p>
                  {layer.units && <p className="text-xs text-muted"><b className="text-ink/80">Units:</b> {layer.units}</p>}
                  {layer.legend && (
                    <div>
                      <div className="h-2.5 rounded-full" style={{ background: layer.legend.gradient }} aria-hidden="true" />
                      <div className="mt-0.5 flex justify-between text-[11px] text-muted"><span>{layer.legend.from}</span><span>{layer.legend.to}</span></div>
                      <p className="text-[11px] text-muted">Colour scale is indicative; exact values are in the original product.</p>
                    </div>
                  )}
                  <p className="text-xs text-warn">Limitations: {layer.limitations}</p>
                  <p className="text-xs text-muted">Provider: NASA EOSDIS Global Imagery Browse Services (GIBS), as used in <a className="text-accent underline" href="https://worldview.earthdata.nasa.gov/" target="_blank" rel="noopener noreferrer">NASA Worldview</a>. Imagery is browse-quality, not full-resolution science data.</p>
                </div>
              </Section>
            )}

            {section === "wildfires" && (
              <Section title="Open fire events" subtitle="NASA EONET – wildfire events with an open status in the last 30 days">
                <Async state={events} what="Wildfire events">
                  {(list) => (
                    <ul className="max-h-60 divide-y divide-line overflow-y-auto text-sm">
                      {list.slice(0, 40).map((e) => (
                        <li key={e.id} className="py-1.5">
                          <button className="text-left hover:text-accent" onClick={() => setView({ lat: e.lat, lon: e.lon, zoom: 8 })}>{e.title}</button>
                          <div className="flex justify-between text-xs text-muted"><span>{fmtDate(e.date)} · {e.source ?? "source"}</span><a className="text-accent underline" href={e.link} target="_blank" rel="noopener noreferrer">source ↗</a></div>
                        </li>
                      ))}
                      {list.length === 0 && <li className="py-2 text-muted">No open wildfire events reported.</li>}
                    </ul>
                  )}
                </Async>
                <div className="mt-3 border-t border-line pt-3">
                  <p className="mb-2 text-xs text-muted">NASA FIRMS point detections for the current map view need a free <code>FIRMS_MAP_KEY</code> configured on the server.</p>
                  <button className="btn" onClick={loadFirms} disabled={firms.busy}>{firms.busy ? "Loading…" : "Load FIRMS detections in view"}</button>
                  {firms.err && <div className="mt-2"><Unavailable what="NASA FIRMS" reason={firms.err} /></div>}
                  {firms.pts && <p className="mt-2 text-xs text-muted">{firms.pts.length} VIIRS 375 m detections (last 24 h, max 2,000) shown in red. Heat sources include non-wildfire industrial flares.</p>}
                </div>
              </Section>
            )}

            {section === "events" && (
              <>
                <Section title="Natural events" subtitle="Open events, last 30 days (NASA EONET)">
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {EVENT_CATS.map((c) => (<button key={c.id} className={`chip ${evCat === c.id ? "on" : ""}`} aria-pressed={evCat === c.id} onClick={() => setEvCat(c.id)}>{c.label}</button>))}
                  </div>
                  <Async state={events} what="Natural events">
                    {(list) => (
                      <ul className="max-h-72 divide-y divide-line overflow-y-auto text-sm">
                        {list.slice(0, 60).map((e) => (
                          <li key={e.id} className="py-1.5">
                            <button className="text-left hover:text-accent" onClick={() => setView({ lat: e.lat, lon: e.lon, zoom: 6 })}>{e.title}</button>
                            <div className="flex justify-between text-xs text-muted"><span>{e.category} · {fmtDate(e.date)}</span><a className="text-accent underline" href={e.link} target="_blank" rel="noopener noreferrer">source ↗</a></div>
                          </li>
                        ))}
                        {list.length === 0 && <li className="py-2 text-muted">No open events in this category.</li>}
                      </ul>
                    )}
                  </Async>
                </Section>
                <Section title="Earthquakes" subtitle="USGS – magnitude 4.5+, past 7 days (white circles)">
                  <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={quakes} onChange={(e) => setQuakes(e.target.checked)} /> Show earthquakes on the map</label>
                  {quakes && (
                    <Async state={quakeState} what="Earthquakes">
                      {(list) => (
                        <ul className="max-h-60 divide-y divide-line overflow-y-auto text-sm">
                          {list.slice(0, 30).map((q) => (
                            <li key={q.id} className="flex items-center justify-between gap-2 py-1.5">
                              <button className="truncate text-left hover:text-accent" onClick={() => setView({ lat: q.lat, lon: q.lon, zoom: 6 })}>M {q.mag?.toFixed(1)} · {q.place}</button>
                              <span className="shrink-0 text-xs text-muted">{fmtDate(q.time, true)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </Async>
                  )}
                  <QuakeRange />
                  <p className="mt-2 text-xs text-muted">Earthquakes outline tectonic plate boundaries: the Pacific “Ring of Fire”, the Alpine–Himalayan belt and mid-ocean ridges. Volcano events appear in the natural events list.</p>
                </Section>
              </>
            )}

            {section === "oceans" && (
              <Section title="Ocean reference" subtitle="Catalogue values – approximate">
                <ul className="divide-y divide-line text-sm">
                  {FEATURES.filter((f) => f.category === "ocean" || f.category === "sea").slice(0, 9).map((f) => (
                    <li key={f.id} className="flex justify-between gap-2 py-1.5"><button className="text-left hover:text-accent" onClick={() => setView({ lat: f.lat, lon: f.lon, zoom: 3 })}>{f.name}</button><span className="text-xs text-muted">{f.metrics?.[0]?.value}</span></li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted">Oceans cover ~71% of Earth and absorb most of the excess heat from greenhouse warming. SST maps show currents (Gulf Stream, Kuroshio), upwelling zones and El Niño/La Niña patterns. Wikipedia-sourced details are in the Explore feature profiles.</p>
              </Section>
            )}

            {probe && section !== "events" && <ProbePanel probe={probe} view={view} onClose={() => setProbe(null)} />}
          </aside>
        </div>
      )}
    </div>
  );
}

function ProbePanel({ probe, view, onClose }: { probe: { lat: number; lon: number }; view: MapView; onClose: () => void }) {
  const q = qs({ lat: probe.lat.toFixed(3), lon: probe.lon.toFixed(3) });
  const w = useApi<Weather>(`/api/place/weather?${q}`);
  const a = useApi<AirQuality>(`/api/place/air?${q}`);
  void view;
  const ref: PlaceRef = { kind: "point", id: `p:${probe.lat.toFixed(3)},${probe.lon.toFixed(3)}`, name: "Dropped pin", lat: probe.lat, lon: probe.lon };
  return (
    <Section title="Location probe" subtitle={fmtCoords(probe.lat, probe.lon)} actions={<button className="text-sm text-accent" onClick={onClose}>Clear</button>}>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Temperature now" value={w.data ? `${fmtNum(w.data.current.temperature, 1)} °C` : w.status === "error" ? "Unavailable" : "…"} sub="Live model analysis" />
        <Stat label="Elevation" value={w.data?.elevation != null ? `${fmtNum(w.data.elevation)} m` : "—"} sub="Copernicus DEM" />
        <Stat label="US AQI" value={a.data?.usAqi ?? (a.status === "error" ? "n/a" : "…")} sub={a.data ? `${aqiBand(a.data.usAqi).label} · modelled (CAMS)` : undefined} tone={a.data ? aqiBand(a.data.usAqi).tone : undefined} />
        <Stat label="Humidity" value={w.data ? `${w.data.current.humidity} %` : "…"} />
      </div>
      <Link className="btn btn-primary mt-3 w-full" href={`/?p=${encodeURIComponent(JSON.stringify(ref))}`}>Open full profile in Explore</Link>
      <SourceFooter meta={[...w.meta.slice(0, 1), ...a.meta]} />
    </Section>
  );
}

function ClimatePanel({ blurb }: { blurb: string }) {
  const g = useApi<{ gistemp: { year: number; anomaly: number }[] | null; gistempError: string | null; co2: { t: number; ppm: number; trend: number | null }[] | null; co2Error: string | null }>("/api/earth/global");
  const [p, setP] = useState<PlaceRef | null>(null);
  const clim = useApi<ClimateSummary>(p ? `/api/place/climate?${qs({ lat: p.lat.toFixed(2), lon: p.lon.toFixed(2) })}` : null);
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <p className="text-sm text-muted">{blurb}</p>
      <Async state={g} what="Global climate records" skeleton={5} hideSources>
        {(d) => (
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Global surface temperature anomaly" subtitle="NASA GISTEMP v4, annual mean, relative to 1951–1980">
              {d.gistemp ? (
                <>
                  <GistempChart data={d.gistemp} />
                  <p className="mt-2 text-xs text-muted">An <b>anomaly</b> is the difference from a baseline average, not an absolute temperature – it removes the effect of location and season. The final bar is for the latest (possibly incomplete) year. Latest value: {d.gistemp[d.gistemp.length - 1].year}: {d.gistemp[d.gistemp.length - 1].anomaly > 0 ? "+" : ""}{d.gistemp[d.gistemp.length - 1].anomaly} °C.</p>
                </>
              ) : <Unavailable what="NASA GISTEMP" reason={d.gistempError ?? undefined} />}
            </Section>
            <Section title="Atmospheric carbon dioxide" subtitle="NOAA GML, Mauna Loa Observatory, monthly mean (ppm)">
              {d.co2 ? (
                <>
                  <Co2Chart data={d.co2} />
                  <p className="mt-2 text-xs text-muted">The Keeling curve: yearly oscillation is the Northern Hemisphere growing season; the white line removes it. Latest monthly mean: {d.co2[d.co2.length - 1].ppm} ppm ({Math.floor(d.co2[d.co2.length - 1].t)}); first record in 1958: {d.co2[0].ppm} ppm. One station – representative of the well-mixed background atmosphere, not a global average.</p>
                </>
              ) : <Unavailable what="NOAA CO₂ record" reason={d.co2Error ?? undefined} />}
            </Section>
          </div>
        )}
      </Async>
      <SourceFooter meta={g.meta} cachedAt={g.fromCache ? g.cachedAt : undefined} stale={g.stale} />
      <Section title="Temperature history of any place" subtitle="ERA5 reanalysis, 1950 → last full year">
        <div className="max-w-xl"><SearchBox onSelect={setP} placeholder="Search a city or place…" compact /></div>
        {p && (
          <div className="mt-4 space-y-3">
            <h4 className="font-medium">{p.name}{p.country ? `, ${p.country}` : ""}</h4>
            <Async state={clim} what="Climate history" skeleton={4}>
              {(c) => (
                <div className="space-y-3">
                  <ClimateStats c={c} />
                  <div className="grid gap-4 lg:grid-cols-2"><ClimateNormalsChart c={c} /><AnnualTrendChart c={c} /></div>
                </div>
              )}
            </Async>
          </div>
        )}
        {!p && <p className="mt-3 text-sm text-muted">Pick a place to see its seasonal climate and its long-term temperature trend.</p>}
      </Section>
    </div>
  );
}

function QuakeRange() {
  const today = isoDay(new Date());
  const [start, setStart] = useState(addDays(today, -30));
  const [end, setEnd] = useState(today);
  const [minMag, setMinMag] = useState("5");
  const [go, setGo] = useState(0);
  const state = useApi<Quake[]>(go > 0 ? `/api/earth/quakes/range?${qs({ start, end, minMag })}` : null);
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="label mb-2">Historical window (USGS FDSN)</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="label">From</span><input type="date" className="input mt-1" value={start} max={end} onChange={(e) => setStart(e.target.value)} /></label>
        <label className="block"><span className="label">To</span><input type="date" className="input mt-1" value={end} min={start} max={today} onChange={(e) => setEnd(e.target.value)} /></label>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <label className="flex items-center gap-1.5 text-sm">Min magnitude
          <select className="input !w-auto !min-h-[38px]" value={minMag} onChange={(e) => setMinMag(e.target.value)}>
            {[3, 4, 4.5, 5, 5.5, 6, 7].map((m) => <option key={m} value={m}>M {m}+</option>)}
          </select>
        </label>
        <button className="btn btn-primary" onClick={() => setGo((g) => g + 1)}>Query</button>
      </div>
      {go > 0 && (
        <div className="mt-2">
          <Async state={state} what="Historical earthquakes" skeleton={2} hideSources>
            {(list) => (
              list.length === 0 ? (
                <p className="text-sm text-muted">No earthquakes of magnitude {minMag}+ in this window.</p>
              ) : (
                <ul className="max-h-48 divide-y divide-line overflow-y-auto text-sm">
                  {list.slice(0, 40).map((q) => (
                    <li key={q.id} className="flex items-center justify-between gap-2 py-1.5">
                      <span className="truncate">M {q.mag?.toFixed(1)} · {q.place}</span>
                      <span className="shrink-0 text-xs text-muted">{fmtDate(q.time)}</span>
                    </li>
                  ))}
                </ul>
              )
            )}
          </Async>
          <SourceFooter meta={state.meta} cachedAt={state.fromCache ? state.cachedAt : undefined} stale={state.stale} />
        </div>
      )}
    </div>
  );
}
