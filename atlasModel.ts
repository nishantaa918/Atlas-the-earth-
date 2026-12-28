// Pure data model + reducers for MY ATLAS (unit-tested, storage-agnostic).

export type ItemKind = "city" | "point" | "country" | "feature" | "planet" | "discovery" | "observation";

export interface SavedItem {
  id: string;
  kind: ItemKind;
  title: string;
  subtitle?: string;
  image?: string;
  url?: string;
  data: Record<string, unknown>;
  savedAt: number;
  note?: string;
}

export interface Collection {
  id: string;
  name: string;
  itemIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
}

export interface HistoryEntry {
  id: string;
  kind: ItemKind;
  title: string;
  subtitle?: string;
  data: Record<string, unknown>;
  at: number;
}

export interface AtlasData {
  items: SavedItem[];
  collections: Collection[];
  notes: Note[];
  history: HistoryEntry[];
  searches: string[];
}

export const emptyAtlas = (): AtlasData => ({ items: [], collections: [], notes: [], history: [], searches: [] });

export function isSaved(d: AtlasData, id: string) {
  return d.items.some((i) => i.id === id);
}

export function toggleItem(d: AtlasData, item: Omit<SavedItem, "savedAt">, now = Date.now()): AtlasData {
  if (isSaved(d, item.id)) return removeItem(d, item.id);
  return { ...d, items: [{ ...item, savedAt: now }, ...d.items] };
}

export function removeItem(d: AtlasData, id: string): AtlasData {
  return {
    ...d,
    items: d.items.filter((i) => i.id !== id),
    collections: d.collections.map((c) =>
      c.itemIds.includes(id) ? { ...c, itemIds: c.itemIds.filter((x) => x !== id) } : c,
    ),
  };
}

export function setItemNote(d: AtlasData, id: string, note: string): AtlasData {
  return { ...d, items: d.items.map((i) => (i.id === id ? { ...i, note: note || undefined } : i)) };
}

export function createCollection(d: AtlasData, name: string, id: string, now = Date.now()): AtlasData {
  const clean = name.trim();
  if (!clean) return d;
  return { ...d, collections: [...d.collections, { id, name: clean, itemIds: [], createdAt: now, updatedAt: now }] };
}

export function renameCollection(d: AtlasData, id: string, name: string, now = Date.now()): AtlasData {
  const clean = name.trim();
  if (!clean) return d;
  return { ...d, collections: d.collections.map((c) => (c.id === id ? { ...c, name: clean, updatedAt: now } : c)) };
}

export function deleteCollection(d: AtlasData, id: string): AtlasData {
  return { ...d, collections: d.collections.filter((c) => c.id !== id) };
}

export function addToCollection(d: AtlasData, collectionId: string, itemId: string, now = Date.now()): AtlasData {
  if (!isSaved(d, itemId)) return d;
  return {
    ...d,
    collections: d.collections.map((c) =>
      c.id === collectionId && !c.itemIds.includes(itemId)
        ? { ...c, itemIds: [...c.itemIds, itemId], updatedAt: now }
        : c,
    ),
  };
}

export function removeFromCollection(d: AtlasData, collectionId: string, itemId: string, now = Date.now()): AtlasData {
  return {
    ...d,
    collections: d.collections.map((c) =>
      c.id === collectionId ? { ...c, itemIds: c.itemIds.filter((x) => x !== itemId), updatedAt: now } : c,
    ),
  };
}

export function upsertNote(d: AtlasData, note: Omit<Note, "updatedAt">, now = Date.now()): AtlasData {
  const exists = d.notes.some((n) => n.id === note.id);
  const next = { ...note, updatedAt: now };
  return { ...d, notes: exists ? d.notes.map((n) => (n.id === note.id ? next : n)) : [next, ...d.notes] };
}

export function deleteNote(d: AtlasData, id: string): AtlasData {
  return { ...d, notes: d.notes.filter((n) => n.id !== id) };
}

export const HISTORY_LIMIT = 100;
export function pushHistory(d: AtlasData, e: Omit<HistoryEntry, "at">, now = Date.now()): AtlasData {
  const rest = d.history.filter((h) => h.id !== e.id);
  return { ...d, history: [{ ...e, at: now }, ...rest].slice(0, HISTORY_LIMIT) };
}

export function clearHistory(d: AtlasData): AtlasData {
  return { ...d, history: [] };
}

export function pushSearch(d: AtlasData, q: string): AtlasData {
  const clean = q.trim();
  if (clean.length < 2) return d;
  const rest = d.searches.filter((s) => s.toLowerCase() !== clean.toLowerCase());
  return { ...d, searches: [clean, ...rest].slice(0, 15) };
}

export function clearSearches(d: AtlasData): AtlasData {
  return { ...d, searches: [] };
}

export function searchSaved(d: AtlasData, q: string): SavedItem[] {
  const s = q.trim().toLowerCase();
  if (!s) return d.items;
  return d.items.filter((i) => [i.title, i.subtitle, i.note, i.kind].some((v) => v?.toLowerCase().includes(s)));
}
