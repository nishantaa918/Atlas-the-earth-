"use client";
import {
  Area, AreaChart, Bar, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { ClimateSummary } from "@/lib/climate";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const AXIS = { fontSize: 12, fill: "#9fb0d0" };
const GRID = "#1c2a4d";
const TIP = { contentStyle: { background: "#0a1128", border: "1px solid #1c2a4d", borderRadius: 10, color: "#e8eefb", fontSize: 12 }, labelStyle: { color: "#9fb0d0" } };

export function ClimateNormalsChart({ c }: { c: ClimateSummary }) {
  const data = c.normals.map((n) => ({ m: MONTHS[n.month - 1], t: n.tMean != null ? +n.tMean.toFixed(1) : null, p: n.pTotal != null ? Math.round(n.pTotal) : null }));
  return (
    <div role="img" aria-label={`Monthly mean temperature and precipitation, ${c.baseline} reanalysis normals`}>
      <ResponsiveContainer width="100%" height={230}>
        <ComposedChart data={data} margin={{ top: 8, right: 4, left: -10, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="m" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis yAxisId="p" tick={AXIS} tickLine={false} axisLine={false} unit=" mm" width={52} />
          <YAxis yAxisId="t" orientation="right" tick={AXIS} tickLine={false} axisLine={false} unit="°" width={38} />
          <Tooltip {...TIP} />
          <Legend wrapperStyle={{ fontSize: 12, color: "#9fb0d0" }} />
          <Bar yAxisId="p" dataKey="p" name="Precipitation (mm)" fill="#2b6cc4" radius={[4, 4, 0, 0]} />
          <Line yAxisId="t" dataKey="t" name="Mean temperature (°C)" stroke="#f2b45a" strokeWidth={2.5} dot={{ r: 3 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AnnualTrendChart({ c }: { c: ClimateSummary }) {
  const data = c.annual.filter((a) => a.tMean != null).map((a) => ({ y: a.year, t: +(a.tMean as number).toFixed(2) }));
  return (
    <div role="img" aria-label="Annual mean temperature since 1950">
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="y" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={30} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} domain={["auto", "auto"]} unit="°" width={44} />
          <Tooltip {...TIP} formatter={(v) => [`${v} °C`, "Annual mean"]} />
          <Line dataKey="t" stroke="#2dd4e6" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GistempChart({ data }: { data: { year: number; anomaly: number }[] }) {
  return (
    <div role="img" aria-label="Global temperature anomaly 1880 to present">
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="gis" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff7a85" stopOpacity={0.7} />
              <stop offset="100%" stopColor="#ff7a85" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="year" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={36} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} unit="°" width={44} />
          <Tooltip {...TIP} formatter={(v) => [`${Number(v) > 0 ? "+" : ""}${v} °C`, "Anomaly vs 1951–1980"]} />
          <ReferenceLine y={0} stroke="#4a5878" />
          <Area dataKey="anomaly" stroke="#ff7a85" strokeWidth={2} fill="url(#gis)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Co2Chart({ data }: { data: { t: number; ppm: number; trend: number | null }[] }) {
  return (
    <div role="img" aria-label="Atmospheric CO2 at Mauna Loa since 1958">
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} tickFormatter={(v) => String(Math.round(v))} minTickGap={36} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} domain={["auto", "auto"]} width={46} />
          <Tooltip {...TIP} labelFormatter={(v) => `${Number(v).toFixed(2)}`} formatter={(v, n) => [`${v} ppm`, n === "ppm" ? "Monthly mean" : "Seasonally corrected"]} />
          <Line dataKey="ppm" stroke="#5fd6a0" strokeWidth={1.2} dot={false} />
          <Line dataKey="trend" stroke="#e8eefb" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CompareClimateChart({ a, b, nameA, nameB }: { a?: ClimateSummary; b?: ClimateSummary; nameA: string; nameB: string }) {
  const data = MONTHS.map((m, i) => ({
    m,
    a: a?.normals[i].tMean != null ? +(a.normals[i].tMean as number).toFixed(1) : null,
    b: b?.normals[i].tMean != null ? +(b.normals[i].tMean as number).toFixed(1) : null,
  }));
  return (
    <div role="img" aria-label={`Monthly mean temperature: ${nameA} versus ${nameB}`}>
      <ResponsiveContainer width="100%" height={230}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="m" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} unit="°" width={44} />
          <Tooltip {...TIP} />
          <Legend wrapperStyle={{ fontSize: 12, color: "#9fb0d0" }} />
          <Line dataKey="a" name={nameA} stroke="#4aa8ff" strokeWidth={2.5} dot={{ r: 3 }} />
          <Line dataKey="b" name={nameB} stroke="#f2b45a" strokeWidth={2.5} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
