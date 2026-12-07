import type { Map as MapLibreMap } from "maplibre-gl";

/**
 * Previously tinted liberty toward warm paper. With the dark OpenFreeMap
 * basemap we leave the style alone so pins keep contrast on dark tiles.
 */
export function applyWarmBasemap(map: MapLibreMap) {
  void map;
  // no-op — dark basemap is the product default
}
