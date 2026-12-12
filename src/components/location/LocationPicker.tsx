"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Check, ChevronDown, MapPinned, Search, X } from "lucide-react";
import { AnchoredPortal } from "@/components/ui/AnchoredPortal";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  MapSheetFooter,
  MapSheetShell,
  MapSheetTitle,
} from "@/components/ui/MapControlSheetChrome";
import { cn } from "@/lib/cn";
import {
  locationTriggerLabel,
  longIslandWestchesterPresetIds,
  nyNjCtMetroPresetIds,
  pickerCitiesByState,
  type PickerListCity,
  type StateGroup,
} from "@/lib/cities/location-picker";
import { useServedCities } from "@/lib/cities/use-served-cities";
import { useIsMobile } from "@/lib/ui/use-is-mobile";

export type AreaCount = {
  /** "12", "Loading", "Not loaded yet", "No data yet" — never show literal "0" */
  label: string;
};

type Props = {
  value: string[];
  onApply: (cityIds: string[]) => void;
  counts?: Record<string, AreaCount | undefined>;
  className?: string;
  label?: string;
  /** Controlled open (shared with Route / Filters). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function parseCountNumber(label: string | undefined): number | null {
  if (!label) return null;
  const n = Number(String(label).replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function SquareCheck({
  checked,
  dashed,
  disabled,
}: {
  checked: boolean;
  dashed?: boolean;
  disabled?: boolean;
}) {
  return (
    <span
      className={cn(
        "flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] border-2",
        dashed && "border-dashed",
        disabled
          ? "border-white/25 bg-transparent"
          : checked
            ? "border-white bg-white text-[#0B0D0E]"
            : "border-white/55 bg-transparent",
      )}
      aria-hidden
    >
      {checked ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
    </span>
  );
}

function PanelBody({
  groups,
  draft,
  search,
  setSearch,
  toggle,
  setDraft,
  counts,
  onClear,
  onApply,
  applyDisabled,
  applyCount,
  searchRef,
  listId,
  metroIds,
  liWestIds,
  /** Desktop keeps Clear all + Apply footer; mobile body is footerless. */
  chrome = "desktop",
}: {
  groups: StateGroup[];
  draft: Set<string>;
  search: string;
  setSearch: (v: string) => void;
  toggle: (id: string) => void;
  setDraft: (next: Set<string>) => void;
  counts?: Record<string, AreaCount | undefined>;
  onClear: () => void;
  onApply: () => void;
  applyDisabled: boolean;
  applyCount: number;
  searchRef: React.RefObject<HTMLInputElement | null>;
  listId: string;
  metroIds: string[];
  liWestIds: string[];
  chrome?: "desktop" | "mobile";
}) {
  const q = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        cities: g.cities.filter(
          (c) =>
            c.shortLabel.toLowerCase().includes(q) ||
            c.label.toLowerCase().includes(q) ||
            g.stateName.toLowerCase().includes(q) ||
            g.state.toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.cities.length > 0);
  }, [groups, q]);

  const selectedCities = useMemo(() => {
    const out: PickerListCity[] = [];
    for (const id of draft) {
      for (const g of groups) {
        const c = g.cities.find((x) => x.id === id && x.live);
        if (c) out.push(c);
      }
    }
    return out;
  }, [draft, groups]);

  const totalLocations = useMemo(() => {
    let sum = 0;
    let any = false;
    for (const c of selectedCities) {
      const n = parseCountNumber(counts?.[c.id]?.label);
      if (n != null) {
        sum += n;
        any = true;
      }
    }
    return any ? sum : null;
  }, [selectedCities, counts]);

  const optionIds = useMemo(
    () =>
      filtered.flatMap((g) => g.cities.filter((c) => c.live).map((c) => c.id)),
    [filtered],
  );
  const [active, setActive] = useState({ q: "", index: 0 });
  if (active.q !== q) {
    setActive({ q, index: 0 });
  }
  const activeIndex = active.index;

  function onListKeyDown(e: ReactKeyboardEvent) {
    if (!optionIds.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((s) => ({
        ...s,
        index: Math.min(optionIds.length - 1, s.index + 1),
      }));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((s) => ({ ...s, index: Math.max(0, s.index - 1) }));
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      const id = optionIds[activeIndex];
      if (id) toggle(id);
    }
  }

  const metroOn =
    metroIds.length > 0 && metroIds.every((id) => draft.has(id));
  const liOn =
    liWestIds.length > 0 && liWestIds.every((id) => draft.has(id));

  function togglePreset(ids: string[], currentlyOn: boolean) {
    const next = new Set(draft);
    if (currentlyOn) {
      for (const id of ids) next.delete(id);
    } else {
      for (const id of ids) next.add(id);
    }
    setDraft(next);
  }

  return (
    <div
      className={cn(
        "flex h-full max-h-inherit flex-col text-white",
        chrome === "desktop" ? "bg-[#0B0D0E]" : "bg-transparent",
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-start gap-3 pb-2",
          chrome === "desktop" ? "px-4 pt-4" : "px-1 pt-1",
        )}
      >
        <div className="min-w-0 flex-1">
          {chrome === "desktop" ? (
            <p className="text-[17px] font-bold leading-tight text-white">
              Areas
            </p>
          ) : null}
          <p
            className={cn(
              "text-[13px] font-medium tabular-nums text-white/55",
              chrome === "desktop" && "mt-0.5",
            )}
          >
            {applyCount} selected
            {totalLocations != null
              ? ` · ${totalLocations.toLocaleString()} locations`
              : ""}
          </p>
        </div>
        {chrome === "desktop" ? (
          <button
            type="button"
            onClick={onClear}
            className="shrink-0 pt-0.5 text-[13px] font-semibold text-white/70 hover:text-white"
          >
            Clear all
          </button>
        ) : null}
      </div>

      <div
        className={cn(
          "shrink-0 pb-3",
          chrome === "desktop" ? "px-4" : "px-1",
        )}
      >
        {selectedCities.length === 0 ? (
          <p className="rounded-[2px] border border-dashed border-white/20 px-3 py-2.5 text-[13px] text-white/45">
            Pick one or more areas below.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {selectedCities.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle(c.id)}
                className="inline-flex max-w-full items-center gap-1 rounded-[2px] bg-white px-2 py-1 text-[12px] font-semibold text-[#0B0D0E]"
              >
                <span className="truncate">{c.shortLabel}</span>
                <X className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
                <span className="sr-only">Remove {c.shortLabel}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className={cn(
          "shrink-0 pb-2",
          chrome === "desktop" ? "px-4" : "px-1",
        )}
      >
        <label className="relative block">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45"
            aria-hidden
          />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search areas"
            className="h-10 w-full rounded-[2px] border border-white/15 bg-white/5 pl-9 pr-3 text-[14px] text-white outline-none placeholder:text-white/40 focus:border-white/35"
          />
        </label>
      </div>

      {(metroIds.length > 0 || liWestIds.length > 0) && (
        <div
          className={cn(
            "flex shrink-0 flex-wrap gap-2 pb-3",
            chrome === "desktop" ? "px-4" : "px-1",
          )}
        >
          {metroIds.length > 0 ? (
            <button
              type="button"
              onClick={() => togglePreset(metroIds, metroOn)}
              className={cn(
                "rounded-[2px] border px-2.5 py-1.5 text-[12px] font-semibold transition",
                metroOn
                  ? "border-white bg-white text-[#0B0D0E]"
                  : "border-white/25 text-white/85 hover:bg-white/6",
              )}
            >
              NY / NJ / CT metro
            </button>
          ) : null}
          {liWestIds.length > 0 ? (
            <button
              type="button"
              onClick={() => togglePreset(liWestIds, liOn)}
              className={cn(
                "rounded-[2px] border px-2.5 py-1.5 text-[12px] font-semibold transition",
                liOn
                  ? "border-white bg-white text-[#0B0D0E]"
                  : "border-white/25 text-white/85 hover:bg-white/6",
              )}
            >
              Long Island + Westchester
            </button>
          ) : null}
        </div>
      )}

      <div
        id={listId}
        role="listbox"
        aria-multiselectable="true"
        aria-label="Areas"
        tabIndex={0}
        onKeyDown={onListKeyDown}
        className="min-h-0 flex-1 overflow-y-auto outline-none"
      >
        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-sm text-white/45">No areas match.</p>
        ) : null}
        {filtered.map((group) => {
          const liveCities = group.cities.filter((c) => c.live);
          const selectedIn = liveCities.filter((c) => draft.has(c.id)).length;
          const rightLabel =
            selectedIn > 0
              ? `${selectedIn} of ${liveCities.length}`
              : `${group.cities.length} area${group.cities.length === 1 ? "" : "s"}`;

          return (
            <div key={group.state} className="pb-1">
              <div className="sticky top-0 z-[1] flex items-center justify-between bg-[#0B0D0E] px-4 py-2">
                <span className="text-[13px] font-semibold text-white/70">
                  {group.stateName}
                </span>
                <span className="text-[12px] font-medium tabular-nums text-white/45">
                  {rightLabel}
                </span>
              </div>
              {group.cities.map((city) => {
                if (!city.live) {
                  return (
                    <div
                      key={city.id}
                      title={city.comingSoonReason}
                      data-testid={`coming-soon-${city.id}`}
                      className="flex h-[46px] items-center gap-3 px-4 opacity-50"
                    >
                      <SquareCheck checked={false} dashed disabled />
                      <span className="min-w-0 flex-1 truncate text-[15px] text-white/85">
                        {city.shortLabel}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">
                        Coming soon
                      </span>
                    </div>
                  );
                }
                const on = draft.has(city.id);
                const optIndex = optionIds.indexOf(city.id);
                const active = optIndex === activeIndex;
                const countNum = parseCountNumber(counts?.[city.id]?.label);
                return (
                  <button
                    key={city.id}
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => toggle(city.id)}
                    onMouseEnter={() =>
                      setActive((s) => ({ ...s, index: optIndex }))
                    }
                    className={cn(
                      "relative flex h-[46px] w-full items-center gap-3 px-4 text-left transition",
                      on ? "bg-white/[0.09]" : "hover:bg-white/[0.06]",
                      active && "ring-1 ring-inset ring-white/20",
                    )}
                  >
                    {on ? (
                      <span
                        className="absolute bottom-0 left-0 top-0 w-[3px] bg-[#F26B3A]"
                        aria-hidden
                      />
                    ) : null}
                    <SquareCheck checked={on} />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-[15px]",
                        on
                          ? "font-bold text-white"
                          : "font-semibold text-white/85",
                      )}
                    >
                      {city.shortLabel}
                    </span>
                    {countNum != null ? (
                      <span
                        className={cn(
                          "shrink-0 text-[13px] tabular-nums",
                          on ? "font-semibold text-white" : "text-white/55",
                        )}
                      >
                        {countNum.toLocaleString()}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {chrome === "desktop" ? (
        <div className="shrink-0 border-t border-white/10 px-4 py-3">
          <button
            type="button"
            disabled={applyDisabled}
            onClick={onApply}
            className={cn(
              "flex h-11 w-full items-center justify-center rounded-full text-sm font-bold transition",
              applyDisabled
                ? "cursor-not-allowed bg-white/15 text-white/40"
                : "bg-white text-[#0B0D0E] hover:bg-white/90",
            )}
          >
            Apply ({applyCount})
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Grouped multi-select location control. Draft selection applies only on Apply.
 */
export function LocationPicker({
  value,
  onApply,
  counts,
  className,
  label = "Areas",
  open: openProp,
  onOpenChange,
}: Props) {
  const { servedIds, reasonById } = useServedCities();
  const groups = useMemo(
    () => pickerCitiesByState(servedIds, reasonById),
    [servedIds, reasonById],
  );
  const metroIds = useMemo(
    () => nyNjCtMetroPresetIds(servedIds),
    [servedIds],
  );
  const liWestIds = useMemo(
    () => longIslandWestchesterPresetIds(servedIds),
    [servedIds],
  );
  const mobile = useIsMobile(768);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    onOpenChange?.(next);
    if (openProp === undefined) setUncontrolledOpen(next);
  };

  const [draft, setDraft] = useState<Set<string>>(() => new Set(value));
  const [search, setSearch] = useState("");
  const [syncKey, setSyncKey] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const listId = useId();

  const valueKey = value.join(",");
  const openSync = open ? `open:${valueKey}` : "closed";
  if (open && syncKey !== openSync) {
    setSyncKey(openSync);
    setDraft(new Set(value));
    setSearch("");
  } else if (!open && syncKey !== "closed") {
    setSyncKey("closed");
  }

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => searchRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open, syncKey]);

  function toggle(id: string) {
    setDraft((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function clear() {
    setDraft(new Set());
  }

  function apply() {
    const ids = [...draft].filter((id) =>
      groups.some((g) => g.cities.some((c) => c.id === id && c.live)),
    );
    if (ids.length === 0) return;
    onApply(ids);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function dismiss() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  const triggerText = locationTriggerLabel(value);
  const bodyProps = {
    groups,
    draft,
    search,
    setSearch,
    toggle,
    setDraft,
    counts,
    onClear: clear,
    onApply: apply,
    applyDisabled: draft.size === 0,
    applyCount: draft.size,
    searchRef,
    listId,
    metroIds,
    liWestIds,
  } as const;

  return (
    <div ref={rootRef} className={cn("pointer-events-auto relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        aria-label={label}
        onClick={() => setOpen(!open)}
        className={cn(
          "flex h-11 items-center gap-1.5 rounded-full border-2 px-3.5 text-sm font-bold shadow-md backdrop-blur transition",
          open
            ? "border-accent bg-accent text-[#0B0D0E]"
            : "border-line bg-surface/95 text-ink",
        )}
        data-testid="location-picker-trigger"
      >
        <MapPinned className="h-4 w-4 shrink-0" aria-hidden />
        <span className="max-w-[9.5rem] truncate">{triggerText}</span>
        {value.length > 1 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-surface/25 px-1.5 text-[11px] font-bold">
            {value.length}
          </span>
        ) : null}
        <ChevronDown
          className={cn("h-4 w-4 transition", open && "rotate-180")}
          aria-hidden
        />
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
          id={listId}
          role="dialog"
          aria-label={label}
          data-testid="location-picker-panel"
          className="flex w-[min(372px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border border-white/12 bg-[#0B0D0E] shadow-xl"
        >
          <PanelBody {...bodyProps} chrome="desktop" />
        </AnchoredPortal>
      ) : null}

      {mobile ? (
        <BottomSheet open={open} onClose={dismiss} tone="default">
          <MapSheetShell testId="location-picker-sheet" tone="dark">
            <MapSheetTitle title="Areas" onClose={dismiss} tone="dark" />
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <PanelBody {...bodyProps} chrome="mobile" />
            </div>
            <MapSheetFooter
              tone="dark"
              onClear={clear}
              onApply={apply}
              applyLabel={`Apply (${draft.size})`}
              applyDisabled={draft.size === 0}
            />
          </MapSheetShell>
        </BottomSheet>
      ) : null}
    </div>
  );
}
