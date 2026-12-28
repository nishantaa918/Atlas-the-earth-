import { NextRequest, NextResponse } from "next/server";
import type { Meta } from "@/lib/types";

export const USER_AGENT = "ATLAS-Explorer/1.0 (free educational Earth & space explorer; open-source)";

export class HttpError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

const store = new Map<string, { exp: number; val: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

/** In-memory TTL cache with in-flight de-duplication (avoids duplicate upstream calls). */
export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.exp > Date.now()) return hit.val as T;
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const p = fn()
    .then((val) => {
      store.set(key, { exp: Date.now() + ttlMs, val });
      if (store.size > 800) {
        const oldest = [...store.entries()].sort((a, b) => a[1].exp - b[1].exp)[0];
        if (oldest) store.delete(oldest[0]);
      }
      return val;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

interface FetchOpts {
  timeoutMs?: number;
  retries?: number;
  headers?: Record<string, string>;
  method?: "GET" | "POST";
  body?: string;
}

export async function getText(url: string, opts: FetchOpts = {}): Promise<string> {
  const { timeoutMs = 15000, retries = 1, headers = {}, method = "GET", body } = opts;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method,
        body,
        headers: { "User-Agent": USER_AGENT, Accept: "*/*", ...headers },
        signal: ctrl.signal,
        redirect: "follow",
        cache: "no-store",
      });
      if (res.status === 404) throw new HttpError("Not found upstream", 404);
      if (!res.ok) throw new HttpError(`Upstream HTTP ${res.status}`, res.status >= 500 ? 502 : res.status);
      return await res.text();
    } catch (e) {
      lastErr = e;
      if (e instanceof HttpError && e.status === 404) throw e;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    } finally {
      clearTimeout(t);
    }
  }
  if (lastErr instanceof HttpError) throw lastErr;
  const msg = lastErr instanceof Error && lastErr.name === "AbortError" ? "Upstream timed out" : "Upstream unreachable";
  throw new HttpError(msg, 502);
}

export async function getJson<T>(url: string, opts: FetchOpts = {}): Promise<T> {
  const text = await getText(url, { ...opts, headers: { Accept: "application/json", ...(opts.headers ?? {}) } });
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError("Upstream returned invalid JSON", 502);
  }
}

export const nowIso = () => new Date().toISOString();

export function meta(m: Omit<Meta, "fetchedAt"> & { fetchedAt?: string }): Meta {
  return { fetchedAt: nowIso(), ...m };
}

export interface RouteResult {
  data: unknown;
  meta: Meta[];
  maxAge?: number;
}

export function handle(fn: (req: NextRequest) => Promise<RouteResult>) {
  return async (req: NextRequest) => {
    try {
      const r = await fn(req);
      const age = r.maxAge ?? 300;
      return NextResponse.json(
        { ok: true, data: r.data, meta: r.meta },
        { headers: { "Cache-Control": `public, max-age=${age}, stale-while-revalidate=${age * 4}` } },
      );
    } catch (e) {
      const status = e instanceof HttpError && e.status >= 400 && e.status < 500 ? e.status : 502;
      const message = e instanceof Error ? e.message : "Unexpected error";
      return NextResponse.json({ ok: false, error: message }, { status, headers: { "Cache-Control": "no-store" } });
    }
  };
}

export function numParam(req: NextRequest, name: string, min: number, max: number): number {
  const raw = req.nextUrl.searchParams.get(name);
  const n = raw == null ? NaN : Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(`Invalid or missing parameter: ${name}`, 400);
  return n;
}

export function strParam(req: NextRequest, name: string, maxLen = 120, required = true): string {
  const v = (req.nextUrl.searchParams.get(name) ?? "").trim();
  if (required && !v) throw new HttpError(`Missing parameter: ${name}`, 400);
  if (v.length > maxLen) throw new HttpError(`Parameter too long: ${name}`, 400);
  return v;
}
