# Changelog

## 0.2.0 – additional public data integrations (unreleased)
- Added GBIF biodiversity (species search, occurrence counts and recent records near a place).
- Added Wikidata Query Service (SPARQL) notable places within 50 km.
- Added IMD (India) weather/warnings, data.gov.in mandi prices, OpenAQ ground stations and Smithsonian collections – all keyed, server-side, with explicit "not configured" fallbacks.
- Expanded USGS with FDSN time-range earthquake queries and World Bank with 6 more indicators.
- See `docs/DATA_INTEGRATION_REPORT.md` for endpoints, access requirements and test results.

## 0.1.0 – initial implementation (unreleased)
- Added: 3D globe Explore, geographic search, city/country/feature profiles, place & country comparison.
- Added: Earth science centre (15 NASA GIBS layers with live date ranges, before/after comparison, probe, GISTEMP & NOAA CO₂ charts, EONET events, USGS earthquakes, FIRMS hook).
- Added: Space explorer (JPL-element planetary positions, body profiles, APOD, NEOs, NASA image search, missions).
- Added: Discover feed (NASA, Earth Observatory, EONET, USGS) with filters and bookmarks.
- Added: My Atlas (IndexedDB): saved items, collections, notes, history.
- Added: offline service worker + IndexedDB API cache with staleness labelling.
- Added: Capacitor Android project scaffold and build script (APK not built).
- Decision: REST Countries replaced by World Bank + Wikidata (REST Countries now needs a key).
- Known: APOD upstream 503 during testing; browser and Android tests not executed (see docs/TEST_REPORT.md).
