# Additional Public Data Integration – Feasibility Report

Investigated 2026-12-28 (sandbox clock). Every endpoint below was called for real; results are factual.

## Summary

| # | Source | Access | Key required | Status in ATLAS |
|---|---|---|---|---|
| 1 | USGS Earthquake API | Free, no key | No | ✅ Already integrated; **expanded** with FDSN time-range queries |
| 2 | World Bank Indicators API | Free, no key | No | ✅ Already integrated; **expanded** with 6 more indicators |
| 3 | NASA GIBS | Free, no key | No | ✅ Already integrated (15 layers verified) |
| 4 | GBIF Biodiversity API | Free, no key | No | ✅ **Newly integrated** |
| 5 | IMD (India Meteorological Department) | Free account | **Yes** (`IMD_API_KEY`) | ✅ Integrated with graceful fallback |
| 6 | OpenAQ v3 | Free account | **Yes** (`OPENAQ_API_KEY`) | ✅ Integrated with graceful fallback |
| 7 | Wikidata Query Service (SPARQL) | Free, no key | No | ✅ **Newly integrated** |
| 8 | Smithsonian Open Access | Free account | **Yes** (`SMITHSONIAN_API_KEY`) | ✅ Integrated with graceful fallback |
| 9 | data.gov.in (OGD Platform API) | Free registration | **Yes** (`DATA_GOV_IN_API_KEY`) | ✅ Integrated with graceful fallback |

## 1. USGS Earthquake API
- **Endpoints:** GeoJSON feeds (`earthquake.usgs.gov/earthquakes/feed/v1.0/summary/*.geojson`) and FDSN event service (`earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime&endtime&minmagnitude&limit`).
- **Access:** none. **Licence:** public domain (USGS). **Rate limits:** none published; ATLAS caches 5 min.
- **Test:** FDSN query for 2026-12-20→28, M≥5 returned valid GeoJSON.
- **Action:** added `quakesInRange()` (FDSN) used by the Earth events view for a selectable date window.

## 2. World Bank Indicators API
- **Endpoints:** `api.worldbank.org/v2/country/{code}/indicator/{code}?format=json&mrnev=1`.
- **Access:** none. **Licence:** CC BY 4.0. **Quirks:** bursts are throttled (ATLAS fetches in two waves with retries); `AG.SRF.K2` is invalid (uses `AG.LND.TOTL.K2`).
- **Action:** added CO₂ emissions (`EN.ATM.CO2E.KT`), urban population share (`SP.URB.TOTL.IN.ZS`), renewable energy share (`EG.FEC.RNEW.ZS`), access to electricity (`EG.ELC.ACCS.ZS`), life expectancy (`SP.DYN.LE00.IN`) and median age (`SP.POP.65UP.TO.ZS` is 65+ share; median age is not in WDI – omitted rather than approximated).

## 3. NASA GIBS
- Already integrated and verified (see `docs/NASA_INTEGRATION.md`). No change.

## 4. GBIF Biodiversity API
- **Endpoints:** `api.gbif.org/v1/species/search`, `/v1/species/{key}`, `/v1/occurrence/search`.
- **Access:** none. **Licence:** data CC BY 4.0 (dataset-dependent; GBIF terms apply). **Rate limits:** none published; ATLAS caches 24 h.
- **Tests:** species search for *Panthera tigris* and *Elephas maximus* ✅; occurrence search by bounding box (Assam: 1,154,376 records) ✅; `scientificName=Elephas maximus` → 13,848 occurrences ✅. Radius search returned 0 for Guwahati but worked for Yellowstone – ATLAS uses bounding boxes (more reliable).
- **Action:** new provider + `/api/biodiversity/*` routes; "Biodiversity" section in place profiles (occurrence counts in a ~100 km box, notable species with occurrence counts, links to GBIF).

