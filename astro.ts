// Heliocentric planetary positions from the JPL "Keplerian Elements for Approximate
// Positions of the Major Planets" (E.M. Standish, JPL Solar System Dynamics), Table 1,
// valid 1800 AD – 2050 AD. Accuracy: arc-minutes – suitable for education, not navigation.
// https://ssd.jpl.nasa.gov/planets/approx_pos.html

export interface Elements {
  a: [number, number]; // AU, AU/century
  e: [number, number];
  I: [number, number]; // deg
  L: [number, number]; // deg
  w: [number, number]; // longitude of perihelion, deg
  O: [number, number]; // longitude of ascending node, deg
}

export const ELEMENTS: Record<string, Elements> = {
  mercury: { a: [0.38709927, 0.00000037], e: [0.20563593, 0.00001906], I: [7.00497902, -0.00594749], L: [252.2503235, 149472.67411175], w: [77.45779628, 0.16047689], O: [48.33076593, -0.12534081] },
  venus: { a: [0.72333566, 0.0000039], e: [0.00677672, -0.00004107], I: [3.39467605, -0.0007889], L: [181.9790995, 58517.81538729], w: [131.60246718, 0.00268329], O: [76.67984255, -0.27769418] },
  earth: { a: [1.00000261, 0.00000562], e: [0.01671123, -0.00004392], I: [-0.00001531, -0.01294668], L: [100.46457166, 35999.37244981], w: [102.93768193, 0.32327364], O: [0, 0] },
  mars: { a: [1.52371034, 0.00001847], e: [0.0933941, 0.00007882], I: [1.84969142, -0.00813131], L: [-4.55343205, 19140.30268499], w: [-23.94362959, 0.44441088], O: [49.55953891, -0.29257343] },
  jupiter: { a: [5.202887, -0.00011607], e: [0.04838624, -0.00013253], I: [1.30439695, -0.00183714], L: [34.39644051, 3034.74612775], w: [14.72847983, 0.21252668], O: [100.47390909, 0.20469106] },
  saturn: { a: [9.53667594, -0.0012506], e: [0.05386179, -0.00050991], I: [2.48599187, 0.00193609], L: [49.95424423, 1222.49362201], w: [92.59887831, -0.41897216], O: [113.66242448, -0.28867794] },
  uranus: { a: [19.18916464, -0.00196176], e: [0.04725744, -0.00004397], I: [0.77263783, -0.00242939], L: [313.23810451, 428.48202785], w: [170.9542763, 0.40805281], O: [74.01692503, 0.04240589] },
  neptune: { a: [30.06992276, 0.00026291], e: [0.00859048, 0.00005105], I: [1.77004347, 0.00035372], L: [-55.12002969, 218.45945325], w: [44.96476227, -0.32241464], O: [131.78422574, -0.00508664] },
};

const R = Math.PI / 180;

export function julianDate(d: Date): number {
  return d.getTime() / 86400000 + 2440587.5;
}

function norm180(x: number) {
  const r = ((x + 180) % 360 + 360) % 360 - 180;
  return r;
}

export function solveKepler(M: number, e: number): number {
  // M in radians
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 20; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-10) break;
  }
  return E;
}

export interface Position {
  x: number;
  y: number;
  z: number;
  r: number; // distance from Sun, AU
  lon: number; // heliocentric ecliptic longitude, degrees
}

export function planetPosition(id: string, date: Date): Position {
  const el = ELEMENTS[id];
  if (!el) throw new Error(`No orbital elements for ${id}`);
  const T = (julianDate(date) - 2451545.0) / 36525;
  const at = (p: [number, number]) => p[0] + p[1] * T;
  const a = at(el.a);
  const e = at(el.e);
  const I = at(el.I) * R;
  const L = at(el.L);
  const w = at(el.w);
  const O = at(el.O) * R;
  const argPeri = (w - at(el.O)) * R;
  const M = norm180(L - w) * R;
  const E = solveKepler(M, e);
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(argPeri), sw = Math.sin(argPeri);
  const cO = Math.cos(O), sO = Math.sin(O);
  const cI = Math.cos(I), sI = Math.sin(I);
  const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
  const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
  const z = sw * sI * xp + cw * sI * yp;
  const r = Math.sqrt(x * x + y * y + z * z);
  const lon = ((Math.atan2(y, x) / R) + 360) % 360;
  return { x, y, z, r, lon };
}

/** Orbit path sampled over one revolution (using the current elements). */
export function orbitPath(id: string, date: Date, n = 180): Position[] {
  const el = ELEMENTS[id];
  const T = (julianDate(date) - 2451545.0) / 36525;
  const a = el.a[0] + el.a[1] * T;
  const periodDays = 365.25 * Math.pow(a, 1.5);
  const pts: Position[] = [];
  for (let i = 0; i <= n; i++) {
    pts.push(planetPosition(id, new Date(date.getTime() + (i / n) * periodDays * 86400000)));
  }
  return pts;
}
