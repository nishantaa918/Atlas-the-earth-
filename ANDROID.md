# ATLAS for Android (Capacitor)

**Status: project scaffolded; APK/AAB NOT built or tested.** The sandbox used for development had no JDK or Android SDK, so no Gradle build, installation or on-device test was possible. Nothing below has been run on a device.

## What exists
- `capacitor.config.ts` – app name **ATLAS**, package id `org.atlasexplorer.app`, dark splash/status bar.
- `android/` – generated Capacitor Android project (`npx cap add android`). Permissions: only the default `INTERNET`.
- Native integration in `src/components/AppShell.tsx`: status-bar colour, splash hide, **hardware back button** (closes panels via `lib/backStack`, then browser history, then exits).
- `scripts/build-android-web.mjs` – builds the static export (`BUILD_TARGET=android`) and runs `cap sync`.
- The app icon is currently Capacitor's default. Generate ATLAS icons from `public/icon-512.png` with `npx @capacitor/assets generate --android`.

## Build a debug APK (on a machine with JDK 17 + Android SDK)
```bash
npm install
NEXT_PUBLIC_API_BASE=https://YOUR-ATLAS-BACKEND node scripts/build-android-web.mjs
cd android && ./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk
```
The backend (this Next.js app: `npm run build && npm start`) must be reachable over **HTTPS**; it proxies all data providers and holds the API keys.

## Signed release APK / AAB
No signing credentials were provided or invented. To create them:
```bash
keytool -genkeypair -v -keystore atlas-release.jks -alias atlas -keyalg RSA -keysize 2048 -validity 10000
```
Create `android/keystore.properties` (git-ignored) with `storeFile`, `storePassword`, `keyAlias`, `keyPassword`, reference it in `android/app/build.gradle` (`signingConfigs.release`), then:
```bash
cd android && ./gradlew assembleRelease bundleRelease
# app/build/outputs/apk/release/app-release.apk, app/build/outputs/bundle/release/app-release.aab
```

## Required Android test plan (not yet executed)
Install on a mid-range device; verify globe drag/pinch, city/country tap, search, panels & bottom sheet, charts, back button, offline mode (airplane mode: saved profiles open with "saved copy" warnings), kill & restart (My Atlas persists), and fresh install.

## Known Android caveats
- Live data needs the hosted backend; without it only the shell, bundled geodata and previously cached responses work.
- WebGL performance on low-end GPUs is unmeasured; the globe is configured conservatively (no antialiasing, pixel-ratio cap 1.75).
