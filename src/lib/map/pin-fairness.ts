/**
 * Fair multi-city pin budgets + spatial thinning for zoomed-out views.
 * Prevents one dense metro (NYC) from filling the global score cap.
 */

/** ~150 m at mid-latitudes (degrees). */
export const PIN_GRID_CELL_DEG = 0.00135;

/** Soft floor so small signal areas keep a voice in multi-city viewports. */
export const PIN_CITY_QUOTA_FLOOR = 150;

export type CountEntry = { city: string; count: number };

/**
 * Quota per city = max(FLOOR, floor(limit * cityCount / totalCount)),
 * capped by that city's count. Leftover budget goes to the largest cities.
 * If the initial floors overshoot the limit, scale so every city still gets
 * at least min(count, floor(limit / nCities)) when possible.
 */
export function allocateCityQuotas(
  counts: CountEntry[],
  limit: number,
): Map<string, number> {
  const positive = counts
    .filter((c) => c.count > 0)
    .map((c) => ({ city: c.city, count: c.count }));
  const out = new Map<string, number>();
  if (!positive.length || limit <= 0) return out;
  if (positive.length === 1) {
    const only = positive[0]!;
    out.set(only.city, Math.min(only.count, limit));
    return out;
  }

  const totalCount = positive.reduce((s, c) => s + c.count, 0);
  const n = positive.length;
  const equalFloor = Math.max(1, Math.floor(limit / n));

  for (const c of positive) {
    const proportional = Math.floor((limit * c.count) / totalCount);
    const raw = Math.max(PIN_CITY_QUOTA_FLOOR, proportional);
    out.set(c.city, Math.min(c.count, raw));
  }

  let used = [...out.values()].reduce((s, v) => s + v, 0);

  if (used > limit) {
    // Shrink: give each city a hard floor, then fill by size.
    const floors = new Map<string, number>();
    let floorSum = 0;
    for (const c of positive) {
      const f = Math.min(c.count, equalFloor);
      floors.set(c.city, f);
      floorSum += f;
    }
    if (floorSum >= limit) {
      // Extreme: scale floors down proportionally, keep at least 1 when count allows.
      let assigned = 0;
      const ranked = [...positive].sort((a, b) => b.count - a.count);
      for (let i = 0; i < ranked.length; i++) {
        const c = ranked[i]!;
        const remainingCities = ranked.length - i;
        const remainingBudget = limit - assigned;
        const share = Math.max(
          c.count > 0 ? 1 : 0,
          Math.floor(remainingBudget / remainingCities),
        );
        const q = Math.min(c.count, share);
        out.set(c.city, q);
        assigned += q;
      }
      // Fix rounding leftovers by trimming largest
      let over = [...out.values()].reduce((s, v) => s + v, 0) - limit;
      if (over > 0) {
        for (const c of ranked) {
          if (over <= 0) break;
          const cur = out.get(c.city) ?? 0;
          const drop = Math.min(over, Math.max(0, cur - 1));
          out.set(c.city, cur - drop);
          over -= drop;
        }
      }
      return out;
    }

    for (const c of positive) out.set(c.city, floors.get(c.city) ?? 0);
    used = floorSum;
    const leftover = limit - used;
    const ranked = [...positive].sort((a, b) => b.count - a.count);
    let left = leftover;
    for (const c of ranked) {
      if (left <= 0) break;
      const cur = out.get(c.city) ?? 0;
      const room = c.count - cur;
      if (room <= 0) continue;
      const add = Math.min(room, left);
      out.set(c.city, cur + add);
      left -= add;
    }
    return out;
  }

  // Give unused budget to the largest cities first.
  let leftover = limit - used;
  if (leftover > 0) {
    const ranked = [...positive].sort((a, b) => b.count - a.count);
    for (const c of ranked) {
      if (leftover <= 0) break;
      const cur = out.get(c.city) ?? 0;
      const room = c.count - cur;
      if (room <= 0) continue;
      const add = Math.min(room, leftover);
      out.set(c.city, cur + add);
      leftover -= add;
    }
  }

  return out;
}

export type ThinablePin = {
  id: string;
  latitude: number;
  longitude: number;
  score: number;
};

/**
 * Prefer spatially diverse pins when capping: best score per ~150 m cell first,
 * then fill remaining slots by score.
 */
export function thinPinsByGrid<T extends ThinablePin>(
  pins: T[],
  quota: number,
  cellDeg = PIN_GRID_CELL_DEG,
): T[] {
  if (quota <= 0) return [];
  if (pins.length <= quota) {
    return [...pins].sort((a, b) => b.score - a.score);
  }
  const sorted = [...pins].sort((a, b) => b.score - a.score);
  const seenCells = new Set<string>();
  const out: T[] = [];
  const taken = new Set<string>();

  for (const p of sorted) {
    if (out.length >= quota) break;
    const key = `${Math.floor(p.latitude / cellDeg)}:${Math.floor(p.longitude / cellDeg)}`;
    if (seenCells.has(key)) continue;
    seenCells.add(key);
    out.push(p);
    taken.add(p.id);
  }

  if (out.length < quota) {
    for (const p of sorted) {
      if (out.length >= quota) break;
      if (taken.has(p.id)) continue;
      out.push(p);
      taken.add(p.id);
    }
  }

  return out;
}
