// India Meteorological Department (IMD) API portal – api.imd.gov.in.
// Requires a free API key (account at https://api.imd.gov.in). Key stays server-side.
import { cached, getJson, meta, HttpError } from "../http";
import type { Meta } from "@/lib/types";

const BASE = "https://api.imd.gov.in/api/v1";

export function imdConfigured() {
  return !!process.env.IMD_API_KEY;
}

function key() {
  const k = process.env.IMD_API_KEY;
  if (!k) throw new HttpError("IMD data is not configured on this server. Set IMD_API_KEY (free account at https://api.imd.gov.in).", 503);
  return k;
}

export interface ImdCurrent {
  station: string;
  date: string;
  timeUtc: string;
  temperature: number | null;
  humidity: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  mslp: number | null;
  nebulosity: number | null;
  rainfall24h: number | null;
  weatherCode: string | null;
}

export async function currentWeather(): Promise<ImdCurrent[]> {
  const k = key();
  return cached("imd:current", 15 * 60e3, async () => {
    const r = await getJson<Record<string, string>[]>(`${BASE}/current_wx?api_key=${k}`, { timeoutMs: 20000 });
    const n = (v: string | undefined) => {
      const x = parseFloat(v ?? "");
      return Number.isFinite(x) ? x : null;
    };
    return r.map((s) => ({
      station: s.Station ?? s["Station Id"] ?? "Unknown",
      date: s["Date of Observation"] ?? "",
      timeUtc: s["Time of Observation"] ?? "",
      temperature: n(s.Temperature),
      humidity: n(s.Humidity),
      windSpeed: n(s["Wind Speed"]),
      windDirection: n(s["Wind Direction"]),
      mslp: n(s["M.S.L.P"]),
      nebulosity: n(s.Nebulosity),
      rainfall24h: n(s["Last 24 hrs Rainfall"]),
      weatherCode: s["Weather Code"] ?? null,
    }));
  });
}

export interface ImdWarning {
  district: string;
  date: string;
  days: { codes: string[]; color: string }[];
}

const WARNING_CODES: Record<string, string> = {
  "1": "No warning", "2": "Heavy rain", "3": "Heavy snow", "4": "Thunderstorm & lightning, squall", "5": "Hailstorm",
  "6": "Dust storm", "7": "Dust-raising winds", "8": "Strong surface winds", "9": "Heat wave", "10": "Hot day",
  "11": "Warm night", "12": "Cold wave", "13": "Cold day", "14": "Ground frost", "15": "Fog", "16": "Very heavy rain", "17": "Extremely heavy rain",
};
export const warningLabel = (code: string) => WARNING_CODES[code] ?? `Code ${code}`;

export async function districtWarnings(): Promise<ImdWarning[]> {
  const k = key();
  return cached("imd:warnings", 30 * 60e3, async () => {
    const r = await getJson<Record<string, string>[]>(`${BASE}/districtwarning?api_key=${k}`, { timeoutMs: 25000 });
    return r
      .map((w) => ({
        district: w.District ?? "",
        date: w.Date ?? "",
        days: [1, 2, 3, 4, 5].map((d) => ({
          codes: (w[`Day_${d}`] ?? "1").split(",").map((c) => c.trim()).filter((c) => c && c !== "1"),
          color: w[`Day${d}_Color`] ?? "4",
        })),
      }))
      .filter((w) => w.district && w.days.some((d) => d.codes.length));
  });
}

export interface ImdCityForecast {
  station: string;
  date: string;
  todayMax: number | null;
  todayMin: number | null;
  rainfall24h: number | null;
  humidity0830: number | null;
  humidity1730: number | null;
  days: { max: number | null; min: number | null; text: string }[];
}

export async function cityForecast(id?: string): Promise<ImdCityForecast[]> {
  const k = key();
  return cached(`imd:city:${id ?? "all"}`, 30 * 60e3, async () => {
    const r = await getJson<Record<string, string>[]>(`${BASE}/cityforecast?api_key=${k}${id ? `&id=${encodeURIComponent(id)}` : ""}`, { timeoutMs: 25000 });
    const n = (v: string | undefined) => {
      const x = parseFloat(v ?? "");
      return Number.isFinite(x) ? x : null;
    };
    return r.map((s) => ({
      station: s.Station_Name ?? "",
      date: s.Date ?? "",
      todayMax: n(s.Today_Max_temp),
      todayMin: n(s.Today_Min_temp),
      rainfall24h: n(s.Past_24_hrs_Rainfall),
      humidity0830: n(s.Relative_Humidity_at_0830),
      humidity1730: n(s.Relative_Humidity_at_1730),
      days: [1, 2, 3, 4, 5, 6, 7].map((d) => ({
        max: n(s[`Day_${d}_Max_Temp`] ?? s[`Todays_Forecast_Max_Temp`]),
        min: n(s[`Day_${d}_Min_temp`] ?? s[`Todays_Forecast_Min_temp`]),
        text: s[`Day_${d}_Forecast`] ?? s[`Todays_Forecast`] ?? "",
      })),
    }));
  });
}

export const imdMeta = (): Meta =>
  meta({
    provider: "India Meteorological Department (IMD)",
    dataset: "IMD API portal – current weather, city forecasts, district warnings",
    kind: "live",
    url: "https://api.imd.gov.in/public/api_reference.html",
    license: "IMD terms apply (see portal); data attributed to IMD",
    units: "°C, %, km/h, hPa, mm",
    coverage: "India – station and district level",
    limitations: "Requires a free IMD API key. Station observations are point measurements; district warnings are forecasts issued by IMD area forecast centres.",
  });
