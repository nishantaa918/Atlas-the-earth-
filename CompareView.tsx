"use client";
import { useMemo, useState } from "react";
import type { PlaceRef } from "@/lib/types";
import { qs, useApi } from "@/lib/api";
import type { Weather } from "@/server/providers/openmeteo";
import type { WikiSummary } from "@/server/providers/wiki";
import type { DatedQuantity } from "@/lib/wikidata";
import type { ClimateSummary } from "@/lib/climate";
import { SearchBox } from "./SearchBox";
import { CompareClimateChart } from "./charts";
import { CloseButton, Section, SourceFooter, Unavailable, Loading } from "./ui";
import { haversineKm, bearingDeg, compass, fmtCoords } from "@/lib/geo";
import { fmtNum, localTimeIn, utcOffsetLabel } from "@/lib/format";
import { useGeoData } from "@/lib/geodata";
import type { CountryData } from "./CountryProfile";
import { ind } from "./CountryProfile";

function annual(c?: ClimateSummary) {
  if (!c) return { t: null as number | null, p: null as number | null };
  const t = c.normals.filter((n) => n.tMean != null);
  const p = c.normals.filter((n) => n.pTotal != null);
  return {
    t: t.length === 12 ? t.reduce((s, n) => s + (n.tMean as number), 0) / 12 : null,
    p: p.length === 12 ? p.reduce((s, n) => s + (n.pTotal as number), 0) : null,
  };
}

function usePlaceBundle(p: PlaceRef | null) {
  const pin = p?.name === "Dropped pin";
  const lat = p ? p.lat.toFixed(2) : null;
  const lon = p ? p.lon.toFixed(2) : null;
  const weather = useApi<Weather>(p ? `/api/place/weather?${qs({ lat, lon })}` : null);
  const climate = useApi<ClimateSummary>(p ? `/api/place/climate?${qs({ lat, lon })}` : null);
  const overview = useApi<{ wiki: WikiSummary | null; population: DatedQuantity | null }>(
    p && !pin && p.kind !== "country" && p.kind !== "feature" ? `/api/place/overview?${qs({ name: p.name, admin1: p.admin1, country: p.country, lat: p.lat, lon: p.lon })}` : null,
  );
  return { weather, climate, overview };
}

function Row({ label, a, b, note }: { label: string; a: React.ReactNode; b: React.ReactNode; note?: string }) {
  return (
    <tr className="border-t border-line align-top">
      <th scope="row" className="w-[28%] py-2 pr-2 text-left text-xs font-medium text-muted">{label}</th>
      <td className="py-2 pr-2 text-sm">{a}</td>
      <td className="py-2 text-sm">{b}</td>
      {note !== undefined && <td className="hidden" />}
    </tr>
  );
}

