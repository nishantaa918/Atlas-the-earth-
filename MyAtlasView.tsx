"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useAtlas } from "@/lib/store";
import { searchSaved, type SavedItem, type ItemKind } from "@/lib/atlasModel";
import { fmtDate, timeAgo } from "@/lib/format";
import type { PlaceRef } from "@/lib/types";

type Tab = "saved" | "collections" | "notes" | "history";
const KIND_LABEL: Record<ItemKind, string> = { city: "City", point: "Place", country: "Country", feature: "Feature", planet: "Planet", discovery: "Discovery", observation: "Satellite observation" };
const KIND_ICON: Record<ItemKind, string> = { city: "🏙", point: "📍", country: "🏳", feature: "⛰", planet: "🪐", discovery: "✦", observation: "🛰" };

export function itemHref(i: { kind: ItemKind; data: Record<string, unknown>; url?: string }): { href: string; external: boolean } | null {
  const d = i.data;
  if (i.kind === "discovery") return i.url ? { href: i.url, external: true } : null;
  if (i.kind === "planet") return { href: `/space?planet=${String(d.planet)}`, external: false };
  if (i.kind === "observation") return { href: `/earth?${new URLSearchParams({ lat: String(d.lat), lon: String(d.lon), z: String(Math.round(Number(d.zoom) || 6)), layer: String(d.layerId), date: String(d.date) })}`, external: false };
  const place = d.place as PlaceRef | undefined;
  return place ? { href: `/?p=${encodeURIComponent(JSON.stringify(place))}`, external: false } : null;
}

function ItemCard({ item, actions }: { item: SavedItem | { id: string; kind: ItemKind; title: string; subtitle?: string; data: Record<string, unknown>; url?: string; image?: string; note?: string }; actions?: React.ReactNode }) {
  const link = itemHref(item);
  const body = (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f1b3d] text-lg" aria-hidden="true">{KIND_ICON[item.kind]}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{item.title}</span>
        <span className="block truncate text-xs text-muted">{KIND_LABEL[item.kind]}{item.subtitle ? ` · ${item.subtitle}` : ""}</span>
      </span>
    </>
  );
  return (
    <div className="card p-3">
      <div className="flex items-center gap-3">
        {link ? (
          link.external ? <a className="flex min-w-0 flex-1 items-center gap-3" href={link.href} target="_blank" rel="noopener noreferrer">{body}</a> : <Link className="flex min-w-0 flex-1 items-center gap-3" href={link.href}>{body}</Link>
        ) : <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>}
        {actions}
      </div>
      {"note" in item && item.note && <p className="mt-2 whitespace-pre-line rounded-lg bg-[#0a1330] p-2 text-xs text-ink/90">📝 {item.note}</p>}
    </div>
  );
}

