"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { GIBS_OVERLAYS, FIRE_WMS_LAYER, gibsTileUrl, type GibsLayer } from "@/data/gibs";

export interface MapView {
  lat: number;
  lon: number;
  zoom: number;
}
export interface MapMarker {
  id: string;
  lat: number;
  lon: number;
  title: string;
  color: string;
  radius?: number;
  href?: string;
}
export interface Overlays {
  coast: boolean;
  labels: boolean;
  fires: boolean;
}

const BASE = { id: "BlueMarble_ShadedRelief_Bathymetry", ext: "jpeg", maxZoom: 8, time: "static" } as const;

function MapPane({
  layer, date, overlays, view, onView, onPick, markers, probe, caption,
}: {
  layer: GibsLayer | null;
  date: string;
  overlays: Overlays;
  view: MapView;
  onView: (v: MapView) => void;
  onPick?: (lat: number, lon: number) => void;
  markers?: MapMarker[];
  probe?: { lat: number; lon: number } | null;
  caption?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const S = useRef<{ L: any; map: any; main: any; coast: any; labels: any; fires: any; markers: any; probe: any; suppress: boolean } | null>(null);
  const cb = useRef({ onView, onPick });
  const [ready, setReady] = useState(false);
  const [tileErrors, setTileErrors] = useState(0);

  useEffect(() => {
    cb.current = { onView, onPick };
  });

  useEffect(() => {
    let disposed = false;
    let map: any;
    void import("leaflet").then((mod) => {
      const L = (mod as any).default ?? mod;
      if (disposed || !el.current) return;
      map = L.map(el.current, { zoomControl: true, minZoom: 2, maxZoom: 12, worldCopyJump: true, attributionControl: true, zoomSnap: 0.5, preferCanvas: true });
      map.setView([view.lat, view.lon], view.zoom);
      L.tileLayer(gibsTileUrl(BASE as any), { maxNativeZoom: BASE.maxZoom, maxZoom: 12, attribution: "Imagery © NASA EOSDIS GIBS / Worldview" }).addTo(map);
      const st = { L, map, main: null, coast: null, labels: null, fires: null, markers: L.layerGroup().addTo(map), probe: null, suppress: false };
      S.current = st;
      map.on("moveend", () => {
        if (st.suppress) {
          st.suppress = false;
          return;
        }
        const c = map.getCenter();
        cb.current.onView({ lat: c.lat, lon: ((c.lng + 540) % 360) - 180, zoom: map.getZoom() });
      });
      map.on("click", (e: any) => cb.current.onPick?.(e.latlng.lat, ((e.latlng.lng + 540) % 360) - 180));
      setReady(true);
    });
    return () => {
      disposed = true;
      S.current = null;
      if (map) map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Main layer + date.
  useEffect(() => {
    const s = S.current;
    if (!ready || !s) return;
    if (s.main) {
      s.map.removeLayer(s.main);
      s.main = null;
    }
    if (layer) {
      setTileErrors(0);
      s.main = s.L.tileLayer(gibsTileUrl(layer, date), { maxNativeZoom: layer.maxZoom, maxZoom: 12, opacity: layer.group === "satellite" ? 1 : 0.82, attribution: `${layer.title} · NASA EOSDIS GIBS` });
      s.main.on("tileerror", () => setTileErrors((n) => n + 1));
      s.main.addTo(s.map);
      s.main.setZIndex(5);
    }
  }, [ready, layer, date]);

  // Overlays.
  useEffect(() => {
    const s = S.current;
    if (!ready || !s) return;
    const toggle = (key: "coast" | "labels", on: boolean, spec: { id: string; ext: string; maxZoom: number }, z: number) => {
      if (on && !s[key]) {
        s[key] = s.L.tileLayer(gibsTileUrl({ ...spec, time: "static" }), { maxNativeZoom: spec.maxZoom, maxZoom: 12, zIndex: z });
        s[key].addTo(s.map);
      } else if (!on && s[key]) {
        s.map.removeLayer(s[key]);
        s[key] = null;
      }
    };
    toggle("coast", overlays.coast, GIBS_OVERLAYS.coast, 8);
    toggle("labels", overlays.labels, GIBS_OVERLAYS.labels, 9);
    if (s.fires) {
      s.map.removeLayer(s.fires);
      s.fires = null;
    }
    if (overlays.fires) {
      s.fires = s.L.tileLayer.wms("https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi", {
        layers: FIRE_WMS_LAYER, format: "image/png", transparent: true, version: "1.3.0", TIME: date, zIndex: 7, attribution: "Active fires: NASA FIRMS / VIIRS (via GIBS)",
      });
      s.fires.addTo(s.map);
    }
  }, [ready, overlays.coast, overlays.labels, overlays.fires, date]);

  // Markers + probe.
  useEffect(() => {
    const s = S.current;
    if (!ready || !s) return;
    s.markers.clearLayers();
    for (const m of markers ?? []) {
      const c = s.L.circleMarker([m.lat, m.lon], { radius: m.radius ?? 6, color: "#050a18", weight: 1, fillColor: m.color, fillOpacity: 0.9 });
      const html = document.createElement("div");
      html.style.cssText = "font:13px system-ui;color:#111;max-width:220px";
      const b = document.createElement("b");
      b.textContent = m.title;
      html.appendChild(b);
      if (m.href) {
        html.appendChild(document.createElement("br"));
        const a = document.createElement("a");
        a.href = m.href;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = "Original source ↗";
        html.appendChild(a);
      }
      c.bindPopup(html);
      c.addTo(s.markers);
    }
    if (s.probe) {
      s.map.removeLayer(s.probe);
      s.probe = null;
    }
    if (probe) s.probe = s.L.circleMarker([probe.lat, probe.lon], { radius: 9, color: "#2dd4e6", weight: 3, fillOpacity: 0.1 }).addTo(s.map);
  }, [ready, markers, probe]);

  // Controlled view.
  useEffect(() => {
    const s = S.current;
    if (!ready || !s) return;
    const c = s.map.getCenter();
    if (Math.abs(c.lat - view.lat) > 1e-4 || Math.abs(c.lng - view.lon) > 1e-4 || Math.abs(s.map.getZoom() - view.zoom) > 1e-3) {
      s.suppress = true;
      s.map.setView([view.lat, view.lon], view.zoom, { animate: false });
      // moveend may not fire when nothing changed
      setTimeout(() => {
        if (S.current) S.current.suppress = false;
      }, 60);
    }
  }, [ready, view.lat, view.lon, view.zoom]);

  return (
    <div className="relative h-full w-full">
      <div ref={el} className="h-full w-full" role="application" aria-label="Satellite imagery map. Drag to pan, pinch or use +/- to zoom, tap to inspect a location." />
      {caption && <div className="pointer-events-none absolute left-2 top-2 z-[500] rounded-lg bg-[#050a18]/85 px-2.5 py-1 text-xs font-medium text-ink">{caption}</div>}
      {layer && tileErrors > 12 && (
        <div className="pointer-events-none absolute inset-x-2 bottom-8 z-[500] rounded-lg bg-[#2a1d07]/95 px-3 py-2 text-xs text-warn" role="status">
          Many tiles for {date} are unavailable (no observation for this date/region, or you are offline). Try another date.
        </div>
      )}
    </div>
  );
}

export function SatelliteMap({
  layer, date, compareDate, overlays, view, onView, onPick, markers, probe,
}: {
  layer: GibsLayer | null;
  date: string;
  compareDate?: string | null;
  overlays: Overlays;
  view: MapView;
  onView: (v: MapView) => void;
  onPick?: (lat: number, lon: number) => void;
  markers?: MapMarker[];
  probe?: { lat: number; lon: number } | null;
}) {
  if (compareDate && layer) {
    return (
      <div className="grid h-full grid-rows-2 gap-1 md:grid-cols-2 md:grid-rows-1">
        <MapPane layer={layer} date={compareDate} overlays={overlays} view={view} onView={onView} onPick={onPick} caption={`Before · ${compareDate}`} />
        <MapPane layer={layer} date={date} overlays={overlays} view={view} onView={onView} onPick={onPick} markers={markers} probe={probe} caption={`After · ${date}`} />
      </div>
    );
  }
  return <MapPane layer={layer} date={date} overlays={overlays} view={view} onView={onView} onPick={onPick} markers={markers} probe={probe} />;
}
