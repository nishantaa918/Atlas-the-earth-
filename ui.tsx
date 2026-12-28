"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { Meta, DataKind } from "@/lib/types";
import type { ApiState } from "@/lib/api";
import { fmtDate, timeAgo } from "@/lib/format";

const KIND: Record<DataKind, { label: string; cls: string; hint: string }> = {
  live: { label: "Live", cls: "border-[#2f7d5b] text-good", hint: "Near-real-time observation or analysis" },
  forecast: { label: "Forecast", cls: "border-[#2d5fa8] text-accent", hint: "Prediction – not an observation" },
  historical: { label: "Historical", cls: "border-[#8a6a2a] text-warn", hint: "Past observations – not live" },
  modelled: { label: "Modelled", cls: "border-[#6b4fb3] text-[#b79cff]", hint: "Model estimate or analysis" },
  reference: { label: "Reference", cls: "border-[#4a5878] text-muted", hint: "Reference statistic or catalogue value" },
  educational: { label: "Educational", cls: "border-[#2a7d84] text-cyan", hint: "Explanatory content" },
};

export function KindBadge({ kind }: { kind: DataKind }) {
  const k = KIND[kind];
  return (
    <span title={k.hint} className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${k.cls}`}>
      {k.label}
    </span>
  );
}

export function SourceFooter({ meta, cachedAt, stale }: { meta: Meta[]; cachedAt?: number; stale?: boolean }) {
  if (!meta.length && !cachedAt) return null;
  return (
    <div className="mt-3 space-y-1.5 border-t border-line pt-2.5 text-[12px] leading-snug text-muted">
      {cachedAt && (
        <p className={stale ? "text-warn" : "text-warn"}>
          ⚠ Showing a copy saved on this device {timeAgo(cachedAt)} ({fmtDate(cachedAt, true)}). {stale ? "It is out of date. " : ""}
          This is not a current observation.
        </p>
      )}
      {meta.map((m, i) => (
        <details key={i} className="group">
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1">
            <KindBadge kind={m.kind} />
            <span className="text-ink/90">{m.provider}</span>
            <span>· {m.dataset}</span>
            {m.observedAt && <span>· observed {m.observedAt.length > 9 ? fmtDate(m.observedAt, true) : m.observedAt}</span>}
            <span className="text-accent group-open:hidden">details</span>
          </summary>
          <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg bg-[#0a1331] p-2.5">
            {m.units && (<><dt>Units</dt><dd className="text-ink/90">{m.units}</dd></>)}
            {m.coverage && (<><dt>Coverage</dt><dd className="text-ink/90">{m.coverage}</dd></>)}
            <dt>Fetched</dt><dd className="text-ink/90">{fmtDate(m.fetchedAt, true)}</dd>
            {m.license && (<><dt>Licence</dt><dd className="text-ink/90">{m.license}</dd></>)}
            {m.limitations && (<><dt>Limits</dt><dd className="text-ink/90">{m.limitations}</dd></>)}
            {m.url && (<><dt>Source</dt><dd><a className="text-accent underline" href={m.url} target="_blank" rel="noopener noreferrer">{m.url}</a></dd></>)}
          </dl>
        </details>
      ))}
    </div>
  );
}

export function Unavailable({ what, reason, onRetry }: { what: string; reason?: string; onRetry?: () => void }) {
  return (
    <div role="status" className="rounded-xl border border-dashed border-[#35446b] bg-[#0a1230] p-3 text-sm text-muted">
      <p>
        <span className="font-medium text-ink">{what}: unavailable.</span> {reason ?? "No data could be retrieved."}
      </p>
      {onRetry && (
        <button className="btn mt-2 min-h-[36px]" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Loading({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton h-4" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

/** Renders an API state with loading / error / data and the attribution footer. */
export function Async<T>({
  state,
  what,
  children,
  hideSources,
  skeleton,
}: {
  state: ApiState<T>;
  what: string;
  children: (data: T) => ReactNode;
  hideSources?: boolean;
  skeleton?: number;
}) {
  if (state.status === "loading" || state.status === "idle") return <Loading lines={skeleton ?? 3} />;
  if (state.status === "error" || state.data === undefined) return <Unavailable what={what} reason={state.error} onRetry={state.reload} />;
  return (
    <div>
      {children(state.data)}
      {!hideSources && <SourceFooter meta={state.meta} cachedAt={state.fromCache ? state.cachedAt : undefined} stale={state.stale} />}
    </div>
  );
}

export function Section({ title, subtitle, children, actions, id }: { title: string; subtitle?: string; children: ReactNode; actions?: ReactNode; id?: string }) {
  return (
    <section id={id} className="card p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "good" | "warn" | "bad" }) {
  const c = tone === "good" ? "text-good" : tone === "warn" ? "text-warn" : tone === "bad" ? "text-bad" : "text-ink";
  return (
    <div className="rounded-xl border border-line bg-[#0a1330] p-3">
      <div className="label">{label}</div>
      <div className={`mt-1 text-lg font-semibold leading-tight ${c}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] leading-snug text-muted">{sub}</div>}
    </div>
  );
}

export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function CloseButton({ onClick, label = "Close" }: { onClick: () => void; label?: string }) {
  return (
    <button onClick={onClick} aria-label={label} className="btn h-10 w-10 !min-h-0 !p-0 text-lg">
      ✕
    </button>
  );
}
