// Climate statistics from daily reanalysis series (pure functions; unit-tested).

export interface MonthNormal {
  month: number; // 1-12
  tMean: number | null;
  pTotal: number | null;
}
export interface AnnualPoint {
  year: number;
  tMean: number | null;
  pTotal: number | null;
}
export interface ClimateSummary {
  baseline: string;
  normals: MonthNormal[];
  annual: AnnualPoint[];
  trendPerDecade: number | null;
  firstYear: number;
  lastYear: number;
}

export function linearTrend(points: { x: number; y: number }[]): number | null {
  const n = points.length;
  if (n < 3) return null;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  return den === 0 ? null : num / den;
}

export function processClimate(
  time: string[],
  temp: (number | null)[],
  precip: (number | null)[],
  normStart = 1991,
  normEnd = 2020,
): ClimateSummary {
  type Acc = { sT: number; nT: number; sP: number; nP: number };
  const monthly = new Map<string, Acc>();
  const yearly = new Map<number, Acc>();
  const get = <K,>(m: Map<K, Acc>, k: K) => {
    let v = m.get(k);
    if (!v) {
      v = { sT: 0, nT: 0, sP: 0, nP: 0 };
      m.set(k, v);
    }
    return v;
  };
  for (let i = 0; i < time.length; i++) {
    const y = +time[i].slice(0, 4);
    const mo = +time[i].slice(5, 7);
    const a = get(monthly, `${y}-${mo}`);
    const b = get(yearly, y);
    const t = temp[i];
    const p = precip[i];
    if (t != null) {
      a.sT += t; a.nT++; b.sT += t; b.nT++;
    }
    if (p != null) {
      a.sP += p; a.nP++; b.sP += p; b.nP++;
    }
  }
  const normals: MonthNormal[] = [];
  for (let mo = 1; mo <= 12; mo++) {
    const ts: number[] = [];
    const ps: number[] = [];
    for (let y = normStart; y <= normEnd; y++) {
      const a = monthly.get(`${y}-${mo}`);
      if (!a) continue;
      if (a.nT >= 25) ts.push(a.sT / a.nT);
      if (a.nP >= 25) ps.push(a.sP);
    }
    normals.push({
      month: mo,
      tMean: ts.length ? ts.reduce((s, v) => s + v, 0) / ts.length : null,
      pTotal: ps.length ? ps.reduce((s, v) => s + v, 0) / ps.length : null,
    });
  }
  const annual: AnnualPoint[] = [...yearly.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, a]) => ({
      year,
      tMean: a.nT >= 360 ? a.sT / a.nT : null,
      pTotal: a.nP >= 360 ? a.sP : null,
    }));
  const trend = linearTrend(annual.filter((a) => a.tMean != null).map((a) => ({ x: a.year, y: a.tMean as number })));
  return {
    baseline: `${normStart}–${normEnd}`,
    normals,
    annual,
    trendPerDecade: trend == null ? null : trend * 10,
    firstYear: annual[0]?.year ?? 0,
    lastYear: annual[annual.length - 1]?.year ?? 0,
  };
}
