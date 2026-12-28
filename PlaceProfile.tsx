"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { PlaceRef } from "@/lib/types";
import { qs, useApi } from "@/lib/api";
import type { Weather, AirQuality } from "@/server/providers/openmeteo";
import type { NearbyFeature } from "@/server/providers/overpass";
import type { WikiSummary } from "@/server/providers/wiki";
import type { DatedQuantity } from "@/lib/wikidata";
import type { ClimateSummary } from "@/lib/climate";
import { fmtCoords, haversineKm, bearingDeg, compass } from "@/lib/geo";
import { addDays, fmtNum, fmtDate, localTimeIn, utcOffsetLabel, weatherCodeLabel } from "@/lib/format";
import { Async, KindBadge, Section, Stat, Unavailable, useNow, CloseButton, SourceFooter } from "./ui";
import { ClimateNormalsChart, AnnualTrendChart } from "./charts";
import { SaveButton } from "./SaveButton";
import { useGeoData } from "@/lib/geodata";
import { FEATURES, CATEGORY_LABEL } from "@/data/features";
import { gibsWmsUrl } from "@/data/gibs";

interface Overview {
  wiki: WikiSummary | null;
  history: WikiSummary | null;
  population: DatedQuantity | null;
  qid: string | null;
}

export function aqiBand(aqi: number | null): { label: string; tone: "good" | "warn" | "bad" | undefined } {
  if (aqi == null) return { label: "—", tone: undefined };
  if (aqi <= 50) return { label: "Good", tone: "good" };
  if (aqi <= 100) return { label: "Moderate", tone: "warn" };
  if (aqi <= 150) return { label: "Unhealthy for sensitive groups", tone: "warn" };
  if (aqi <= 200) return { label: "Unhealthy", tone: "bad" };
  if (aqi <= 300) return { label: "Very unhealthy", tone: "bad" };
  return { label: "Hazardous", tone: "bad" };
}

