// World Bank Open Data API – free, key-less, CC BY 4.0.
import { cached, getJson, meta } from "../http";
import type { Meta } from "@/lib/types";

const WB = "https://api.worldbank.org/v2";

export interface WbCountry {
  iso2: string;
  iso3: string;
  name: string;
  region: string;
  incomeLevel: string;
  capital: string;
  lat: number | null;
  lon: number | null;
}

export async function country(code: string): Promise<WbCountry> {
  return cached(`wbc:${code}`, 7 * 86400e3, async () => {
    const r = await getJson<
      [unknown, { id: string; iso2Code: string; name: string; region: { value: string }; incomeLevel: { value: string }; capitalCity: string; longitude: string; latitude: string }[]?]
    >(`${WB}/country/${encodeURIComponent(code)}?format=json`, { timeoutMs: 9000 });
    const c = r[1]?.[0];
    if (!c) throw new Error("Country not found in World Bank database");
    return {
      iso2: c.iso2Code,
      iso3: c.id,
      name: c.name,
      region: c.region.value,
      incomeLevel: c.incomeLevel.value,
      capital: c.capitalCity,
      lat: c.latitude ? parseFloat(c.latitude) : null,
      lon: c.longitude ? parseFloat(c.longitude) : null,
    };
  });
}

export const INDICATORS = [
  { code: "SP.POP.TOTL", key: "population", label: "Population", unit: "people" },
  { code: "AG.LND.TOTL.K2", key: "area", label: "Land area", unit: "km²" },
  { code: "EN.POP.DNST", key: "density", label: "Population density (per km² of land)", unit: "people/km²" },
  { code: "AG.LND.FRST.ZS", key: "forest", label: "Forest area", unit: "% of land area" },
  { code: "AG.LND.ARBL.ZS", key: "arable", label: "Arable land", unit: "% of land area" },
  { code: "AG.LND.EL5M.ZS", key: "below5m", label: "Land below 5 m elevation", unit: "% of land area" },
  { code: "AG.LND.PRCP.MM", key: "precip", label: "Average annual precipitation", unit: "mm/year" },
  { code: "EN.ATM.PM25.MC.M3", key: "pm25", label: "PM2.5 air pollution exposure (mean annual)", unit: "µg/m³" },
  { code: "EN.ATM.CO2E.KT", key: "co2", label: "CO₂ emissions", unit: "kt" },
  { code: "SP.URB.TOTL.IN.ZS", key: "urban", label: "Urban population", unit: "% of total" },
  { code: "EG.FEC.RNEW.ZS", key: "renewable", label: "Renewable energy share of final energy", unit: "%" },
  { code: "EG.ELC.ACCS.ZS", key: "electricity", label: "Access to electricity", unit: "% of population" },
  { code: "SP.DYN.LE00.IN", key: "lifeexp", label: "Life expectancy at birth", unit: "years" },
  { code: "SP.POP.65UP.TO.ZS", key: "elderly", label: "Population aged 65+", unit: "% of total" },
] as const;

export interface IndicatorValue {
  key: string;
  label: string;
  unit: string;
  value: number | null;
  year: number | null;
  code: string;
}

export async function indicators(code: string): Promise<IndicatorValue[]> {
  return cached(`wbi:${code}`, 24 * 3600e3, async () => {
    const fetchOne = async (ind: (typeof INDICATORS)[number]): Promise<IndicatorValue> => {
        try {
          const r = await getJson<[unknown, { date: string; value: number | null }[]?]>(
            `${WB}/country/${encodeURIComponent(code)}/indicator/${ind.code}?format=json&mrnev=1`,
            { timeoutMs: 9000, retries: 2 },
          );
          const row = r[1]?.[0];
          return { key: ind.key, label: ind.label, unit: ind.unit, code: ind.code, value: row?.value ?? null, year: row ? parseInt(row.date, 10) : null };
        } catch {
          return { key: ind.key, label: ind.label, unit: ind.unit, code: ind.code, value: null, year: null };
        }
    };
    // The World Bank API throttles bursts: fetch in small waves of 4.
    const out: IndicatorValue[] = [];
    for (let i = 0; i < INDICATORS.length; i += 4) out.push(...(await Promise.all(INDICATORS.slice(i, i + 4).map(fetchOne))));
    return out;
  });
}

export const wbMeta = (): Meta =>
  meta({
    provider: "World Bank Open Data",
    dataset: "World Development Indicators (most recent available value per indicator)",
    kind: "reference",
    url: "https://data.worldbank.org",
    license: "CC BY 4.0",
    limitations:
      "Each indicator has its own reference year (shown beside the value). Indicators from different years are not strictly comparable.",
  });
