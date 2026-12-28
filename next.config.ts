import type { NextConfig } from "next";

// Web/server build (default): Next.js server with the /api data-provider proxy.
// Android web bundle (BUILD_TARGET=android): fully static export loaded by Capacitor; it calls a deployed
// ATLAS backend via NEXT_PUBLIC_API_BASE. See docs/ANDROID.md and scripts/build-android-web.mjs.
const isAndroid = process.env.BUILD_TARGET === "android";

const nextConfig: NextConfig = {
  ...(isAndroid ? { output: "export" as const, trailingSlash: true } : {}),
  images: { unoptimized: true },
  poweredByHeader: false,
  ...(isAndroid
    ? {}
    : {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
              ],
            },
            { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
          ];
        },
      }),
};

export default nextConfig;