export function PlaceHeader({ title, subtitle, place, onClose, onCompare }: { title: string; subtitle?: string; place: PlaceRef; onClose: () => void; onCompare?: () => void }) {
  return (
    <header className="sticky top-0 z-10 -mx-4 -mt-4 mb-1 border-b border-line bg-[#070d22]/95 px-4 pb-3 pt-4 backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="label">{place.kind === "city" ? "City profile" : place.kind === "country" ? "Country profile" : place.kind === "feature" ? "Geographic feature" : "Location"}</p>
          <h2 className="truncate text-xl font-semibold tracking-tight">{title}</h2>
          {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
          <p className="mt-0.5 font-mono text-[12px] text-muted">{fmtCoords(place.lat, place.lon)}</p>
        </div>
        <CloseButton onClick={onClose} />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <SaveButton
          item={{
            id: place.id,
            kind: place.kind === "feature" ? "feature" : place.kind === "country" ? "country" : place.kind === "city" ? "city" : "point",
            title,
            subtitle,
            data: { place },
          }}
        />
        {onCompare && (
          <button className="btn" onClick={onCompare}>
            ⇄ Compare
          </button>
        )}
        <Link className="btn" href={`/earth?lat=${place.lat.toFixed(4)}&lon=${place.lon.toFixed(4)}&z=${place.kind === "country" ? 5 : 8}`}>
          🛰 Satellite
        </Link>
      </div>
    </header>
  );
}

export function PlaceProfile({ place, onClose, onCompare }: { place: PlaceRef; onClose: () => void; onCompare: () => void }) {
  const pin = place.name === "Dropped pin";
  const weather = useApi<Weather>(`/api/place/weather?${qs({ lat: place.lat, lon: place.lon })}`);
  const overview = useApi<Overview>(pin ? null : `/api/place/overview?${qs({ name: place.name, admin1: place.admin1, country: place.country, lat: place.lat, lon: place.lon })}`);
  const now = useNow(30000);
  const tz = weather.data?.timezone ?? place.timezone;
  const elevation = weather.data?.elevation ?? place.elevation ?? null;
  const wiki = overview.data?.wiki;
  const pop = overview.data?.population;

  const subtitle = [place.admin1, place.country].filter(Boolean).join(", ") || (pin ? "Selected point on the globe" : undefined);

  return (
    <div className="space-y-3 p-4 pt-4">
      <PlaceHeader title={pin ? "Dropped pin" : place.name} subtitle={subtitle} place={place} onClose={onClose} onCompare={onCompare} />

      <div className="grid grid-cols-2 gap-2">
        <Stat label="Local time" value={localTimeIn(tz, now) ?? "—"} sub={tz ? `${tz}${weather.data ? " · " + utcOffsetLabel(weather.data.utcOffsetSeconds) : ""}` : "Time zone unavailable"} />
        <Stat label="Elevation" value={elevation != null ? `${fmtNum(elevation)} m` : "Unavailable"} sub="Copernicus DEM, ~90 m grid (Open-Meteo)" />
        <Stat
          label="Population"
          value={pop ? fmtNum(pop.value) : place.population ? fmtNum(place.population) : pin ? "n/a" : overview.status === "loading" ? "…" : "Unavailable"}
          sub={pop ? `Wikidata · ${pop.year ? `reference year ${pop.year}` : "reference year not recorded"}` : place.population ? "GeoNames · reference year not provided" : pin ? "Not applicable to a dropped pin" : "No verified figure found"}
        />
        <Stat label="Coordinates" value={<span className="text-[14px]">{place.lat.toFixed(3)}°, {place.lon.toFixed(3)}°</span>} sub="WGS 84" />
      </div>

      {!pin && (
        <Section title="About" subtitle="Geographical introduction">
          <Async state={overview} what="Encyclopedic introduction" skeleton={4} hideSources>
            {(d) =>
              d.wiki ? (
                <div className="space-y-3">
                  {d.wiki.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.wiki.image} alt={`${d.wiki.title} – image from Wikipedia`} loading="lazy" className="h-44 w-full rounded-xl object-cover" />
                  )}
                  <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink/90">{d.wiki.extract}</p>
                  <p className="text-xs text-muted">
                    Source: <a className="text-accent underline" href={d.wiki.pageUrl} target="_blank" rel="noopener noreferrer">Wikipedia – {d.wiki.title}</a> (CC BY-SA 4.0). Image credit and licence are listed on the article / Wikimedia Commons page.
                  </p>
                </div>
              ) : (
                <Unavailable what="Encyclopedic introduction" reason="No article could be matched to these exact coordinates, so none is shown rather than risk a homonym." />
              )
            }
          </Async>
        </Section>
      )}

      {!pin && (
        <Section title="Historical context">
          <Async state={overview} what="Historical overview" skeleton={2} hideSources>
            {(d) =>
              d.history ? (
                <div className="space-y-2">
                  <p className="text-[14px] leading-relaxed text-ink/90">{d.history.extract}</p>
                  <p className="text-xs text-muted">
                    Source: <a className="text-accent underline" href={d.history.pageUrl} target="_blank" rel="noopener noreferrer">Wikipedia – {d.history.title}</a> (CC BY-SA 4.0)
                  </p>
                </div>
              ) : (
                <Unavailable what="Dedicated history article" reason="Wikipedia has no separate “History of …” article for this place. See the introduction above." />
              )
            }
          </Async>
          <SourceFooter meta={overview.meta} cachedAt={overview.fromCache ? overview.cachedAt : undefined} stale={overview.stale} />
        </Section>
      )}

      <WeatherSection state={weather} />
      <ClimateSection lat={place.lat} lon={place.lon} />
      <EnvironmentSection lat={place.lat} lon={place.lon} />
      <BiodiversitySection lat={place.lat} lon={place.lon} />
      <WikidataSection lat={place.lat} lon={place.lon} />
      {place.country === "India" || place.cc === "IN" || (place.lat > 6 && place.lat < 38 && place.lon > 68 && place.lon < 98) ? (
        <IndiaSection lat={place.lat} lon={place.lon} admin1={place.admin1} />
      ) : null}
      <GeographySection place={place} />
      <LandmarkSection lat={place.lat} lon={place.lon} />
    </div>
  );
}

