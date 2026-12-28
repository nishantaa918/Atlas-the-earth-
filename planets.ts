// Solar System reference data.
// Primary source: NASA Goddard Space Flight Center "Planetary Fact Sheet" (nssdc.gsfc.nasa.gov/planetary/factsheet)
// and NASA Solar System Exploration. Moon counts change as new moons are confirmed.
export type Basis = "measured" | "derived" | "estimate" | "convention";

export interface Fact {
  label: string;
  value: string;
  basis: Basis;
  note?: string;
}

export interface Body {
  id: string;
  name: string;
  type: "star" | "planet" | "moon";
  wiki: string;
  color: string;
  tagline: string;
  overview: string;
  physical: Fact[];
  orbital: Fact[];
  atmosphere: string;
  temperature: string;
  moonCount: string;
  moons: { name: string; diameterKm: number }[];
  facts: string[];
  missions: { name: string; years: string; note: string }[];
  nasaQuery: string;
  factSheet: string;
}

const FS = "https://nssdc.gsfc.nasa.gov/planetary/factsheet/";
const M = (label: string, value: string, note?: string): Fact => ({ label, value, basis: "measured", note });
const D = (label: string, value: string, note?: string): Fact => ({ label, value, basis: "derived", note });
const E = (label: string, value: string, note?: string): Fact => ({ label, value, basis: "estimate", note });

