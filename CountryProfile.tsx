"use client";
import { useMemo, useState } from "react";
import type { PlaceRef } from "@/lib/types";
import { qs, useApi } from "@/lib/api";
import type { WbCountry, IndicatorValue } from "@/server/providers/worldbank";
import type { WikiSummary } from "@/server/providers/wiki";
import type { DatedQuantity } from "@/lib/wikidata";
import type { ClimateSummary } from "@/lib/climate";
import { Async, Section, Stat, Unavailable, KindBadge } from "./ui";
import { PlaceHeader, ClimateStats } from "./PlaceProfile";
import { ClimateNormalsChart } from "./charts";
import { fmtNum } from "@/lib/format";
import { fmtCoords } from "@/lib/geo";
import { useGeoData } from "@/lib/geodata";
import { FEATURES, CATEGORY_LABEL } from "@/data/features";

export interface CountryData {
  wb: WbCountry;
  indicators: IndicatorValue[];
  summary: (WikiSummary & { type: string }) | null;
  history: WikiSummary | null;
  populationWikidata: DatedQuantity | null;
  languages: string[];
  currencies: string[];
  adminRegions: string[];
  highestPoint: { name: string; elevation: number | null } | null;
  capitalElevation: number | null;
  partial: boolean;
}

export const ind = (d: CountryData, key: string) => d.indicators.find((i) => i.key === key);

