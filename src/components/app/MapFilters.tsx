"use client";

import { useRef, useState, type ComponentType } from "react";
import {
  Check,
  Gauge,
  Lightbulb,
  PanelsTopLeft,
  Shield,
  SlidersHorizontal,
  SquarePen,
  Layers,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { AnchoredPortal } from "@/components/ui/AnchoredPortal";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  MapSheetFooter,
  MapSheetShell,
  MapSheetTitle,
} from "@/components/ui/MapControlSheetChrome";
import { useIsMobile } from "@/lib/ui/use-is-mobile";

export type MapQuickFilter = "all" | "hot" | "buying" | "new";
export type TradeKey =
  | "signage"
  | "lighting"
  | "glass"
  | "security"
  | "flooring";
/** Single-select score coloring mode for map pins. */
export type ScoreMode = "general" | TradeKey;
export type ScorePreset = "all" | "90+" | "70-89" | "50-69";

export type MapFilterState = {
  quick: MapQuickFilter;
  scoreMode: ScoreMode;
  scorePreset: ScorePreset;
};

export const MAP_FILTERS_KEY = "pc_map_filters";

export const DEFAULT_MAP_FILTERS: MapFilterState = {
  quick: "all",
  scoreMode: "general",
  scorePreset: "all",
};

const QUICK: { id: MapQuickFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "hot", label: "Hot" },
  { id: "buying", label: "Buying Now" },
  { id: "new", label: "New" },
];

type ScoreModeOption = {
  id: ScoreMode;
  label: string;
  Icon: ComponentType<{ className?: string }>;
};

const SCORE_MODES: ScoreModeOption[] = [
  { id: "general", label: "General Score", Icon: Gauge },
  { id: "signage", label: "Signage", Icon: SquarePen },
  { id: "lighting", label: "Lighting", Icon: Lightbulb },
  { id: "glass", label: "Glass/Glazing", Icon: PanelsTopLeft },
  { id: "security", label: "Security", Icon: Shield },
  { id: "flooring", label: "Flooring", Icon: Layers },
];

const SCORE_PRESETS: { id: ScorePreset; label: string }[] = [
  { id: "all", label: "All scores" },
  { id: "90+", label: "90+" },
  { id: "70-89", label: "70–89" },
  { id: "50-69", label: "50–69" },
];

function isTradeKey(v: unknown): v is TradeKey {
  return (
    v === "signage" ||
    v === "lighting" ||
    v === "glass" ||
    v === "security" ||
    v === "flooring"
  );
}

function isScoreMode(v: unknown): v is ScoreMode {
  return v === "general" || isTradeKey(v);
}

export function scoreModeLabel(mode: ScoreMode): string {
  return SCORE_MODES.find((m) => m.id === mode)?.label ?? "General Score";
}

function parseFilters(raw: unknown): MapFilterState | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const quick = v.quick;
  const scorePreset = v.scorePreset;
  if (
    quick !== "all" &&
    quick !== "hot" &&
    quick !== "buying" &&
    quick !== "new"
  ) {
    return null;
  }
  if (
    scorePreset !== "all" &&
    scorePreset !== "90+" &&
    scorePreset !== "70-89" &&
    scorePreset !== "50-69"
  ) {
    return null;
  }

  let scoreMode: ScoreMode = "general";
  if (v.scoreMode !== undefined) {
    if (!isScoreMode(v.scoreMode)) return null;
    scoreMode = v.scoreMode;
  } else if (Array.isArray(v.trades)) {
    if (!v.trades.every(isTradeKey)) return null;
    if (v.trades.length === 1) scoreMode = v.trades[0];
  }

  return { quick, scoreMode, scorePreset };
}

export function getMapFilters(): MapFilterState {
  if (typeof window === "undefined") return DEFAULT_MAP_FILTERS;
  try {
    const raw = window.sessionStorage.getItem(MAP_FILTERS_KEY);
    if (!raw) return DEFAULT_MAP_FILTERS;
    return parseFilters(JSON.parse(raw)) ?? DEFAULT_MAP_FILTERS;
  } catch {
    return DEFAULT_MAP_FILTERS;
  }
}

export function setMapFilters(state: MapFilterState): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(MAP_FILTERS_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function activeFilterCount(state: MapFilterState): number {
  return (
    (state.quick !== "all" ? 1 : 0) +
    (state.scoreMode !== "general" ? 1 : 0) +
    (state.scorePreset !== "all" ? 1 : 0)
  );
}

type Props = {
  value: MapFilterState;
  onChange: (next: MapFilterState) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** Large outdoor-readable toggle row (~44px). */
function ToggleRow({
  active,
  label,
  Icon,
  onClick,
}: {
  active: boolean;
  label: string;
  Icon?: ComponentType<{ className?: string }>;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex min-h-11 w-full items-center gap-3 rounded-xl border-2 px-3.5 text-left text-sm font-bold transition",
        active
          ? "border-accent bg-accent text-[#0B0D0E] shadow-sm"
          : "border-line bg-surface text-ink hover:border-ink/40",
      )}
    >
      {Icon ? <Icon className="h-5 w-5 shrink-0" /> : null}
      <span className="flex-1">{label}</span>
      {active ? <Check className="h-5 w-5 shrink-0" strokeWidth={3} /> : null}
    </button>
  );
}

