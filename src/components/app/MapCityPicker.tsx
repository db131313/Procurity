"use client";

import { LocationPicker } from "@/components/location/LocationPicker";
import {
  cityCodesForSelection,
  parseCitySelection,
} from "@/lib/cities/location-picker";
import { getPickerCity } from "@/lib/cities/picker";

type Props = {
  /** One or more CityCodes (or picker ids). */
  value: string | string[];
  /**
   * Legacy single-city callback — still used by some callers.
   * Prefer `onApply` for multi-select.
   */
  onChange?: (cityCode: string, pickerId: string) => void;
  /** Multi-select apply (picker ids). */
  onApply?: (cityIds: string[]) => void;
  counts?: Record<string, { label: string } | undefined>;
};

function toPickerIds(value: string | string[]): string[] {
  const raw = Array.isArray(value) ? value.join(",") : value;
  const parsed = parseCitySelection(raw);
  if (parsed.length) return parsed;
  // Fallback: treat as cityCode
  const list = Array.isArray(value) ? value : [value];
  const ids: string[] = [];
  for (const v of list) {
    const byCode = getPickerCity(v);
    if (byCode?.served) ids.push(byCode.id);
  }
  return ids.length ? ids : ["nyc"];
}

/**
 * Map location control — multi-select LocationPicker with legacy onChange bridge.
 */
export function MapCityPicker({ value, onChange, onApply, counts }: Props) {
  const ids = toPickerIds(value);

  return (
    <LocationPicker
      value={ids}
      counts={counts}
      label="Select areas"
      onApply={(cityIds) => {
        if (onApply) {
          onApply(cityIds);
          return;
        }
        if (onChange) {
          const codes = cityCodesForSelection(cityIds);
          const first = cityIds[0]!;
          onChange(codes[0] ?? first, first);
        }
      }}
    />
  );
}
