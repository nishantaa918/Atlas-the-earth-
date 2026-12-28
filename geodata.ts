"use client";
// Loads the bundled Natural Earth datasets (public domain) once per session.
import { useEffect, useState } from "react";
import { mainBBox, type BBox, type PolyGeometry } from "./geo";
import type { PlaceRef } from "./types";

export interface CountryFeature {
  type: "Feature";
  properties: { name: string; long: string; a2: string | null; a3: string | null };
  geometry: PolyGeometry;
  bbox: BBox;
  center: { lat: number; lon: number };
}

export interface PlaceRow {
  name: string;
  lat: number;
  lon: number;
  cc: string | null;
  pop: number;
  admin1: string;
  country: string;
  capital: boolean;
}

export interface GeoData {
  countries: CountryFeature[];
  places: PlaceRow[];
}

let promise: Promise<GeoData> | null = null;

export function loadGeoData(): Promise<GeoData> {
  if (!promise) {
    promise = Promise.all([fetch("/data/countries.json").then((r) => r.json()), fetch("/data/places.json").then((r) => r.json())])
      .then(([c, p]) => {
        const countries: CountryFeature[] = (c.features as Omit<CountryFeature, "bbox" | "center">[]).map((f) => {
          const bbox = mainBBox(f.geometry);
          return { ...f, bbox, center: { lat: (bbox.minLat + bbox.maxLat) / 2, lon: (bbox.minLon + bbox.maxLon) / 2 } };
        });
        const places: PlaceRow[] = (p as [string, number, number, string | null, number, string, string, number][]).map((r) => ({
          name: r[0], lat: r[1], lon: r[2], cc: r[3], pop: r[4], admin1: r[5], country: r[6], capital: r[7] === 1,
        }));
        return { countries, places };
      })
      .catch((e) => {
        promise = null;
        throw e;
      });
  }
  return promise;
}

export function useGeoData(): { data: GeoData | null; error: boolean } {
  const [data, setData] = useState<GeoData | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    loadGeoData().then((d) => alive && setData(d)).catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []);
  return { data, error };
}

export const cityRef = (p: PlaceRow): PlaceRef => ({
  kind: "city",
  id: `c:${p.lat.toFixed(3)},${p.lon.toFixed(3)}`,
  name: p.name,
  lat: p.lat,
  lon: p.lon,
  cc: p.cc ?? undefined,
  country: p.country,
  admin1: p.admin1,
});

export const countryRef = (c: CountryFeature): PlaceRef | null =>
  c.properties.a3
    ? {
        kind: "country",
        id: `cc:${c.properties.a3}`,
        name: c.properties.name,
        longName: c.properties.long,
        cc: c.properties.a3,
        lat: c.center.lat,
        lon: c.center.lon,
      }
    : null;

export const pinRef = (lat: number, lon: number, country?: string): PlaceRef => ({
  kind: "point",
  id: `p:${lat.toFixed(3)},${lon.toFixed(3)}`,
  name: "Dropped pin",
  lat,
  lon,
  country,
});
