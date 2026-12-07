/**
 * True when this document load is a browser Refresh / pull-to-refresh
 * (not a normal navigate or back/forward).
 */
export function isReloadNavigation(): boolean {
  if (typeof performance === "undefined") return false;
  try {
    const entries = performance.getEntriesByType(
      "navigation",
    ) as PerformanceNavigationTiming[];
    const nav = entries[0];
    if (nav?.type === "reload") return true;
    // Legacy fallback
    const legacy = (
      performance as Performance & {
        navigation?: { type?: number };
      }
    ).navigation;
    // 1 === TYPE_RELOAD
    if (legacy && legacy.type === 1) return true;
  } catch {
    /* ignore */
  }
  return false;
}