export function MyAtlasView() {
  const data = useAtlas((s) => s.data);
  const hydrated = useAtlas((s) => s.hydrated);
  const a = useAtlas();
  const [tab, setTab] = useState<Tab>("saved");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<ItemKind | "all">("all");
  const [newCol, setNewCol] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [nt, setNt] = useState<{ id?: string; title: string; body: string } | null>(null);

  const items = useMemo(() => searchSaved(data, q).filter((i) => kind === "all" || i.kind === kind), [data, q, kind]);
  const kinds = useMemo(() => [...new Set(data.items.map((i) => i.kind))], [data.items]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-4 p-3 md:p-5">
        <header>
          <h1 className="text-xl font-semibold tracking-tight">My Atlas</h1>
          <p className="text-sm text-muted">Your personal workspace. Everything is stored on this device (IndexedDB) – no account, no tracking. Saved profiles can be reopened offline from their last cached copy.</p>
        </header>
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {([["saved", `Saved (${data.items.length})`], ["collections", `Collections (${data.collections.length})`], ["notes", `Notes (${data.notes.length})`], ["history", `History (${data.history.length})`]] as [Tab, string][]).map(([id, l]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={`chip ${tab === id ? "on" : ""}`} aria-pressed={tab === id} onClick={() => setTab(id)}>{l}</button>
          ))}
        </div>
        {!hydrated && <p className="text-sm text-muted">Loading your saved data…</p>}

        {tab === "saved" && (
          <div className="space-y-3">
            <input className="input" placeholder="Search your saved places, planets, notes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search saved items" />
            <div className="flex flex-wrap gap-1.5">
              <button className={`chip ${kind === "all" ? "on" : ""}`} onClick={() => setKind("all")}>All</button>
              {kinds.map((k) => <button key={k} className={`chip ${kind === k ? "on" : ""}`} onClick={() => setKind(k)}>{KIND_LABEL[k]}</button>)}
            </div>
            {items.length === 0 && (
              <div className="card p-6 text-center text-sm text-muted">
                {data.items.length === 0 ? <>Nothing saved yet. Tap <b>☆ Save</b> on any city, country, feature, planet, discovery or satellite view.<br /><Link href="/" className="mt-3 inline-block text-accent underline">Start exploring the globe</Link></> : "No saved items match."}
              </div>
            )}
            {items.map((i) => (
              <div key={i.id}>
                <ItemCard item={i} actions={
                  <div className="flex shrink-0 gap-1">
                    <button className="btn !px-2.5" aria-label={`Add a note to ${i.title}`} onClick={() => { setNoteFor(noteFor === i.id ? null : i.id); setDraft(i.note ?? ""); }}>📝</button>
                    <button className="btn !px-2.5" aria-label={`Remove ${i.title}`} onClick={() => a.remove(i.id)}>🗑</button>
                  </div>
                } />
                {noteFor === i.id && (
                  <div className="mt-1.5 flex gap-2">
                    <textarea className="input !min-h-[80px] py-2" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Your note about this item…" aria-label="Note" />
                    <button className="btn btn-primary" onClick={() => { a.setNote(i.id, draft); setNoteFor(null); }}>Save note</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "collections" && (
          <div className="space-y-3">
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newCol.trim()) { a.createCollection(newCol); setNewCol(""); } }}>
              <input className="input" placeholder="New collection name (e.g. Himalayan rivers)" value={newCol} onChange={(e) => setNewCol(e.target.value)} aria-label="New collection name" />
              <button className="btn btn-primary" type="submit">Create</button>
            </form>
            {data.collections.length === 0 && <div className="card p-6 text-center text-sm text-muted">No collections yet. Save an item, then use “+ Collection” on it.</div>}
            {data.collections.map((c) => (
              <section key={c.id} className="card p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  {editing === c.id ? (
                    <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); a.renameCollection(c.id, draft); setEditing(null); }}>
                      <input className="input !min-h-[40px]" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Collection name" />
                      <button className="btn btn-primary" type="submit">Save</button>
                    </form>
                  ) : (
                    <h2 className="font-semibold">{c.name} <span className="text-xs font-normal text-muted">· {c.itemIds.length} items</span></h2>
                  )}
                  <div className="flex gap-1">
                    <button className="btn !px-2.5" onClick={() => { setEditing(c.id); setDraft(c.name); }} aria-label={`Rename ${c.name}`}>✎</button>
                    <button className="btn !px-2.5" onClick={() => { if (confirm(`Delete collection “${c.name}”? Saved items are kept.`)) a.deleteCollection(c.id); }} aria-label={`Delete ${c.name}`}>🗑</button>
                  </div>
                </div>
                <div className="space-y-2">
                  {c.itemIds.map((id) => data.items.find((i) => i.id === id)).filter((i): i is SavedItem => !!i).map((i) => (
                    <ItemCard key={i.id} item={i} actions={<button className="btn !px-2.5" onClick={() => a.removeFromCollection(c.id, i.id)} aria-label={`Remove ${i.title} from collection`}>✕</button>} />
                  ))}
                  {c.itemIds.length === 0 && <p className="text-sm text-muted">Empty.</p>}
                </div>
              </section>
            ))}
          </div>
        )}

        {tab === "notes" && (
          <div className="space-y-3">
            {nt ? (
              <form className="card space-y-2 p-3" onSubmit={(e) => { e.preventDefault(); if (nt.title.trim() || nt.body.trim()) a.upsertNote({ id: nt.id, title: nt.title.trim() || "Untitled", body: nt.body }); setNt(null); }}>
                <input className="input" placeholder="Title" value={nt.title} onChange={(e) => setNt({ ...nt, title: e.target.value })} aria-label="Note title" />
                <textarea className="input !min-h-[140px] py-2" placeholder="Write your note…" value={nt.body} onChange={(e) => setNt({ ...nt, body: e.target.value })} aria-label="Note body" />
                <div className="flex gap-2"><button className="btn btn-primary" type="submit">Save</button><button className="btn" type="button" onClick={() => setNt(null)}>Cancel</button></div>
              </form>
            ) : <button className="btn btn-primary" onClick={() => setNt({ title: "", body: "" })}>+ New note</button>}
            {data.notes.length === 0 && !nt && <div className="card p-6 text-center text-sm text-muted">No notes yet.</div>}
            {data.notes.filter((n) => !q || `${n.title} ${n.body}`.toLowerCase().includes(q.toLowerCase())).map((n) => (
              <article key={n.id} className="card p-3">
                <div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{n.title}</h2><span className="shrink-0 text-xs text-muted">{fmtDate(n.updatedAt)}</span></div>
                <p className="mt-1 whitespace-pre-line text-sm text-ink/90">{n.body}</p>
                <div className="mt-2 flex gap-1.5"><button className="btn" onClick={() => setNt({ id: n.id, title: n.title, body: n.body })}>Edit</button><button className="btn" onClick={() => a.deleteNote(n.id)}>Delete</button></div>
              </article>
            ))}
          </div>
        )}

        {tab === "history" && (
          <div className="space-y-3">
            <div className="flex justify-end gap-2">
              <button className="btn" onClick={a.clearSearches}>Clear search history ({data.searches.length})</button>
              <button className="btn" onClick={a.clearHistory}>Clear exploration history</button>
            </div>
            {data.searches.length > 0 && (
              <div className="card p-3"><p className="label mb-2">Recent searches</p><div className="flex flex-wrap gap-1.5">{data.searches.map((s) => <span key={s} className="chip">{s}</span>)}</div></div>
            )}
            {data.history.length === 0 && <div className="card p-6 text-center text-sm text-muted">Places you explore will appear here.</div>}
            {data.history.map((h) => <ItemCard key={h.id} item={{ ...h, subtitle: [h.subtitle, timeAgo(h.at)].filter(Boolean).join(" · ") }} />)}
          </div>
        )}
      </div>
    </div>
  );
}