export const BODIES: Body[] = [
  {
    id: "sun", name: "Sun", type: "star", wiki: "Sun", color: "#ffcf5a", tagline: "Our star",
    overview: "The Sun is a G-type main-sequence star at the centre of the Solar System. Nuclear fusion in its core converts hydrogen to helium, releasing the energy that drives Earth's climate and weather.",
    physical: [
      M("Diameter", "1,392,684 km", "≈109 × Earth"),
      M("Mass", "1.989 × 10³⁰ kg", "≈333,000 × Earth; 99.86% of the Solar System's mass"),
      D("Surface gravity", "274 m/s²", "≈28 × Earth"),
      M("Effective surface temperature", "≈5,772 K", "IAU nominal value; photosphere"),
      E("Core temperature", "≈15 million K", "From solar models, constrained by helioseismology and neutrinos"),
      E("Age", "≈4.6 billion years", "From meteorite dating and stellar models"),
    ],
    orbital: [
      M("Mean distance from Earth", "149.6 million km (1 AU)"),
      M("Light travel time to Earth", "≈8 min 20 s"),
      M("Rotation period (equator)", "≈25 days", "Differential rotation: ≈35 days near the poles"),
    ],
    atmosphere: "The visible surface (photosphere) is surrounded by the chromosphere and the corona. Composition by mass is about 73% hydrogen and 25% helium.",
    temperature: "Photosphere ≈5,772 K; the corona is far hotter (over a million kelvin) – an active research problem.",
    moonCount: "—", moons: [],
    facts: ["The Sun holds about 99.86% of all the mass in the Solar System.", "Sunlight takes about 8 minutes 20 seconds to reach Earth.", "Solar activity follows an ≈11-year cycle of sunspots."],
    missions: [{ name: "SOHO", years: "1995–present", note: "ESA/NASA solar observatory at the Sun–Earth L1 point" }, { name: "Parker Solar Probe", years: "2018–present", note: "Flies through the solar corona" }, { name: "Solar Dynamics Observatory", years: "2010–present", note: "Continuous high-resolution imaging of the Sun" }],
    nasaQuery: "sun solar dynamics observatory", factSheet: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html",
  },
  {
    id: "mercury", name: "Mercury", type: "planet", wiki: "Mercury (planet)", color: "#b5b0aa", tagline: "The smallest planet, closest to the Sun",
    overview: "Mercury is a small, heavily cratered rocky world with a very large iron core and almost no atmosphere. Extreme temperature swings occur between its day and night sides.",
    physical: [M("Diameter", "4,879 km"), M("Mass", "3.30 × 10²³ kg"), M("Mean density", "5,427 kg/m³"), D("Surface gravity", "3.7 m/s²"), D("Escape velocity", "4.3 km/s")],
    orbital: [M("Mean distance from Sun", "57.9 million km (0.387 AU)"), M("Orbital period", "88.0 Earth days"), M("Rotation period", "1,407.6 hours (58.6 days)"), M("Length of solar day", "4,222.6 hours (≈176 Earth days)"), M("Orbital eccentricity", "0.205"), M("Orbital inclination", "7.0°"), M("Axial tilt", "0.034°")],
    atmosphere: "Essentially none: a thin exosphere of oxygen, sodium, hydrogen, helium and potassium released from the surface.",
    temperature: "Mean surface temperature ≈167 °C; ranges from about −180 °C at night to about 430 °C by day.",
    moonCount: "0", moons: [],
    facts: ["A solar day on Mercury (sunrise to sunrise) lasts about 176 Earth days – twice its year.", "Radar and MESSENGER data show water ice in permanently shadowed craters near the poles.", "Mercury is shrinking slowly as its large iron core cools."],
    missions: [{ name: "Mariner 10", years: "1974–1975", note: "First spacecraft to visit Mercury" }, { name: "MESSENGER", years: "2004–2015", note: "First orbiter; mapped the whole planet" }, { name: "BepiColombo", years: "launched 2018", note: "ESA/JAXA orbiters en route; arrival planned for 2026" }],
    nasaQuery: "mercury messenger", factSheet: `${FS}mercuryfact.html`,
  },
  {
    id: "venus", name: "Venus", type: "planet", wiki: "Venus", color: "#e6c27a", tagline: "A runaway-greenhouse world",
    overview: "Venus is similar in size to Earth but has a crushing carbon-dioxide atmosphere that traps heat, making it the hottest planet. It rotates slowly and backwards compared with most planets.",
    physical: [M("Diameter", "12,104 km"), M("Mass", "4.87 × 10²⁴ kg"), M("Mean density", "5,243 kg/m³"), D("Surface gravity", "8.9 m/s²"), D("Escape velocity", "10.4 km/s")],
    orbital: [M("Mean distance from Sun", "108.2 million km (0.723 AU)"), M("Orbital period", "224.7 Earth days"), M("Rotation period", "−5,832.5 hours (243 days, retrograde)"), M("Length of solar day", "2,802 hours (≈117 Earth days)"), M("Orbital eccentricity", "0.007"), M("Axial tilt", "177.4°")],
    atmosphere: "Mostly carbon dioxide (≈96.5%) and nitrogen (≈3.5%) with clouds of sulphuric acid. Surface pressure is about 92 times Earth's.",
    temperature: "Mean surface temperature ≈464 °C – hot enough to melt lead – almost uniform over the globe.",
    moonCount: "0", moons: [],
    facts: ["A day on Venus (one rotation) is longer than its year.", "Venus is hotter than Mercury even though it is farther from the Sun.", "Venus spins in the opposite direction to most planets (retrograde)."],
    missions: [{ name: "Venera 7", years: "1970", note: "First successful landing on another planet; transmitted from the surface" }, { name: "Magellan", years: "1989–1994", note: "Radar-mapped about 98% of the surface" }, { name: "Akatsuki", years: "2010–2025", note: "JAXA orbiter studying the atmosphere" }],
    nasaQuery: "venus magellan", factSheet: `${FS}venusfact.html`,
  },
  {
    id: "earth", name: "Earth", type: "planet", wiki: "Earth", color: "#4a90e2", tagline: "Our home planet",
    overview: "Earth is the only place known to harbour life. Liquid water covers about 71% of its surface, and a nitrogen–oxygen atmosphere, magnetic field and plate tectonics shape a dynamic climate system.",
    physical: [M("Diameter (equatorial)", "12,756 km"), M("Mass", "5.97 × 10²⁴ kg"), M("Mean density", "5,514 kg/m³"), M("Surface gravity", "9.8 m/s²"), D("Escape velocity", "11.2 km/s")],
    orbital: [M("Mean distance from Sun", "149.6 million km (1 AU)"), M("Orbital period", "365.25 days"), M("Rotation period", "23.9 hours"), M("Orbital eccentricity", "0.017"), M("Axial tilt", "23.4°")],
    atmosphere: "Nitrogen (≈78%), oxygen (≈21%), argon (≈0.9%) and trace gases including carbon dioxide (≈0.04%, rising).",
    temperature: "Global mean surface temperature ≈15 °C (varies with climate); recorded extremes range from about −89 °C to +57 °C.",
    moonCount: "1", moons: [{ name: "Moon", diameterKm: 3475 }],
    facts: ["About 71% of Earth's surface is covered by water, and the oceans hold about 97% of it.", "Earth is the densest planet in the Solar System.", "The Earth-observing fleet of NASA and partners continuously measures its climate, oceans, ice and vegetation."],
    missions: [{ name: "Landsat programme", years: "1972–present", note: "The longest continuous record of Earth's land from space" }, { name: "Terra / Aqua", years: "1999 / 2002–", note: "MODIS and other instruments studying climate and land" }, { name: "Suomi NPP / NOAA-20", years: "2011 / 2017–", note: "VIIRS daily global imagery" }],
    nasaQuery: "earth from space blue marble", factSheet: `${FS}earthfact.html`,
  },
  {
    id: "mars", name: "Mars", type: "planet", wiki: "Mars", color: "#c1553b", tagline: "The red planet",
    overview: "Mars is a cold desert world with a thin carbon-dioxide atmosphere, the largest volcano and one of the largest canyons in the Solar System, and strong evidence of ancient rivers and lakes.",
    physical: [M("Diameter", "6,792 km"), M("Mass", "6.42 × 10²³ kg"), M("Mean density", "3,934 kg/m³"), D("Surface gravity", "3.7 m/s²"), D("Escape velocity", "5.0 km/s")],
    orbital: [M("Mean distance from Sun", "228.0 million km (1.524 AU)"), M("Orbital period", "687.0 Earth days"), M("Rotation period", "24.6 hours"), M("Length of solar day", "24.7 hours (a sol)"), M("Orbital eccentricity", "0.094"), M("Axial tilt", "25.2°")],
    atmosphere: "Thin: ≈95% carbon dioxide, ≈2.8% nitrogen, ≈2% argon. Surface pressure is under 1% of Earth's.",
    temperature: "Mean ≈ −65 °C; ranges from about −140 °C in polar winter to about 20 °C at equatorial noon.",
    moonCount: "2", moons: [{ name: "Phobos", diameterKm: 22 }, { name: "Deimos", diameterKm: 12 }],
    facts: ["Olympus Mons is roughly 22 km high – about two and a half times the height of Everest above sea level.", "Valles Marineris stretches about 4,000 km across the surface.", "Rovers have found minerals that formed in water, showing Mars was once much wetter."],
    missions: [{ name: "Viking 1 & 2", years: "1976–1982", note: "First successful Mars landers" }, { name: "Curiosity", years: "2012–present", note: "Rover studying Gale Crater" }, { name: "Perseverance", years: "2021–present", note: "Rover collecting samples at Jezero Crater, with the Ingenuity helicopter (2021–2024)" }],
    nasaQuery: "mars perseverance", factSheet: `${FS}marsfact.html`,
  },
  {
    id: "jupiter", name: "Jupiter", type: "planet", wiki: "Jupiter", color: "#d4a373", tagline: "The giant of the Solar System",
    overview: "Jupiter is a gas giant more than twice as massive as all the other planets combined. Its banded atmosphere hosts enormous storms including the Great Red Spot, and its moons form a miniature planetary system.",
    physical: [M("Equatorial diameter", "142,984 km", "Measured at the 1-bar pressure level"), M("Mass", "1.898 × 10²⁷ kg", "≈318 × Earth"), M("Mean density", "1,326 kg/m³"), D("Gravity (1 bar level)", "23.1 m/s²"), D("Escape velocity", "59.5 km/s")],
    orbital: [M("Mean distance from Sun", "778.5 million km (5.20 AU)"), M("Orbital period", "4,331 Earth days (11.9 years)"), M("Rotation period", "9.9 hours"), M("Orbital eccentricity", "0.049"), M("Axial tilt", "3.1°")],
    atmosphere: "Mainly hydrogen (≈90%) and helium (≈10%), with traces of methane, ammonia and water vapour. No solid surface.",
    temperature: "About −110 °C at the 1-bar level (the reference 'surface'). Interior temperatures are far higher (model estimates, not direct measurements).",
    moonCount: "95 confirmed (NASA, 2025)", moons: [{ name: "Io", diameterKm: 3643 }, { name: "Europa", diameterKm: 3122 }, { name: "Ganymede", diameterKm: 5268 }, { name: "Callisto", diameterKm: 4821 }],
    facts: ["Ganymede is the largest moon in the Solar System – bigger than Mercury.", "Io is the most volcanically active body known.", "Europa hides a global salty ocean beneath its ice shell."],
    missions: [{ name: "Voyager 1 & 2", years: "1979 flybys", note: "Discovered Io's volcanoes and Jupiter's rings" }, { name: "Galileo", years: "1995–2003", note: "First Jupiter orbiter; dropped an atmospheric probe" }, { name: "Juno", years: "2016–present", note: "Polar orbiter studying interior, magnetic field and aurorae" }],
    nasaQuery: "jupiter juno", factSheet: `${FS}jupiterfact.html`,
  },
  {
    id: "saturn", name: "Saturn", type: "planet", wiki: "Saturn", color: "#e3c78e", tagline: "The ringed planet",
    overview: "Saturn is a gas giant famous for its extensive ring system of ice and rock particles. It is the least dense planet – lighter than water on average – and has dozens of moons, including Titan with its thick atmosphere.",
    physical: [M("Equatorial diameter", "120,536 km", "Measured at the 1-bar pressure level"), M("Mass", "5.68 × 10²⁶ kg", "≈95 × Earth"), M("Mean density", "687 kg/m³", "Less than water (1,000 kg/m³)"), D("Gravity (1 bar level)", "9.0 m/s²"), D("Escape velocity", "35.5 km/s")],
    orbital: [M("Mean distance from Sun", "1,432 million km (9.58 AU)"), M("Orbital period", "10,747 Earth days (29.4 years)"), M("Rotation period", "10.7 hours"), M("Orbital eccentricity", "0.052"), M("Axial tilt", "26.7°")],
    atmosphere: "Hydrogen (≈96%) and helium (≈3%) with traces of methane and ammonia. No solid surface.",
    temperature: "About −140 °C at the 1-bar level.",
    moonCount: "274 confirmed (NASA, 2025)", moons: [{ name: "Titan", diameterKm: 5150 }, { name: "Rhea", diameterKm: 1527 }, { name: "Iapetus", diameterKm: 1469 }, { name: "Enceladus", diameterKm: 504 }],
    facts: ["Saturn's main rings are mostly water ice and span about 280,000 km but are typically only ~10 metres thick.", "Enceladus vents water-ice plumes from a subsurface ocean.", "Titan has lakes and seas of liquid methane and ethane."],
    missions: [{ name: "Pioneer 11", years: "1979", note: "First spacecraft to fly by Saturn" }, { name: "Voyager 1 & 2", years: "1980–1981", note: "Detailed flybys of Saturn and its moons" }, { name: "Cassini–Huygens", years: "2004–2017", note: "Orbited Saturn for 13 years; Huygens landed on Titan in 2005" }],
    nasaQuery: "saturn cassini", factSheet: `${FS}saturnfact.html`,
  },
  {
    id: "uranus", name: "Uranus", type: "planet", wiki: "Uranus", color: "#9fd8e0", tagline: "The tilted ice giant",
    overview: "Uranus is an ice giant that orbits the Sun on its side, with an axial tilt of nearly 98°. Its pale blue-green colour comes from methane in its atmosphere.",
    physical: [M("Equatorial diameter", "51,118 km", "Measured at the 1-bar pressure level"), M("Mass", "8.68 × 10²⁵ kg", "≈14.5 × Earth"), M("Mean density", "1,271 kg/m³"), D("Gravity (1 bar level)", "8.7 m/s²"), D("Escape velocity", "21.3 km/s")],
    orbital: [M("Mean distance from Sun", "2,867 million km (19.2 AU)"), M("Orbital period", "30,589 Earth days (83.8 years)"), M("Rotation period", "−17.2 hours (retrograde)"), M("Orbital eccentricity", "0.047"), M("Axial tilt", "97.8°")],
    atmosphere: "Hydrogen (≈83%), helium (≈15%) and methane (≈2.3%).",
    temperature: "About −195 °C at the 1-bar level; Voyager 2 measured a minimum near −224 °C, the coldest planetary atmosphere recorded.",
    moonCount: "28 confirmed (NASA, 2025)", moons: [{ name: "Titania", diameterKm: 1577 }, { name: "Oberon", diameterKm: 1523 }, { name: "Umbriel", diameterKm: 1169 }, { name: "Ariel", diameterKm: 1158 }, { name: "Miranda", diameterKm: 472 }],
    facts: ["Uranus was discovered in 1781 by William Herschel – the first planet found with a telescope.", "Its extreme tilt gives each pole about 42 years of continuous sunlight followed by 42 years of darkness.", "Uranus has 13 known rings."],
    missions: [{ name: "Voyager 2", years: "1986", note: "The only spacecraft to have visited Uranus" }],
    nasaQuery: "uranus voyager 2", factSheet: `${FS}uranusfact.html`,
  },
  {
    id: "neptune", name: "Neptune", type: "planet", wiki: "Neptune", color: "#4166f5", tagline: "The windiest, most distant planet",
    overview: "Neptune is a dark, cold ice giant with the fastest winds measured on any planet. It was the first planet located through mathematical prediction before being observed.",
    physical: [M("Equatorial diameter", "49,528 km", "Measured at the 1-bar pressure level"), M("Mass", "1.02 × 10²⁶ kg", "≈17 × Earth"), M("Mean density", "1,638 kg/m³"), D("Gravity (1 bar level)", "11.0 m/s²"), D("Escape velocity", "23.5 km/s")],
    orbital: [M("Mean distance from Sun", "4,515 million km (30.1 AU)"), M("Orbital period", "59,800 Earth days (164.8 years)"), M("Rotation period", "16.1 hours"), M("Orbital eccentricity", "0.009"), M("Axial tilt", "28.3°")],
    atmosphere: "Hydrogen (≈80%), helium (≈19%) and methane (≈1.5%).",
    temperature: "About −200 °C at the 1-bar level.",
    moonCount: "16 confirmed (NASA, 2025)", moons: [{ name: "Triton", diameterKm: 2707 }],
    facts: ["Neptune's winds exceed 2,000 km/h.", "It was discovered in 1846 after Le Verrier and Adams predicted its position from irregularities in Uranus's orbit.", "Triton orbits backwards (retrograde) and is probably a captured Kuiper Belt object."],
    missions: [{ name: "Voyager 2", years: "1989", note: "The only spacecraft to have visited Neptune" }],
    nasaQuery: "neptune voyager 2", factSheet: `${FS}neptunefact.html`,
  },
  {
    id: "moon", name: "Moon", type: "moon", wiki: "Moon", color: "#cfcfcf", tagline: "Earth's natural satellite",
    overview: "The Moon is Earth's only natural satellite. It is tidally locked, always showing the same face to Earth, and its gravity drives ocean tides. Twelve people walked on its surface between 1969 and 1972.",
    physical: [M("Diameter", "3,474.8 km", "≈27% of Earth"), M("Mass", "7.35 × 10²² kg"), M("Mean density", "3,344 kg/m³"), D("Surface gravity", "1.62 m/s²"), D("Escape velocity", "2.4 km/s")],
    orbital: [M("Mean distance from Earth", "384,400 km"), M("Orbital period", "27.3 days (sidereal)"), M("Synodic period (phases)", "29.5 days"), M("Orbital eccentricity", "0.055")],
    atmosphere: "A very tenuous exosphere (helium, neon, argon and others) – effectively a vacuum.",
    temperature: "Surface temperatures range from about −173 °C at night to about 127 °C in sunlight.",
    moonCount: "—", moons: [],
    facts: ["The Moon drifts away from Earth by about 3.8 cm each year (laser ranging).", "Permanently shadowed polar craters contain water ice.", "Apollo 11 (1969) to Apollo 17 (1972) are the only crewed lunar landings so far."],
    missions: [{ name: "Apollo programme", years: "1968–1972", note: "Six crewed landings, 12 astronauts on the surface" }, { name: "Lunar Reconnaissance Orbiter", years: "2009–present", note: "High-resolution mapping of the surface" }, { name: "Chandrayaan-3", years: "2023", note: "ISRO lander near the south polar region" }],
    nasaQuery: "moon lunar reconnaissance orbiter", factSheet: `${FS}moonfact.html`,
  },
];

