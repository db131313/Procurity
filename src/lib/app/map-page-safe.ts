/**
 * Fail-soft helpers for /app/map SSR.
 * Kept separate so unit tests can assert redirect/fallback without a full RSC render.
 */

import { PICKER_CITIES, type PickerCity } from "@/lib/cities/picker";
import type { UserRecord } from "@/lib/db/types";

export type MapAuthOutcome =
  | { kind: "ok"; user: UserRecord }
  | { kind: "redirect"; to: "/login?next=/app/map" | "/app/onboarding" };

/**
 * Map of getCurrentUser + zip gate → paint or redirect (never throw).
 */
export function resolveMapAuthOutcome(
  user: UserRecord | null,
  needsZip: (u: UserRecord) => boolean,
): MapAuthOutcome {
  if (!user) return { kind: "redirect", to: "/login?next=/app/map" };
  if (needsZip(user)) return { kind: "redirect", to: "/app/onboarding" };
  return { kind: "ok", user };
}

/** When picker resolution throws, keep the static served list. */
export function pickerOrStatic(
  resolved: PickerCity[] | null | undefined,
  fallback: PickerCity[] = PICKER_CITIES,
): PickerCity[] {
  if (Array.isArray(resolved) && resolved.length > 0) return resolved;
  return fallback;
}

/** Wrap an async picker loader so DB failures become the static list. */
export async function loadPickerCitiesSafe(
  load: () => Promise<PickerCity[]>,
): Promise<PickerCity[]> {
  try {
    return pickerOrStatic(await load());
  } catch {
    return PICKER_CITIES;
  }
}
