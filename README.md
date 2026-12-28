# ATLAS – Explore Earth & Space

A free, account-less scientific explorer: an interactive 3D globe, city/country/feature profiles, NASA satellite imagery, climate records, a Solar System explorer and a sourced discovery feed. **No ads, no subscriptions, no paid APIs, no registration.**

Five destinations: **Explore** (3D Earth) · **Earth** (science centre) · **Space** · **Discover** · **My Atlas** (local workspace).

> Status: **web app = working and tested to the extent listed in `docs/TEST_REPORT.md`. Android = project scaffolded, APK NOT built or installed** (no JDK/Android SDK in the build environment). ATLAS is therefore **not** declared beta-ready – see "Acceptance status" below.

## Quick start

```bash
npm install
npm run dev            # http://localhost:3000
npm run build && npm start
npx vitest run         # unit tests
BASE_URL=http://localhost:3000 node tests/e2e/smoke.mjs   # browser smoke test (needs Chromium libs, see TEST_REPORT)
```

Optional environment variables (see `.env.example`): `NASA_API_KEY`, `FIRMS_MAP_KEY`, `NEXT_PUBLIC_API_BASE` (Android only). Without keys everything works except NASA FIRMS point detections; APOD/NeoWs fall back to NASA's rate-limited `DEMO_KEY`.

## Features implemented

- **Explore** – WebGL globe (globe.gl / three.js): rotate, zoom, touch gestures, country polygons (Natural Earth), 800+ cities, 70 catalogued natural features, selection highlight + pulse ring, smooth camera transitions, layer toggles, WebGL-unsupported fallback list.
- **Search** – instant local index (countries, major cities, features) merged with GeoNames geocoding (Open-Meteo), coordinate parsing (decimal & DMS), duplicate-name disambiguation (admin region, country, coordinates, population), keyboard navigation, saved search history.
- **City / place profile** – local time, elevation, population with reference year, Wikipedia introduction and history article (coordinate-verified), live weather + 7-day forecast, ERA5 climate normals and 75-year temperature trend, air quality (CAMS model), NASA GIBS satellite/vegetation preview with observation date, nearby rivers/lakes/peaks/volcanoes/landmarks (OpenStreetMap), nearest cities.
- **Country profile** – flag, capital, languages, currency, World Bank indicators each with its own year, administrative regions & highest point (Wikidata), major cities, catalogued mountains/rivers/lakes, capital-city climate, history.
- **Features** – mountains, volcanoes, rivers, lakes, oceans, seas, islands, deserts, forests, national parks, landmarks, each with honest, caveated metrics and a live Wikipedia description.
- **Comparison** – two places (distance, bearing, elevation, time zones, population with source/year warnings, live weather, climate chart) and two countries (area, population, density, land cover, climate, with year-mismatch warnings).
- **Earth** – Leaflet satellite viewer on 15 verified NASA GIBS layers (true colour, aerosol, NO₂, CO, cloud, air temperature, SST, sea ice, NDVI, land-surface temperature, night lights) with live date ranges, date picker, before/after synchronised comparison, overlays, location probe, saveable observations; global temperature (NASA GISTEMP) and CO₂ (NOAA) charts; per-place climate history; wildfire events (EONET) + FIRMS (when keyed); natural events and USGS earthquakes.
- **Space** – real planetary positions for any date 1800–2050 (JPL approximate Keplerian elements) on a clearly-labelled non-to-scale diagram; profiles for the Sun, 8 planets and the Moon (NASA fact sheet values marked measured/derived/estimate); APOD; near-Earth objects (NASA NeoWs + JPL close approaches); NASA Image Library search; mission catalogue.
- **Discover** – live NASA news, NASA Earth Observatory, EONET events and USGS significant earthquakes, filterable, bookmarkable, always linking to the original.
- **My Atlas** – IndexedDB persistence: saved cities/countries/features/planets/discoveries/observations, collections (create/rename/delete), notes, search, history, reopen items.
- **Offline** – service worker (app shell, bundled geodata/textures, bounded imagery cache) + IndexedDB cache of every API response, always labelled with its save date.

## Data providers (all free, no mandatory key)

| Purpose | Provider | Key |
|---|---|---|
| Geocoding, weather, air quality, ERA5 climate, elevation | Open-Meteo (GeoNames, ECMWF, CAMS, Copernicus DEM) | none (non-commercial) |
| Encyclopedic text/images, structured facts | Wikipedia, Wikidata | none |
| Country statistics | World Bank Open Data | none |
| Satellite imagery, fire layer | **NASA GIBS** (Worldview) | none |
| Natural events | **NASA EONET** | none |
| APOD, NeoWs | **NASA Open APIs** | optional `NASA_API_KEY` |
| Close approaches | **NASA/JPL SBDB CAD** | none |
| NASA images | NASA Image & Video Library | none |
| Global temperature | **NASA GISS GISTEMP** | none |
| CO₂ | NOAA GML | none |
| Earthquakes | USGS | none |
| Nearby features | OpenStreetMap Overpass | none |
| Fire detections | **NASA FIRMS** | `FIRMS_MAP_KEY` (free) |
| Biodiversity | **GBIF** | none |
| Notable places near a point | **Wikidata Query Service** (SPARQL) | none |
| India weather & warnings | **IMD** (api.imd.gov.in) | `IMD_API_KEY` (free account) |
| India mandi prices | **data.gov.in** | `DATA_GOV_IN_API_KEY` (free registration) |
| Ground air-quality stations | **OpenAQ** v3 | `OPENAQ_API_KEY` (free) |
| Museum collections | **Smithsonian Open Access** | `SMITHSONIAN_API_KEY` (free) |

Details, verification dates and limits: `docs/NASA_INTEGRATION.md`, `docs/DATA_INTEGRATION_REPORT.md`. Architecture and decisions: `docs/ARCHITECTURE.md`. Android: `docs/ANDROID.md`. Tests: `docs/TEST_REPORT.md`.

## Acceptance status (honest)

Met: web app builds & runs; 3D globe implemented; search; city/country/feature profiles; comparison; NASA integrations verified with real requests (APOD excepted – see report); source attribution on every dataset; Earth/Space/Discover/My Atlas implemented; unit tests pass.
**Not met / unverified:** Android APK build, installation and on-device testing; signed release APK/AAB; automated browser tests could not run in the build sandbox; globe gestures and performance on real mid-range Android hardware; NASA APOD (api.nasa.gov returned HTTP 503 during testing); NASA FIRMS (needs a key, untested).
