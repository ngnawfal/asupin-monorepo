/**
 * Map tiles for the activity maps (live recorder, route summary, route builder).
 *
 * CARTO "Voyager" is a light, low-contrast style built on OpenStreetMap data, so the green
 * route line stands out the way it does in common run-tracking apps. CARTO's free basemaps
 * are meant for non-commercial use within their fair-use limits; for a commercial launch,
 * get a CARTO licence or switch back to the plain OpenStreetMap entry below.
 */
export const ACTIVITY_TILES = {
  url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
  options: {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 20,
  },
} as const;

/** Plain OpenStreetMap tiles, kept as a drop-in fallback. */
export const OSM_TILES = {
  url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  options: { attribution: "&copy; OpenStreetMap", maxZoom: 19 },
} as const;
