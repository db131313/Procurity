import type { Map as MapLibreMap } from "maplibre-gl";

/**
 * Previously tinted liberty toward warm paper. With the dark OpenFreeMap
 * basemap we leave the style alone so pins keep contrast on dark tiles.
 */
export function applyWarmBasemap(_map: MapLibreMap) {
  // no-op — dark basemap is the product default
}
