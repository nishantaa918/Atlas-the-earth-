"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAtlas } from "@/lib/store";
import { handleBack } from "@/lib/backStack";

const NAV = [
  { href: "/", label: "Explore", icon: "M12 2a10 10 0 100 20 10 10 0 000-20zm0 0c3 3 4 6.5 4 10s-1 7-4 10m0-20C9 5 8 8.500 8 12s1 7 4 10M2.500 9h19M2.500 15h19" },
  { href: "/earth", label: "Earth", icon: "M12 3l9 5-9 5-9-5 9-5zm-9 9l9 5 9-5M3 16l9 5 9-5" },
  { href: "/space", label: "Space", icon: "M12 8a4 4 0 100 8 4 4 0 000-8zM2 12c0-2 4-4 10-4s10 2 10 4-4 4-10 4S2 14 2 12zm3-6l14 12" },
  { href: "/discover", label: "Discover", icon: "M12 2l2.500 6.500L21 11l-6.500 2.500L12 21l-2.500-7.500L3 11l6.500-2.500L12 2z" },
  { href: "/my-atlas", label: "My Atlas", icon: "M6 3h12a1 1 0 011 1v17l-7-4-7 4V4a1 1 0 011-1z" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const hydrate = useAtlas((s) => s.hydrate);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    // Native (Capacitor) integration: status bar, splash screen and the Android back button.
    let cleanup: (() => void) | undefined;
    void (async () => {
      try {
        const { Capacitor } = await import("@capacitor/core");
        if (!Capacitor.isNativePlatform()) return;
        const [{ App }, { StatusBar, Style }, { SplashScreen }] = await Promise.all([
          import("@capacitor/app"),
          import("@capacitor/status-bar"),
          import("@capacitor/splash-screen"),
        ]);
        await StatusBar.setStyle({ style: Style.Dark });
        await StatusBar.setBackgroundColor({ color: "#050a18" });
        await StatusBar.setOverlaysWebView({ overlay: false });
        await SplashScreen.hide();
        const h = await App.addListener("backButton", ({ canGoBack }) => {
          if (handleBack()) return;
          if (canGoBack || window.history.length > 1) window.history.back();
          else void App.exitApp();
        });
        cleanup = () => void h.remove();
      } catch {
        /* running on the web */
      }
    })();
    return () => cleanup?.();
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  return (
    <div className="flex h-[100dvh] w-full flex-col md:flex-row">
      <nav
        aria-label="Primary"
        className="order-last z-40 flex shrink-0 border-t border-line bg-[#070d20]/95 backdrop-blur md:order-first md:w-[84px] md:flex-col md:border-r md:border-t-0"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <Link href="/" className="hidden items-center justify-center py-4 md:flex" aria-label="ATLAS home">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-panel2 text-sm font-bold tracking-widest text-cyan">A</span>
        </Link>
        <ul className="flex flex-1 justify-around md:flex-col md:justify-start md:gap-1 md:px-2">
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <li key={n.href} className="flex-1 md:flex-none">
                <Link
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors md:min-h-[64px] ${
                    active ? "text-cyan md:bg-[#0f1d40]" : "text-muted hover:text-ink"
                  }`}
                >
                  <Icon d={n.icon} />
                  {n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="relative min-h-0 flex-1">
        {!online && (
          <div role="status" className="absolute inset-x-0 top-0 z-50 bg-[#3a2a0a] px-3 py-1.5 text-center text-xs text-warn">
            You are offline – saved profiles, notes and collections are available; live data (weather, imagery, news) is not current.
          </div>
        )}
        <main className="h-full">{children}</main>
      </div>
    </div>
  );
}
