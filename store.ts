"use client";
// MY ATLAS store: zustand state persisted to IndexedDB (no account needed).
import { create } from "zustand";
import { kvGet, kvSet } from "./idb";
import * as m from "./atlasModel";
import type { AtlasData, SavedItem, HistoryEntry } from "./atlasModel";

const KEY = "atlas-data-v1";

interface AtlasStore {
  data: AtlasData;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  toggle: (item: Omit<SavedItem, "savedAt">) => void;
  remove: (id: string) => void;
  setNote: (id: string, note: string) => void;
  createCollection: (name: string) => string;
  renameCollection: (id: string, name: string) => void;
  deleteCollection: (id: string) => void;
  addToCollection: (cid: string, itemId: string) => void;
  removeFromCollection: (cid: string, itemId: string) => void;
  upsertNote: (n: { id?: string; title: string; body: string }) => string;
  deleteNote: (id: string) => void;
  visit: (e: Omit<HistoryEntry, "at">) => void;
  clearHistory: () => void;
  addSearch: (q: string) => void;
  clearSearches: () => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;
function persist(data: AtlasData) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void kvSet(KEY, data), 250);
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const useAtlas = create<AtlasStore>((set, get) => {
  const apply = (fn: (d: AtlasData) => AtlasData) => {
    const next = fn(get().data);
    set({ data: next });
    persist(next);
  };
  return {
    data: m.emptyAtlas(),
    hydrated: false,
    hydrate: async () => {
      if (get().hydrated) return;
      const stored = await kvGet<AtlasData>(KEY);
      if (stored) {
        const base = m.emptyAtlas();
        set({ data: { ...base, ...stored }, hydrated: true });
      } else set({ hydrated: true });
      try {
        await navigator.storage?.persist?.();
      } catch {
        /* optional */
      }
    },
    toggle: (item) => apply((d) => m.toggleItem(d, item)),
    remove: (id) => apply((d) => m.removeItem(d, id)),
    setNote: (id, note) => apply((d) => m.setItemNote(d, id, note)),
    createCollection: (name) => {
      const id = uid();
      apply((d) => m.createCollection(d, name, id));
      return id;
    },
    renameCollection: (id, name) => apply((d) => m.renameCollection(d, id, name)),
    deleteCollection: (id) => apply((d) => m.deleteCollection(d, id)),
    addToCollection: (cid, itemId) => apply((d) => m.addToCollection(d, cid, itemId)),
    removeFromCollection: (cid, itemId) => apply((d) => m.removeFromCollection(d, cid, itemId)),
    upsertNote: (n) => {
      const id = n.id ?? uid();
      apply((d) => m.upsertNote(d, { id, title: n.title, body: n.body }));
      return id;
    },
    deleteNote: (id) => apply((d) => m.deleteNote(d, id)),
    visit: (e) => apply((d) => m.pushHistory(d, e)),
    clearHistory: () => apply(m.clearHistory),
    addSearch: (q) => apply((d) => m.pushSearch(d, q)),
    clearSearches: () => apply(m.clearSearches),
  };
});

export function useIsSaved(id: string): boolean {
  return useAtlas((s) => s.data.items.some((i) => i.id === id));
}
