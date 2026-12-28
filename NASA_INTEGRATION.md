# NASA & scientific data integration report

Real requests were made from the build sandbox on the dates shown by the sandbox clock (late Dec 2026). Results are factual; nothing is claimed beyond what was observed.

| Service | Endpoint | Auth | Result | Notes |
|---|---|---|---|---|
| **GIBS WMTS capabilities** | `gibs.earthdata.nasa.gov/wmts/epsg3857/best/wmts.cgi?SERVICE=WMTS&request=GetCapabilities` | none | ✅ 6.4 MB XML parsed; per-layer date ranges extracted & cached 6 h | Drives the date pickers |
| **GIBS WMTS tiles** | `/wmts/epsg3857/best/{layer}/default/{date}/GoogleMapsCompatible_Level{N}/{z}/{y}/{x}` | none | ✅ **15/15** catalogue layers returned image tiles at their live end-date | Vector-tile (MVT) fire layers are not used in Leaflet |
| **GIBS WMS** (previews, fires) | `/wms/epsg3857|epsg4326/best/wms.cgi` | none | ✅ fire layer `VIIRS_NOAA20_Thermal_Anomalies_375m_All` and `MODIS_Terra_Thermal_Anomalies_All` returned PNGs | |
| **EONET v3** | `eonet.gsfc.nasa.gov/api/v3/events` | none | ✅ events + category filter | |
| **NeoWs feed** | `api.nasa.gov/neo/rest/v1/feed` | `api_key` (DEMO_KEY used) | ✅ 20 objects returned | DEMO_KEY ≈ 30 req/h/IP; ATLAS caches 1 h |
| **JPL SBDB CAD** | `ssd-api.jpl.nasa.gov/cad.api` | none | ✅ | |
| **NASA Image & Video Library** | `images-api.nasa.gov/search` | none | ✅ | |
| **NASA GISTEMP v4** | `data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv` | none | ✅ parsed 1880→present | |
| **NASA / science.nasa.gov RSS**, **Earth Observatory RSS** | `nasa.gov/feed/`, `earthobservatory.nasa.gov/feeds/earth-observatory.rss` | none | ✅ parsed (redirect followed) | EO feed is ~600 KB |
| **APOD** | `api.nasa.gov/planetary/apod` | `api_key` | ❌ **HTTP 503 / connection reset in every attempt** (while NeoWs on the same host worked) | Implemented with retry; UI shows "unavailable". **Not verified working.** |
| **FIRMS area API** | `firms.modaps.eosdis.nasa.gov/api/area/csv/{MAP_KEY}/VIIRS_SNPP_NRT/...` | free `MAP_KEY` | ⚠️ implemented, **not tested** (no key) | Route returns an explicit "not configured" error |
| **NASA Earthdata (CMR/OPeNDAP, login-gated)** | – | Earthdata Login | ⏸ not integrated | Needs per-user free registration; GIBS covers visualisation. Documented as future work |
| **USGS earthquake feeds** | `earthquake.usgs.gov/earthquakes/feed/v1.0/summary/*.geojson` | none | ✅ | |
| **NOAA GML Mauna Loa CO₂** | `gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv` | none | ✅ | |
| **Open-Meteo** geocoding/forecast/air-quality/archive/elevation | `*.open-meteo.com` | none | ✅ (archive request for 75 years takes ~10–25 s; ATLAS splits it into 3 parallel requests and caches 7 days) | Non-commercial free tier |
| **World Bank** | `api.worldbank.org/v2` | none | ✅ (bursts are throttled → fetched in two waves with retries) | `AG.SRF.K2` indicator is invalid; `AG.LND.TOTL.K2` used |
| **Wikipedia / Wikidata** | MediaWiki, REST, `wbgetclaims` | none | ✅ | |
| **Overpass (OSM)** | `overpass-api.de` | none | ✅ (needs a User-Agent; mirror fallback) | |
| REST Countries | – | now requires key | ❌ rejected | replaced by World Bank + Wikidata |

## Attribution & licensing implemented in the UI
Every dataset shows a source footer (provider, dataset, kind, licence, units, coverage, limitations, fetch time). Map attributions: "NASA EOSDIS GIBS / Worldview", "© OpenStreetMap contributors" (in the text of nearby-feature sources), Wikipedia CC BY-SA links, Copernicus/ECMWF notes for ERA5 and CAMS.

## Keys & secrets
`NASA_API_KEY`, `FIRMS_MAP_KEY` are read only from server environment variables in route handlers; nothing is exposed to the browser bundle and no key is committed (`.env*` is git-ignored except `.env.example`).
