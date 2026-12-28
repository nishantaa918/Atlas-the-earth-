"use client";
import { useState } from "react";
import { useAtlas, useIsSaved } from "@/lib/store";
import type { SavedItem } from "@/lib/atlasModel";

export function SaveButton({ item, compact }: { item: Omit<SavedItem, "savedAt">; compact?: boolean }) {
  const saved = useIsSaved(item.id);
  const toggle = useAtlas((s) => s.toggle);
  const collections = useAtlas((s) => s.data.collections);
  const addTo = useAtlas((s) => s.addToCollection);
  const removeFrom = useAtlas((s) => s.removeFromCollection);
  const create = useAtlas((s) => s.createCollection);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  return (
    <div className="relative inline-flex gap-1.5">
      <button className={`btn ${saved ? "btn-active" : ""}`} aria-pressed={saved} onClick={() => toggle(item)} title={saved ? "Remove from My Atlas" : "Save to My Atlas"}>
        {saved ? "★" : "☆"} {compact ? "" : saved ? "Saved" : "Save"}
      </button>
      {saved && (
        <button className="btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Add to a collection">
          + Collection
        </button>
      )}
      {open && saved && (
        <div className="absolute right-0 top-full z-50 mt-1.5 w-64 rounded-xl border border-line bg-[#080f26] p-2 shadow-2xl">
          <p className="label px-1 pb-1">Collections</p>
          {collections.length === 0 && <p className="px-1 pb-2 text-xs text-muted">No collections yet – create one below.</p>}
          {collections.map((c) => {
            const inside = c.itemIds.includes(item.id);
            return (
              <label key={c.id} className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-[#101b3b]">
                <input type="checkbox" checked={inside} onChange={() => (inside ? removeFrom(c.id, item.id) : addTo(c.id, item.id))} />
                <span className="truncate">{c.name}</span>
              </label>
            );
          })}
          <form
            className="mt-1 flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              const id = create(name);
              addTo(id, item.id);
              setName("");
            }}
          >
            <input className="input !min-h-[38px] !text-sm" placeholder="New collection" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-primary !min-h-[38px]" type="submit">Add</button>
          </form>
        </div>
      )}
    </div>
  );
}
