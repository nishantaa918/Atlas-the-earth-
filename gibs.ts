// Curated NASA GIBS (Global Imagery Browse Services) layer catalogue.
// Layer identifiers and tile-matrix levels were verified against the live WMTS capabilities document.
import type { DataKind } from "@/lib/types";

export type GibsGroup = "satellite" | "atmosphere" | "ocean" | "land";

export interface GibsLayer {
  id: string;
  title: string;
  group: GibsGroup;
  ext: "jpg" | "jpeg" | "png";
  maxZoom: number; // GoogleMapsCompatible_Level{N}
  time: "daily" | "monthly" | "static";
  kind: DataKind;
  instrument: string;
  what: string;
  units?: string;
  limitations: string;
  legend?: { from: string; to: string; gradient: string };
}

export const GIBS_LAYERS: GibsLayer[] = [
  {
    id: "VIIRS_NOAA20_CorrectedReflectance_TrueColor", title: "True colour – VIIRS (NOAA-20)", group: "satellite", ext: "jpg", maxZoom: 9, time: "daily", kind: "historical",
    instrument: "VIIRS on NOAA-20",
    what: "Natural-colour daily composite as the human eye would see it from orbit (surface reflectance, atmospherically corrected). Best for clouds, smoke, floods, snow and land cover.",
    limitations: "Clouds hide the surface; daily swath gaps appear near the equator; display resolution up to ~250 m per pixel – not suitable for identifying individual buildings.",
  },
  {
    id: "MODIS_Terra_CorrectedReflectance_TrueColor", title: "True colour – MODIS (Terra)", group: "satellite", ext: "jpg", maxZoom: 9, time: "daily", kind: "historical",
    instrument: "MODIS on Terra",
    what: "Natural-colour daily composite from the long-running MODIS record (since 2000), useful for comparing today with past years.",
    limitations: "Clouds and swath gaps; ~250 m per pixel. The available date range comes from the live GIBS capabilities.",
  },
  {
    id: "VIIRS_SNPP_CorrectedReflectance_TrueColor", title: "True colour – VIIRS (Suomi NPP)", group: "satellite", ext: "jpg", maxZoom: 9, time: "daily", kind: "historical",
    instrument: "VIIRS on Suomi NPP",
    what: "Natural-colour daily composite from the Suomi NPP satellite (record from 2015).",
    limitations: "Clouds and swath gaps; ~250 m per pixel.",
  },
  {
    id: "BlueMarble_ShadedRelief_Bathymetry", title: "Blue Marble – relief & bathymetry", group: "satellite", ext: "jpeg", maxZoom: 8, time: "static", kind: "reference",
    instrument: "MODIS composite + shaded relief + ocean bathymetry",
    what: "A static, cloud-free reference mosaic showing land cover, terrain relief and the shape of the sea floor.",
    limitations: "Not a recent observation: it is a fixed composite for orientation, with no observation date.",
  },
  {
    id: "MODIS_Terra_Aerosol", title: "Aerosol optical depth – MODIS (Terra)", group: "atmosphere", ext: "png", maxZoom: 6, time: "daily", kind: "historical",
    instrument: "MODIS on Terra",
    what: "How much sunlight is blocked by airborne particles (smoke, dust, haze, pollution). Higher optical depth means a thicker aerosol layer.",
    units: "dimensionless optical depth at 550 nm",
    limitations: "Retrievals are missing under cloud and over bright surfaces; coarse (~10 km) data shown at low resolution.",
    legend: { from: "0 (clear)", to: "≥ 3 (very thick)", gradient: "linear-gradient(90deg,#2b83ba,#abdda4,#ffffbf,#fdae61,#d7191c)" },
  },
  {
    id: "OMI_Nitrogen_Dioxide_Tropo_Column", title: "Nitrogen dioxide (NO₂) – OMI", group: "atmosphere", ext: "png", maxZoom: 6, time: "daily", kind: "historical",
    instrument: "OMI on Aura",
    what: "Tropospheric NO₂ column: a tracer of combustion from traffic, power plants and industry, also produced by fires and lightning.",
    units: "molecules per cm² (tropospheric column)",
    limitations: "Needs clear skies; row anomalies reduce coverage; columns are not the same as ground-level concentrations.",
    legend: { from: "low", to: "high", gradient: "linear-gradient(90deg,#3b0f70,#8c2981,#de4968,#fe9f6d,#fcfdbf)" },
  },
  {
    id: "AIRS_L2_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Day", title: "Carbon monoxide (500 hPa) – AIRS", group: "atmosphere", ext: "png", maxZoom: 6, time: "daily", kind: "historical",
    instrument: "AIRS on Aqua",
    what: "Mid-troposphere carbon monoxide, which follows the transport of smoke from large fires and pollution plumes across continents.",
    units: "parts per billion by volume (ppbv) at ~5.5 km",
    limitations: "Infrared retrieval with swath gaps; coarse resolution (~45 km footprints).",
  },
  {
    id: "MODIS_Terra_Cloud_Fraction_Day", title: "Cloud fraction – MODIS (Terra)", group: "atmosphere", ext: "png", maxZoom: 6, time: "daily", kind: "historical",
    instrument: "MODIS on Terra",
    what: "Fraction of each grid cell covered by cloud during the daytime pass – helps judge whether a surface layer can be seen on a given day.",
    units: "fraction (0–1)",
    limitations: "Daytime overpass only; coarse (~1° aggregated product).",
  },
  {
    id: "MERRA2_2m_Air_Temperature_Monthly", title: "Air temperature (2 m) – MERRA-2", group: "atmosphere", ext: "png", maxZoom: 6, time: "monthly", kind: "modelled",
    instrument: "MERRA-2 reanalysis (NASA GMAO)",
    what: "Monthly mean near-surface air temperature from a global atmospheric reanalysis that blends satellite and surface observations with a weather model.",
    units: "kelvin",
    limitations: "Modelled reanalysis, ~50 km grid. Not station observations. Monthly layers use the first day of the month.",
    legend: { from: "cold", to: "hot", gradient: "linear-gradient(90deg,#2c1a73,#2b6cc4,#7fd2c9,#fff3a3,#f4a259,#c1272d)" },
  },
  {
    id: "GHRSST_L4_MUR_Sea_Surface_Temperature", title: "Sea surface temperature – MUR", group: "ocean", ext: "png", maxZoom: 7, time: "daily", kind: "modelled",
    instrument: "Multi-sensor analysis (GHRSST MUR L4)",
    what: "Gap-free daily analysis of ocean surface temperature at ~1 km, combining several satellites and in-situ data. Shows currents, upwelling and warm anomalies like El Niño.",
    units: "kelvin (display colour scale)",
    limitations: "Interpolated analysis: values under clouds are estimated from neighbours. Coastal and ice-edge areas have larger uncertainty.",
    legend: { from: "cold", to: "warm", gradient: "linear-gradient(90deg,#1a1a6e,#2a6fdb,#3cc8c0,#ffe14a,#ff7a1a,#b3001b)" },
  },
  {
    id: "MODIS_Terra_Sea_Ice", title: "Sea ice extent – MODIS (Terra)", group: "ocean", ext: "png", maxZoom: 7, time: "daily", kind: "historical",
    instrument: "MODIS on Terra",
    what: "Daytime sea-ice cover detected from reflectance, showing the extent of ice around the polar oceans.",
    limitations: "Needs sunlight and clear sky – no data during polar night; Web-Mercator maps distort polar areas.",
  },
  {
    id: "MODIS_Terra_NDVI_8Day", title: "Vegetation index (NDVI, 8-day) – MODIS", group: "land", ext: "png", maxZoom: 9, time: "daily", kind: "historical",
    instrument: "MODIS on Terra",
    what: "Normalised Difference Vegetation Index: greenness and photosynthetic activity of plants over an 8-day composite. Green = dense healthy vegetation; brown = bare or sparse.",
    units: "NDVI (−1 to +1, unitless)",
    limitations: "8-day composite – the date selects the period that contains it. Clouds, snow and sensor angle affect values.",
    legend: { from: "bare / water", to: "dense vegetation", gradient: "linear-gradient(90deg,#8c510a,#d8b365,#f6e8a6,#a6d96a,#1a9641,#00441b)" },
  },
  {
    id: "MODIS_Terra_L3_NDVI_Monthly", title: "Vegetation index (NDVI, monthly) – MODIS", group: "land", ext: "png", maxZoom: 7, time: "monthly", kind: "historical",
    instrument: "MODIS on Terra",
    what: "Monthly vegetation greenness – good for seasonal cycles (monsoon green-up, boreal summer) and year-to-year comparison.",
    units: "NDVI (−1 to +1, unitless)",
    limitations: "Monthly mean at ~5 km resolution; the first day of each month selects the product.",
    legend: { from: "bare / water", to: "dense vegetation", gradient: "linear-gradient(90deg,#8c510a,#d8b365,#f6e8a6,#a6d96a,#1a9641,#00441b)" },
  },
  {
    id: "MODIS_Terra_Land_Surface_Temp_Day", title: "Land surface temperature (day) – MODIS", group: "land", ext: "png", maxZoom: 7, time: "daily", kind: "historical",
    instrument: "MODIS on Terra",
    what: "Temperature of the ground surface itself (not the air) at the daytime overpass. Urban areas, deserts and burn scars run hot.",
    units: "kelvin",
    limitations: "Skin temperature, not air temperature; missing under cloud.",
    legend: { from: "cold", to: "hot", gradient: "linear-gradient(90deg,#313695,#74add1,#e0f3f8,#fee090,#f46d43,#a50026)" },
  },
  {
    id: "VIIRS_SNPP_DayNightBand_At_Sensor_Radiance", title: "Night lights – VIIRS day/night band", group: "land", ext: "png", maxZoom: 8, time: "daily", kind: "historical",
    instrument: "VIIRS DNB on Suomi NPP",
    what: "Light emitted at night: cities, highways, fishing fleets, gas flares and fires. A proxy for human presence and electrification.",
    units: "radiance (nW·cm⁻²·sr⁻¹)",
    limitations: "Moonlight, clouds and aurora affect daily values; layers may end earlier than other products.",
  },
];

