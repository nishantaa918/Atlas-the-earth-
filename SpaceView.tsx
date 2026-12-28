"use client";
import { useEffect, useMemo, useState } from "react";
import { SolarSystem } from "./SolarSystem";
import { SaveButton } from "./SaveButton";
import { Async, KindBadge, Section, SourceFooter, Stat, Unavailable } from "./ui";
import { BASIS_LAYOUT, BODIES, MISSIONS, bodyById, BASIS_LABEL, type Body } from "@/data/planets";
import { qs, useApi } from "@/lib/api";
import { fmtDate, fmtNum, isoDay } from "@/lib/format";
import { planetPosition } from "@/lib/astro";
import type { WikiSummary } from "@/server/providers/wiki";
import type { Apod, NeoItem, CloseApproach, NasaImage } from "@/server/providers/nasa";

type Tab = "system" | "today" | "gallery" | "missions";

export function SpaceView() {
  const [tab, setTab] = useState<Tab>("system");
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("planet");
    if (p && bodyById(p)) setTab("system");
  }, []);
  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 border-b border-line px-3 pb-2 pt-3 md:px-5">
        <h1 className="text-xl font-semibold tracking-tight">Space explorer</h1>
        <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist">
          {([["system", "Solar System"], ["today", "Today in space"], ["gallery", "NASA imagery"], ["missions", "Missions"]] as [Tab, string][]).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} aria-pressed={tab === id} className={`chip ${tab === id ? "on" : ""}`} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "system" && <SystemTab />}
        {tab === "today" && <TodayTab />}
        {tab === "gallery" && <GalleryTab />}
        {tab === "missions" && <MissionsTab />}
      </div>
    </div>
  );
}

const SPEEDS = [["1 day / s", 1], ["10 days / s", 10], ["1 month / s", 30], ["1 year / s", 365]] as const;

function SystemTab() {
  const [sel, setSel] = useState("earth");
  const [date, setDate] = useState(() => new Date());
  const [play, setPlay] = useState(false);
  const [speed, setSpeed] = useState(10);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("planet");
    if (p && bodyById(p)) setSel(p);
  }, []);
  useEffect(() => {
    if (!play) return;
    const t = setInterval(() => setDate((d) => new Date(d.getTime() + (speed * 86400000) / 8)), 125);
    return () => clearInterval(t);
  }, [play, speed]);

  const body = bodyById(sel) ?? BODIES[0];
  return (
    <div className="grid gap-4 p-3 md:p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="space-y-3">
        <div className="aspect-square max-h-[70vh] w-full"><SolarSystem date={date} selected={sel} onSelect={setSel} /></div>
        <div className="card space-y-3 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" className="input !w-auto" value={isoDay(date)} min="1800-01-01" max="2050-12-31" onChange={(e) => e.target.value && setDate(new Date(`${e.target.value}T12:00:00Z`))} aria-label="Date for planetary positions" />
            <button className="btn" onClick={() => { setDate(new Date()); setPlay(false); }}>Today</button>
            <button className={`btn ${play ? "btn-active" : ""}`} onClick={() => setPlay((p) => !p)} aria-pressed={play}>{play ? "❚❚ Pause" : "▶ Animate"}</button>
            <select className="input !w-auto" value={speed} onChange={(e) => setSpeed(+e.target.value)} aria-label="Animation speed">{SPEEDS.map(([l, v]) => <option key={l} value={v}>{l}</option>)}</select>
          </div>
          <p className="text-xs leading-relaxed text-muted">
            <b className="text-warn">Not to scale.</b> Planet positions are real heliocentric longitudes for the chosen date, computed from JPL’s approximate Keplerian elements (valid 1800–2050, accuracy of arc-minutes). Orbit distances use a <b>square-root scale</b> so the inner planets are visible; planet and Sun sizes are exaggerated. Orbits are drawn in the ecliptic plane viewed from above the north pole.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {BODIES.map((b) => <button key={b.id} className={`chip ${b.id === sel ? "on" : ""}`} aria-pressed={b.id === sel} onClick={() => setSel(b.id)}>{b.name}</button>)}
        </div>
      </div>
      <BodyProfile key={body.id} body={body} date={date} />
    </div>
  );
}