function PlacesCompare({ initialA }: { initialA: PlaceRef | null }) {
  const [a, setA] = useState<PlaceRef | null>(initialA && initialA.kind !== "country" ? initialA : null);
  const [b, setB] = useState<PlaceRef | null>(null);
  const A = usePlaceBundle(a);
  const B = usePlaceBundle(b);
  const now = new Date();
  const aa = annual(A.climate.data);
  const bb = annual(B.climate.data);
  const dist = a && b ? haversineKm(a.lat, a.lon, b.lat, b.lon) : null;
  const popOf = (p: PlaceRef | null, ov: typeof A.overview) => {
    if (!p) return null;
    const w = ov.data?.population;
    if (w) return { v: w.value, label: `Wikidata, ${w.year ?? "year not recorded"}` };
    if (p.population) return { v: p.population, label: "GeoNames, year not provided" };
    return null;
  };
  const pa = popOf(a, A.overview);
  const pb = popOf(b, B.overview);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="label mb-1">Place A</p>
          {a ? <Chosen p={a} onClear={() => setA(null)} /> : <SearchBox onSelect={(p) => setA(p)} placeholder="Search place A…" compact />}
        </div>
        <div>
          <p className="label mb-1">Place B</p>
          {b ? <Chosen p={b} onClear={() => setB(null)} /> : <SearchBox onSelect={(p) => setB(p)} placeholder="Search place B…" compact />}
        </div>
      </div>
      {!(a && b) && <p className="text-sm text-muted">Choose two locations – cities, features or coordinates – to compare distance, elevation, time zones, population, current weather and climate.</p>}
      {a && b && (
        <>
          <Section title="Distance">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-line bg-[#0a1330] p-3"><div className="label">Great-circle</div><div className="text-lg font-semibold">{fmtNum(dist)} km</div></div>
              <div className="rounded-xl border border-line bg-[#0a1330] p-3"><div className="label">Miles</div><div className="text-lg font-semibold">{fmtNum((dist ?? 0) * 0.621371)}</div></div>
              <div className="rounded-xl border border-line bg-[#0a1330] p-3"><div className="label">Initial bearing</div><div className="text-lg font-semibold">{compass(bearingDeg(a.lat, a.lon, b.lat, b.lon))} {Math.round(bearingDeg(a.lat, a.lon, b.lat, b.lon))}°</div></div>
            </div>
            <p className="mt-2 text-xs text-muted">Shortest path over a spherical Earth (haversine, R = 6,371 km). Travel distance by road or air will be longer.</p>
          </Section>
          <Section title="Side by side">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px]">
                <thead>
                  <tr className="text-left text-sm"><th /><th className="pb-2 font-semibold text-accent">{a.name}</th><th className="pb-2 font-semibold text-warn">{b.name}</th></tr>
                </thead>
                <tbody>
                  <Row label="Coordinates" a={<span className="font-mono text-xs">{fmtCoords(a.lat, a.lon)}</span>} b={<span className="font-mono text-xs">{fmtCoords(b.lat, b.lon)}</span>} />
                  <Row label="Elevation (DEM)" a={A.weather.data?.elevation != null ? `${fmtNum(A.weather.data.elevation)} m` : stateText(A.weather.status)} b={B.weather.data?.elevation != null ? `${fmtNum(B.weather.data.elevation)} m` : stateText(B.weather.status)} />
                  <Row label="Time zone" a={A.weather.data ? `${A.weather.data.timezone} (${utcOffsetLabel(A.weather.data.utcOffsetSeconds)})` : stateText(A.weather.status)} b={B.weather.data ? `${B.weather.data.timezone} (${utcOffsetLabel(B.weather.data.utcOffsetSeconds)})` : stateText(B.weather.status)} />
                  <Row label="Local time now" a={localTimeIn(A.weather.data?.timezone, now) ?? "—"} b={localTimeIn(B.weather.data?.timezone, now) ?? "—"} />
                  <Row label="Time difference" a={A.weather.data && B.weather.data ? `${(B.weather.data.utcOffsetSeconds - A.weather.data.utcOffsetSeconds) / 3600 >= 0 ? "+" : ""}${(B.weather.data.utcOffsetSeconds - A.weather.data.utcOffsetSeconds) / 3600} h (B relative to A)` : "—"} b="" />
                  <Row label="Population" a={pa ? <>{fmtNum(pa.v)}<div className="text-[11px] text-muted">{pa.label}</div></> : "Unavailable"} b={pb ? <>{fmtNum(pb.v)}<div className="text-[11px] text-muted">{pb.label}</div></> : "Unavailable"} />
                  <Row label="Temperature now (live analysis)" a={A.weather.data ? `${fmtNum(A.weather.data.current.temperature, 1)} °C · ${A.weather.data.current.humidity}% RH` : stateText(A.weather.status)} b={B.weather.data ? `${fmtNum(B.weather.data.current.temperature, 1)} °C · ${B.weather.data.current.humidity}% RH` : stateText(B.weather.status)} />
                  <Row label="Mean annual temp (1991–2020, ERA5)" a={aa.t != null ? `${fmtNum(aa.t, 1)} °C` : stateText(A.climate.status)} b={bb.t != null ? `${fmtNum(bb.t, 1)} °C` : stateText(B.climate.status)} />
                  <Row label="Annual precipitation (1991–2020, ERA5)" a={aa.p != null ? `${fmtNum(aa.p)} mm` : stateText(A.climate.status)} b={bb.p != null ? `${fmtNum(bb.p)} mm` : stateText(B.climate.status)} />
                </tbody>
              </table>
            </div>
            {pa && pb && pa.label !== pb.label && (
              <p className="mt-2 rounded-lg border border-[#6b5320] bg-[#241b08] p-2 text-xs text-warn">Population figures come from different sources or reference years (shown under each value), so they are indicative rather than strictly comparable. City limits also differ between sources (city proper vs. urban area).</p>
            )}
            <p className="mt-2 text-xs text-muted">Current temperature is a live model analysis; climate figures are 30-year reanalysis averages. They answer different questions – “what is it like now” vs “what is it usually like” – and should not be subtracted from one another.</p>
          </Section>
          <Section title="Seasonal temperature comparison" subtitle="Monthly mean temperature, 1991–2020 (ERA5 reanalysis)">
            {A.climate.data && B.climate.data ? <CompareClimateChart a={A.climate.data} b={B.climate.data} nameA={a.name} nameB={b.name} /> : A.climate.status === "error" || B.climate.status === "error" ? <Unavailable what="Climate comparison" reason="One of the climate series could not be loaded." /> : <Loading lines={4} />}
            <SourceFooter meta={[...A.climate.meta.slice(0, 1), ...A.weather.meta.slice(0, 1)]} />
          </Section>
        </>
      )}
    </div>
  );
}