export function CountryProfile({ place, onClose, onCompare, onOpenPlace }: { place: PlaceRef; onClose: () => void; onCompare: () => void; onOpenPlace: (p: PlaceRef) => void }) {
  const state = useApi<CountryData>(`/api/country?${qs({ cc: place.cc, name: place.longName ?? place.name })}`);
  const { data: geo } = useGeoData();
  const d = state.data;
  const iso2 = d?.wb.iso2;
  const [showAllAdmin, setShowAllAdmin] = useState(false);

  const cities = useMemo(() => (geo && iso2 ? geo.places.filter((p) => p.cc === iso2).sort((a, b) => b.pop - a.pop).slice(0, 8) : []), [geo, iso2]);
  const feats = useMemo(() => (iso2 ? FEATURES.filter((f) => f.countries?.includes(iso2)) : []), [iso2]);
  const capClimate = useApi<ClimateSummary>(d?.wb.lat != null && d.wb.lon != null ? `/api/place/climate?${qs({ lat: d.wb.lat.toFixed(2), lon: d.wb.lon.toFixed(2) })}` : null);

  return (
    <div className="space-y-3 p-4">
      <PlaceHeader title={place.longName ?? place.name} subtitle={d ? `${d.wb.region} · capital ${d.wb.capital || "—"}` : "Country"} place={place} onClose={onClose} onCompare={onCompare} />
      <Async state={state} what="Country profile" skeleton={5} hideSources>
        {(c) => {
          const pop = ind(c, "population");
          const area = ind(c, "area");
          const dens = ind(c, "density");
          return (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`https://flagcdn.com/w160/${c.wb.iso2.toLowerCase()}.png`} alt={`Flag of ${place.longName ?? place.name}`} className="h-12 rounded border border-line" loading="lazy" onError={(e) => ((e.target as HTMLImageElement).style.display = "none")} />
                <div className="text-sm text-muted">{c.wb.incomeLevel} · ISO {c.wb.iso3}/{c.wb.iso2}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Capital" value={c.wb.capital || "—"} sub={c.wb.lat != null && c.wb.lon != null ? fmtCoords(c.wb.lat, c.wb.lon) : undefined} />
                <Stat label="Population" value={fmtNum(pop?.value)} sub={pop?.value != null ? `World Bank · ${pop.year}` : "World Bank figure unavailable"} />
                <Stat label="Land area" value={area?.value != null ? `${fmtNum(area.value)} km²` : "—"} sub={area?.value != null ? `World Bank · ${area.year}` : "Unavailable"} />
                <Stat label="Population density" value={dens?.value != null ? `${fmtNum(dens.value, 1)} /km²` : "—"} sub={dens?.value != null ? `World Bank · ${dens.year} (per km² of land)` : "Unavailable"} />
                <Stat label="Official languages" value={<span className="text-[14px]">{c.languages.length ? c.languages.join(", ") : "Unavailable"}</span>} sub="Wikidata statements" />
                <Stat label="Currency" value={<span className="text-[14px]">{c.currencies.length ? c.currencies.join(", ") : "Unavailable"}</span>} sub="Wikidata statements" />
              </div>
              {c.populationWikidata && pop?.value != null && c.populationWikidata.year !== pop.year && (
                <p className="text-xs text-muted">Wikidata also lists {fmtNum(c.populationWikidata.value)} ({c.populationWikidata.year ?? "year not recorded"}). Different sources and years are not directly comparable.</p>
              )}
            </div>
          );
        }}
      </Async>

      <Section title="About" subtitle="Overview and history">
        <Async state={state} what="Encyclopedic overview" skeleton={4} hideSources>
          {(c) => (
            <div className="space-y-3">
              {c.summary ? (
                <>
                  {c.summary.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.summary.image} alt={`${c.summary.title} – image from Wikipedia`} className="h-40 w-full rounded-xl object-cover" loading="lazy" />
                  )}
                  <p className="text-[14px] leading-relaxed text-ink/90">{c.summary.extract}</p>
                </>
              ) : (
                <Unavailable what="Overview" reason="No encyclopedic summary could be retrieved." />
              )}
              {c.history && (
                <div>
                  <p className="label mb-1">Historical overview</p>
                  <p className="text-[14px] leading-relaxed text-ink/90">{c.history.extract}</p>
                </div>
              )}
              <p className="text-xs text-muted">
                Source: Wikipedia (CC BY-SA 4.0){c.summary && <> – <a className="text-accent underline" href={c.summary.pageUrl} target="_blank" rel="noopener noreferrer">{c.summary.title}</a></>}
                {c.history && <>, <a className="text-accent underline" href={c.history.pageUrl} target="_blank" rel="noopener noreferrer">{c.history.title}</a></>}.
              </p>
            </div>
          )}
        </Async>
      </Section>

      <Section title="Geography & environment" subtitle="World Bank indicators – each with its own reference year">
        <Async state={state} what="Geographic indicators" skeleton={4}>
          {(c) => (
            <div className="space-y-3">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <tbody>
                    {c.indicators.map((i) => (
                      <tr key={i.key} className="border-t border-line first:border-0">
                        <td className="py-1.5 pr-2 text-muted">{i.label}</td>
                        <td className="py-1.5 text-right font-medium">{i.value != null ? `${fmtNum(i.value, i.value < 100 ? 1 : 0)} ${i.unit}` : <span className="text-muted">Unavailable</span>}</td>
                        <td className="w-12 py-1.5 pl-2 text-right text-xs text-muted">{i.year ?? ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Highest point" value={<span className="text-[14px]">{c.highestPoint?.name ?? "Unavailable"}</span>} sub={c.highestPoint?.elevation != null ? `${fmtNum(c.highestPoint.elevation)} m · Wikidata` : "Elevation not recorded"} />
                <Stat label="Capital elevation" value={c.capitalElevation != null ? `${fmtNum(c.capitalElevation)} m` : "—"} sub="Copernicus DEM ~90 m" />
              </div>
              <div>
                <p className="label mb-1">Administrative regions (first-level divisions)</p>
                {c.adminRegions.length ? (
                  <>
                    <p className="text-sm text-ink/90">{(showAllAdmin ? c.adminRegions : c.adminRegions.slice(0, 12)).join(" · ")}</p>
                    {c.adminRegions.length > 12 && (
                      <button className="mt-1 text-xs text-accent" onClick={() => setShowAllAdmin((s) => !s)}>{showAllAdmin ? "Show fewer" : `Show all ${c.adminRegions.length}`}</button>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-muted">Not recorded in Wikidata for this country.</p>
                )}
              </div>
            </div>
          )}
        </Async>
      </Section>

      <Section title="Climate" subtitle={`Reference point: the capital${d?.wb.capital ? ` (${d.wb.capital})` : ""} – not a national average`}>
        <div className="mb-2 flex flex-wrap items-center gap-2"><KindBadge kind="historical" /><span className="text-xs text-muted">Countries span several climate zones; a Köppen-style national zoning is not provided in this release.</span></div>
        {state.status === "ok" && d?.wb.lat == null ? (
          <Unavailable what="Capital climate" reason="No capital coordinates." />
        ) : (
          <Async state={capClimate} what="Capital-city climate" skeleton={4}>
            {(c) => (
              <div className="space-y-3">
                <ClimateStats c={c} />
                <ClimateNormalsChart c={c} />
              </div>
            )}
          </Async>
        )}
      </Section>

      <Section title="Major cities" subtitle="Natural Earth populated places (largest by recorded maximum population; years vary)">
        <ul className="divide-y divide-line text-sm">
          {cities.map((p) => (
            <li key={p.name + p.lat}>
              <button
                className="flex min-h-[44px] w-full items-center justify-between text-left hover:text-accent"
                onClick={() => onOpenPlace({ kind: "city", id: `c:${p.lat.toFixed(3)},${p.lon.toFixed(3)}`, name: p.name, lat: p.lat, lon: p.lon, cc: p.cc ?? undefined, country: p.country, admin1: p.admin1 })}
              >
                <span>{p.name}{p.capital ? " ★" : ""}</span>
                <span className="text-xs text-muted">{p.admin1}</span>
              </button>
            </li>
          ))}
          {cities.length === 0 && <li className="py-2 text-muted">No cities from the bundled dataset for this territory.</li>}
        </ul>
      </Section>

      <Section title="Mountains, rivers & lakes" subtitle="From the ATLAS feature catalogue (not exhaustive)">
        {feats.length === 0 ? (
          <p className="text-sm text-muted">No catalogued features for this country yet.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {feats.map((f) => (
              <li key={f.id}>
                <button className="flex min-h-[44px] w-full items-center justify-between text-left hover:text-accent" onClick={() => onOpenPlace({ kind: "feature", id: `f:${f.id}`, name: f.name, lat: f.lat, lon: f.lon, featureId: f.id })}>
                  <span>{f.name}</span>
                  <span className="text-xs text-muted">{CATEGORY_LABEL[f.category]}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
      {state.fromCache && <p className="text-xs text-warn">This profile is a saved copy and may be out of date.</p>}
      <div>
        <Async state={state} what="Sources" skeleton={1}>{() => null}</Async>
      </div>
    </div>
  );
}
