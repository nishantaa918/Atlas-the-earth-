// Open-Meteo (https://open-meteo.com) – free, key-less, non-commercial use, CC BY 4.0 data.
// Used for: geocoding (GeoNames-based), weather, air quality (CAMS) and ERA5 climate history.
import { cached, getJson, meta } from "../http";
import type { Meta, SearchHit } from "@/lib/types";
import { processClimate, type ClimateSummary } from "@/lib/climate";

const LICENSE = "CC BY 4.0 – Open-Meteo.com (non-commercial use on the free tier)";

interface GeoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  feature_code?: string;
  country_code?: string;
  country?: string;
  admin1?: string;
  population?: number;
  timezone?: string;
}

function classify(code = ""): { kind: SearchHit["kind"]; type: string } {
  if (code === "PCLI" || code === "PCLD" || code === "PCLIX" || code === "PCLS") return { kind: "point", type: "Country / territory" };
  if (code.startsWith("PPL")) return { kind: "city", type: code === "PPLC" ? "Capital city" : "City / town" };
  if (code === "ADM1") return { kind: "point", type: "State / province" };
  if (code.startsWith("ADM")) return { kind: "point", type: "Administrative area" };
  const map: Record<string, string> = {
    MT: "Mountain", MTS: "Mountains", PK: "Peak", VLC: "Volcano", STM: "River", LK: "Lake", LKS: "Lakes",
    ISL: "Island", ISLS: "Islands", DSRT: "Desert", FRST: "Forest", PRK: "Park", RSV: "Reserve",
    SEA: "Sea", OCN: "Ocean", BAY: "Bay", FLLS: "Waterfall", CAPE: "Cape", RGN: "Region", AIRP: "Airport",
  };
  return { kind: "point", type: map[code] ?? "Place" };
}

export async function geocode(q: string, count = 10): Promise<SearchHit[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=${count}&language=en&format=json`;
  const r = await cached(`geo:${q.toLowerCase()}:${count}`, 6 * 3600e3, () =>
    getJson<{ results?: GeoResult[] }>(url, { timeoutMs: 8000 }),
  );
  return (r.results ?? []).map((g) => {
    const c = classify(g.feature_code);
    const sub = [g.admin1, g.country].filter(Boolean).join(", ");
    return {
      kind: c.kind,
      id: `${c.kind === "city" ? "c" : "p"}:${g.latitude.toFixed(3)},${g.longitude.toFixed(3)}`,
      name: g.name,
      lat: g.latitude,
      lon: g.longitude,
      cc: g.country_code,
      country: g.country,
      admin1: g.admin1,
      population: g.population,
      elevation: g.elevation,
      timezone: g.timezone,
      label: g.name,
      sub,
      typeLabel: c.type,
      source: "geonames" as const,
    };
  });
}

export const geocodeMeta = (): Meta =>
  meta({
    provider: "Open-Meteo Geocoding (GeoNames)",
    dataset: "GeoNames gazetteer",
    kind: "reference",
    url: "https://open-meteo.com/en/docs/geocoding-api",
    license: "CC BY 4.0 (GeoNames)",
  });

export async function elevationAt(lat: number, lon: number): Promise<number | null> {
  const r = await cached(`elev:${lat.toFixed(3)},${lon.toFixed(3)}`, 30 * 86400e3, () =>
    getJson<{ elevation?: number[] }>(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lon}`, { timeoutMs: 8000 }),
  );
  const v = r.elevation?.[0];
  return typeof v === "number" ? v : null;
}

export const elevationMeta = (): Meta =>
  meta({
    provider: "Open-Meteo Elevation API",
    dataset: "Copernicus DEM GLO-90 (90 m grid)",
    kind: "reference",
    url: "https://open-meteo.com/en/docs/elevation-api",
    license: LICENSE,
    units: "metres above sea level",
    limitations: "Grid-cell average at ~90 m resolution; may differ from surveyed benchmark heights.",
  });

export interface Weather {
  current: {
    time: string;
    temperature: number;
    apparent: number;
    humidity: number;
    precipitation: number;
    windSpeed: number;
    windDirection: number;
    code: number;
    isDay: boolean;
  };
  daily: { date: string; code: number; tMax: number; tMin: number; precip: number; precipProb: number | null }[];
  timezone: string;
  utcOffsetSeconds: number;
  elevation: number | null;
  units: Record<string, string>;
}

export async function weather(lat: number, lon: number): Promise<Weather> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m,wind_direction_10m,weather_code,is_day` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&forecast_days=7&timezone=auto`;
  const r = await cached(`wx:${lat.toFixed(2)},${lon.toFixed(2)}`, 10 * 60e3, () =>
    getJson<{
      timezone: string;
      utc_offset_seconds: number;
      elevation?: number;
      current_units: Record<string, string>;
      current: Record<string, number>;
      daily: Record<string, (number | string | null)[]> & { time: string[] };
    }>(url, { timeoutMs: 10000 }),
  );
  const c = r.current;
  return {
    current: {
      time: String((c as unknown as { time: string }).time),
      temperature: c.temperature_2m,
      apparent: c.apparent_temperature,
      humidity: c.relative_humidity_2m,
      precipitation: c.precipitation,
      windSpeed: c.wind_speed_10m,
      windDirection: c.wind_direction_10m,
      code: c.weather_code,
      isDay: c.is_day === 1,
    },
    daily: r.daily.time.map((date, i) => ({
      date,
      code: r.daily.weather_code[i] as number,
      tMax: r.daily.temperature_2m_max[i] as number,
      tMin: r.daily.temperature_2m_min[i] as number,
      precip: r.daily.precipitation_sum[i] as number,
      precipProb: (r.daily.precipitation_probability_max?.[i] as number | null) ?? null,
    })),
    timezone: r.timezone,
    utcOffsetSeconds: r.utc_offset_seconds,
    elevation: r.elevation ?? null,
    units: r.current_units,
  };
}