export function bodyById(id: string) {
  return BODIES.find((b) => b.id === id);
}

export const BASIS_LABEL: Record<Basis, string> = {
  measured: "Measured",
  derived: "Derived from measurements",
  estimate: "Model estimate",
  convention: "Convention",
};

export interface Mission {
  name: string;
  agency: string;
  years: string;
  target: string;
  summary: string;
  wiki: string;
}

export const MISSIONS: Mission[] = [
  { name: "Voyager 1", agency: "NASA", years: "1977–present", target: "Outer Solar System / interstellar space", summary: "Crossed the heliopause in 2012 and is the most distant human-made object.", wiki: "Voyager 1" },
  { name: "Voyager 2", agency: "NASA", years: "1977–present", target: "Jupiter, Saturn, Uranus, Neptune", summary: "The only spacecraft to have visited Uranus and Neptune.", wiki: "Voyager 2" },
  { name: "Hubble Space Telescope", agency: "NASA/ESA", years: "1990–present", target: "Astronomy (visible, UV, near-IR)", summary: "Orbiting observatory that transformed cosmology, exoplanet and galaxy research.", wiki: "Hubble Space Telescope" },
  { name: "James Webb Space Telescope", agency: "NASA/ESA/CSA", years: "2021–present", target: "Infrared astronomy at Sun–Earth L2", summary: "Studies early galaxies, star formation and exoplanet atmospheres.", wiki: "James Webb Space Telescope" },
  { name: "Cassini–Huygens", agency: "NASA/ESA/ASI", years: "1997–2017", target: "Saturn system", summary: "Thirteen years orbiting Saturn; Huygens landed on Titan.", wiki: "Cassini–Huygens" },
  { name: "Juno", agency: "NASA", years: "2011–present", target: "Jupiter", summary: "Polar-orbiting Jupiter mission mapping gravity, magnetic field and atmosphere.", wiki: "Juno (spacecraft)" },
  { name: "Perseverance", agency: "NASA", years: "2020–present", target: "Mars (Jezero Crater)", summary: "Searches for signs of ancient life and caches samples.", wiki: "Perseverance (rover)" },
  { name: "Curiosity", agency: "NASA", years: "2011–present", target: "Mars (Gale Crater)", summary: "Showed that ancient Gale Crater had habitable conditions.", wiki: "Curiosity (rover)" },
  { name: "Parker Solar Probe", agency: "NASA", years: "2018–present", target: "Sun's corona", summary: "Closest-ever approaches to the Sun.", wiki: "Parker Solar Probe" },
  { name: "OSIRIS-REx", agency: "NASA", years: "2016–2023 (sample return)", target: "Asteroid Bennu", summary: "Returned samples from asteroid Bennu to Earth in September 2023.", wiki: "OSIRIS-REx" },
  { name: "DART", agency: "NASA", years: "2021–2022", target: "Asteroid moon Dimorphos", summary: "First test of deflecting an asteroid by kinetic impact (September 2022).", wiki: "Double Asteroid Redirection Test" },
  { name: "Chandrayaan-3", agency: "ISRO", years: "2023", target: "Moon (south polar region)", summary: "First soft landing near the lunar south pole.", wiki: "Chandrayaan-3" },
  { name: "Gaia", agency: "ESA", years: "2013–2025", target: "Milky Way astrometry", summary: "Mapped positions and motions of nearly two billion stars.", wiki: "Gaia (spacecraft)" },
  { name: "Landsat 9", agency: "NASA/USGS", years: "2021–present", target: "Earth's land surface", summary: "Continues the world's longest satellite record of Earth's land.", wiki: "Landsat 9" },
];

/** Marker glyphs shown beside each value: ● measured, ◐ derived, ○ model estimate. */
export const BASIS_LAYOUT: Record<Basis, string> = { measured: "●", derived: "◐", estimate: "○", convention: "◇" };
