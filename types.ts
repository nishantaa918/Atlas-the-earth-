// Shared types for ATLAS (client + server).

export type DataKind =
  | "live" // near-real-time observation / analysis
  | "forecast"
  | "historical" // past observations or reanalysis
  | "modelled" // modelled estimate
  | "reference" // reference statistic / catalogue value
  | "educational"; // explanatory content

export interface Meta {
  provider: string;
  dataset: string;
  kind: DataKind;
  url?: string;
  license?: string;
  observedAt?: string; // ISO date/time of the observation or reference year
  publishedAt?: string;
  fetchedAt: string;
  units?: string;
  coverage?: string;
  limitations?: string;
}

export interface ApiOk<T> {
  ok: true;
  data: T;
  meta: Meta[];
}
export interface ApiErr {
  ok: false;
  error: string;
}
export type ApiResponse<T> = ApiOk<T> | ApiErr;

export type PlaceKind = "city" | "point" | "country" | "feature";

export interface PlaceRef {
  kind: PlaceKind;
  id: string;
  name: string;
  lat: number;
  lon: number;
  cc?: string; // ISO3 for countries, ISO2 for cities (as given by source)
  country?: string;
  admin1?: string;
  population?: number;
  elevation?: number;
  timezone?: string;
  featureId?: string;
  /** Long form name used for encyclopedic look-ups (countries). */
  longName?: string;
}

export interface SearchHit extends PlaceRef {
  label: string;
  sub: string;
  typeLabel: string;
  source: "local" | "geonames" | "coordinates";
}

export type FeatureCategory =
  | "mountain"
  | "volcano"
  | "river"
  | "lake"
  | "ocean"
  | "sea"
  | "island"
  | "desert"
  | "forest"
  | "park"
  | "landmark";

export interface GeoFeature {
  id: string;
  name: string;
  category: FeatureCategory;
  lat: number;
  lon: number;
  wiki: string;
  countries?: string[]; // ISO2
  metrics?: { label: string; value: string; note?: string }[];
  locationNote?: string;
}