function WeatherSection({ state }: { state: ReturnType<typeof useApi<Weather>> }) {
  return (
    <Section title="Weather now & forecast" subtitle="Current conditions and a 7-day forecast – not climate averages">
      <Async state={state} what="Weather">
        {(w) => (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <KindBadge kind="live" />
              <span className="text-xs text-muted">Model analysis valid {w.current.time.replace("T", " ")} local time</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label="Temperature" value={`${fmtNum(w.current.temperature, 1)} °C`} sub={`Feels like ${fmtNum(w.current.apparent, 1)} °C · ${weatherCodeLabel(w.current.code)}`} />
              <Stat label="Humidity" value={`${fmtNum(w.current.humidity)} %`} sub="Relative humidity at 2 m" />
              <Stat label="Wind" value={`${fmtNum(w.current.windSpeed, 1)} km/h`} sub={`From ${compass(w.current.windDirection)} (${Math.round(w.current.windDirection)}°)`} />
              <Stat label="Precipitation" value={`${fmtNum(w.current.precipitation, 1)} mm`} sub="Most recent 15-min interval" />
            </div>
            <div>
              <div className="mb-1.5 flex items-center gap-2">
                <KindBadge kind="forecast" />
                <span className="text-xs text-muted">Daily forecast</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="py-1 font-medium">Day</th><th className="font-medium">Sky</th><th className="font-medium">Max</th><th className="font-medium">Min</th><th className="font-medium">Rain</th>
                    </tr>
                  </thead>
                  <tbody>
                    {w.daily.map((d) => (
                      <tr key={d.date} className="border-t border-line">
                        <td className="py-1.5">{new Date(`${d.date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}</td>
                        <td className="text-muted">{weatherCodeLabel(d.code)}</td>
                        <td>{fmtNum(d.tMax, 0)}°</td>
                        <td>{fmtNum(d.tMin, 0)}°</td>
                        <td>{fmtNum(d.precip, 1)} mm{d.precipProb != null ? ` · ${d.precipProb}%` : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Async>
    </Section>
  );
}

export function ClimateStats({ c }: { c: ClimateSummary }) {
  const t = c.normals.filter((n) => n.tMean != null);
  const meanT = t.length === 12 ? t.reduce((s, n) => s + (n.tMean as number), 0) / 12 : null;
  const p = c.normals.filter((n) => n.pTotal != null);
  const totalP = p.length === 12 ? p.reduce((s, n) => s + (n.pTotal as number), 0) : null;
  const warm = t.length ? t.reduce((a, b) => ((b.tMean as number) > (a.tMean as number) ? b : a)) : null;
  const cold = t.length ? t.reduce((a, b) => ((b.tMean as number) < (a.tMean as number) ? b : a)) : null;
  const wet = p.length ? p.reduce((a, b) => ((b.pTotal as number) > (a.pTotal as number) ? b : a)) : null;
  const MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return (
    <div className="grid grid-cols-2 gap-2">
      <Stat label={`Mean annual temp (${c.baseline})`} value={meanT != null ? `${fmtNum(meanT, 1)} °C` : "—"} sub={warm && cold ? `Warmest ${MN[warm.month - 1]} ${fmtNum(warm.tMean, 1)}° · coolest ${MN[cold.month - 1]} ${fmtNum(cold.tMean, 1)}°` : undefined} />
      <Stat label={`Annual precipitation (${c.baseline})`} value={totalP != null ? `${fmtNum(totalP)} mm` : "—"} sub={wet ? `Wettest month: ${MN[wet.month - 1]} (${fmtNum(wet.pTotal)} mm)` : undefined} />
      <Stat label="Long-term warming trend" value={c.trendPerDecade != null ? `${c.trendPerDecade >= 0 ? "+" : ""}${c.trendPerDecade.toFixed(2)} °C / decade` : "—"} sub={`Linear fit to annual means, ${c.firstYear}–${c.lastYear} (reanalysis)`} />
    </div>
  );
}

function ClimateSection({ lat, lon }: { lat: number; lon: number }) {
  const state = useApi<ClimateSummary>(`/api/place/climate?${qs({ lat: lat.toFixed(2), lon: lon.toFixed(2) })}`);
  return (
    <Section title="Climate" subtitle="Historical averages and trends – not today's weather">
      {state.status === "loading" && <p className="mb-2 text-xs text-muted">Computing normals from 75 years of daily reanalysis – the first request can take ~15–30 s…</p>}
      <Async state={state} what="Climate history" skeleton={4}>
        {(c) => (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <KindBadge kind="historical" />
              <span className="text-xs text-muted">ERA5 reanalysis, {c.firstYear}–{c.lastYear}. Seasonal normals use {c.baseline}.</span>
            </div>
            <ClimateStats c={c} />
            <div>
              <p className="label mb-1">Seasonal climate: monthly normals</p>
              <ClimateNormalsChart c={c} />
            </div>
            <div>
              <p className="label mb-1">Annual mean temperature, {c.firstYear}–{c.lastYear}</p>
              <AnnualTrendChart c={c} />
            </div>
          </div>
        )}
      </Async>
    </Section>
  );
}

function EnvironmentSection({ lat, lon }: { lat: number; lon: number }) {
  const air = useApi<AirQuality>(`/api/place/air?${qs({ lat: lat.toFixed(2), lon: lon.toFixed(2) })}`);
  const gibs = useApi<Record<string, { start: string; end: string } | null>>("/api/earth/gibs");
  const [mode, setMode] = useState<"true" | "ndvi">("true");
  const [failed, setFailed] = useState(false);

  const layer = mode === "true" ? "VIIRS_NOAA20_CorrectedReflectance_TrueColor" : "MODIS_Terra_L3_NDVI_Monthly";
  const range = gibs.data?.[layer];
  const date = range?.end ? (mode === "ndvi" ? range.end : addDays(range.end, -1)) : null;
  const d = 0.22;
  const bbox: [number, number, number, number] = [lon - d, lat - d * 0.75, lon + d, lat + d * 0.75];
  const img = date ? gibsWmsUrl(layer, bbox, date, 640, 480, mode === "true" ? "image/jpeg" : "image/png") : null;

  return (
    <Section title="Environment" subtitle="Air quality, vegetation and satellite view">
      <div className="space-y-4">
        <Async state={air} what="Air quality">
          {(a) => {
            const band = aqiBand(a.usAqi);
            return (
              <div className="space-y-2">
                <div className="flex items-center gap-2"><KindBadge kind="modelled" /><span className="text-xs text-muted">Model estimate for {a.time.replace("T", " ")} UTC</span></div>
                <div className="grid grid-cols-2 gap-2">
                  <Stat label="US AQI" value={a.usAqi ?? "—"} sub={band.label} tone={band.tone} />
                  <Stat label="PM2.5" value={a.pm25 != null ? `${fmtNum(a.pm25, 1)} µg/m³` : "—"} sub={`PM10 ${a.pm10 != null ? fmtNum(a.pm10, 1) : "—"} µg/m³`} />
                  <Stat label="Ozone" value={a.ozone != null ? `${fmtNum(a.ozone)} µg/m³` : "—"} />
                  <Stat label="Nitrogen dioxide" value={a.no2 != null ? `${fmtNum(a.no2, 1)} µg/m³` : "—"} />
                </div>
              </div>
            );
          }}
        </Async>

        <OpenAqStations lat={lat} lon={lon} />

        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button className={`chip ${mode === "true" ? "on" : ""}`} aria-pressed={mode === "true"} onClick={() => { setMode("true"); setFailed(false); }}>True colour</button>
            <button className={`chip ${mode === "ndvi" ? "on" : ""}`} aria-pressed={mode === "ndvi"} onClick={() => { setMode("ndvi"); setFailed(false); }}>Vegetation (NDVI)</button>
          </div>
          {gibs.status === "loading" && <div className="skeleton h-48" />}
          {gibs.status === "error" && <Unavailable what="Satellite preview" reason={gibs.error} onRetry={gibs.reload} />}
          {img && !failed && (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={img} src={img} alt={`NASA GIBS ${mode === "true" ? "true-colour" : "vegetation index"} satellite image around the location, ${date}`} className="w-full rounded-xl border border-line bg-[#07102a]" loading="lazy" onError={() => setFailed(true)} />
          )}
          {failed && <Unavailable what="Satellite preview" reason={`NASA GIBS returned no image for ${date} at this location.`} />}
          {img && (
            <p className="mt-1.5 text-xs text-muted">
              NASA GIBS · {mode === "true" ? "VIIRS (NOAA-20) true colour" : "MODIS Terra monthly NDVI"} · observation date <b className="text-ink/90">{date}</b>{mode === "ndvi" ? " (monthly composite)" : ""} · ~±{Math.round(d * 111)} km view. Clouds can hide the surface; this is a past observation, not live. Imagery: NASA EOSDIS GIBS/Worldview.
            </p>
          )}
        </div>
        <p className="text-xs text-muted">Land-cover classification and long-term environmental change layers are explored in the <Link href={`/earth?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}&z=8`} className="text-accent underline">Earth satellite explorer</Link> (compare dates side by side).</p>
      </div>
    </Section>
  );
}

function OpenAqStations({ lat, lon }: { lat: number; lon: number }) {
  const state = useApi<{ id: number; name: string; locality?: string; country?: string; distanceKm: number; readings: { parameter: string; value: number; unit: string; datetimeUtc: string }[] }[]>(
    `/api/air/stations?${qs({ lat: lat.toFixed(2), lon: lon.toFixed(2) })}`,
  );
  if (state.status === "error" && /not configured/i.test(state.error ?? "")) {
    return (
      <div>
        <p className="label mb-1">Ground air-quality stations (OpenAQ)</p>
        <p className="text-xs text-muted">Not configured on this server. Set OPENAQ_API_KEY (free at openaq.org) to show real station measurements alongside the CAMS model above.</p>
      </div>
    );
  }
  return (
    <div>
      <p className="label mb-1">Ground air-quality stations (OpenAQ)</p>
      <Async state={state} what="Ground air-quality stations" skeleton={2} hideSources>
        {(stations) => (
          stations.length === 0 ? (
            <p className="text-sm text-muted">No OpenAQ stations within 25 km.</p>
          ) : (
            <div className="space-y-2">
              {stations.slice(0, 3).map((s) => (
                <div key={s.id} className="rounded-xl border border-line bg-[#0a1330] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{s.name}</span>
                    <span className="shrink-0 text-xs text-muted">{fmtNum(s.distanceKm, 1)} km</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
                    {s.readings.slice(0, 6).map((r, i) => (
                      <span key={i}>{r.parameter.toUpperCase()}: <b className="text-ink/90">{fmtNum(r.value, 1)}</b> {r.unit}</span>
                    ))}
                    {s.readings.length === 0 && <span>No recent readings.</span>}
                  </div>
                  {s.readings[0] && <p className="mt-0.5 text-[11px] text-muted">Measured {fmtDate(s.readings[0].datetimeUtc, true)} UTC</p>}
                </div>
              ))}
            </div>
          )
        )}
      </Async>
      <SourceFooter meta={state.meta} cachedAt={state.fromCache ? state.cachedAt : undefined} stale={state.stale} />
    </div>
  );
}

function GeographySection({ place }: { place: PlaceRef }) {
  const nearby = useApi<NearbyFeature[]>(`/api/place/nearby?${qs({ lat: place.lat.toFixed(3), lon: place.lon.toFixed(3) })}`);
  const { data: geo } = useGeoData();
  const cities = useMemo(() => {
    if (!geo) return [];
    return geo.places
      .map((p) => ({ p, d: haversineKm(place.lat, place.lon, p.lat, p.lon) }))
      .filter((x) => x.d > 8)
      .sort((a, b) => a.d - b.d)
      .slice(0, 5);
  }, [geo, place.lat, place.lon]);
  const feats = useMemo(
    () => FEATURES.map((f) => ({ f, d: haversineKm(place.lat, place.lon, f.lat, f.lon) })).filter((x) => x.d < 2500 && x.f.category !== "ocean").sort((a, b) => a.d - b.d).slice(0, 4),
    [place.lat, place.lon],
  );
  const group = (t: NearbyFeature["type"]) => nearby.data?.filter((n) => n.type === t) ?? [];
  const labels: Record<string, string> = { river: "Rivers", lake: "Lakes & water bodies", peak: "Peaks", volcano: "Volcanoes" };

  return (
    <Section title="Geography" subtitle="Terrain and surrounding features">
      <div className="space-y-3">
        <Async state={nearby} what="Nearby natural features" skeleton={3}>
          {() => (
            <div className="space-y-3">
              {(["river", "lake", "peak", "volcano"] as const).map((t) => {
                const items = group(t);
                return (
                  <div key={t}>
                    <p className="label mb-1">{labels[t]}</p>
                    {items.length === 0 ? (
                      <p className="text-sm text-muted">None mapped within the search radius ({t === "peak" ? "60" : t === "volcano" ? "100" : "30"} km).</p>
                    ) : (
                      <ul className="divide-y divide-line text-sm">
                        {items.map((n) => (
                          <li key={n.osmUrl} className="flex items-center justify-between gap-2 py-1.5">
                            <a href={n.osmUrl} target="_blank" rel="noopener noreferrer" className="truncate text-ink hover:text-accent">{n.name}</a>
                            <span className="shrink-0 text-xs text-muted">{n.elevation ? `${fmtNum(n.elevation)} m · ` : ""}{fmtNum(n.distanceKm, n.distanceKm < 10 ? 1 : 0)} km {n.direction}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Async>
        <div>
          <p className="label mb-1">Nearest major cities (great-circle distance)</p>
          <ul className="divide-y divide-line text-sm">
            {cities.map(({ p, d }) => (
              <li key={p.name + p.lat} className="flex justify-between gap-2 py-1.5">
                <span>{p.name}, <span className="text-muted">{p.country}</span></span>
                <span className="shrink-0 text-xs text-muted">{fmtNum(d)} km {compass(bearingDeg(place.lat, place.lon, p.lat, p.lon))}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted">Source: Natural Earth populated places (public domain). Use Compare to measure the distance to any other place.</p>
        </div>
        {feats.length > 0 && (
          <div>
            <p className="label mb-1">Notable features within 2,500 km (ATLAS catalogue)</p>
            <ul className="divide-y divide-line text-sm">
              {feats.map(({ f, d }) => (
                <li key={f.id} className="flex justify-between gap-2 py-1.5">
                  <span>{f.name} <span className="text-muted">· {CATEGORY_LABEL[f.category]}</span></span>
                  <span className="shrink-0 text-xs text-muted">{fmtNum(d)} km {compass(bearingDeg(place.lat, place.lon, f.lat, f.lon))}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Section>
  );
}

function LandmarkSection({ lat, lon }: { lat: number; lon: number }) {
  const nearby = useApi<NearbyFeature[]>(`/api/place/nearby?${qs({ lat: lat.toFixed(3), lon: lon.toFixed(3) })}`);
  return (
    <Section title="Landmarks & discoveries" subtitle="Wikidata-tagged attractions and historic sites within 15 km">
      <Async state={nearby} what="Landmarks" skeleton={3} hideSources>
        {(items) => {
          const lm = items.filter((i) => i.type === "landmark");
          if (!lm.length) return <p className="text-sm text-muted">No Wikidata-tagged landmarks are mapped within 15 km in OpenStreetMap. That reflects mapping coverage, not necessarily an absence of landmarks.</p>;
          return (
            <ul className="divide-y divide-line text-sm">
              {lm.map((n) => {
                const wp = n.wikipedia?.startsWith("en:") ? `https://en.wikipedia.org/wiki/${encodeURIComponent(n.wikipedia.slice(3).replace(/ /g, "_"))}` : n.osmUrl;
                return (
                  <li key={n.osmUrl} className="flex items-center justify-between gap-2 py-1.5">
                    <a href={wp} target="_blank" rel="noopener noreferrer" className="truncate text-ink hover:text-accent">{n.name}</a>
                    <span className="shrink-0 text-xs text-muted">{fmtNum(n.distanceKm, 1)} km {n.direction}</span>
                  </li>
                );
              })}
            </ul>
          );
        }}
      </Async>
      <SourceFooter meta={nearby.meta} cachedAt={nearby.fromCache ? nearby.cachedAt : undefined} stale={nearby.stale} />
      <p className="mt-2 text-xs text-muted">Scientific and historical significance is summarised in the About and Historical sections above. Fetched {fmtDate(nearby.meta[0]?.fetchedAt, true)}.</p>
    </Section>
  );
}