export const weatherMetas = (observedAt?: string): Meta[] => [
  meta({
    provider: "Open-Meteo",
    dataset: "Current conditions (model analysis blending national weather-service models; 15-min)",
    kind: "live",
    url: "https://open-meteo.com/en/docs",
    license: LICENSE,
    observedAt,
    coverage: "Global, ~1–11 km grid",
    limitations: "Grid-cell analysis, not a single weather-station reading. Local conditions can differ.",
  }),
  meta({
    provider: "Open-Meteo",
    dataset: "7-day forecast",
    kind: "forecast",
    url: "https://open-meteo.com/en/docs",
    license: LICENSE,
    limitations: "Forecasts are probabilistic and lose skill beyond a few days.",
  }),
];

export interface AirQuality {
  time: string;
  usAqi: number | null;
  euAqi: number | null;
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
  no2: number | null;
  so2: number | null;
  co: number | null;
}

export async function airQuality(lat: number, lon: number): Promise<AirQuality> {
  const url =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
    `&current=us_aqi,european_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide`;
  const r = await cached(`aq:${lat.toFixed(2)},${lon.toFixed(2)}`, 30 * 60e3, () =>
    getJson<{ current?: Record<string, number | string | null> }>(url, { timeoutMs: 10000 }),
  );
  const c = r.current;
  if (!c) throw new Error("No air-quality data for this location");
  const n = (k: string) => (typeof c[k] === "number" ? (c[k] as number) : null);
  return {
    time: String(c.time),
    usAqi: n("us_aqi"),
    euAqi: n("european_aqi"),
    pm25: n("pm2_5"),
    pm10: n("pm10"),
    ozone: n("ozone"),
    no2: n("nitrogen_dioxide"),
    so2: n("sulphur_dioxide"),
    co: n("carbon_monoxide"),
  };
}

export const airMeta = (observedAt?: string): Meta =>
  meta({
    provider: "Open-Meteo Air Quality (CAMS – Copernicus Atmosphere Monitoring Service)",
    dataset: "CAMS global & European air-quality model",
    kind: "modelled",
    url: "https://open-meteo.com/en/docs/air-quality-api",
    license: "Contains modified Copernicus Atmosphere Monitoring Service information; Open-Meteo CC BY 4.0",
    observedAt,
    units: "µg/m³ (CO in µg/m³), AQI index",
    coverage: "Global (~11 km) / Europe (~11 km)",
    limitations: "Model estimate, not ground-station measurements. Coarse grid smooths local pollution hot-spots.",
  });

export async function climate(lat: number, lon: number): Promise<ClimateSummary> {
  const lastYear = new Date().getUTCFullYear() - 1;
  const key = `clim:${lat.toFixed(1)},${lon.toFixed(1)}:${lastYear}`;
  return cached(key, 7 * 86400e3, async () => {
    // Three parallel chunks: the reanalysis archive is slow for one 75-year request.
    const ranges: [number, number][] = [
      [1950, 1974],
      [1975, 1999],
      [2000, lastYear],
    ];
    const parts = await Promise.all(
      ranges.map(([a, b]) =>
        getJson<{
          daily: { time: string[]; temperature_2m_mean: (number | null)[]; precipitation_sum: (number | null)[] };
        }>(
          `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}` +
            `&start_date=${a}-01-01&end_date=${b}-12-31&daily=temperature_2m_mean,precipitation_sum&timezone=GMT`,
          { timeoutMs: 40000, retries: 1 },
        ),
      ),
    );
    const time = parts.flatMap((p) => p.daily.time);
    const temp = parts.flatMap((p) => p.daily.temperature_2m_mean);
    const precip = parts.flatMap((p) => p.daily.precipitation_sum);
    return processClimate(time, temp, precip);
  });
}

export const climateMeta = (summary: ClimateSummary): Meta =>
  meta({
    provider: "Open-Meteo Historical Weather API (ECMWF ERA5 reanalysis)",
    dataset: "ERA5 reanalysis, daily means",
    kind: "historical",
    url: "https://open-meteo.com/en/docs/historical-weather-api",
    license: "CC BY 4.0; contains modified Copernicus Climate Change Service information",
    observedAt: `${summary.firstYear}–${summary.lastYear}`,
    units: "°C, mm",
    coverage: "Global, ~25 km (ERA5) – ~9 km (ERA5-Land) grid",
    limitations:
      "Reanalysis blends observations with a model; it is not a weather-station record. Normals are computed by ATLAS from daily values (1991–2020 baseline). Precipitation in reanalysis can be biased in mountainous terrain.",
  });