function BodyProfile({ body, date }: { body: Body; date: Date }) {
  const wiki = useApi<WikiSummary>(`/api/wiki?${qs({ title: body.wiki })}`);
  const imgs = useApi<NasaImage[]>(`/api/space/images?${qs({ q: body.nasaQuery })}`);
  const pos = useMemo(() => (body.type === "planet" ? planetPosition(body.id, date) : null), [body, date]);
  const earth = useMemo(() => planetPosition("earth", date), [date]);
  const distEarth = pos ? Math.hypot(pos.x - earth.x, pos.y - earth.y, pos.z - earth.z) : null;
  const lightMin = distEarth != null ? (distEarth * 8.3167) : null;

  return (
    <div className="space-y-3">
      <div className="card p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="label">{body.type === "star" ? "Star" : body.type === "moon" ? "Natural satellite" : "Planet"}</p>
            <h2 className="text-2xl font-semibold tracking-tight">{body.name}</h2>
            <p className="text-sm text-muted">{body.tagline}</p>
          </div>
          <SaveButton item={{ id: `planet:${body.id}`, kind: "planet", title: body.name, subtitle: body.tagline, data: { planet: body.id } }} />
        </div>
        <p className="mt-3 text-[14px] leading-relaxed text-ink/90">{body.overview}</p>
        {pos && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="From Sun now" value={`${pos.r.toFixed(2)} AU`} sub={`${fmtNum(pos.r * 149.5979)} million km`} />
            <Stat label="From Earth" value={body.id === "earth" ? "—" : `${distEarth!.toFixed(2)} AU`} sub={body.id === "earth" ? undefined : `light-time ${lightMin!.toFixed(1)} min`} />
            <Stat label="Helio. longitude" value={`${pos.lon.toFixed(0)}°`} sub={fmtDate(date)} />
          </div>
        )}
        {pos && <p className="mt-1.5 text-xs text-muted">Computed for the date selected on the diagram from JPL approximate elements (educational accuracy).</p>}
      </div>

      <Section title="Physical characteristics" subtitle="NASA Planetary Fact Sheet">
        <FactTable facts={body.physical} />
      </Section>
      <Section title="Orbit & rotation">
        {body.orbital.length ? <FactTable facts={body.orbital} /> : <p className="text-sm text-muted">—</p>}
      </Section>
      <Section title="Atmosphere & temperature">
        <p className="text-sm leading-relaxed text-ink/90">{body.atmosphere}</p>
        <p className="mt-2 text-sm leading-relaxed text-ink/90"><b>Temperature:</b> {body.temperature}</p>
      </Section>
      <Section title="Moons" subtitle={body.moonCount !== "—" ? `${body.moonCount}` : undefined}>
        {body.moons.length ? (
          <ul className="divide-y divide-line text-sm">
            {body.moons.map((m) => <li key={m.name} className="flex justify-between py-1.5"><span>{m.name}</span><span className="text-muted">⌀ {fmtNum(m.diameterKm)} km</span></li>)}
          </ul>
        ) : <p className="text-sm text-muted">{body.type === "planet" ? "No moons." : "Not applicable."}</p>}
        {body.moons.length > 0 && body.moonCount !== "—" && <p className="mt-1.5 text-xs text-muted">Notable moons listed. Moon counts change as new moons are confirmed – check NASA for the latest.</p>}
      </Section>
      <Section title="Interesting facts">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink/90">{body.facts.map((f) => <li key={f}>{f}</li>)}</ul>
      </Section>
      <Section title="Exploration">
        <ul className="divide-y divide-line text-sm">
          {body.missions.map((m) => <li key={m.name} className="py-2"><b>{m.name}</b> <span className="text-muted">· {m.years}</span><div className="text-xs text-muted">{m.note}</div></li>)}
        </ul>
      </Section>
      <Section title="Imagery & description">
        <Async state={wiki} what="Description" skeleton={3} hideSources>
          {(w) => (
            <div className="space-y-2">
              {w.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={w.image} alt={`${w.title} – Wikipedia image`} className="max-h-64 w-full rounded-xl object-cover" loading="lazy" />
              )}
              <p className="text-sm leading-relaxed text-ink/90">{w.extract}</p>
              <p className="text-xs text-muted">Source: <a className="text-accent underline" href={w.pageUrl} target="_blank" rel="noopener noreferrer">Wikipedia – {w.title}</a> (CC BY-SA 4.0); image credit on the article page.</p>
            </div>
          )}
        </Async>
        <div className="mt-3">
          <p className="label mb-1.5">NASA Image and Video Library</p>
          <Async state={imgs} what="NASA images" skeleton={2}>
            {(list) => (
              <div className="grid grid-cols-3 gap-2">
                {list.slice(0, 6).map((i) => (
                  <a key={i.nasaId} href={i.url} target="_blank" rel="noopener noreferrer" title={`${i.title} (${fmtDate(i.date)})`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={i.thumb} alt={i.title} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                  </a>
                ))}
              </div>
            )}
          </Async>
        </div>
      </Section>
      <div className="card p-3 text-xs text-muted">
        <p className="mb-1"><b className="text-ink/90">Reading the values:</b> {Object.entries(BASIS_LABEL).filter(([k]) => k !== "convention").map(([k, v]) => `${BASIS_LAYOUT[k as keyof typeof BASIS_LAYOUT]} ${v}`).join(" · ")}.</p>
        Source: <a className="text-accent underline" href={body.factSheet} target="_blank" rel="noopener noreferrer">NASA GSFC Planetary Fact Sheet</a> and NASA Solar System Exploration (reference values, not live). Gas-giant “surface” values refer to the 1-bar pressure level.
      </div>
    </div>
  );
}