function BiodiversitySection({ lat, lon }: { lat: number; lon: number }) {
  const state = useApi<{ near: { total: number; byBasis: { basis: string; count: number }[]; byYear: { year: number; count: number }[]; recent: { species: string; date?: string; country?: string; locality?: string; gbifUrl: string }[] }; speciesCount: number | null; species: string }>(
    `/api/biodiversity/occurrences?${qs({ lat: lat.toFixed(2), lon: lon.toFixed(2) })}`,
  );
  return (
    <Section title="Biodiversity" subtitle="Species occurrence records within ~55 km (GBIF)">
      <Async state={state} what="Biodiversity records" skeleton={3}>
        {(d) => (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Occurrence records" value={fmtNum(d.near.total)} sub="All taxa, ~55 km box" />
              <Stat label="Latest record year" value={d.near.byYear.length ? String(d.near.byYear[d.near.byYear.length - 1].year) : "—"} sub="Most recent year with records" />
            </div>
            {d.near.byBasis.length > 0 && (
              <div>
                <p className="label mb-1">By record type</p>
                <ul className="space-y-1 text-sm">
                  {d.near.byBasis.slice(0, 4).map((b) => (
                    <li key={b.basis} className="flex justify-between"><span className="text-muted">{b.basis.replace(/_/g, " ").toLowerCase()}</span><span>{fmtNum(b.count)}</span></li>
                  ))}
                </ul>
              </div>
            )}
            {d.near.recent.length > 0 && (
              <div>
                <p className="label mb-1">Recently recorded species</p>
                <ul className="divide-y divide-line text-sm">
                  {d.near.recent.slice(0, 6).map((r, i) => (
                    <li key={i} className="flex items-center justify-between gap-2 py-1.5">
                      <a href={r.gbifUrl} target="_blank" rel="noopener noreferrer" className="truncate italic text-ink hover:text-accent">{r.species}</a>
                      <span className="shrink-0 text-xs text-muted">{r.date ? fmtDate(r.date) : ""}{r.locality ? ` · ${r.locality}` : ""}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-xs text-muted">Counts reflect recording effort, not abundance. A high count means "often recorded", not "common". Source: GBIF (CC BY 4.0).</p>
          </div>
        )}
      </Async>
    </Section>
  );
}

function WikidataSection({ lat, lon }: { lat: number; lon: number }) {
  const state = useApi<{ qid: string; label: string; distanceKm: number; url: string }[]>(`/api/place/wikidata?${qs({ lat: lat.toFixed(3), lon: lon.toFixed(3) })}`);
  return (
    <Section title="Notable places nearby" subtitle="Wikidata items with coordinates within 50 km">
      <Async state={state} what="Wikidata places" skeleton={3} hideSources>
        {(places) => (
          places.length === 0 ? (
            <p className="text-sm text-muted">No Wikidata items with coordinates were found within 50 km. Coverage is uneven.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {places.slice(0, 12).map((p) => (
                <li key={p.qid} className="flex items-center justify-between gap-2 py-1.5">
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="truncate text-ink hover:text-accent">{p.label}</a>
                  <span className="shrink-0 text-xs text-muted">{fmtNum(p.distanceKm, p.distanceKm < 1 ? 2 : 1)} km</span>
                </li>
              ))}
            </ul>
          )
        )}
      </Async>
      <SourceFooter meta={state.meta} cachedAt={state.fromCache ? state.cachedAt : undefined} stale={state.stale} />
    </Section>
  );
}

function IndiaSection({ lat, lon, admin1 }: { lat: number; lon: number; admin1?: string }) {
  const imd = useApi<{ current: unknown; warnings: unknown; forecast: unknown; errors: string[] }>("/api/india/imd?mode=all");
  const mandi = useApi<{ total: number; rows: { state: string; district: string; market: string; commodity: string; variety: string; arrivalDate: string; minPrice: number | null; maxPrice: number | null; modalPrice: number | null }[] }>(
    `/api/india/mandi?${qs({ state: admin1 })}`,
  );
  const imdConfigured = imd.status !== "error" || !/not configured/i.test(imd.error ?? "");
  return (
    <Section title="India: IMD & mandi prices" subtitle="India Meteorological Department and data.gov.in (when configured)">
      {!imdConfigured ? (
        <Unavailable what="IMD weather data" reason="Not configured on this server. Set IMD_API_KEY (free account at api.imd.gov.in) to enable official Indian station observations, forecasts and district warnings." />
      ) : (
        <Async state={imd} what="IMD data" skeleton={3} hideSources>
          {(d) => (
            <div className="space-y-2 text-sm">
              {d.errors.length > 0 && <p className="text-xs text-warn">Some IMD endpoints failed: {d.errors.join("; ")}</p>}
              <p className="text-muted">IMD data loaded. See the Earth section for the full India weather view.</p>
            </div>
          )}
        </Async>
      )}
      <div className="mt-3 border-t border-line pt-3">
        <p className="label mb-1">Mandi prices{admin1 ? ` (${admin1})` : ""}</p>
        <Async state={mandi} what="Mandi prices" skeleton={2} hideSources>
          {(d) => (
            d.rows.length === 0 ? (
              <p className="text-sm text-muted">No mandi records for this filter.</p>
            ) : (
              <div className="max-h-48 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Commodity</th><th className="font-medium">Market</th><th className="font-medium">Modal ₹/q</th></tr></thead>
                  <tbody>
                    {d.rows.slice(0, 12).map((r, i) => (
                      <tr key={i} className="border-t border-line"><td className="py-1.5">{r.commodity}{r.variety ? ` (${r.variety})` : ""}</td><td className="text-muted">{r.market}, {r.district}</td><td>{r.modalPrice != null ? fmtNum(r.modalPrice) : "—"}</td></tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-1 text-xs text-muted">{fmtNum(d.total)} records in total. Modal (most common) wholesale price, ₹ per quintal. Source: data.gov.in.</p>
              </div>
            )
          )}
        </Async>
        <SourceFooter meta={mandi.meta} cachedAt={mandi.fromCache ? mandi.cachedAt : undefined} stale={mandi.stale} />
      </div>
    </Section>
  );
}
