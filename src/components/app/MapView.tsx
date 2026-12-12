"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Map as MapLibreMap,
  NavigationControl,
  LngLatBounds,
  setWorkerUrl,
  type GeoJSONSource,
  type MapLayerMouseEvent,
} from "maplibre-gl";
import {
  DEFAULT_MAP_FILTERS,
  MapFilters,
  getMapFilters,
  setMapFilters,
  type MapFilterState,
} from "@/components/app/MapFilters";
import { MapCityPicker } from "@/components/app/MapCityPicker";
import { MapRoutePanel } from "@/components/app/MapRoutePanel";
import { MapRouteStartFab } from "@/components/app/MapRouteStartFab";
import { PlanMyDayAgentBanner } from "@/components/app/PlanMyDayAgentBanner";
import { MapPinLegend } from "@/components/app/MapPinLegend";
import { ProjectDetailOverlay } from "@/components/app/ProjectDetailOverlay";
import { WorkingPill } from "@/components/ui/WorkingIndicator";
import {
  DEFAULT_MAP_CAMERA,
  clearMapCamera,
  getMapCamera,
  setMapCamera,
} from "@/lib/map/cameraStore";
import {
  boundsForCity,
  citiesIntersectingBounds,
  unionBoundsForCities,
  type LonLatBounds,
} from "@/lib/map/city-bounds";
import {
  cityCodesForSelection,
  defaultMetroSelection,
  formatCitySelection,
  parseCitySelection,
  unionBoundsForSelection,
} from "@/lib/cities/location-picker";
import { getPickerCity } from "@/lib/cities/picker";
import { useServedCities } from "@/lib/cities/use-served-cities";
import { MAP_PIN_DEFAULT_LIMIT } from "@/lib/map/pin-limits";
import {
  effectivePinScore,
  matchesQuick,
  matchesScorePreset,
  pinColorForScore,
} from "@/lib/map/pin-filters";
import { CITY_COOKIE } from "@/lib/cities/picker";
import {
  persistMapView,
  readMapViewLocal,
  type SavedMapView,
} from "@/lib/map/view-memory";
import type { ProjectPhase, TradeScores } from "@/lib/db/types";
import {
  loadMapRoute,
  type RouteResult,
} from "@/lib/route/types";

export type MapOpenPanel = "areas" | "route" | "filters" | null;

export { effectivePinScore, pinColorForScore } from "@/lib/map/pin-filters";

setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

const STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
  "https://tiles.openfreemap.org/styles/dark";

export type MapProject = {
  id: string;
  city?: string;
  latitude: number;
  longitude: number;
  score: number;
  scoreConfidence?: "high" | "medium" | "low";
  tradeScores?: TradeScores;
  address: string;
  estValueLow: number;
  estValueHigh: number;
  buyingWindowEstimate: string;
  phase: ProjectPhase;
  borough?: string | null;
  updatedAt?: string;
  zip?: string | null;
};

function captureCamera(map: MapLibreMap) {
  const c = map.getCenter();
  setMapCamera({
    center: [c.lng, c.lat],
    zoom: map.getZoom(),
    pitch: map.getPitch(),
    bearing: map.getBearing(),
  });
}

function persistCityCookie(pickerIds: string | string[]) {
  const raw = Array.isArray(pickerIds)
    ? formatCitySelection(pickerIds)
    : pickerIds;
  try {
    document.cookie = `${CITY_COOKIE}=${encodeURIComponent(raw)};path=/;max-age=31536000;samesame=lax`.replace(
      "samesame",
      "samesite",
    );
  } catch {
    // ignore
  }
}

function initialSelection(
  city?: string,
  servedIds?: Set<string>,
): {
  pickerIds: string[];
  cityCodes: string[];
} {
  const parsed = parseCitySelection(city, servedIds);
  if (parsed.length) {
    return { pickerIds: parsed, cityCodes: cityCodesForSelection(parsed) };
  }
  if (city) {
    const parts = city.split(",").map((p) => p.trim()).filter(Boolean);
    const ids: string[] = [];
    for (const p of parts) {
      const c = getPickerCity(p);
      if (c && (!servedIds || servedIds.has(c.id))) ids.push(c.id);
    }
    if (ids.length) {
      return { pickerIds: ids, cityCodes: cityCodesForSelection(ids) };
    }
  }
  const metro = defaultMetroSelection(servedIds);
  return { pickerIds: metro, cityCodes: cityCodesForSelection(metro) };
}

