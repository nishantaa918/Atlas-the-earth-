// Pure parsing helpers for Wikidata claims (unit-tested).

export interface WdClaim {
  rank?: "preferred" | "normal" | "deprecated";
  mainsnak?: { datavalue?: { value?: unknown } };
  qualifiers?: Record<string, { datavalue?: { value?: unknown } }[]>;
}

export function yearOfWdTime(t: unknown): number | null {
  const s = (t as { time?: string })?.time;
  if (!s) return null;
  const m = /^([+-])(\d{4,})/.exec(s);
  return m ? (m[1] === "-" ? -1 : 1) * parseInt(m[2], 10) : null;
}

export interface DatedQuantity {
  value: number;
  year: number | null;
}

/** Latest dated quantity (preferred rank wins; deprecated ignored). */
export function latestQuantity(claims: WdClaim[], dateProp = "P585"): DatedQuantity | null {
  const usable = claims.filter((c) => c.rank !== "deprecated");
  const parsed = usable
    .map((c) => {
      const raw = (c.mainsnak?.datavalue?.value as { amount?: string } | undefined)?.amount;
      const value = raw != null ? parseFloat(raw) : NaN;
      const year = yearOfWdTime(c.qualifiers?.[dateProp]?.[0]?.datavalue?.value);
      return { value, year, preferred: c.rank === "preferred" };
    })
    .filter((p) => Number.isFinite(p.value));
  if (!parsed.length) return null;
  const preferred = parsed.filter((p) => p.preferred);
  const pool = preferred.length ? preferred : parsed;
  pool.sort((a, b) => (b.year ?? -Infinity) - (a.year ?? -Infinity));
  return { value: pool[0].value, year: pool[0].year };
}

/** Entity ids from item-valued claims, excluding statements that have ended (P582). */
export function currentEntityIds(claims: WdClaim[]): string[] {
  return claims
    .filter((c) => c.rank !== "deprecated" && !(c.qualifiers?.P582?.length))
    .map((c) => (c.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id)
    .filter((x): x is string => !!x);
}
