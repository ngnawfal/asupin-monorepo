/**
 * Map tiles for the activity maps (live recorder, route summary, route builder).
 *
 * Uses OpenStreetMap standard tiles (no API key required; CARTO basemaps now enforce
 * paid API keys on production domains).
 */
export const OSM_TILES = {
  url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  options: {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  },
} as const;

export const ACTIVITY_TILES = OSM_TILES;