function FilterSections({
  state,
  onChange,
}: {
  state: MapFilterState;
  onChange: (next: MapFilterState) => void;
}) {
  return (
    <>
      <section>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate">
          Status
        </p>
        <div className="space-y-2">
          {QUICK.map((f) => (
            <ToggleRow
              key={f.id}
              active={state.quick === f.id}
              label={f.label}
              onClick={() => onChange({ ...state, quick: f.id })}
            />
          ))}
        </div>
      </section>

      <section className="mt-5">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate">
          Score type
        </p>
        <div className="space-y-2">
          {SCORE_MODES.map((m) => (
            <ToggleRow
              key={m.id}
              active={state.scoreMode === m.id}
              label={m.label}
              Icon={m.Icon}
              onClick={() => onChange({ ...state, scoreMode: m.id })}
            />
          ))}
        </div>
      </section>

      <section className="mt-5">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate">
          Score band
        </p>
        <div className="space-y-2">
          {SCORE_PRESETS.map((s) => (
            <ToggleRow
              key={s.id}
              active={state.scorePreset === s.id}
              label={s.label}
              onClick={() => onChange({ ...state, scorePreset: s.id })}
            />
          ))}
        </div>
      </section>
    </>
  );
}

/**
 * Single map filter control for field use (one-handed / outdoor).
 * Desktop: portal panel. Mobile: BottomSheet with draft + Clear/Apply.
 */
export function MapFilters({
  value,
  onChange,
  open: openProp,
  onOpenChange,
}: Props) {
  const mobile = useIsMobile(768);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    onOpenChange?.(next);
    if (openProp === undefined) setUncontrolledOpen(next);
  };
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [draft, setDraft] = useState<MapFilterState>(value);
  const [draftKey, setDraftKey] = useState("");

  const activeCount = activeFilterCount(value);
  const anyActive = activeCount > 0;

  // Sync draft when the sheet opens.
  const openKey = open ? JSON.stringify(value) : "";
  if (mobile && open && draftKey !== openKey) {
    setDraftKey(openKey);
    setDraft(value);
  } else if (!open && draftKey) {
    setDraftKey("");
  }

  function dismiss() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function applyDraft() {
    onChange(draft);
    dismiss();
  }

  function clearDraft() {
    // Clear applies defaults immediately; sheet stays open showing defaults.
    setDraft(DEFAULT_MAP_FILTERS);
    onChange(DEFAULT_MAP_FILTERS);
  }

  return (
    <div className="pointer-events-auto relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls="map-filter-panel"
        aria-label="Map filters"
        data-testid="map-filters-trigger"
        onClick={() => setOpen(!open)}
        className={cn(
          "flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border-2 px-3.5 text-sm font-bold shadow-md backdrop-blur transition",
          open || anyActive
            ? "border-accent bg-accent text-[#0B0D0E]"
            : "border-line bg-surface/95 text-ink",
        )}
      >
        <SlidersHorizontal className="h-5 w-5 shrink-0" aria-hidden />
        <span className="pr-0.5">Filters</span>
        {anyActive ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-surface/25 px-1.5 text-[11px] font-bold">
            {activeCount}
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
          id="map-filter-panel"
          role="dialog"
          aria-label="Map filters"
          data-testid="map-filters-panel"
          className="w-[min(372px,calc(100vw-24px))] overflow-y-auto rounded-xl border-2 border-line bg-surface p-4 shadow-xl"
        >
          <FilterSections state={value} onChange={onChange} />
          {anyActive ? (
            <button
              type="button"
              className="mt-5 flex min-h-11 w-full items-center justify-center rounded-[2px] border-2 border-line text-sm font-bold text-slate hover:bg-offwhite"
              onClick={() => {
                onChange(DEFAULT_MAP_FILTERS);
              }}
            >
              Reset all filters
            </button>
          ) : null}
        </AnchoredPortal>
      ) : null}

      {mobile ? (
        <BottomSheet open={open} onClose={dismiss} tone="default">
          <MapSheetShell testId="map-filters-sheet">
            <MapSheetTitle title="Filters" onClose={dismiss} />
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
              <FilterSections state={draft} onChange={setDraft} />
            </div>
            <MapSheetFooter
              onClear={clearDraft}
              onApply={applyDraft}
              applyLabel="Apply"
            />
          </MapSheetShell>
        </BottomSheet>
      ) : null}
    </div>
  );
}
