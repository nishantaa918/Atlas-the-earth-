// Builds the static web bundle for Capacitor (./out) and syncs it into the Android project.
//   NEXT_PUBLIC_API_BASE=https://your-atlas-backend.example node scripts/build-android-web.mjs
// The /api routes are server-only, so they are moved aside during the static export and restored afterwards.
import { execSync } from "node:child_process";
import { existsSync, renameSync, rmSync } from "node:fs";

const api = "src/app/api";
const hidden = "src/app/__api_hidden";
if (!process.env.NEXT_PUBLIC_API_BASE) {
  console.error("Set NEXT_PUBLIC_API_BASE to the URL of a deployed ATLAS backend (the Android app calls it for live data).");
  process.exit(1);
}
let moved = false;
try {
  if (existsSync(api)) {
    renameSync(api, hidden);
    moved = true;
  }
  rmSync(".next", { recursive: true, force: true });
  execSync("npx next build", { stdio: "inherit", env: { ...process.env, BUILD_TARGET: "android" } });
} finally {
  if (moved) renameSync(hidden, api);
}
execSync("npx cap sync android", { stdio: "inherit" });
console.log("\nAndroid web bundle built and synced. Next: cd android && ./gradlew assembleDebug");