export const GIBS_OVERLAYS = {
  coast: { id: "Coastlines_15m", ext: "png", maxZoom: 13 },
  labels: { id: "Reference_Labels_15m", ext: "png", maxZoom: 13 },
} as const;

export const FIRE_WMS_LAYER = "VIIRS_NOAA20_Thermal_Anomalies_375m_All";

export function gibsTileUrl(layer: { id: string; ext: string; maxZoom: number; time: string }, date?: string): string {
  const base = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
  const tms = `GoogleMapsCompatible_Level${layer.maxZoom}`;
  if (layer.time === "static" || !date) return `${base}/${layer.id}/default/${tms}/{z}/{y}/{x}.${layer.ext}`;
  const d = layer.time === "monthly" ? `${date.slice(0, 7)}-01` : date;
  return `${base}/${layer.id}/default/${d}/${tms}/{z}/{y}/{x}.${layer.ext}`;
}

export function gibsWmsUrl(layerId: string, bbox: [number, number, number, number], date: string, w = 512, h = 384, format = "image/jpeg"): string {
  // EPSG:4326 WMS 1.1.1 snapshot used for the small city previews.
  const [west, south, east, north] = bbox;
  return (
    `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1` +
    `&LAYERS=${layerId}&SRS=EPSG:4326&STYLES=&WIDTH=${w}&HEIGHT=${h}&FORMAT=${encodeURIComponent(format)}` +
    `&BBOX=${west},${south},${east},${north}&TIME=${date}`
  );
}

export const REGIONS = [
  { name: "Global", lat: 20, lon: 10, zoom: 2 },
  { name: "South Asia", lat: 24, lon: 82, zoom: 4 },
  { name: "Southeast Asia", lat: 8, lon: 110, zoom: 4 },
  { name: "Europe", lat: 50, lon: 12, zoom: 4 },
  { name: "Africa", lat: 3, lon: 20, zoom: 3 },
  { name: "North America", lat: 42, lon: -100, zoom: 3 },
  { name: "South America", lat: -15, lon: -60, zoom: 3 },
  { name: "Australia", lat: -25, lon: 134, zoom: 4 },
];

export const SECTION_GROUPS: Record<string, GibsGroup[]> = {
  satellite: ["satellite"],
  atmosphere: ["atmosphere"],
  oceans: ["ocean", "satellite"],
  land: ["land"],
  wildfires: ["satellite", "atmosphere"],
};
