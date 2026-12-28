# ATLAS – Architecture, decisions and limitations

## Layout

```
src/app/                 Next.js App Router pages (/, /earth, /space, /discover, /my-atlas) + /api route handlers
src/components/          UI (GlobeView, SatelliteMap, profiles, compare, views)
src/lib/                 Pure logic (geo, astro, climate, atlasModel, wikidata) + client store/api/idb
src/server/http.ts       fetch with timeout/retry, TTL cache + in-flight de-duplication, route wrapper
src/server/providers/    One module per data provider (independently replaceable)
src/data/                Curated, cited catalogues (GIBS layers, features, planets, missions)
public/data/             Natural Earth countries (110m) & populated places (public domain)
public/sw.js             Offline service worker
tests/                   Vitest unit tests + Playwright smoke test
android/, capacitor.config.ts, scripts/build-android-web.mjs   Android wrapper
```

Every API route returns `{ ok, data, meta[] }` where each `meta` entry carries provider, dataset, **kind** (live / forecast / historical / modelled / reference / educational), licence, units, coverage, limitations and fetch/observation time. The UI renders these as the badge + expandable source footer under every dataset, and shows an explicit "unavailable" state with retry when a provider fails. No sample data is ever substituted.

## Architecture decision records

1. **Globe: globe.gl (three.js, MIT).** CesiumJS is more geodetically complete but ships ~10 MB+ of workers/assets, needs custom static-asset plumbing and is heavy for mid-range Android WebViews. Three.js alone would need us to rebuild picking, polygons, labels and rings. globe.gl gives all of these at ~1 MB with no token or licence cost. Trade-off: spherical (not WGS-84 ellipsoidal) geometry and no terrain streaming – acceptable for exploration; true panning and high zoom are provided by the Leaflet satellite map (Earth section). Pixel ratio is capped at 1.75, antialiasing is off, animation pauses when the tab is hidden, and the renderer is destroyed on unmount.
2. **Map: Leaflet (BSD-2).** Tiny, touch-friendly, works with NASA GIBS WMTS (EPSG:3857) and WMS.
3. **Framework: Next.js App Router** (mandated by the environment) – used as a thin BFF: API routes proxy providers (CORS, User-Agent policies, keys, caching) while pages are static client components. Vite was suggested in the brief; Next provides the same React/TypeScript stack plus the server proxy in one project.
4. **Server-side proxy** for all providers: keeps `NASA_API_KEY`/`FIRMS_MAP_KEY` private, gives uniform error handling, a shared 10 min–7 day in-memory cache and request de-duplication, and respects provider usage policies (identifying User-Agent, bounded request rates).
5. **Honest data kinds.** Weather "current" values are model analyses (not station reports) and are labelled so. Air quality is a CAMS model. ERA5 climate is reanalysis. Population always shows source and reference year.
6. **REST Countries was rejected**: its v3.1 API is shut down and v5 requires an API key. Country data is built from World Bank + Wikidata instead (no key).
7. **Persistence:** IndexedDB (own 60-line wrapper) for My Atlas and an LRU-bounded (300 entries) API response cache; in-memory fallback when storage is unavailable.
8. **Reference-data licensing:** Natural Earth (public domain), Wikipedia text CC BY-SA 4.0 (attributed, linked), OSM ODbL (attributed), Open-Meteo CC BY 4.0 (non-commercial free tier), NASA media generally public domain (credit lines linked).

## Provider replaceability

Each provider module exports typed functions + a `*Meta()` descriptor; routes only compose them. Replacing e.g. Open-Meteo weather with another source means editing one file in `src/server/providers/`.

## Known limitations

- Android APK/AAB were **not** built (no JDK/Android SDK available). The Android project and build script exist but are unverified on a device.
- The Android bundle is a static export that needs a deployed ATLAS backend (`NEXT_PUBLIC_API_BASE`) for live data; offline use then relies on cached responses/IndexedDB.
- 110 m Natural Earth borders: 177 territories; very small countries/islands are not selectable as polygons (search still finds them via GeoNames). Borders are not a political statement.
- City "population" can differ by source/definition; Wikidata statements with a date are preferred, GeoNames values have no reference year.
- Country "climate zones" (Köppen) are not provided; the capital's climate is shown as a clearly-labelled reference point.
- Administrative regions and highest points come from Wikidata and may be incomplete.
- Panning the 3D globe is done by rotation (OrbitControls pan is disabled to keep the globe centred); use Earth → map for true panning.
- NASA APOD returned HTTP 503 from `api.nasa.gov` for the entire test session; the UI shows "unavailable" rather than substituting content. (APOD entries do appear in the Discover feed via NASA's RSS.)
- NASA FIRMS point detections need `FIRMS_MAP_KEY`; that code path is implemented but **untested** against the live service.
- Land-cover classification and multi-decade environmental-change layers are limited to GIBS layers (NDVI monthly record since 2000, true colour since 2000); no NASA Earthdata (login-gated) datasets are integrated.
- Overpass (OpenStreetMap) can be slow/busy; the section then shows an error with retry.
- Tile imagery cache is bounded to 500 images and subject to browser eviction.
- The offline service worker only registers in production builds.
