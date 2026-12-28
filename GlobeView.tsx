"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// Interactive 3D globe built on globe.gl (three.js, MIT). Chosen over CesiumJS for its small footprint
// (~1 MB vs ~10 MB+), simple licensing (MIT, no token) and good performance on mid-range Android WebViews.
import { useEffect, useRef, useState } from "react";
import type { CountryFeature, PlaceRow } from "@/lib/geodata";
import type { GeoFeature } from "@/lib/types";

export interface GlobeSelection {
  lat: number;
  lon: number;
  label: string;
  a3?: string | null;
}
export interface FlyRequest {
  lat: number;
  lon: number;
  altitude: number;
  nonce: number;
}

interface Props {
  countries: CountryFeature[];
  places: PlaceRow[];
  features: GeoFeature[];
  layers: { cities: boolean; features: boolean; borders: boolean };
  selection: GlobeSelection | null;
  fly: FlyRequest | null;
  onCountry: (c: CountryFeature) => void;
  onCity: (p: PlaceRow) => void;
  onFeature: (f: GeoFeature) => void;
  onPoint: (lat: number, lon: number, country: CountryFeature | null) => void;
  onNoWebGL?: () => void;
}

interface Pt {
  type: "city" | "feature";
  lat: number;
  lon: number;
  r: number;
  color: string;
  name: string;
  ref: PlaceRow | GeoFeature;
}

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export function GlobeView(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const gRef = useRef<any>(null);
  const propsRef = useRef(props);
  const hoverRef = useRef<CountryFeature | null>(null);
  const scaleRef = useRef(1);
  const lastClick = useRef(0);
  const [status, setStatus] = useState<"loading" | "ready" | "nowebgl">("loading");

  useEffect(() => {
    propsRef.current = props;
  });

  // Initialise once.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) {
      setStatus("nowebgl");
      propsRef.current.onNoWebGL?.();
      return;
    }
    let disposed = false;
    let ro: ResizeObserver | null = null;
    let onVis: (() => void) | null = null;

    void import("globe.gl").then(({ default: GlobeGl }) => {
      if (disposed || !host.current) return;
      const g: any = new (GlobeGl as any)(host.current, {
        animateIn: false,
        rendererConfig: { antialias: false, powerPreference: "high-performance", alpha: true },
      });
      gRef.current = g;
      const sizeNow = () => g.width(el.clientWidth).height(el.clientHeight);
      sizeNow();
      g.renderer().setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      g.backgroundColor("rgba(0,0,0,0)")
        .globeImageUrl("/img/earth-blue-marble.jpg")
        .bumpImageUrl("/img/earth-topology.png")
        .backgroundImageUrl("/img/night-sky.png")
        .showAtmosphere(true)
        .atmosphereColor("#4aa8ff")
        .atmosphereAltitude(0.17)
        .polygonsTransitionDuration(0)
        .polygonSideColor(() => "rgba(0,0,0,0)")
        .polygonStrokeColor(() => (propsRef.current.layers.borders ? "rgba(150,200,255,0.45)" : "rgba(0,0,0,0)"))
        .polygonCapColor((f: CountryFeature) => {
          const sel = propsRef.current.selection?.a3;
          if (sel && f.properties.a3 === sel) return "rgba(45,212,230,0.38)";
          if (hoverRef.current === f) return "rgba(74,168,255,0.28)";
          return "rgba(20,40,90,0.03)";
        })
        .polygonAltitude((f: CountryFeature) => (propsRef.current.selection?.a3 && f.properties.a3 === propsRef.current.selection.a3 ? 0.012 : 0.004))
        .polygonLabel((f: CountryFeature) => `<div style="background:#0a1128;border:1px solid #1c2a4d;border-radius:8px;padding:4px 8px;color:#e8eefb;font:12px system-ui">${f.properties.name}</div>`)
        .pointLat("lat")
        .pointLng("lon")
        .pointAltitude(0.006)
        .pointColor("color")
        .pointRadius((d: Pt) => d.r * scaleRef.current)
        .pointResolution(6)
        .pointLabel((d: Pt) => `<div style="background:#0a1128;border:1px solid #1c2a4d;border-radius:8px;padding:4px 8px;color:#e8eefb;font:12px system-ui">${d.name}</div>`)
        .ringColor(() => (t: number) => `rgba(45,212,230,${1 - t})`)
        .ringMaxRadius(3)
        .ringPropagationSpeed(2)
        .ringRepeatPeriod(1400)
        .ringLat("lat")
        .ringLng("lon")
        .labelLat("lat")
        .labelLng("lon")
        .labelText("label")
        .labelSize(1.1)
        .labelDotRadius(0.35)
        .labelColor(() => "#ffffff")
        .labelAltitude(0.012)
        .labelResolution(2)
        .pointOfView({ lat: 22, lng: 80, altitude: 2.6 }, 0);

      const handlePick = (lat: number, lng: number, poly: CountryFeature | null) => {
        const now = Date.now();
        if (now - lastClick.current < 120) return;
        lastClick.current = now;
        const p = propsRef.current;
        const alt = g.pointOfView().altitude as number;
        const r = clamp(alt * 1.5, 0.3, 4.5);
        const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
        let best: { d: number; pt: Pt } | null = null;
        for (const pt of (g.pointsData() as Pt[]) ?? []) {
          const dx = (pt.lon - lng) * cosLat;
          const dy = pt.lat - lat;
          const d = Math.hypot(dx, dy);
          if (d < r && (!best || d < best.d)) best = { d, pt };
        }
        if (best) {
          if (best.pt.type === "city") p.onCity(best.pt.ref as PlaceRow);
          else p.onFeature(best.pt.ref as GeoFeature);
          return;
        }
        if (poly) p.onCountry(poly);
        else p.onPoint(lat, lng, null);
      };

      g.onPolygonClick((poly: CountryFeature, _e: MouseEvent, c: { lat: number; lng: number }) => handlePick(c.lat, c.lng, poly))
        .onGlobeClick(({ lat, lng }: { lat: number; lng: number }) => handlePick(lat, lng, null))
        .onPointClick((pt: Pt) => {
          lastClick.current = Date.now();
          if (pt.type === "city") propsRef.current.onCity(pt.ref as PlaceRow);
          else propsRef.current.onFeature(pt.ref as GeoFeature);
        })
        .onPolygonHover((f: CountryFeature | null) => {
          if (hoverRef.current === f) return;
          hoverRef.current = f;
          g.polygonCapColor(g.polygonCapColor().bind(null));
        })
        .onZoom((pov: { altitude: number }) => {
          const s = clamp(pov.altitude, 0.12, 1.4);
          if (Math.abs(s - scaleRef.current) / scaleRef.current > 0.2) {
            scaleRef.current = s;
            g.pointRadius(g.pointRadius().bind(null));
          }
        });

      const c = g.controls();
      c.autoRotate = true;
      c.autoRotateSpeed = 0.35;
      c.enablePan = false; // drag rotates (pans) the globe; Earth → map view supports true panning
      c.enableDamping = true;
      c.dampingFactor = 0.12;
      c.minDistance = 104;
      c.maxDistance = 460;
      c.addEventListener("start", () => {
        c.autoRotate = false;
      });

      ro = new ResizeObserver(sizeNow);
      ro.observe(el);
      onVis = () => (document.hidden ? g.pauseAnimation() : g.resumeAnimation());
      document.addEventListener("visibilitychange", onVis);
      setStatus("ready");
    });

    return () => {
      disposed = true;
      ro?.disconnect();
      if (onVis) document.removeEventListener("visibilitychange", onVis);
      const g = gRef.current;
      if (g) {
        try {
          g.pauseAnimation();
          g._destructor?.();
        } catch {
          /* already disposed */
        }
        gRef.current = null;
      }
      el.innerHTML = "";
    };
  }, []);

  // Data layers.
  const { countries, places, features, layers, selection, fly } = props;
  useEffect(() => {
    const g = gRef.current;
    if (!g || status !== "ready") return;
    g.polygonsData(countries);
  }, [countries, status]);

  useEffect(() => {
    const g = gRef.current;
    if (!g || status !== "ready") return;
    const pts: Pt[] = [];
    if (layers.cities)
      for (const p of places)
        pts.push({ type: "city", lat: p.lat, lon: p.lon, name: `${p.name}, ${p.country}`, r: p.pop > 5e6 ? 0.3 : p.pop > 1e6 ? 0.24 : 0.19, color: "#7fe7f5", ref: p });
    if (layers.features)
      for (const f of features) pts.push({ type: "feature", lat: f.lat, lon: f.lon, name: f.name, r: 0.24, color: "#f2b45a", ref: f });
    g.pointsData(pts);
  }, [places, features, layers.cities, layers.features, status]);

  useEffect(() => {
    const g = gRef.current;
    if (!g || status !== "ready") return;
    g.polygonStrokeColor(g.polygonStrokeColor().bind(null));
  }, [layers.borders, status]);

  useEffect(() => {
    const g = gRef.current;
    if (!g || status !== "ready") return;
    g.polygonCapColor(g.polygonCapColor().bind(null));
    g.polygonAltitude(g.polygonAltitude().bind(null));
    if (selection) {
      g.ringsData([{ lat: selection.lat, lon: selection.lon }]);
      g.labelsData([{ lat: selection.lat, lon: selection.lon, label: selection.label }]);
    } else {
      g.ringsData([]);
      g.labelsData([]);
    }
  }, [selection, status]);

  useEffect(() => {
    const g = gRef.current;
    if (!g || status !== "ready" || !fly) return;
    g.controls().autoRotate = false;
    g.pointOfView({ lat: fly.lat, lng: fly.lon, altitude: fly.altitude }, 1500);
  }, [fly, status]);

  return (
    <div className="relative h-full w-full">
      <div ref={host} className="absolute inset-0 touch-none" role="application" aria-label="Interactive 3D globe. Drag to rotate, pinch or scroll to zoom, tap a country, city or marker to open its profile." />
      {status === "loading" && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-muted" role="status">
          Loading globe…
        </div>
      )}
      {status === "nowebgl" && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted">
          3D graphics (WebGL) are not available on this device. Use search or the lists to explore places.
        </div>
      )}
    </div>
  );
}