const stateText = (s: string) => (s === "loading" ? "…" : "Unavailable");

function Chosen({ p, onClear }: { p: PlaceRef; onClear: () => void }) {
  return (
    <div className="flex min-h-[44px] items-center justify-between rounded-xl border border-line bg-[#0b1431] px-3">
      <span className="truncate text-sm">{p.longName ?? p.name}<span className="text-muted"> · {[p.admin1, p.country].filter(Boolean).join(", ") || fmtCoords(p.lat, p.lon)}</span></span>
      <button className="ml-2 text-sm text-accent" onClick={onClear}>Change</button>
    </div>
  );
}

function CountriesCompare({ initialA }: { initialA: PlaceRef | null }) {
  const { data: geo } = useGeoData();
  const list = useMemo(() => (geo ? geo.countries.filter((c) => c.properties.a3).sort((x, y) => x.properties.long.localeCompare(y.properties.long)) : []), [geo]);
  const [a, setA] = useState<string>(initialA?.kind === "country" ? (initialA.cc ?? "") : "");
  const [b, setB] = useState<string>("");
  const nameOf = (cc: string) => list.find((c) => c.properties.a3 === cc)?.properties.long ?? cc;
  const A = useApi<CountryData>(a ? `/api/country?${qs({ cc: a, name: nameOf(a) })}` : null);
  const B = useApi<CountryData>(b ? `/api/country?${qs({ cc: b, name: nameOf(b) })}` : null);
  const cA = useApi<ClimateSummary>(A.data?.wb.lat != null ? `/api/place/climate?${qs({ lat: A.data.wb.lat.toFixed(2), lon: A.data.wb.lon?.toFixed(2) })}` : null);
  const cB = useApi<ClimateSummary>(B.data?.wb.lat != null ? `/api/place/climate?${qs({ lat: B.data.wb.lat.toFixed(2), lon: B.data.wb.lon?.toFixed(2) })}` : null);

  const rows: { key: string; label: string; unit: string; digits: number }[] = [
    { key: "area", label: "Land area", unit: "km²", digits: 0 },
    { key: "population", label: "Population", unit: "", digits: 0 },
    { key: "density", label: "Population density", unit: "/km² land", digits: 1 },
    { key: "forest", label: "Forest cover", unit: "% land", digits: 1 },
    { key: "arable", label: "Arable land", unit: "% land", digits: 1 },
    { key: "below5m", label: "Land below 5 m elevation", unit: "% land", digits: 1 },
    { key: "precip", label: "Avg annual precipitation", unit: "mm", digits: 0 },
    { key: "pm25", label: "PM2.5 exposure", unit: "µg/m³", digits: 1 },
  ];
  const ready = A.data && B.data;
  const cell = (d: CountryData | undefined, key: string, digits: number, unit: string) => {
    const i = d ? ind(d, key) : undefined;
    return i?.value != null ? <>{fmtNum(i.value, digits)} <span className="text-xs text-muted">{unit}</span><div className="text-[11px] text-muted">{i.year}</div></> : <span className="text-muted">Unavailable</span>;
  };
  const sel = (v: string, set: (x: string) => void, label: string) => (
    <label className="block">
      <span className="label">{label}</span>
      <select className="input mt-1" value={v} onChange={(e) => set(e.target.value)}>
        <option value="">Choose a country…</option>
        {list.map((c) => <option key={c.properties.a3} value={c.properties.a3 ?? ""}>{c.properties.long}</option>)}
      </select>
    </label>
  );
  const annA = annual(cA.data);
  const annB = annual(cB.data);
  const yearsDiffer = ready && rows.some((r) => ind(A.data!, r.key)?.year !== ind(B.data!, r.key)?.year);
  const bar = (key: string) => {
    const x = ind(A.data!, key)?.value;
    const y = ind(B.data!, key)?.value;
    if (x == null || y == null) return null;
    const m = Math.max(x, y);
    return (
      <div className="mt-1 space-y-1" aria-hidden="true">
        <div className="h-1.5 rounded bg-accent" style={{ width: `${Math.max(2, (x / m) * 100)}%` }} />
        <div className="h-1.5 rounded bg-warn" style={{ width: `${Math.max(2, (y / m) * 100)}%` }} />
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">{sel(a, setA, "Country A")}{sel(b, setB, "Country B")}</div>
      {!ready && <p className="text-sm text-muted">Choose two countries to compare area, population, density, land and climate characteristics.</p>}
      {(A.status === "loading" || B.status === "loading") && <Loading lines={3} />}
      {(A.status === "error" || B.status === "error") && <Unavailable what="Country data" reason={A.error ?? B.error} />}
      {ready && (
        <>
          <Section title="Key figures" subtitle="World Bank – most recent value per indicator; the reference year is shown under each value">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px]">
                <thead><tr className="text-left text-sm"><th /><th className="pb-2 font-semibold text-accent">{nameOf(a)}</th><th className="pb-2 font-semibold text-warn">{nameOf(b)}</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key} className="border-t border-line align-top">
                      <th scope="row" className="w-[30%] py-2 pr-2 text-left text-xs font-medium text-muted">{r.label}{["area", "population"].includes(r.key) && bar(r.key)}</th>
                      <td className="py-2 pr-2 text-sm">{cell(A.data, r.key, r.digits, r.unit)}</td>
                      <td className="py-2 text-sm">{cell(B.data, r.key, r.digits, r.unit)}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-line"><th scope="row" className="py-2 text-left text-xs font-medium text-muted">Capital elevation</th><td className="py-2 text-sm">{A.data!.capitalElevation != null ? `${fmtNum(A.data!.capitalElevation)} m` : "—"} <span className="text-xs text-muted">{A.data!.wb.capital}</span></td><td className="py-2 text-sm">{B.data!.capitalElevation != null ? `${fmtNum(B.data!.capitalElevation)} m` : "—"} <span className="text-xs text-muted">{B.data!.wb.capital}</span></td></tr>
                  <tr className="border-t border-line"><th scope="row" className="py-2 text-left text-xs font-medium text-muted">Highest point</th><td className="py-2 text-sm">{A.data!.highestPoint ? `${A.data!.highestPoint.name}${A.data!.highestPoint.elevation != null ? ` · ${fmtNum(A.data!.highestPoint.elevation)} m` : ""}` : "Unavailable"}</td><td className="py-2 text-sm">{B.data!.highestPoint ? `${B.data!.highestPoint.name}${B.data!.highestPoint.elevation != null ? ` · ${fmtNum(B.data!.highestPoint.elevation)} m` : ""}` : "Unavailable"}</td></tr>
                  <tr className="border-t border-line"><th scope="row" className="py-2 text-left text-xs font-medium text-muted">Capital mean temp / precip (1991–2020)</th><td className="py-2 text-sm">{annA.t != null ? `${fmtNum(annA.t, 1)} °C · ${fmtNum(annA.p)} mm` : stateText(cA.status)}</td><td className="py-2 text-sm">{annB.t != null ? `${fmtNum(annB.t, 1)} °C · ${fmtNum(annB.p)} mm` : stateText(cB.status)}</td></tr>
                  <tr className="border-t border-line"><th scope="row" className="py-2 text-left text-xs font-medium text-muted">Region / income</th><td className="py-2 text-sm">{A.data!.wb.region}<div className="text-[11px] text-muted">{A.data!.wb.incomeLevel}</div></td><td className="py-2 text-sm">{B.data!.wb.region}<div className="text-[11px] text-muted">{B.data!.wb.incomeLevel}</div></td></tr>
                </tbody>
              </table>
            </div>
            {yearsDiffer && <p className="mt-2 rounded-lg border border-[#6b5320] bg-[#241b08] p-2 text-xs text-warn">Some indicators have different reference years for the two countries (see the years under each value). Compare them with care.</p>}
            <p className="mt-2 text-xs text-muted">Bars show relative magnitude (blue = A, amber = B). Density is World Bank’s population per km² of <i>land</i> area. Capital climate is a single reference point, not a national average.</p>
            <SourceFooter meta={A.meta.slice(0, 1)} cachedAt={A.fromCache ? A.cachedAt : undefined} />
          </Section>
          <Section title="Climate of the capitals" subtitle="Monthly mean temperature 1991–2020 (ERA5 reanalysis)">
            {cA.data && cB.data ? <CompareClimateChart a={cA.data} b={cB.data} nameA={A.data!.wb.capital || nameOf(a)} nameB={B.data!.wb.capital || nameOf(b)} /> : cA.status === "error" || cB.status === "error" ? <Unavailable what="Climate" /> : <Loading lines={4} />}
            <SourceFooter meta={cA.meta.slice(0, 1)} />
          </Section>
        </>
      )}
    </div>
  );
}

export function CompareView({ initialA, onClose }: { initialA: PlaceRef | null; onClose: () => void }) {
  const [tab, setTab] = useState<"places" | "countries">(initialA?.kind === "country" ? "countries" : "places");
  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-[#050a18]/98 backdrop-blur" role="dialog" aria-modal="true" aria-label="Compare locations">
      <div className="flex items-center justify-between gap-3 border-b border-line p-3">
        <div className="flex items-center gap-1.5">
          <h2 className="mr-2 text-lg font-semibold">Compare</h2>
          <button className={`chip ${tab === "places" ? "on" : ""}`} aria-pressed={tab === "places"} onClick={() => setTab("places")}>Places</button>
          <button className={`chip ${tab === "countries" ? "on" : ""}`} aria-pressed={tab === "countries"} onClick={() => setTab("countries")}>Countries</button>
        </div>
        <CloseButton onClick={onClose} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-4xl">{tab === "places" ? <PlacesCompare initialA={initialA} /> : <CountriesCompare initialA={initialA} />}</div>
      </div>
    </div>
  );
}
