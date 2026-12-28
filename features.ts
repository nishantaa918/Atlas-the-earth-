// Curated catalogue of notable geographic features (coordinates are representative points).
// Descriptions are NOT stored here – they are fetched live from Wikipedia. Only headline
// metrics are stored, each flagged as approximate where sources disagree.
import type { GeoFeature } from "@/lib/types";

const APPROX = "Approximate – published values differ between surveys and sources.";

export const FEATURES: GeoFeature[] = [
  // Mountains
  { id: "everest", name: "Mount Everest", category: "mountain", lat: 27.9881, lon: 86.925, wiki: "Mount Everest", countries: ["NP", "CN"], metrics: [{ label: "Summit elevation", value: "8,848.86 m", note: "Official 2020 China–Nepal re-measurement" }] },
  { id: "k2", name: "K2", category: "mountain", lat: 35.8825, lon: 76.5133, wiki: "K2", countries: ["PK", "CN"], metrics: [{ label: "Summit elevation", value: "8,611 m", note: "Commonly cited survey value" }] },
  { id: "kangchenjunga", name: "Kangchenjunga", category: "mountain", lat: 27.7025, lon: 88.1475, wiki: "Kangchenjunga", countries: ["NP", "IN"], metrics: [{ label: "Summit elevation", value: "8,586 m", note: "Commonly cited survey value" }] },
  { id: "nandadevi", name: "Nanda Devi", category: "mountain", lat: 30.3753, lon: 79.9712, wiki: "Nanda Devi", countries: ["IN"], metrics: [{ label: "Summit elevation", value: "7,816 m", note: "Commonly cited survey value" }] },
  { id: "denali", name: "Denali", category: "mountain", lat: 63.0692, lon: -151.007, wiki: "Denali", countries: ["US"], metrics: [{ label: "Summit elevation", value: "6,190 m", note: "USGS 2015 survey" }] },
  { id: "aconcagua", name: "Aconcagua", category: "mountain", lat: -32.6532, lon: -70.0109, wiki: "Aconcagua", countries: ["AR"], metrics: [{ label: "Summit elevation", value: "≈6,961 m", note: APPROX }] },
  { id: "kilimanjaro", name: "Mount Kilimanjaro", category: "mountain", lat: -3.0674, lon: 37.3556, wiki: "Mount Kilimanjaro", countries: ["TZ"], metrics: [{ label: "Summit elevation", value: "≈5,895 m", note: APPROX }] },
  { id: "elbrus", name: "Mount Elbrus", category: "mountain", lat: 43.3499, lon: 42.4453, wiki: "Mount Elbrus", countries: ["RU"], metrics: [{ label: "Summit elevation", value: "≈5,642 m", note: APPROX }] },
  { id: "puncakjaya", name: "Puncak Jaya", category: "mountain", lat: -4.0833, lon: 137.1833, wiki: "Puncak Jaya", countries: ["ID"], metrics: [{ label: "Summit elevation", value: "≈4,884 m", note: APPROX }] },
  { id: "vinson", name: "Vinson Massif", category: "mountain", lat: -78.5254, lon: -85.6171, wiki: "Vinson Massif", metrics: [{ label: "Summit elevation", value: "≈4,892 m", note: APPROX }] },
  { id: "montblanc", name: "Mont Blanc", category: "mountain", lat: 45.8326, lon: 6.8652, wiki: "Mont Blanc", countries: ["FR", "IT"], metrics: [{ label: "Summit elevation", value: "≈4,806 m", note: "Snow-cap height changes slightly between surveys" }] },
  { id: "matterhorn", name: "Matterhorn", category: "mountain", lat: 45.9763, lon: 7.6586, wiki: "Matterhorn", countries: ["CH", "IT"], metrics: [{ label: "Summit elevation", value: "≈4,478 m", note: APPROX }] },
  { id: "kosciuszko", name: "Mount Kosciuszko", category: "mountain", lat: -36.456, lon: 148.2636, wiki: "Mount Kosciuszko", countries: ["AU"], metrics: [{ label: "Summit elevation", value: "≈2,228 m", note: APPROX }] },
  { id: "himalaya", name: "Himalayas", category: "mountain", lat: 28.5, lon: 85.0, wiki: "Himalayas", countries: ["IN", "NP", "BT", "CN", "PK"], locationNote: "Mountain range – marker shows an approximate centre." },
  { id: "andes", name: "Andes", category: "mountain", lat: -20.0, lon: -68.5, wiki: "Andes", countries: ["AR", "CL", "PE", "BO", "CO", "EC", "VE"], locationNote: "Mountain range – marker shows an approximate central section." },
  { id: "alps", name: "Alps", category: "mountain", lat: 46.5, lon: 9.5, wiki: "Alps", countries: ["FR", "CH", "IT", "AT", "DE"], locationNote: "Mountain range – marker shows an approximate centre." },
  // Volcanoes
  { id: "fuji", name: "Mount Fuji", category: "volcano", lat: 35.3606, lon: 138.7274, wiki: "Mount Fuji", countries: ["JP"], metrics: [{ label: "Summit elevation", value: "3,776 m" }] },
  { id: "maunaloa", name: "Mauna Loa", category: "volcano", lat: 19.4756, lon: -155.6089, wiki: "Mauna Loa", countries: ["US"], metrics: [{ label: "Summit elevation", value: "≈4,169 m", note: APPROX }] },
  { id: "vesuvius", name: "Mount Vesuvius", category: "volcano", lat: 40.8224, lon: 14.4289, wiki: "Mount Vesuvius", countries: ["IT"], metrics: [{ label: "Summit elevation", value: "≈1,281 m", note: APPROX }] },
  { id: "etna", name: "Mount Etna", category: "volcano", lat: 37.751, lon: 14.9934, wiki: "Mount Etna", countries: ["IT"], metrics: [{ label: "Summit elevation", value: "≈3,300 m", note: "Changes with eruptions; sources differ" }] },
  { id: "sthelens", name: "Mount St. Helens", category: "volcano", lat: 46.1914, lon: -122.1956, wiki: "Mount St. Helens", countries: ["US"], metrics: [{ label: "Summit elevation", value: "≈2,549 m", note: "Lowered by the 1980 eruption" }] },
  { id: "krakatoa", name: "Krakatoa", category: "volcano", lat: -6.1021, lon: 105.423, wiki: "Krakatoa", countries: ["ID"] },
  // Rivers (representative points along the river)
  { id: "nile", name: "Nile", category: "river", lat: 15.6, lon: 32.53, wiki: "Nile", countries: ["EG", "SD", "SS", "UG", "ET"], locationNote: "Marker at Khartoum, where the Blue and White Nile meet.", metrics: [{ label: "Length", value: "≈6,650 km", note: "Length is disputed; measured values range with the choice of source" }] },
  { id: "amazon", name: "Amazon River", category: "river", lat: -3.15, lon: -59.9, wiki: "Amazon River", countries: ["BR", "PE", "CO"], locationNote: "Marker near Manaus, near the Rio Negro confluence.", metrics: [{ label: "Length", value: "≈6,400 km", note: "Largest river by discharge; length depends on source definition" }] },
  { id: "yangtze", name: "Yangtze", category: "river", lat: 30.55, lon: 114.3, wiki: "Yangtze", countries: ["CN"], locationNote: "Marker at Wuhan.", metrics: [{ label: "Length", value: "≈6,300 km", note: APPROX }] },
  { id: "ganges", name: "Ganges", category: "river", lat: 25.31, lon: 83.0, wiki: "Ganges", countries: ["IN", "BD"], locationNote: "Marker at Varanasi.", metrics: [{ label: "Length", value: "≈2,525 km", note: APPROX }] },
  { id: "brahmaputra", name: "Brahmaputra", category: "river", lat: 26.19, lon: 91.74, wiki: "Brahmaputra River", countries: ["CN", "IN", "BD"], locationNote: "Marker at Guwahati, Assam.", metrics: [{ label: "Length", value: "≈2,900 km", note: APPROX }] },
  { id: "danube", name: "Danube", category: "river", lat: 47.5, lon: 19.05, wiki: "Danube", countries: ["DE", "AT", "HU", "RO"], locationNote: "Marker at Budapest.", metrics: [{ label: "Length", value: "≈2,850 km", note: APPROX }] },
  { id: "congo", name: "Congo River", category: "river", lat: -4.3, lon: 15.3, wiki: "Congo River", countries: ["CD", "CG"], locationNote: "Marker at Kinshasa.", metrics: [{ label: "Length", value: "≈4,700 km", note: APPROX }] },
  { id: "mekong", name: "Mekong", category: "river", lat: 17.95, lon: 102.6, wiki: "Mekong", countries: ["CN", "LA", "TH", "KH", "VN"], locationNote: "Marker at Vientiane.", metrics: [{ label: "Length", value: "≈4,350 km", note: APPROX }] },
  // Lakes
  { id: "baikal", name: "Lake Baikal", category: "lake", lat: 53.5, lon: 108.0, wiki: "Lake Baikal", countries: ["RU"], metrics: [{ label: "Maximum depth", value: "≈1,642 m", note: "Deepest lake on Earth" }, { label: "Surface area", value: "≈31,700 km²" }] },
  { id: "superior", name: "Lake Superior", category: "lake", lat: 47.7, lon: -87.5, wiki: "Lake Superior", countries: ["US", "CA"], metrics: [{ label: "Surface area", value: "≈82,100 km²", note: "Largest freshwater lake by surface area" }] },
  { id: "victoria", name: "Lake Victoria", category: "lake", lat: -1.0, lon: 33.0, wiki: "Lake Victoria", countries: ["UG", "KE", "TZ"], metrics: [{ label: "Surface area", value: "≈59,900 km²", note: APPROX }] },
  { id: "titicaca", name: "Lake Titicaca", category: "lake", lat: -15.9, lon: -69.4, wiki: "Lake Titicaca", countries: ["PE", "BO"], metrics: [{ label: "Surface elevation", value: "≈3,812 m", note: "One of the highest navigable lakes" }] },
  { id: "deadsea", name: "Dead Sea", category: "lake", lat: 31.5, lon: 35.5, wiki: "Dead Sea", countries: ["IL", "JO"], metrics: [{ label: "Shore elevation", value: "≈ −430 m", note: "Lowest land elevation on Earth; the lake level is falling, so the value changes yearly" }] },
  // Seas and oceans
  { id: "pacific", name: "Pacific Ocean", category: "ocean", lat: 0.0, lon: -160.0, wiki: "Pacific Ocean", metrics: [{ label: "Area", value: "≈165 million km²", note: "Largest and deepest ocean; area depends on where the boundaries are drawn" }] },
  { id: "atlantic", name: "Atlantic Ocean", category: "ocean", lat: 0.0, lon: -30.0, wiki: "Atlantic Ocean", metrics: [{ label: "Area", value: "≈106 million km²", note: APPROX }] },
  { id: "indian", name: "Indian Ocean", category: "ocean", lat: -20.0, lon: 80.0, wiki: "Indian Ocean", metrics: [{ label: "Area", value: "≈70.5 million km²", note: APPROX }] },
  { id: "southern", name: "Southern Ocean", category: "ocean", lat: -65.0, lon: 0.0, wiki: "Southern Ocean", metrics: [{ label: "Area", value: "≈21.9 million km²", note: "Boundary (60°S, or the Antarctic Circumpolar Current) is a convention" }] },
  { id: "arctic", name: "Arctic Ocean", category: "ocean", lat: 85.0, lon: 0.0, wiki: "Arctic Ocean", metrics: [{ label: "Area", value: "≈14 million km²", note: APPROX }] },
  { id: "challenger", name: "Challenger Deep (Mariana Trench)", category: "ocean", lat: 11.373, lon: 142.591, wiki: "Challenger Deep", metrics: [{ label: "Maximum depth", value: "≈10,900 m", note: "Deepest known point; surveys range roughly 10,900–10,935 m" }] },
  { id: "gbr", name: "Great Barrier Reef", category: "ocean", lat: -18.29, lon: 147.7, wiki: "Great Barrier Reef", countries: ["AU"], metrics: [{ label: "Extent", value: "≈2,300 km long", note: APPROX }] },
  { id: "mediterranean", name: "Mediterranean Sea", category: "sea", lat: 35.0, lon: 18.0, wiki: "Mediterranean Sea", metrics: [{ label: "Area", value: "≈2.5 million km²", note: APPROX }] },
  { id: "caspian", name: "Caspian Sea", category: "sea", lat: 41.5, lon: 50.5, wiki: "Caspian Sea", countries: ["RU", "KZ", "TM", "IR", "AZ"], metrics: [{ label: "Area", value: "≈371,000 km²", note: "Largest enclosed inland body of water" }] },
  { id: "bayofbengal", name: "Bay of Bengal", category: "sea", lat: 15.0, lon: 89.0, wiki: "Bay of Bengal", countries: ["IN", "BD", "MM", "LK"] },
  // Islands
  { id: "greenland", name: "Greenland", category: "island", lat: 72.0, lon: -40.0, wiki: "Greenland", countries: ["GL"], metrics: [{ label: "Area", value: "≈2.17 million km²", note: "Largest island that is not a continent" }] },
  { id: "madagascar", name: "Madagascar", category: "island", lat: -19.0, lon: 47.0, wiki: "Madagascar", countries: ["MG"], metrics: [{ label: "Area", value: "≈587,000 km²" }] },
  { id: "borneo", name: "Borneo", category: "island", lat: 0.96, lon: 114.55, wiki: "Borneo", countries: ["ID", "MY", "BN"], metrics: [{ label: "Area", value: "≈743,000 km²", note: APPROX }] },
  { id: "iceland", name: "Iceland", category: "island", lat: 64.9, lon: -18.6, wiki: "Iceland", countries: ["IS"], metrics: [{ label: "Area", value: "≈103,000 km²" }] },
  { id: "hawaii", name: "Hawaiʻi (Big Island)", category: "island", lat: 19.6, lon: -155.5, wiki: "Hawaii (island)", countries: ["US"], metrics: [{ label: "Area", value: "≈10,430 km²" }] },
  // Deserts
  { id: "sahara", name: "Sahara", category: "desert", lat: 23.0, lon: 13.0, wiki: "Sahara", countries: ["EG", "LY", "DZ", "ML", "MR", "NE", "TD", "SD"], metrics: [{ label: "Area", value: "≈9.2 million km²", note: "Largest hot desert" }] },
  { id: "gobi", name: "Gobi Desert", category: "desert", lat: 42.8, lon: 105.0, wiki: "Gobi Desert", countries: ["CN", "MN"], metrics: [{ label: "Area", value: "≈1.3 million km²", note: APPROX }] },
  { id: "atacama", name: "Atacama Desert", category: "desert", lat: -24.5, lon: -69.25, wiki: "Atacama Desert", countries: ["CL"], locationNote: "One of the driest non-polar places on Earth." },
  { id: "thar", name: "Thar Desert", category: "desert", lat: 27.0, lon: 71.0, wiki: "Thar Desert", countries: ["IN", "PK"] },
  // Forests
  { id: "amazonforest", name: "Amazon rainforest", category: "forest", lat: -3.4, lon: -62.2, wiki: "Amazon rainforest", countries: ["BR", "PE", "CO"], locationNote: "Largest tropical rainforest." },
  { id: "congoforest", name: "Congo rainforest", category: "forest", lat: -0.5, lon: 22.0, wiki: "Congo Basin", countries: ["CD", "CG", "GA", "CM"] },
  { id: "sundarbans", name: "Sundarbans", category: "forest", lat: 21.95, lon: 89.18, wiki: "Sundarbans", countries: ["IN", "BD"], locationNote: "Largest mangrove forest; UNESCO World Heritage Site." },
  // Parks
  { id: "yellowstone", name: "Yellowstone National Park", category: "park", lat: 44.6, lon: -110.5, wiki: "Yellowstone National Park", countries: ["US"], metrics: [{ label: "Established", value: "1872", note: "Widely regarded as the first national park" }, { label: "Area", value: "≈8,983 km²" }] },
  { id: "kaziranga", name: "Kaziranga National Park", category: "park", lat: 26.58, lon: 93.17, wiki: "Kaziranga National Park", countries: ["IN"], locationNote: "Assam; UNESCO World Heritage Site and stronghold of the Indian one-horned rhinoceros." },
  { id: "serengeti", name: "Serengeti National Park", category: "park", lat: -2.33, lon: 34.83, wiki: "Serengeti National Park", countries: ["TZ"] },
  { id: "banff", name: "Banff National Park", category: "park", lat: 51.5, lon: -116.0, wiki: "Banff National Park", countries: ["CA"], metrics: [{ label: "Established", value: "1885", note: "Canada's first national park" }] },
  { id: "galapagos", name: "Galápagos Islands", category: "park", lat: -0.6, lon: -90.5, wiki: "Galápagos Islands", countries: ["EC"] },
  // Landmarks
  { id: "grandcanyon", name: "Grand Canyon", category: "landmark", lat: 36.1, lon: -112.1, wiki: "Grand Canyon", countries: ["US"], metrics: [{ label: "Length", value: "≈446 km" }, { label: "Maximum depth", value: "≈1,857 m" }] },
  { id: "victoriafalls", name: "Victoria Falls", category: "landmark", lat: -17.9243, lon: 25.8572, wiki: "Victoria Falls", countries: ["ZM", "ZW"], metrics: [{ label: "Height", value: "≈108 m" }] },
  { id: "angelfalls", name: "Angel Falls", category: "landmark", lat: 5.9675, lon: -62.5363, wiki: "Angel Falls", countries: ["VE"], metrics: [{ label: "Total height", value: "≈979 m", note: "World's tallest uninterrupted waterfall" }] },
  { id: "niagara", name: "Niagara Falls", category: "landmark", lat: 43.0962, lon: -79.0377, wiki: "Niagara Falls", countries: ["US", "CA"] },
  { id: "iguazu", name: "Iguazu Falls", category: "landmark", lat: -25.6953, lon: -54.4367, wiki: "Iguazu Falls", countries: ["AR", "BR"] },
  { id: "uluru", name: "Uluru", category: "landmark", lat: -25.3444, lon: 131.0369, wiki: "Uluru", countries: ["AU"], metrics: [{ label: "Height above plain", value: "≈348 m" }] },
  { id: "giantscauseway", name: "Giant's Causeway", category: "landmark", lat: 55.2408, lon: -6.5116, wiki: "Giant's Causeway", countries: ["GB"] },
  { id: "greatrift", name: "Great Rift Valley", category: "landmark", lat: -1.5, lon: 36.0, wiki: "Great Rift Valley", countries: ["KE", "TZ", "ET"], locationNote: "Continental rift – marker shows a representative point in Kenya." },
];

export const CATEGORY_LABEL: Record<string, string> = {
  mountain: "Mountain", volcano: "Volcano", river: "River", lake: "Lake", ocean: "Ocean", sea: "Sea",
  island: "Island", desert: "Desert", forest: "Forest", park: "National park / reserve", landmark: "Landmark",
};

export function featureById(id: string) {
  return FEATURES.find((f) => f.id === id);
}
