"use client";
import { useMemo } from "react";
import Link from "next/link";
import type { PlaceRef } from "@/lib/types";
import { useApi, qs } from "@/lib/api";
import type { WikiSummary } from "@/server/providers/wiki";
import { Async, Section, Stat, KindBadge } from "./ui";
import { PlaceHeader } from "./PlaceProfile";
import { featureById, CATEGORY_LABEL } from "@/data/features";
import { useGeoData } from "@/lib/geodata";
import { haversineKm, compass, bearingDeg } from "@/lib/geo";
import { fmtNum } from "@/lib/format";

export function FeatureProfile({ place, onClose, onCompare }: { place: PlaceRef; onClose: () => void; onCompare: () => void }) {
  const f = place.featureId ? featureById(place.featureId) : undefined;
  const wiki = useApi<WikiSummary>(f ? `/api/wiki?${qs({ title: f.wiki })}` : null);
  const { data: geo } = useGeoData();
  const near = useMemo(
    () => (geo ? geo.places.map((p) => ({ p, d: haversineKm(place.lat, place.lon, p.lat, p.lon) })).sort((a, b) => a.d - b.d).slice(0, 3) : []),
    [geo, place.lat, place.lon],
  );

  return (
    <div className="space-y-3 p-4">
      <PlaceHeader title={place.name} subtitle={f ? CATEGORY_LABEL[f.category] : "Feature"} place={place} onClose={onClose} onCompare={onCompare} />
      {f?.locationNote && <p className="rounded-xl border border-line bg-[#0a1330] p-2.5 text-xs text-muted">📍 {f.locationNote} Coordinates are a representative point, not a boundary.</p>}
      <Section title="Key measurements" subtitle="Not every feature has comparable measurements">
        {f?.metrics?.length ? (
          <div className="grid grid-cols-2 gap-2">
            {f.metrics.map((m) => (
              <Stat key={m.label} label={m.label} value={<span className="text-base">{m.value}</span>} sub={m.note} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No headline measurement is recorded for this feature in the ATLAS catalogue – it is not forced into a number.</p>
        )}
        <div className="mt-2 flex items-center gap-2"><KindBadge kind="reference" /><span className="text-xs text-muted">ATLAS catalogue values, rounded; cited from commonly published survey figures. Verify against the linked article for the latest measurement.</span></div>
      </Section>
      <Section title="Description & scientific significance">
        <Async state={wiki} what="Description" skeleton={4}>
          {(w) => (
            <div className="space-y-3">
              {w.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={w.image} alt={`${w.title} – image from Wikipedia`} className="h-44 w-full rounded-xl object-cover" loading="lazy" />
              )}
              <p className="text-[14px] leading-relaxed text-ink/90">{w.extract}</p>
              <p className="text-xs text-muted">
                Source: <a className="text-accent underline" href={w.pageUrl} target="_blank" rel="noopener noreferrer">Wikipedia – {w.title}</a> (CC BY-SA 4.0). Image credit is on the article page.
              </p>
            </div>
          )}
        </Async>
      </Section>
      <Section title="Where is it?">
        <div className="grid grid-cols-1 gap-1 text-sm">
          {near.map(({ p, d }) => (
            <div key={p.name} className="flex justify-between border-b border-line py-1.5 last:border-0">
              <span>Near {p.name}, <span className="text-muted">{p.country}</span></span>
              <span className="text-xs text-muted">{fmtNum(d)} km · {compass(bearingDeg(p.lat, p.lon, place.lat, place.lon))} of it</span>
            </div>
          ))}
        </div>
        <Link className="btn mt-3" href={`/earth?lat=${place.lat.toFixed(4)}&lon=${place.lon.toFixed(4)}&z=${f && (f.category === "ocean" || f.category === "sea") ? 4 : 7}`}>🛰 View satellite imagery here</Link>
      </Section>
    </div>
  );
}
