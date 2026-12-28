# ATLAS test report (actual results)

Environment: Debian 12 sandbox, Node 22, no GPU, no Android SDK/JDK, no system libraries for Chromium.

## Executed

| Suite | Command | Executed | Passed | Failed |
|---|---|---|---|---|
| Unit tests (Vitest) | `npx vitest run` | **28** | **28** | 0 |
| TypeScript | `tsc --noEmit` | – | clean (0 errors) | – |
| Next typegen | `next typegen` | – | OK | – |
| Production build | `npm run build` | – | OK (25 routes) | – |
| Production server start | `next start` + HTTP GET `/`, `/earth` | 2 | 2 (HTTP 200) | 0 |

Unit tests cover: haversine/bearing, coordinate parsing (decimal, hemisphere letters, DMS, rejects invalid), point-in-polygon with holes, bbox/altitude framing, Kepler solver, planetary positions (Earth at J2000, perihelion/aphelion bounds for 7 planets), climate normals/annual/trend computation, Wikidata population selection (latest, preferred rank, deprecated), My Atlas reducers (bookmark toggle, collections create/rename/fill/delete, notes, search, bounded history, JSON round-trip), GIBS URL building, catalogue integrity, date/format helpers.

### Manual integration checks (real network calls through the running app's API routes)
`/api/search`, `/api/place/overview|weather|air|climate|nearby`, `/api/country` (India: 8/8 World Bank indicators, languages, currency, capital elevation), `/api/earth/gibs|events|global`, `/api/space/neo|images`, `/api/discover` all returned valid data. **15/15** GIBS layers returned image tiles at the date derived from live capabilities. `/api/space/apod` returned an upstream **503** (see report); `/api/earth/firms` correctly reports "not configured" without a key.

### Additional integrations (2026-12-28)
`/api/biodiversity/species` (Elephas maximus ✅), `/api/biodiversity/occurrences` (375,864 records near Guwahati, facets parsed ✅), `/api/place/wikidata` (SPARQL `wikibase:around` ✅), `/api/earth/quakes/range` (USGS FDSN ✅) all returned valid data. `/api/india/imd`, `/api/india/mandi`, `/api/air/stations`, `/api/museum/search` correctly return 503 "not configured" without keys (their upstream 401/403 responses were verified directly with curl). World Bank indicators expanded to 14 (verified India: CO₂, urban share, renewables, electricity access, life expectancy, 65+ share).

## NOT executed (unverified)
- **Browser tests** (`tests/e2e/smoke.mjs`, Playwright): written but **could not be run** – Chromium could not start (missing system libraries `libnspr4`, `libnss3`, … and no root to install them). Therefore the following are **unverified in a real browser**: globe initialisation and gestures, search dropdown, profile panels, charts rendering, responsive layouts, My Atlas persistence after reload, service-worker offline behaviour.
- Android: build, installation, device tests, restart/offline tests, performance on real hardware.
- Automated tests for API error handling, caching and offline paths beyond the pure-function tests above.
- NASA FIRMS live integration; NASA APOD live integration.

## Known bugs / risks
- None confirmed by execution; the untested browser code paths above are the main risk (the first real-browser run may reveal layout or interaction bugs).
- First ERA5 climate request for a new location takes ~10–30 s (cached afterwards).
- Wikipedia coordinate matching intentionally returns "no article" rather than risk a homonym, so some small places lack an introduction.
- Performance on mid-range Android devices is unmeasured.
