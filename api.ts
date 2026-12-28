"use client";
// Client data access: fetches ATLAS API routes, caches responses in IndexedDB,
// and falls back to the last saved copy when offline (always flagged as cached).
import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiResponse, Meta } from "./types";
import { kvGet, kvSet, kvDel } from "./idb";

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "";
const CACHE_LIMIT = 300;
const STALE_MS = 24 * 3600 * 1000;

interface CacheEntry {
  at: number;
  data: unknown;
  meta: Meta[];
}

export interface ApiState<T> {
  status: "idle" | "loading" | "ok" | "error";
  data?: T;
  meta: Meta[];
  error?: string;
  fromCache: boolean;
  cachedAt?: number;
  stale: boolean;
  reload: () => void;
}

async function cachePut(key: string, entry: CacheEntry) {
  await kvSet(`api:${key}`, entry);
  const idx = (await kvGet<Record<string, number>>("api-idx")) ?? {};
  idx[key] = entry.at;
  const keys = Object.keys(idx);
  if (keys.length > CACHE_LIMIT) {
    keys
      .sort((a, b) => idx[a] - idx[b])
      .slice(0, keys.length - CACHE_LIMIT)
      .forEach((k) => {
        delete idx[k];
        void kvDel(`api:${k}`);
      });
  }
  await kvSet("api-idx", idx);
}

export class ApiFailure extends Error {}

const inflight = new Map<string, Promise<{ data: unknown; meta: Meta[] }>>();

export async function fetchApi<T>(path: string): Promise<{ data: T; meta: Meta[]; fromCache: boolean; cachedAt?: number }> {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  if (!offline) {
    try {
      let p = inflight.get(path);
      if (!p) {
        p = (async () => {
          const res = await fetch(API_BASE + path);
          let json: ApiResponse<unknown>;
          try {
            json = (await res.json()) as ApiResponse<unknown>;
          } catch {
            throw new ApiFailure(`Unexpected response (HTTP ${res.status})`);
          }
          if (!json.ok) throw new ApiFailure(json.error);
          return { data: json.data, meta: json.meta };
        })().finally(() => inflight.delete(path));
        inflight.set(path, p);
      }
      const r = await p;
      void cachePut(path, { at: Date.now(), data: r.data, meta: r.meta });
      return { data: r.data as T, meta: r.meta, fromCache: false };
    } catch (e) {
      const cached = await kvGet<CacheEntry>(`api:${path}`);
      if (cached) return { data: cached.data as T, meta: cached.meta, fromCache: true, cachedAt: cached.at };
      throw e;
    }
  }
  const cached = await kvGet<CacheEntry>(`api:${path}`);
  if (cached) return { data: cached.data as T, meta: cached.meta, fromCache: true, cachedAt: cached.at };
  throw new ApiFailure("You are offline and this item has not been saved on this device yet.");
}

export function useApi<T>(path: string | null): ApiState<T> {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<Omit<ApiState<T>, "reload">>({
    status: path ? "loading" : "idle",
    meta: [],
    fromCache: false,
    stale: false,
  });
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const current = useRef<string | null>(null);

  useEffect(() => {
    if (!path) {
      setState({ status: "idle", meta: [], fromCache: false, stale: false });
      return;
    }
    current.current = path;
    setState((s) => ({ ...s, status: "loading", error: undefined }));
    fetchApi<T>(path)
      .then((r) => {
        if (current.current !== path) return;
        setState({
          status: "ok",
          data: r.data,
          meta: r.meta,
          fromCache: r.fromCache,
          cachedAt: r.cachedAt,
          stale: !!r.cachedAt && Date.now() - r.cachedAt > STALE_MS,
        });
      })
      .catch((e: unknown) => {
        if (current.current !== path) return;
        setState({
          status: "error",
          meta: [],
          error: e instanceof Error ? e.message : "Request failed",
          fromCache: false,
          stale: false,
        });
      });
    return () => {
      current.current = null;
    };
  }, [path, tick]);

  return { ...state, reload };
}

export function qs(params: Record<string, string | number | undefined | null>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  return u.toString();
}
