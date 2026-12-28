"use client";
import { useMemo, useState } from "react";
import { useApi } from "@/lib/api";
import type { DiscoverItem } from "@/server/providers/feeds";
import { Async, SourceFooter, Unavailable } from "./ui";
import { SaveButton } from "./SaveButton";
import { fmtDate } from "@/lib/format";

const CATS = ["All", "Earth observation", "Astronomy", "NASA missions", "Environmental events", "Geology"] as const;

export function DiscoverView() {
  const state = useApi<{ items: DiscoverItem[]; errors: Record<string, string> }>("/api/discover");
  const [cat, setCat] = useState<(typeof CATS)[number]>("All");
  const [q, setQ] = useState("");
  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (state.data?.items ?? []).filter((i) => (cat === "All" || i.category === cat) && (!s || `${i.title} ${i.summary}`.toLowerCase().includes(s)));
  }, [state.data, cat, q]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-4 p-3 md:p-5">
        <header>
          <h1 className="text-xl font-semibold tracking-tight">Discover</h1>
          <p className="text-sm text-muted">Recent science stories, Earth observations, natural events and discoveries – straight from NASA, NASA Earth Observatory, EONET and USGS. Every card links to the original publication.</p>
        </header>
        <div className="flex flex-wrap items-center gap-2">
          <input className="input !w-full sm:!w-64" placeholder="Filter stories…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter stories" />
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {CATS.map((c) => <button key={c} className={`chip ${cat === c ? "on" : ""}`} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
          </div>
        </div>
        {state.data && Object.keys(state.data.errors).length > 0 && (
          <Unavailable what={`Some sources (${Object.keys(state.data.errors).join(", ")})`} reason="They could not be reached, so their stories are missing from this list." onRetry={state.reload} />
        )}
        <Async state={state} what="Discovery feed" skeleton={6} hideSources>
          {() => (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((i) => (
                <article key={i.id} className="card flex flex-col overflow-hidden">
                  {i.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.image} alt="" loading="lazy" className="h-40 w-full object-cover" onError={(e) => ((e.target as HTMLImageElement).style.display = "none")} />
                  ) : (
                    <div className="grid h-16 place-items-center bg-[#0b1431] text-xs text-muted">No image provided by the source</div>
                  )}
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex items-center justify-between text-xs"><span className="rounded-full border border-line px-2 py-0.5 text-cyan">{i.category}</span><time className="text-muted" dateTime={i.published}>{i.published ? fmtDate(i.published) : "date n/a"}</time></div>
                    <h2 className="text-[15px] font-semibold leading-snug">{i.title}</h2>
                    {i.summary && <p className="line-clamp-4 text-sm leading-relaxed text-muted">{i.summary}</p>}
                    <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                      <a className="text-sm text-accent underline" href={i.url} target="_blank" rel="noopener noreferrer">{i.source} ↗</a>
                      <SaveButton compact item={{ id: `disc:${i.id}`, kind: "discovery", title: i.title, subtitle: `${i.source} · ${i.published ? fmtDate(i.published) : ""}`, image: i.image, url: i.url, data: { item: i } }} />
                    </div>
                  </div>
                </article>
              ))}
              {items.length === 0 && <p className="col-span-full py-8 text-center text-sm text-muted">No stories match this filter.</p>}
            </div>
          )}
        </Async>
        <SourceFooter meta={state.meta} cachedAt={state.fromCache ? state.cachedAt : undefined} stale={state.stale} />
        <p className="text-xs text-muted">Categories are assigned by ATLAS from each item’s own category tags and keywords; they are not editorial judgements. NASA content is generally public domain – see the linked pages for image credits.</p>
      </div>
    </div>
  );
}
