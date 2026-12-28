"use client";
import { useEffect, useMemo, useRef } from "react";
import { BODIES } from "@/data/planets";
import { orbitPath, planetPosition } from "@/lib/astro";

const PLANETS = BODIES.filter((b) => b.type === "planet");
const MAX_AU = 31; // Neptune's aphelion ≈ 30.3 AU

/**
 * Educational orbit diagram. Real heliocentric positions are computed for the chosen date, but the
 * radial axis uses a SQUARE-ROOT scale (so the inner planets are visible) and body sizes are NOT to scale.
 */
export function SolarSystem({ date, selected, onSelect }: { date: Date; selected: string; onSelect: (id: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hits = useRef<{ id: string; x: number; y: number }[]>([]);
  const orbits = useMemo(() => Object.fromEntries(PLANETS.map((p) => [p.id, orbitPath(p.id, new Date("2026-01-01T00:00:00Z"), 120)])), []);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) / 2 - 22;
      const proj = (x: number, y: number) => {
        const r = Math.hypot(x, y);
        const rho = Math.sqrt(r / MAX_AU) * R;
        const a = Math.atan2(y, x);
        return { x: cx + rho * Math.cos(a), y: cy - rho * Math.sin(a) };
      };
      // orbits
      ctx.lineWidth = 1;
      for (const p of PLANETS) {
        ctx.beginPath();
        orbits[p.id].forEach((q, i) => {
          const s = proj(q.x, q.y);
          if (i === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        ctx.strokeStyle = p.id === selected ? "rgba(45,212,230,0.8)" : "rgba(120,150,210,0.28)";
        ctx.stroke();
      }
      // Sun
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 14);
      g.addColorStop(0, "#fff3b0");
      g.addColorStop(1, "rgba(255,190,60,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffcf5a";
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      // planets
      const pts: { id: string; x: number; y: number }[] = [{ id: "sun", x: cx, y: cy }];
      ctx.font = "12px system-ui, sans-serif";
      ctx.textBaseline = "middle";
      for (const p of PLANETS) {
        const pos = planetPosition(p.id, date);
        const s = proj(pos.x, pos.y);
        const size = p.id === selected ? 7 : 5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        if (p.id === selected) {
          ctx.strokeStyle = "#2dd4e6";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s.x, s.y, size + 4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = p.id === selected ? "#2dd4e6" : "#cdd8ef";
        ctx.fillText(p.name, s.x + size + 6, s.y);
        pts.push({ id: p.id, x: s.x, y: s.y });
      }
      hits.current = pts;
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(cv);
    return () => ro.disconnect();
  }, [date, selected, orbits]);

  const pick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    let best: { id: string; d: number } | null = null;
    for (const p of hits.current) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < 28 && (!best || d < best.d)) best = { id: p.id, d };
    }
    if (best) onSelect(best.id);
  };

  return (
    <canvas
      ref={ref}
      onPointerDown={pick}
      className="h-full w-full touch-manipulation rounded-2xl border border-line bg-[radial-gradient(circle_at_center,#0c1636,#050a18)]"
      role="img"
      aria-label="Diagram of the Solar System showing the eight planets at their computed positions for the selected date. Tap a planet to select it."
    />
  );
}