type Props = {
  projects: MapProject[];
  /** Preferred CityCode(s) — single or comma-separated picker ids / codes */
  city?: string;
  /** Server-resolved saved camera (cookie / user record). */
  initialView?: SavedMapView | null;
};

export function MapView({
  projects: initialProjects,
  city: initialCity,
  initialView = null,
}: Props) {
  const { servedIds } = useServedCities();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [selectedSnapshot, setSelectedSnapshot] = useState<MapProject | null>(
    null,
  );
  const [mapReady, setMapReady] = useState(false);
  const [filters, setFilters] = useState<MapFilterState>(DEFAULT_MAP_FILTERS);
  const [projects, setProjects] = useState<MapProject[]>(initialProjects);
  const [pinsLoading, setPinsLoading] = useState(initialProjects.length === 0);
  /** Subtle refresh chip while pins already on screen (city switch / pan). */
  const [pinsRefreshing, setPinsRefreshing] = useState(false);
  const boot = initialSelection(initialCity);
  const [activeCities, setActiveCities] = useState<string[]>(boot.cityCodes);
  const [activePickerIds, setActivePickerIds] = useState<string[]>(
    boot.pickerIds,
  );
  const [areaCounts, setAreaCounts] = useState<
    Record<string, { label: string } | undefined>
  >({});
  const [openPanel, setOpenPanel] = useState<MapOpenPanel>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [agentBanner, setAgentBanner] = useState<string | null>(null);
  const activePickerIdsRef = useRef(activePickerIds);
  activePickerIdsRef.current = activePickerIds;
  const restoredViewRef = useRef<SavedMapView | null>(
    initialView ?? (typeof window !== "undefined" ? readMapViewLocal() : null),
  );
  const fetchGen = useRef(0);
  const cityRef = useRef(activeCities[0] || "nyc");
  cityRef.current = activeCities[0] || "nyc";
  const activeCitiesKey = activeCities.join(",");
  const activeCity = activeCities[0] || "nyc";
  const overlayOpen = Boolean(selectedSnapshot);
  const overlayOpenRef = useRef(overlayOpen);
  overlayOpenRef.current = overlayOpen;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const pin = params.get("pin");
    if (pin) {
      setSelectedSnapshot((prev) =>
        prev?.id === pin
          ? prev
          : {
              id: pin,
              latitude: 0,
              longitude: 0,
              score: 0,
              address: "Loading…",
              estValueLow: 0,
              estValueHigh: 0,
              buyingWindowEstimate: "",
              phase: "pre_construction",
            },
      );
    }
    // Agent Plan My Day lands with route already saved — keep panel closed so
    // the map + Start FAB are the focus (manual ?route=1 still opens the panel).
    const fromAgent = params.get("agent") === "1";
    if (params.get("route") === "1" && !fromAgent) setOpenPanel("route");
    const saved = loadMapRoute();
    if (saved?.stops?.length) {
      setRoute(saved);
      if (fromAgent || saved.agentMessage) {
        setAgentBanner(
          saved.agentMessage ||
            `Found ${saved.stopCount} strong opportunities near you today`,
        );
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const select = (id: string | null) => {
      if (!id) {
        setSelectedSnapshot(null);
        return;
      }
      const found = projectsRef.current.find((p) => p.id === id);
      if (found) setSelectedSnapshot(found);
      else {
        setSelectedSnapshot({
          id,
          latitude: 0,
          longitude: 0,
          score: 0,
          address: "Loading…",
          estValueLow: 0,
          estValueHigh: 0,
          buyingWindowEstimate: "",
          phase: "pre_construction",
        });
      }
    };
    (window as unknown as { __pcSelectProject?: (id: string | null) => void }).__pcSelectProject =
      select;
    return () => {
      delete (window as unknown as { __pcSelectProject?: (id: string | null) => void })
        .__pcSelectProject;
    };
  }, []);

  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  // Hydrate deep-linked / stub selection once pins arrive
  useEffect(() => {
    if (!selectedSnapshot) return;
    const found = projects.find((p) => p.id === selectedSnapshot.id);
    if (found) {
      setSelectedSnapshot((prev) =>
        prev && prev.id === found.id && prev.latitude === found.latitude
          ? prev
          : found,
      );
    }
  }, [projects, selectedSnapshot?.id]);

  useEffect(() => {
    setProjects(initialProjects);
  }, [initialProjects]);

  useEffect(() => {
    setFilters(getMapFilters());
  }, []);

  function updateFilters(next: MapFilterState) {
    setFilters(next);
    setMapFilters(next);
  }

  const selectedScore = selectedSnapshot
    ? effectivePinScore(selectedSnapshot, filters.scoreMode)
    : 0;

  const visible = useMemo(() => {
    return projects
      .map((p) => {
        const score = effectivePinScore(p, filters.scoreMode);
        return { p, score };
      })
      .filter(
        ({ p, score }) =>
          matchesQuick(p, score, filters.quick) &&
          matchesScorePreset(score, filters.scorePreset),
      );
  }, [projects, filters]);

  const geojson = useMemo(
    () =>
      ({
        type: "FeatureCollection" as const,
        features: visible.map(({ p, score }) => ({
          type: "Feature" as const,
          id: p.id,
          properties: {
            id: p.id,
            score,
            address: p.address,
            color: pinColorForScore(score),
            borough: p.borough ?? "",
          },
          geometry: {
            type: "Point" as const,
            coordinates: [p.longitude, p.latitude],
          },
        })),
      }) satisfies GeoJSON.FeatureCollection,
    [visible],
  );

  const fetchPins = (
    bounds: LonLatBounds,
    opts?: {
      preferCity?: string;
      quiet?: boolean;
      /** When set (picker Apply), load these cities together. */
      forceCities?: string[];
    },
  ) => {
    const gen = ++fetchGen.current;
    const prefer = opts?.preferCity ?? cityRef.current;
    const intersecting = citiesIntersectingBounds(bounds);
    // Picker Apply: exact selection. Else progressive viewport multi-city.
    const scope =
      opts?.forceCities && opts.forceCities.length
        ? opts.forceCities
        : intersecting.length <= 1
          ? intersecting.length === 1
            ? intersecting
            : prefer
              ? [prefer]
              : []
          : intersecting;

    if (!opts?.quiet) {
      setPinsLoading(true);
    } else {
      setPinsRefreshing(true);
    }

    const qs = new URLSearchParams({
      west: String(bounds.west),
      south: String(bounds.south),
      east: String(bounds.east),
      north: String(bounds.north),
      limit: String(MAP_PIN_DEFAULT_LIMIT),
    });
    if (scope.length === 1) {
      qs.set("city", scope[0]!);
    } else if (scope.length > 1) {
      qs.set("cities", scope.join(","));
    } else if (prefer) {
      qs.set("city", prefer);
    }

    return fetch(`/api/map/pins?${qs.toString()}`, {
      credentials: "same-origin",
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as {
          pins?: MapProject[];
          totalMatched?: number;
          truncated?: boolean;
          byCity?: Record<string, { total: number; returned: number }>;
        };
        if (gen !== fetchGen.current) return;
        if (Array.isArray(data.pins)) {
          setProjects(data.pins);
        }
      })
      .catch(() => {
        // Keep current pins on network failure
      })
      .finally(() => {
        if (gen === fetchGen.current) {
          setPinsLoading(false);
          setPinsRefreshing(false);
        }
      });
  };

  // Coverage counts for the picker (signed-in).
  useEffect(() => {
    let cancelled = false;
    fetch("/api/coverage", { credentials: "same-origin" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as {
          cities?: Array<{
            id: string;
            rowCount?: number;
            syncedOnce?: boolean;
          }>;
        };
        if (cancelled || !Array.isArray(data.cities)) return;
        const next: Record<string, { label: string }> = {};
        for (const c of data.cities) {
          if (!c.id) continue;
          if (c.rowCount) next[c.id] = { label: c.rowCount.toLocaleString() };
          else if (c.syncedOnce)
            next[c.id] = { label: "No data yet" };
          else next[c.id] = { label: "Not loaded yet" };
        }
        setAreaCounts(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // First load / area apply — bounds for all selected cities.
  useEffect(() => {
    const cityBounds = unionBoundsForCities(activeCities);
    void fetchPins(cityBounds, {
      preferCity: activeCities[0],
      forceCities: activeCities,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCitiesKey]);

  // Fit camera when selection changes.
  const prevCitiesRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (
      prevCitiesRef.current !== undefined &&
      prevCitiesRef.current !== activeCitiesKey
    ) {
      clearMapCamera();
      const map = mapRef.current;
      if (map) {
        const b = unionBoundsForCities(activeCities);
        map.fitBounds(
          [
            [b.west, b.south],
            [b.east, b.north],
          ],
          {
            padding: { top: 56, bottom: 72, left: 28, right: 28 },
            pitch: DEFAULT_MAP_CAMERA.pitch,
            bearing: DEFAULT_MAP_CAMERA.bearing,
            duration: 700,
            essential: true,
          },
        );
      }
    }
    prevCitiesRef.current = activeCitiesKey;
  }, [activeCitiesKey, activeCities]);

  // Sync prop city from SSR / navigation + live served flags
  useEffect(() => {
    const next = initialSelection(initialCity, servedIds);
    const key = next.cityCodes.join(",");
    if (key && key !== activeCitiesKey) {
      setActiveCities(next.cityCodes);
      setActivePickerIds(next.pickerIds);
    } else if (activePickerIds.some((id) => !servedIds.has(id))) {
      // Drop unserved ids from cookie without resetting the rest
      const kept = activePickerIds.filter((id) => servedIds.has(id));
      const ids = kept.length ? kept : next.pickerIds;
      setActivePickerIds(ids);
      setActiveCities(cityCodesForSelection(ids));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCity, servedIds]);

  // Viewport refetch on pan/zoom — progressive multi-city when zoomed out.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let persistTimer: ReturnType<typeof setTimeout> | null = null;
    let skipNextMoveEnd = true;

    const loadViewport = () => {
      const mapBounds = map.getBounds();
      const ne = mapBounds.getNorthEast();
      const sw = mapBounds.getSouthWest();
      const latPad = (ne.lat - sw.lat) * 0.15;
      const lngPad = (ne.lng - sw.lng) * 0.15;
      void fetchPins(
        {
          west: sw.lng - lngPad,
          south: sw.lat - latPad,
          east: ne.lng + lngPad,
          north: ne.lat + latPad,
        },
        { quiet: true },
      );
      captureCamera(map);
    };

    const persistView = () => {
      const c = map.getCenter();
      const view: SavedMapView = {
        areas: activePickerIdsRef.current,
        center: [c.lng, c.lat],
        zoom: map.getZoom(),
      };
      persistMapView(view);
      void fetch("/api/me/map-view", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(view),
      }).catch(() => {});
    };

    const onMoveEnd = () => {
      if (skipNextMoveEnd) {
        skipNextMoveEnd = false;
        return;
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(loadViewport, 280);
      if (persistTimer) clearTimeout(persistTimer);
      persistTimer = setTimeout(persistView, 500);
    };

    const onMapClick = () => {
      setOpenPanel(null);
    };

    map.on("moveend", onMoveEnd);
    map.on("click", onMapClick);
    return () => {
      map.off("moveend", onMoveEnd);
      map.off("click", onMapClick);
      if (timer) clearTimeout(timer);
      if (persistTimer) clearTimeout(persistTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, activeCity]);

  // Pause map drag while overlay is open — prevents gesture fighting with the sheet.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (overlayOpen) {
      map.dragPan.disable();
      map.scrollZoom.disable();
      map.boxZoom.disable();
      map.dragRotate.disable();
      map.touchZoomRotate.disable();
    } else {
      map.dragPan.enable({ deceleration: 2500, linearity: 0.3 });
      map.scrollZoom.enable();
      map.boxZoom.enable();
      map.dragRotate.enable();
      map.touchZoomRotate.enable();
    }
  }, [overlayOpen, mapReady]);

  // Init map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let cancelled = false;
    let map: MapLibreMap | null = null;
    let resizeObserver: ResizeObserver | null = null;

    const init = () => {
      if (cancelled || !containerRef.current) return;
      const { width, height } = containerRef.current.getBoundingClientRect();
      if (width < 2 || height < 2) {
        requestAnimationFrame(init);
        return;
      }

      const restored = restoredViewRef.current;
      const sessionCam = getMapCamera();
      const bootAreas =
        restored?.areas?.length
          ? restored.areas
          : initialSelection(initialCity).pickerIds;
      const cityBounds = unionBoundsForSelection(bootAreas);

      map = new MapLibreMap({
        container: containerRef.current,
        style: STYLE_URL,
        center:
          restored?.center ??
          sessionCam?.center ??
          DEFAULT_MAP_CAMERA.center,
        zoom: restored?.zoom ?? sessionCam?.zoom ?? DEFAULT_MAP_CAMERA.zoom,
        pitch: sessionCam?.pitch ?? DEFAULT_MAP_CAMERA.pitch,
        bearing: sessionCam?.bearing ?? DEFAULT_MAP_CAMERA.bearing,
        maxPitch: 60,
      });
      map.addControl(
        new NavigationControl({ visualizePitch: true }),
        "bottom-right",
      );
      mapRef.current = map;

      map.on("load", () => {
        if (cancelled || !map) return;
        map.dragPan.enable({ deceleration: 2500, linearity: 0.3 });
        if (restored?.center && typeof restored.zoom === "number") {
          map.jumpTo({
            center: restored.center,
            zoom: restored.zoom,
          });
        } else if (!sessionCam) {
          map.fitBounds(
            [
              [cityBounds.west, cityBounds.south],
              [cityBounds.east, cityBounds.north],
            ],
            {
              padding: { top: 56, bottom: 72, left: 28, right: 28 },
              pitch: DEFAULT_MAP_CAMERA.pitch,
              bearing: DEFAULT_MAP_CAMERA.bearing,
              duration: 0,
              essential: true,
            },
          );
        }
        map.resize();
        setMapReady(true);
      });

      resizeObserver = new ResizeObserver(() => {
        map?.resize();
      });
      resizeObserver.observe(containerRef.current);
    };

    const raf = requestAnimationFrame(init);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      resizeObserver?.disconnect();
      setMapReady(false);
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  // Push GeoJSON — do NOT call map.resize() on every data update (that was fighting drag).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const sourceId = "projects";
    const existing = map.getSource(sourceId) as GeoJSONSource | undefined;
    if (existing) {
      existing.setData(geojson);
      return;
    }

    map.addSource(sourceId, {
      type: "geojson",
      data: geojson,
    });

    map.addLayer({
      id: "project-pins-halo",
      type: "circle",
      source: sourceId,
      paint: {
        // Keep low-score signal pins visible when zoomed out (≥6px).
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          3,
          8,
          8,
          10,
          12,
          12,
          14,
          14,
        ],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.22,
      },
    });

    map.addLayer({
      id: "project-pins",
      type: "circle",
      source: sourceId,
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          3,
          6,
          8,
          7,
          12,
          8,
          14,
          9,
        ],
        "circle-color": ["get", "color"],
        "circle-stroke-width": 2,
        "circle-stroke-color": "#0B0D0E",
      },
    });

    map.addLayer({
      id: "project-scores",
      type: "symbol",
      source: sourceId,
      minzoom: 12,
      layout: {
        "text-field": ["to-string", ["get", "score"]],
        "text-size": 10,
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: {
        "text-color": "#ffffff",
        "text-halo-color": "rgba(0,0,0,0.25)",
        "text-halo-width": 0.5,
      },
    });

    const onEnter = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const onLeave = () => {
      map.getCanvas().style.cursor = "";
    };
    const onClickPin = (e: MapLayerMouseEvent) => {
      if (overlayOpenRef.current) return;
      const feature = e.features?.[0];
      if (!feature) return;
      const id = feature.properties?.id as string | undefined;
      if (!id) return;
      captureCamera(map);
      const found = projectsRef.current.find((p) => p.id === id);
      if (found) setSelectedSnapshot(found);
      else {
        const coords =
          feature.geometry?.type === "Point"
            ? feature.geometry.coordinates
            : [0, 0];
        setSelectedSnapshot({
          id,
          latitude: coords[1] ?? 0,
          longitude: coords[0] ?? 0,
          score: Number(feature.properties?.score) || 0,
          address: String(feature.properties?.address || "Project"),
          estValueLow: 0,
          estValueHigh: 0,
          buyingWindowEstimate: "",
          phase: "pre_construction",
        });
      }
    };

    map.on("mouseenter", "project-pins", onEnter);
    map.on("mouseleave", "project-pins", onLeave);
    map.on("click", "project-pins", onClickPin);
    map.on("click", "project-scores", onClickPin);
    map.resize();
  }, [geojson, mapReady]);

  // Daily route line + numbered stops on the same map.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const lineId = "daily-route-line";
    const stopsId = "daily-route-stops";
    const empty: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [],
    };

    const stops = route?.stops?.length
      ? [...route.stops].sort((a, b) => a.visitOrder - b.visitOrder)
      : [];

    const lineFc: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features:
        stops.length >= 2
          ? [
              {
                type: "Feature",
                properties: {},
                geometry: {
                  type: "LineString",
                  coordinates: [
                    ...(route?.start
                      ? [[route.start.longitude, route.start.latitude] as [number, number]]
                      : []),
                    ...stops.map(
                      (s) =>
                        [s.longitude, s.latitude] as [number, number],
                    ),
                  ],
                },
              },
            ]
          : [],
    };

    const stopsFc: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: stops.map((s) => ({
        type: "Feature" as const,
        id: s.id,
        properties: {
          id: s.id,
          visitOrder: s.visitOrder,
          address: s.address,
          score: s.score,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [s.longitude, s.latitude],
        },
      })),
    };

    const ensureSource = (
      id: string,
      data: GeoJSON.FeatureCollection,
    ) => {
      const existing = map.getSource(id) as GeoJSONSource | undefined;
      if (existing) {
        existing.setData(data);
        return;
      }
      map.addSource(id, { type: "geojson", data });
    };

    ensureSource(lineId, stops.length ? lineFc : empty);
    ensureSource(stopsId, stops.length ? stopsFc : empty);

    if (!map.getLayer("daily-route-path")) {
      map.addLayer({
        id: "daily-route-path",
        type: "line",
        source: lineId,
        paint: {
          "line-color": "#111827",
          "line-width": 4,
          "line-opacity": 0.9,
        },
      });
      map.addLayer({
        id: "daily-route-stop-halo",
        type: "circle",
        source: stopsId,
        paint: {
          "circle-radius": 14,
          "circle-color": "#111827",
          "circle-opacity": 0.2,
        },
      });
      map.addLayer({
        id: "daily-route-stop-circle",
        type: "circle",
        source: stopsId,
        paint: {
          "circle-radius": 11,
          "circle-color": "#111827",
          "circle-stroke-width": 2,
          "circle-stroke-color": "#0B0D0E",
        },
      });
      map.addLayer({
        id: "daily-route-stop-label",
        type: "symbol",
        source: stopsId,
        layout: {
          "text-field": ["to-string", ["get", "visitOrder"]],
          "text-size": 12,
          "text-allow-overlap": true,
          "text-ignore-placement": true,
        },
        paint: {
          "text-color": "#ffffff",
        },
      });

      const onEnter = () => {
        map.getCanvas().style.cursor = "pointer";
      };
      const onLeave = () => {
        map.getCanvas().style.cursor = "";
      };
      const onClickStop = (e: MapLayerMouseEvent) => {
        if (overlayOpenRef.current) return;
        const feature = e.features?.[0];
        const id = feature?.properties?.id as string | undefined;
        if (!id) return;
        const stop = route?.stops.find((s) => s.id === id);
        if (!stop) return;
        captureCamera(map);
        setSelectedSnapshot({
          id: stop.id,
          latitude: stop.latitude,
          longitude: stop.longitude,
          score: stop.score,
          address: stop.address,
          borough: stop.borough,
          zip: stop.zip,
          city: stop.city,
          estValueLow: stop.estValueLow,
          estValueHigh: stop.estValueHigh,
          buyingWindowEstimate: stop.buyingWindowEstimate,
          phase: "interior_finishing",
        });
      };
      map.on("mouseenter", "daily-route-stop-circle", onEnter);
      map.on("mouseleave", "daily-route-stop-circle", onLeave);
      map.on("click", "daily-route-stop-circle", onClickStop);
      map.on("click", "daily-route-stop-label", onClickStop);
    }

    if (stops.length >= 1) {
      const b = new LngLatBounds();
      if (route?.start) {
        b.extend([route.start.longitude, route.start.latitude]);
      }
      for (const s of stops) b.extend([s.longitude, s.latitude]);
      map.fitBounds(b, {
        padding: { top: 80, bottom: 120, left: 48, right: 48 },
        maxZoom: 14,
        duration: 700,
        essential: true,
      });
    }
  }, [route, mapReady]);

  function onCityPick(cityCode: string, pickerId: string) {
    // Single-city callers (route planner / search intents).
    persistCityCookie(pickerId);
    setActiveCities([cityCode]);
    setActivePickerIds([pickerId]);
    setSelectedSnapshot(null);
    router.replace(`/app/map?city=${encodeURIComponent(pickerId)}`, {
      scroll: false,
    });
  }

  function saveViewNow(areas: string[]) {
    const map = mapRef.current;
    const center: [number, number] = map
      ? [map.getCenter().lng, map.getCenter().lat]
      : restoredViewRef.current?.center ?? DEFAULT_MAP_CAMERA.center;
    const zoom = map?.getZoom() ?? restoredViewRef.current?.zoom ?? DEFAULT_MAP_CAMERA.zoom;
    const view: SavedMapView = { areas, center, zoom };
    persistMapView(view);
    void fetch("/api/me/map-view", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(view),
    }).catch(() => {});
  }

  function onAreasApply(cityIds: string[]) {
    const codes = cityCodesForSelection(cityIds);
    if (!codes.length) return;
    persistCityCookie(cityIds);
    setActivePickerIds(cityIds);
    setActiveCities(codes);
    setSelectedSnapshot(null);
    setOpenPanel(null);
    saveViewNow(cityIds);
    router.replace(
      `/app/map?city=${encodeURIComponent(formatCitySelection(cityIds))}`,
      { scroll: false },
    );
  }

  return (
    <div className="relative h-full min-h-0 w-full flex-1">
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full bg-[#0B0D0E]"
        aria-label="Construction opportunities map"
        role="application"
      />

      {pinsLoading && projects.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <WorkingPill>Loading pins…</WorkingPill>
        </div>
      )}
      {pinsLoading && projects.length > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-20 z-20 flex justify-center md:bottom-24">
          <WorkingPill className="shadow-lg">Switching metro…</WorkingPill>
        </div>
      )}
      {pinsRefreshing && !pinsLoading && (
        <div className="pointer-events-none absolute inset-x-0 bottom-20 z-20 flex justify-center md:bottom-24">
          <WorkingPill className="py-2 text-xs shadow-lg">
            Updating map…
          </WorkingPill>
        </div>
      )}

      {/* Desktop: logo row (header pad 40px = right-10). Mobile: below header, left-5. */}
      <div
        className="pointer-events-none fixed left-5 top-[calc(var(--site-header-h)+8px)] z-[90] flex items-center gap-2 md:left-auto md:right-10 md:top-[calc(var(--site-header-bar,64px)/2)] md:-translate-y-1/2"
        data-testid="map-controls"
      >
        <MapCityPicker
          value={activePickerIds}
          onChange={onCityPick}
          onApply={onAreasApply}
          counts={areaCounts}
          open={openPanel === "areas"}
          onOpenChange={(o) => setOpenPanel(o ? "areas" : null)}
        />
        <MapRoutePanel
          city={activeCity}
          open={openPanel === "route"}
          onOpenChange={(o) => setOpenPanel(o ? "route" : null)}
          route={route}
          onRouteChange={(next) => {
            setRoute(next);
            // Manual regenerate clears agent framing.
            if (!next?.agentMessage) setAgentBanner(null);
          }}
        />
        <MapFilters
          value={filters}
          onChange={updateFilters}
          open={openPanel === "filters"}
          onOpenChange={(o) => setOpenPanel(o ? "filters" : null)}
        />
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 z-30 md:bottom-6 md:left-[var(--app-nav-map-left,7.5rem)]">
        <MapPinLegend scoreMode={filters.scoreMode} />
      </div>

      {agentBanner && !selectedSnapshot ? (
        <PlanMyDayAgentBanner
          message={agentBanner}
          onDismiss={() => setAgentBanner(null)}
        />
      ) : null}

      {!selectedSnapshot && (
        <MapRouteStartFab
          mapsUrl={route?.fullRouteUrl ?? null}
          stopCount={route?.stopCount ?? 0}
        />
      )}

      <ProjectDetailOverlay
        project={selectedSnapshot}
        open={Boolean(selectedSnapshot)}
        onClose={() => {
          setSelectedSnapshot(null);
          if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            if (url.searchParams.has("pin")) {
              url.searchParams.delete("pin");
              router.replace(url.pathname + url.search, { scroll: false });
            }
          }
        }}
        onDirections={(next) => {
          setRoute(next);
          setAgentBanner(null);
          setSelectedSnapshot(null);
          setOpenPanel(null);
          if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            url.searchParams.delete("pin");
            url.searchParams.set("route", "1");
            router.replace(url.pathname + url.search, { scroll: false });
          }
        }}
        displayScore={selectedScore}
      />
    </div>
  );
}