## 5. India Meteorological Department (IMD)
- **Portal:** `api.imd.gov.in` (API reference: `api.imd.gov.in/public/api_reference.html`). The legacy `mausam.imd.gov.in` PHP endpoints are unreachable from this sandbox (timeouts).
- **Endpoints used:** `/api/v1/current_wx` (station observations), `/api/v1/cityforecast` (7-day city forecast), `/api/v1/districtwarning` (5-day district warnings), `/api/v1/districtrainfall`, `/api/v1/aws_data`.
- **Access:** **API key required** – free account at `api.imd.gov.in` (name/email/password behind CAPTCHA, email confirmation; organisational use via IMD nodal officer). Calls without a key return `401 {"error":"API key missing"}` (verified). No IP whitelisting for the new portal (the old PHP APIs used IP whitelisting per IMD's own documentation).
- **Licence:** not stated on the portal; IMD directs users to its terms/nodal officer. ATLAS attributes IMD and links to the portal.
- **Action:** provider reads `IMD_API_KEY` server-side only; without it the India weather section shows an explicit "not configured" state. India locations (country IN) get IMD current weather + district warnings alongside Open-Meteo.

## 6. OpenAQ (v3)
- **Endpoints:** `api.openaq.org/v3/locations`, `/v3/latest`, `/v3/measurements`.
- **Access:** **API key required** in the `X-API-Key` header (free at `openaq.org`). Without it: `401 {"message":"Unauthorized..."}` (verified). v2 (`api.openaq.org/v2`) is deprecated.
- **Licence:** data from government/NGO networks; OpenAQ aggregates with attribution to the original network.
- **Action:** provider reads `OPENAQ_API_KEY` server-side; shows ground-station measurements (real observations, complementing the CAMS model) with station name, distance and parameter values. Graceful fallback when unconfigured.

## 7. Wikidata Query Service (SPARQL)
- **Endpoint:** `query.wikidata.org/sparql` (POST or GET with `query=`), `Accept: application/sparql-results+json`.
- **Access:** none (polite User-Agent required). **Licence:** CC0.
- **Tests:** `SERVICE wikibase:around { ... bd:serviceParam wikibase:center "Point(lon lat)"^^geo:wktLiteral ... }` returned nearby items with distances ✅. The `bd:serviceParam wikibase:center` form (without the SERVICE wrapper) returned empty – ATLAS uses the SERVICE form.
- **Action:** new provider; "Notable places nearby" in place profiles (items with coordinates within 50 km, with distance and Wikidata link), complementing the OSM nearby-features list.

## 8. Smithsonian Open Access
- **Endpoint:** `api.si.edu/openaccess/api/v1.0/search?q=...&api_key=...`.
- **Access:** **API key required** (free at `api.si.edu`). Without it: `403 API_KEY_MISSING`; with an invalid key: `403 API_KEY_INVALID` (both verified).
- **Licence:** Smithsonian Open Access – most content CC0 (each record states its licence/rights).
- **Action:** provider reads `SMITHSONIAN_API_KEY` server-side; a "Museum collections" search in the Space/Discover area (natural-history relevance). Graceful fallback when unconfigured.

## 9. data.gov.in (Open Government Data Platform, India)
- **Endpoint:** `api.data.gov.in/resource/{resource_id}?api-key=...&format=json&offset&limit&filters[field]=value`.
- **Access:** **API key required** (free registration at `data.gov.in`, key from My Account). With an invalid key: `403 {"error":"Key not authorised"}` (verified). The legacy `data.gov.in/api/datastore/search.json` now serves the portal HTML, not JSON.
- **Licence:** per-dataset (mostly Government of India open licences; check each resource).
- **Resource used:** "Current Daily Price of Various Commodities from Various Markets (Mandi)" – `9ef84268-d588-465a-a308-a864a43d0070` (fields: state, district, market, commodity, variety, grade, arrival_date, min/max/modal price in ₹/quintal).
- **Action:** provider reads `DATA_GOV_IN_API_KEY` server-side; an "India mandi prices" panel (state filter) in the Earth/India context. Graceful fallback when unconfigured. Field names are not standardised across resources, so ATLAS only ships this one well-documented resource.

## Implementation priorities (as executed)
1. **P0 – key-less, high value:** GBIF, WDQS, USGS FDSN expansion, World Bank expansion.
2. **P1 – keyed, India-specific:** IMD (weather + warnings for India), data.gov.in (mandi prices).
3. **P2 – keyed, global:** OpenAQ (ground air-quality stations), Smithsonian (collections search).

## Environment variables (all optional, server-side only)
`IMD_API_KEY`, `OPENAQ_API_KEY`, `SMITHSONIAN_API_KEY`, `DATA_GOV_IN_API_KEY` – see `.env.example`. ATLAS works fully without them; the corresponding sections show an explicit "not configured" state instead of fabricated data.
