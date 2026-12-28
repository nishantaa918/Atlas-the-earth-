// data.gov.in – Open Government Data Platform (India). Resource API needs a free API key.
// Only one well-documented resource is shipped: daily mandi (wholesale market) prices.
import { cached, getJson, meta, HttpError } from "../http";
import type { Meta } from "@/lib/types";

const BASE = "https://api.data.gov.in/resource";
export const MANDI_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";

export function datagovinConfigured() {
  return !!process.env.DATA_GOV_IN_API_KEY;
}

export interface MandiRow {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  arrivalDate: string;
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number | null;
}

export async function mandiPrices(state?: string, commodity?: string, limit = 50): Promise<{ total: number; rows: MandiRow[] }> {
  const k = process.env.DATA_GOV_IN_API_KEY;
  if (!k) throw new HttpError("data.gov.in is not configured on this server. Set DATA_GOV_IN_API_KEY (free registration at https://data.gov.in).", 503);
  const key = `dgi:mandi:${state ?? ""}:${commodity ?? ""}:${limit}`;
  return cached(key, 6 * 3600e3, async () => {
    const params = new URLSearchParams({ "api-key": k, format: "json", offset: "0", limit: String(limit) });
    if (state) params.set("filters[State]", state);
    if (commodity) params.set("filters[Commodity]", commodity);
    const r = await getJson<{ total?: number; records?: Record<string, string>[] }>(`${BASE}/${MANDI_RESOURCE_ID}?${params}`, { timeoutMs: 25000 });
    const n = (v: string | undefined) => {
      const x = parseFloat((v ?? "").replace(/,/g, ""));
      return Number.isFinite(x) ? x : null;
    };
    const rows = (r.records ?? []).map((rec) => ({
      state: rec.State ?? rec.state ?? "",
      district: rec.District ?? rec.district ?? "",
      market: rec.Market ?? rec.market ?? "",
      commodity: rec.Commodity ?? rec.commodity ?? "",
      variety: rec.Variety ?? rec.variety ?? "",
      grade: rec.Grade ?? rec.grade ?? "",
      arrivalDate: rec.Arrival_Date ?? rec.arrival_date ?? "",
      minPrice: n(rec.Min_Price ?? rec.min_price),
      maxPrice: n(rec.Max_Price ?? rec.max_price),
      modalPrice: n(rec.Modal_Price ?? rec.modal_price),
    }));
    return { total: r.total ?? rows.length, rows };
  });
}

export const datagovinMeta = (): Meta =>
  meta({
    provider: "data.gov.in (Open Government Data Platform, India)",
    dataset: "Current Daily Price of Various Commodities from Various Markets (Mandi)",
    kind: "live",
    url: "https://data.gov.in",
    license: "Government of India open data (per-resource terms on the portal)",
    units: "₹ per quintal (100 kg)",
    coverage: "APMC mandis across India (daily)",
    limitations: "Requires a free data.gov.in API key. Field names are not standardised across resources; ATLAS ships only this documented resource. Prices are modal (most common) wholesale prices, not retail.",
  });