function FactTable({ facts }: { facts: Body["physical"] }) {
  return (
    <table className="w-full text-sm">
      <tbody>
        {facts.map((f) => (
          <tr key={f.label} className="border-t border-line first:border-0 align-top">
            <td className="py-1.5 pr-2 text-muted">{f.label}</td>
            <td className="py-1.5 text-right font-medium">{f.value}{f.note && <div className="text-[11px] font-normal text-muted">{f.note}</div>}</td>
            <td className="w-7 py-1.5 pl-2 text-right" title={BASIS_LABEL[f.basis]} aria-label={BASIS_LABEL[f.basis]}>{BASIS_LAYOUT[f.basis]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TodayTab() {
  const [date, setDate] = useState("");
  const apod = useApi<Apod>(`/api/space/apod${date ? `?date=${date}` : ""}`);
  const neo = useApi<{ today: string; neows: NeoItem[] | null; neowsError: string | null; cad: CloseApproach[] | null; cadError: string | null }>("/api/space/neo");
  return (
    <div className="mx-auto grid max-w-6xl gap-4 p-3 md:p-5 lg:grid-cols-2">
      <Section title="Astronomy Picture of the Day" subtitle="NASA APOD" actions={<input type="date" className="input !w-auto !min-h-[38px]" max={isoDay(new Date())} min="1995-06-16" value={date} onChange={(e) => setDate(e.target.value)} aria-label="APOD date" />}>
        <Async state={apod} what="NASA APOD" skeleton={5}>
          {(a) => (
            <div className="space-y-2">
              {a.mediaType === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.url} alt={a.title} className="max-h-[420px] w-full rounded-xl object-contain" loading="lazy" />
              ) : (
                <div className="space-y-2">
                  {a.thumbnailUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.thumbnailUrl} alt={a.title} className="max-h-[300px] w-full rounded-xl object-contain" />
                  )}
                  <a className="btn" href={a.url} target="_blank" rel="noopener noreferrer">▶ Open video</a>
                </div>
              )}
              <h3 className="font-semibold">{a.title}</h3>
              <p className="text-xs text-muted">{fmtDate(a.date)}{a.copyright ? ` · © ${a.copyright}` : " · NASA / public domain unless credited"}</p>
              <p className="text-sm leading-relaxed text-ink/90">{a.explanation}</p>
            </div>
          )}
        </Async>
      </Section>
      <div className="space-y-4">
        <Section title="Near-Earth objects" subtitle="Asteroids and comets passing within 0.05 AU (≈19.5 lunar distances)">
          <Async state={neo} what="Near-Earth objects" skeleton={5} hideSources>
            {(d) => (
              <div className="space-y-4">
                <div>
                  <div className="mb-1 flex items-center gap-2"><KindBadge kind="forecast" /><span className="text-xs text-muted">JPL close-approach predictions, next 60 days</span></div>
                  {d.cad ? (
                    <div className="max-h-72 overflow-auto">
                      <table className="w-full min-w-[420px] text-sm">
                        <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Object</th><th className="font-medium">Date (TDB)</th><th className="font-medium">Distance</th><th className="font-medium">Speed</th></tr></thead>
                        <tbody>
                          {d.cad.map((c) => (
                            <tr key={c.designation + c.date} className="border-t border-line">
                              <td className="py-1.5"><a className="text-accent underline" target="_blank" rel="noopener noreferrer" href={`https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${encodeURIComponent(c.designation)}`}>{c.designation}</a></td>
                              <td>{c.date}</td><td>{c.distLunar.toFixed(1)} LD</td><td>{c.vRelKms.toFixed(1)} km/s</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <Unavailable what="JPL close approaches" reason={d.cadError ?? undefined} />}
                </div>
                <div>
                  <div className="mb-1 flex items-center gap-2"><KindBadge kind="reference" /><span className="text-xs text-muted">NASA NeoWs feed, {d.today} + 6 days</span></div>
                  {d.neows ? (
                    <div className="max-h-72 overflow-auto">
                      <table className="w-full min-w-[460px] text-sm">
                        <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Object</th><th className="font-medium">Date</th><th className="font-medium">Miss distance</th><th className="font-medium">Est. size</th></tr></thead>
                        <tbody>
                          {d.neows.slice(0, 40).map((n) => (
                            <tr key={n.id} className="border-t border-line">
                              <td className="py-1.5"><a className="text-accent underline" target="_blank" rel="noopener noreferrer" href={n.url}>{n.name}</a>{n.hazardous && <span className="ml-1 rounded border border-[#8a4a2a] px-1 text-[10px] text-warn" title="NASA classification: close approach within 0.05 AU and large enough (H ≤ 22)">PHA</span>}</td>
                              <td>{n.date}</td><td>{n.missLunar.toFixed(1)} LD</td><td>{fmtNum(n.diameterMinM)}–{fmtNum(n.diameterMaxM)} m</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <Unavailable what="NASA NeoWs" reason={d.neowsError ?? undefined} />}
                  <p className="mt-1.5 text-xs text-muted">LD = lunar distance (384,400 km). Sizes are estimates from absolute magnitude. PHA = “potentially hazardous asteroid” is a classification of orbit and size – none of the listed objects is predicted to hit Earth.</p>
                </div>
              </div>
            )}
          </Async>
          <SourceFooter meta={neo.meta} cachedAt={neo.fromCache ? neo.cachedAt : undefined} stale={neo.stale} />
        </Section>
      </div>
      <div className="lg:col-span-2 text-xs text-muted">Tip: NASA publishes APOD and NeoWs through api.nasa.gov. Without a server-side <code>NASA_API_KEY</code> the shared DEMO_KEY is used, which is heavily rate-limited; when NASA’s service is down, ATLAS shows “unavailable” instead of substituting other content.</div>
    </div>
  );
}

function GalleryTab() {
  const [q, setQ] = useState("james webb");
  const [term, setTerm] = useState("james webb");
  const imgs = useApi<NasaImage[]>(`/api/space/images?${qs({ q: term })}`);
  const [sq, setSq] = useState("elephant");
  const [sterm, setSterm] = useState("elephant");
  const si = useApi<{ id: string; title: string; type?: string; unit?: string; date?: string; image?: string; url: string; rights?: string }[]>(`/api/museum/search?${qs({ q: sterm })}`);
  const siConfigured = si.status !== "error" || !/not configured/i.test(si.error ?? "");
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-3 md:p-5">
      <div className="space-y-3">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim()) setTerm(q.trim()); }}>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search NASA images (e.g. Hubble, aurora, Mars rover)" aria-label="Search NASA images" />
          <button className="btn btn-primary" type="submit">Search</button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {["james webb", "hubble", "earth from space", "mars rover", "aurora", "nebula", "saturn rings", "apollo"].map((c) => <button key={c} className="chip" onClick={() => { setQ(c); setTerm(c); }}>{c}</button>)}
        </div>
        <Async state={imgs} what="NASA imagery" skeleton={4}>
          {(list) => (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {list.map((i) => (
                <a key={i.nasaId} href={i.url} target="_blank" rel="noopener noreferrer" className="card block overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.thumb} alt={i.title} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  <div className="p-2"><p className="line-clamp-2 text-xs font-medium">{i.title}</p><p className="text-[11px] text-muted">{fmtDate(i.date)}{i.center ? ` · ${i.center}` : ""}</p></div>
                </a>
              ))}
              {list.length === 0 && <p className="col-span-full text-sm text-muted">No images found for “{term}”.</p>}
            </div>
          )}
        </Async>
      </div>
      <div className="space-y-3 border-t border-line pt-4">
        <h2 className="text-lg font-semibold">Smithsonian collections</h2>
        {!siConfigured ? (
          <Unavailable what="Smithsonian Open Access" reason="Not configured on this server. Set SMITHSONIAN_API_KEY (free at api.si.edu) to search the Smithsonian's museum collections." />
        ) : (
          <>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (sq.trim()) setSterm(sq.trim()); }}>
              <input className="input" value={sq} onChange={(e) => setSq(e.target.value)} placeholder="Search museum objects (e.g. elephant, meteorite, Wright Flyer)" aria-label="Search Smithsonian collections" />
              <button className="btn btn-primary" type="submit">Search</button>
            </form>
            <Async state={si} what="Smithsonian collections" skeleton={3} hideSources>
              {(list) => (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {list.map((i) => (
                    <a key={i.id} href={i.url} target="_blank" rel="noopener noreferrer" className="card block overflow-hidden">
                      {i.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={i.image} alt={i.title} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                      ) : (
                        <div className="grid aspect-[4/3] place-items-center bg-[#0b1431] text-xs text-muted">No image</div>
                      )}
                      <div className="p-2"><p className="line-clamp-2 text-xs font-medium">{i.title}</p><p className="text-[11px] text-muted">{i.type ?? ""}{i.unit ? ` · ${i.unit}` : ""}</p></div>
                    </a>
                  ))}
                  {list.length === 0 && <p className="col-span-full text-sm text-muted">No objects found for “{sterm}”.</p>}
                </div>
              )}
            </Async>
            <SourceFooter meta={si.meta} cachedAt={si.fromCache ? si.cachedAt : undefined} stale={si.stale} />
          </>
        )}
      </div>
    </div>
  );
}

function MissionsTab() {
  return (
    <div className="mx-auto max-w-4xl space-y-3 p-3 md:p-5">
      <p className="text-sm text-muted">A curated selection of landmark space-science missions. Dates are reference facts (not live status); follow each link to the mission article for current details.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {MISSIONS.map((m) => (
          <article key={m.name} className="card p-4">
            <h3 className="font-semibold">{m.name}</h3>
            <p className="text-xs text-muted">{m.agency} · {m.years}</p>
            <p className="mt-1 text-xs text-cyan">{m.target}</p>
            <p className="mt-2 text-sm text-ink/90">{m.summary}</p>
            <a className="mt-2 inline-block text-xs text-accent underline" target="_blank" rel="noopener noreferrer" href={`https://en.wikipedia.org/wiki/${encodeURIComponent(m.wiki.replace(/ /g, "_"))}`}>Read more on Wikipedia ↗</a>
          </article>
        ))}
      </div>
      <p className="text-xs text-muted">Educational reference; sources: NASA, ESA, ISRO mission pages and Wikipedia (CC BY-SA 4.0).</p>
    </div>
  );
}
