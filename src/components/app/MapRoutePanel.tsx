"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { Route as RouteIcon, X } from "lucide-react";
import { WorkingSpinner } from "@/components/ui/WorkingIndicator";
import { AnchoredPortal } from "@/components/ui/AnchoredPortal";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  MapSheetFooter,
  MapSheetShell,
  MapSheetTitle,
} from "@/components/ui/MapControlSheetChrome";
import { PICKER_CITIES } from "@/lib/cities/picker";
import { useServedCities } from "@/lib/cities/use-served-cities";
import { METRO_ZIP_OPTIONS } from "@/lib/geo/zip-to-metro";
import { useIsMobile } from "@/lib/ui/use-is-mobile";
import { cn } from "@/lib/cn";
import {
  clearMapRoute,
  saveMapRoute,
  type RouteResult,
} from "@/lib/route/types";

const STOP_OPTIONS = [5, 8, 10, 12];

type Props = {
  city: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  route: RouteResult | null;
  onRouteChange: (route: RouteResult | null) => void;
};

function RouteFormBody({
  mode,
  setMode,
  metro,
  setMetro,
  zip,
  setZip,
  limit,
  setLimit,
  served,
  error,
  route,
}: {
  mode: "near" | "zip";
  setMode: (m: "near" | "zip") => void;
  metro: string;
  setMetro: (m: string) => void;
  zip: string;
  setZip: (z: string) => void;
  limit: number;
  setLimit: (n: number) => void;
  served: typeof PICKER_CITIES;
  error: string | null;
  route: RouteResult | null;
}) {
  return (
    <>
      <div className="flex gap-1.5">
        {(
          [
            ["near", "Near me"],
            ["zip", "By zip"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            className={cn(
              "h-9 flex-1 rounded-full text-xs font-bold",
              mode === id
                ? "bg-[#0B0D0E] text-white"
                : "border border-line text-slate",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "near" ? (
        <label className="mt-3 block text-[10px] font-bold uppercase tracking-wide text-slate">
          Metro
          <select
            value={metro}
            onChange={(e) => setMetro(e.target.value)}
            className="mt-1 flex h-10 w-full rounded-xl border border-line bg-surface px-2 text-sm font-semibold text-ink"
          >
            {served.map((c) => (
              <option key={c.id} value={c.cityCode!}>
                {c.shortLabel}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          <label className="mt-3 block text-[10px] font-bold uppercase tracking-wide text-slate">
            Zip
            <input
              value={zip}
              onChange={(e) =>
                setZip(e.target.value.replace(/\D/g, "").slice(0, 5))
              }
              inputMode="numeric"
              placeholder="10001"
              className="mt-1 flex h-10 w-full rounded-xl border border-line bg-surface px-2 text-sm font-semibold text-ink"
            />
          </label>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {METRO_ZIP_OPTIONS.flatMap((m) => m.zips.slice(0, 2)).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZip(z)}
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                  zip === z
                    ? "border-accent bg-accent text-[#0B0D0E]"
                    : "border-line text-slate",
                )}
              >
                {z}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="mt-3 flex gap-1">
        {STOP_OPTIONS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setLimit(n)}
            className={cn(
              "h-8 flex-1 rounded-full text-xs font-bold",
              limit === n
                ? "bg-[#0B0D0E] text-white"
                : "border border-line text-slate",
            )}
          >
            {n}
          </button>
        ))}
      </div>

      {error ? (
        <p className="mt-2 text-xs font-medium text-slate">{error}</p>
      ) : null}

      {route && route.stops.length > 0 ? (
        <ol className="mt-3 max-h-40 space-y-1.5 overflow-y-auto border-t border-line pt-2">
          {route.stops.map((s) => (
            <li
              key={s.id}
              className="flex items-start gap-2 text-[11px] leading-snug"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B0D0E] text-[10px] font-bold text-white">
                {s.visitOrder}
              </span>
              <span className="min-w-0">
                <span className="font-bold text-ink">{s.address}</span>
                <span className="block text-slate">
                  Score {s.score} · {s.buyingWindowEstimate}
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );
}

/**
 * Floating Route control on the map — generate near-me / by-zip routes
 * and paint them on the same MapLibre map.
 */
export function MapRoutePanel({
  city,
  open,
  onOpenChange,
  route,
  onRouteChange,
}: Props) {
  const mobile = useIsMobile(768);
  const { servedIds } = useServedCities();
  const served = useMemo(
    () => PICKER_CITIES.filter((c) => c.cityCode && servedIds.has(c.id)),
    [servedIds],
  );
  const [mode, setMode] = useState<"near" | "zip">("near");
  const [metro, setMetro] = useState(city || "nyc");
  const [metroCity, setMetroCity] = useState(city || "nyc");
  const [zip, setZip] = useState("");
  const [limit, setLimit] = useState(8);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  if (city && city !== metroCity) {
    setMetroCity(city);
    setMetro(city);
  }

  function dismiss() {
    onOpenChange(false);
    triggerRef.current?.focus();
  }

  function generate() {
    setError(null);
    startTransition(async () => {
      let latitude: number | undefined;
      let longitude: number | undefined;
      if (mode === "near" && navigator.geolocation) {
        try {
          const pos = await new Promise<GeolocationPosition>(
            (resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 8_000,
                maximumAge: 30_000,
              });
            },
          );
          latitude = pos.coords.latitude;
          longitude = pos.coords.longitude;
        } catch {
          // city center fallback on server
        }
      }

      const res = await fetch("/api/route/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          mode,
          city: metro,
          zip,
          limit,
          latitude,
          longitude,
        }),
      });
      const data = (await res.json()) as RouteResult & { error?: string };
      if (!res.ok) {
        onRouteChange(null);
        clearMapRoute();
        setError(data.error || "Could not build route");
        return;
      }
      if (!data.stops?.length) {
        onRouteChange(null);
        clearMapRoute();
        setError(data.message || "No stops found");
        return;
      }
      saveMapRoute(data);
      onRouteChange(data);
      setError(null);
      dismiss();
    });
  }

  function clear() {
    onRouteChange(null);
    clearMapRoute();
    setError(null);
  }

  const applyDisabled = mode === "zip" && zip.length !== 5;

  const form = (
    <RouteFormBody
      mode={mode}
      setMode={setMode}
      metro={metro}
      setMetro={setMetro}
      zip={zip}
      setZip={setZip}
      limit={limit}
      setLimit={setLimit}
      served={served}
      error={error}
      route={route}
    />
  );

  return (
    <div className="pointer-events-auto relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-label="Daily route"
        data-testid="map-route-trigger"
        onClick={() => onOpenChange(!open)}
        className={cn(
          "flex h-11 items-center gap-1.5 rounded-full border-2 px-3.5 text-sm font-bold shadow-md backdrop-blur transition",
          open || route
            ? "border-accent bg-accent text-[#0B0D0E]"
            : "border-line bg-surface/95 text-ink",
        )}
      >
        <RouteIcon className="h-4 w-4 shrink-0" aria-hidden />
        <span>Route</span>
        {route ? (
          <span className="rounded-full bg-surface/20 px-1.5 text-[10px]">
            {route.stopCount}
          </span>
        ) : null}
      </button>

      {!mobile ? (
        <AnchoredPortal
          open={open}
          anchorRef={triggerRef}
          placement="below-right"
          gap={8}
          zIndex={91}
          backdropZIndex={90}
          onDismiss={dismiss}
          role="dialog"
          aria-label="Daily route"
          data-testid="map-route-panel"
          className="w-[min(372px,calc(100vw-24px))] overflow-y-auto rounded-xl border-2 border-line bg-surface p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-ink">Plan today&apos;s route</p>
            <button
              type="button"
              aria-label="Close"
              onClick={dismiss}
              className="rounded-full p-1 text-slate hover:bg-offwhite"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {form}
          <button
            type="button"
            disabled={pending || applyDisabled}
            onClick={generate}
            className="bg-accent mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-bold text-[#0B0D0E] disabled:opacity-50"
            aria-busy={pending || undefined}
          >
            {pending ? <WorkingSpinner /> : null}
            {pending ? "Building…" : "Generate on map"}
          </button>
          {route ? (
            <button
              type="button"
              onClick={clear}
              className="mt-2 w-full text-center text-xs font-semibold text-slate underline"
            >
              Clear route
            </button>
          ) : null}
        </AnchoredPortal>
      ) : null}

      {mobile ? (
        <BottomSheet open={open} onClose={dismiss} tone="default">
          <MapSheetShell testId="map-route-sheet">
            <MapSheetTitle title="Route" onClose={dismiss} />
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
              {form}
            </div>
            <MapSheetFooter
              onClear={clear}
              onApply={generate}
              applyLabel={pending ? "Building…" : "Generate route"}
              applyDisabled={applyDisabled}
              pending={pending}
            />
          </MapSheetShell>
        </BottomSheet>
      ) : null}
    </div>
  );
}
