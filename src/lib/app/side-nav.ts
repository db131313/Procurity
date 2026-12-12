/** Desktop IQ side rail layout + persistence. */

export const APP_NAV_EXPANDED_KEY = "pc_app_nav_expanded";

/** Floating panel inset from left / bottom (and below header). */
export const APP_NAV_INSET_PX = 32;
/** Collapsed rail width (icons only). */
export const APP_NAV_COLLAPSED_W_PX = 72;
/** Expanded rail width (icons + labels). */
export const APP_NAV_EXPANDED_W_PX = 232;
/** Gap between rail and left-anchored map chrome. */
export const APP_NAV_MAP_GAP_PX = 16;
/** Content padding beyond the collapsed rail on non-map pages. */
export const APP_NAV_CONTENT_GAP_PX = 24;

/** Left offset for map controls that sit on the left edge (md+). */
export const APP_NAV_MAP_LEFT_OFFSET_PX =
  APP_NAV_INSET_PX + APP_NAV_COLLAPSED_W_PX + APP_NAV_MAP_GAP_PX;

/** Content padding-left when the floating rail overlays non-map pages (md+). */
export const APP_NAV_CONTENT_PAD_PX =
  APP_NAV_INSET_PX + APP_NAV_COLLAPSED_W_PX + APP_NAV_CONTENT_GAP_PX;

const listeners = new Set<() => void>();

export function readNavExpanded(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(APP_NAV_EXPANDED_KEY);
    return raw === "1" || raw === "true";
  } catch {
    return false;
  }
}

export function writeNavExpanded(expanded: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(APP_NAV_EXPANDED_KEY, expanded ? "1" : "0");
  } catch {
    /* private mode */
  }
  for (const listener of listeners) listener();
}

/** Subscribe to same-tab + cross-tab nav expand changes (for useSyncExternalStore). */
export function subscribeNavExpanded(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStoreChange);
  }
  return () => {
    listeners.delete(onStoreChange);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStoreChange);
    }
  };
}
