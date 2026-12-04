/** Where each NFL team plays its home games: [longitude, latitude] of the stadium's city, by team id. */
const NFL: Record<string, [number, number]> = {
  ari: [-112.26, 33.53], atl: [-84.4, 33.76], bal: [-76.62, 39.28], buf: [-78.79, 42.77],
  car: [-80.85, 35.23], chi: [-87.62, 41.86], cin: [-84.52, 39.1], cle: [-81.7, 41.51],
  dal: [-97.09, 32.75], den: [-105.02, 39.74], det: [-83.05, 42.34], gb: [-88.06, 44.5],
  hou: [-95.41, 29.68], ind: [-86.16, 39.76], jax: [-81.64, 30.32], kc: [-94.48, 39.05],
  la: [-118.34, 33.95], lar: [-118.34, 33.95], lac: [-118.34, 33.95], lv: [-115.18, 36.09],
  mia: [-80.24, 25.96], min: [-93.26, 44.97], ne: [-71.26, 42.09], no: [-90.08, 29.95],
  nyg: [-74.07, 40.81], nyj: [-74.07, 40.81], phi: [-75.17, 39.9], pit: [-80.02, 40.45],
  sea: [-122.33, 47.6], sf: [-121.97, 37.4], tb: [-82.5, 27.98], ten: [-86.77, 36.17],
  was: [-76.86, 38.91], wsh: [-76.86, 38.91],
};

/** Demo teams are fictional and have no real home: they are spread over the map in a fixed order. */
const DEMO_SPOTS: [number, number][] = [
  [-122, 45.5], [-112, 40.8], [-87.6, 41.9], [-106.6, 35.1], [-93.3, 45], [-90, 30], [-104.9, 39.7], [-71, 42.3],
  [-80, 40.4], [-97.5, 35.5], [-84.4, 33.8], [-117, 34], [-95.4, 29.8], [-81.4, 28.5], [-77, 38.9], [-86.2, 39.8],
];

/** Home coordinates for a team. Unknown ids (demo data) get a fixed spot from the list above. */
export function teamSpot(teamId: string, allIds: string[]): [number, number] {
  const real = NFL[teamId.toLowerCase()];
  if (real) return real;
  const i = Math.max(0, [...allIds].sort().indexOf(teamId));
  return DEMO_SPOTS[i % DEMO_SPOTS.length];
}
