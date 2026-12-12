/**
 * Persist last map areas + camera across reloads (localStorage + cookie).
 * Cookie is readable on the server for SSR city bootstrap.
 */

export type SavedMapView = {
  areas: string[];
  center: [number, number];
  zoom: number;
};

export const MAP_VIEW_LS_KEY = "pc_map_view_v1";
export const MAP_VIEW_COOKIE = "pc_map_view";

function round(n: number, digits: number): number {
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}

export function isSavedMapView(value: unknown): value is SavedMapView {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const center = v.center;
  return (
    Array.isArray(v.areas) &&
    v.areas.every((a) => typeof a === "string") &&
    Array.isArray(center) &&
    center.length === 2 &&
    typeof center[0] === "number" &&
    typeof center[1] === "number" &&
    typeof v.zoom === "number" &&
    Number.isFinite(v.zoom)
  );
}

/** Compact cookie payload (areas + rounded camera), always < 1 KB for typical lists. */
export function encodeMapViewCookie(view: SavedMapView): string {
  const areas = view.areas.filter(Boolean).join(",");
  const lng = round(view.center[0], 4);
  const lat = round(view.center[1], 4);
  const zoom = round(view.zoom, 2);
  return `a=${encodeURIComponent(areas)}&c=${lng},${lat}&z=${zoom}`;
}

export function decodeMapViewCookie(
  raw: string | null | undefined,
): SavedMapView | null {
  if (!raw) return null;
  try {
    const params = new URLSearchParams(raw);
    const areasRaw = params.get("a");
    const c = params.get("c");
    const z = params.get("z");
    if (!areasRaw || !c || !z) return null;
    const [lngS, latS] = c.split(",");
    const lng = Number(lngS);
    const lat = Number(latS);
    const zoom = Number(z);
    const areas = decodeURIComponent(areasRaw)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!areas.length || !Number.isFinite(lng) || !Number.isFinite(lat)) {
      return null;
    }
    if (!Number.isFinite(zoom)) return null;
    return { areas, center: [lng, lat], zoom };
  } catch {
    return null;
  }
}

export function readMapViewLocal(): SavedMapView | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(MAP_VIEW_LS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSavedMapView(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeMapViewLocal(view: SavedMapView): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MAP_VIEW_LS_KEY, JSON.stringify(view));
  } catch {
    // ignore
  }
}

export function writeMapViewCookie(view: SavedMapView): void {
  if (typeof document === "undefined") return;
  try {
    const value = encodeMapViewCookie(view);
    document.cookie = `${MAP_VIEW_COOKIE}=${value};path=/;max-age=31536000;samesite=lax`;
  } catch {
    // ignore
  }
}

export function persistMapView(view: SavedMapView): void {
  writeMapViewLocal(view);
  writeMapViewCookie(view);
}

/** Parse the raw cookie header value (may already be decoded by next/headers). */
export function parseMapViewCookieHeader(
  raw: string | null | undefined,
): SavedMapView | null {
  if (!raw) return null;
  // next/headers CookieStore.get().value is decoded once; still accept encoded.
  return decodeMapViewCookie(raw) ?? decodeMapViewCookie(decodeURIComponent(raw));
}
