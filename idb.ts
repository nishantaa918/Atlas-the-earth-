// Tiny IndexedDB key/value wrapper with in-memory fallback (SSR, private mode, tests).

const DB_NAME = "atlas-db";
const STORE = "kv";
let dbPromise: Promise<IDBDatabase> | null = null;
const memory = new Map<string, unknown>();

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

const hasIdb = () => typeof indexedDB !== "undefined";

export async function kvGet<T>(key: string): Promise<T | undefined> {
  if (!hasIdb()) return memory.get(key) as T | undefined;
  try {
    const db = await openDb();
    return await new Promise<T | undefined>((resolve, reject) => {
      const r = db.transaction(STORE).objectStore(STORE).get(key);
      r.onsuccess = () => resolve(r.result as T | undefined);
      r.onerror = () => reject(r.error);
    });
  } catch {
    return memory.get(key) as T | undefined;
  }
}

export async function kvSet<T>(key: string, value: T): Promise<void> {
  memory.set(key, value);
  if (!hasIdb()) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* storage unavailable: memory copy remains for this session */
  }
}

export async function kvDel(key: string): Promise<void> {
  memory.delete(key);
  if (!hasIdb()) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  }
}
