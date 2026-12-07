"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, MapPinned } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { cn } from "@/lib/cn";
import {
  locationTriggerLabel,
  servedCitiesByState,
  type StateGroup,
} from "@/lib/cities/location-picker";

export type AreaCount = {
  /** "12", "Loading", "Not loaded yet", "No data yet" */
  label: string;
};

type Props = {
  /** Applied selection (picker city ids). */
  value: string[];
  /** Commit draft selection. */
  onApply: (cityIds: string[]) => void;
  /** Optional muted counts keyed by picker id. */
  counts?: Record<string, AreaCount | undefined>;
  className?: string;
  /** Trigger aria-label */
  label?: string;
};

function useIsMobile(breakpoint = 640) {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const sync = () => setMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [breakpoint]);
  return mobile;
}

function Checkbox({
  checked,
  indeterminate,
  onChange,
  id,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  id?: string;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = Boolean(indeterminate);
  }, [indeterminate]);

  return (
    <span className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center">
      <input
        ref={ref}
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="peer absolute inset-0 z-10 cursor-pointer opacity-0"
      />
      <span
        className={cn(
          "pointer-events-none flex h-5 w-5 items-center justify-center rounded border-2 border-ink",
          checked || indeterminate ? "bg-[#0B0D0E]" : "bg-surface",
        )}
        aria-hidden
      >
        {checked ? (
          <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
        ) : indeterminate ? (
          <span className="block h-0.5 w-2.5 bg-surface" />
        ) : null}
      </span>
    </span>
  );
}

function PanelBody({
  groups,
  draft,
  expanded,
  setExpanded,
  toggle,
  toggleState,
  counts,
  onClear,
  onApply,
  applyDisabled,
  applyCount,
}: {
  groups: StateGroup[];
  draft: Set<string>;
  expanded: Set<string>;
  setExpanded: (next: Set<string>) => void;
  toggle: (id: string) => void;
  toggleState: (group: StateGroup) => void;
  counts?: Record<string, AreaCount | undefined>;
  onClear: () => void;
  onApply: () => void;
  applyDisabled: boolean;
  applyCount: number;
}) {
  return (
    <div className="flex max-h-[min(70vh,28rem)] flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-1 py-1" role="list">
        {groups.map((group) => {
          const multi = group.cities.length > 1;
          const selectedIn = group.cities.filter((c) => draft.has(c.id));
          const allOn = selectedIn.length === group.cities.length;
          const someOn = selectedIn.length > 0 && !allOn;
          const isOpen = !multi || expanded.has(group.state);

          return (
            <div
              key={group.state}
              className="border-b border-line/70 last:border-b-0"
              role="group"
              aria-label={group.stateName}
            >
              {multi ? (
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
                  aria-expanded={isOpen}
                  onClick={() => {
                    const next = new Set(expanded);
                    if (next.has(group.state)) next.delete(group.state);
                    else next.add(group.state);
                    setExpanded(next);
                  }}
                >
                  <span className="text-sm font-bold text-ink">
                    {group.stateName}
                  </span>
                  <span className="text-[11px] font-medium text-slate">
                    {group.cities.length}
                  </span>
                  <ChevronDown
                    className={cn(
                      "ml-auto h-4 w-4 text-slate transition",
                      isOpen && "rotate-180",
                    )}
                    aria-hidden
                  />
                </button>
              ) : (
                <div className="px-3 pb-1 pt-2.5 text-[11px] font-bold uppercase tracking-wide text-slate">
                  {group.stateName}
                </div>
              )}

              {isOpen && (
                <div className="pb-1">
                  {multi && (
                    <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm font-semibold text-ink hover:bg-offwhite">
                      <Checkbox
                        checked={allOn}
                        indeterminate={someOn}
                        onChange={() => toggleState(group)}
                      />
                      <span>Select all in {group.stateName}</span>
                    </label>
                  )}
                  {group.cities.map((city) => {
                    const on = draft.has(city.id);
                    const count = counts?.[city.id];
                    return (
                      <label
                        key={city.id}
                        className="flex cursor-pointer items-center gap-2.5 px-3 py-2.5 text-sm font-semibold text-ink hover:bg-offwhite"
                      >
                        <Checkbox
                          checked={on}
                          onChange={() => toggle(city.id)}
                        />
                        <span className="min-w-0 flex-1">{city.shortLabel}</span>
                        {count ? (
                          <span className="text-[11px] font-medium text-slate">
                            {count.label}
                          </span>
                        ) : null}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t border-line bg-surface px-3 py-3">
        <button
          type="button"
          onClick={onClear}
          className="h-11 flex-1 rounded-full border-2 border-line bg-surface text-sm font-bold text-ink"
        >
          Clear
        </button>
        <button
          type="button"
          disabled={applyDisabled}
          onClick={onApply}
          className={cn(
            "h-11 flex-[1.4] rounded-full border-2 text-sm font-bold",
            applyDisabled
              ? "cursor-not-allowed border-line bg-offwhite text-slate"
              : "border-accent bg-accent text-[#0B0D0E]",
          )}
        >
          Apply ({applyCount})
        </button>
      </div>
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
  label = "Select areas",
}: Props) {
  const groups = useMemo(() => servedCitiesByState(), []);
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Set<string>>(() => new Set(value));
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const init = new Set<string>();
    for (const id of value) {
      const g = groups.find((x) => x.cities.some((c) => c.id === id));
      if (g && g.cities.length > 1) init.add(g.state);
    }
    return init;
  });
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    setDraft(new Set(value));
    const next = new Set<string>();
    for (const id of value) {
      const g = groups.find((x) => x.cities.some((c) => c.id === id));
      if (g && g.cities.length > 1) next.add(g.state);
    }
    setExpanded(next);
  }, [open, value, groups]);

  useEffect(() => {
    if (!open || mobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDoc);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDoc);
    };
  }, [open, mobile]);

  function toggle(id: string) {
    setDraft((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleState(group: StateGroup) {
    setDraft((prev) => {
      const next = new Set(prev);
      const allOn = group.cities.every((c) => next.has(c.id));
      for (const c of group.cities) {
        if (allOn) next.delete(c.id);
        else next.add(c.id);
      }
      return next;
    });
  }

  function clear() {
    setDraft(new Set());
  }

  function apply() {
    const ids = [...draft];
    if (ids.length === 0) return;
    onApply(ids);
    setOpen(false);
  }

  const triggerText = locationTriggerLabel(value);
  const panel = (
    <PanelBody
      groups={groups}
      draft={draft}
      expanded={expanded}
      setExpanded={setExpanded}
      toggle={toggle}
      toggleState={toggleState}
      counts={counts}
      onClear={clear}
      onApply={apply}
      applyDisabled={draft.size === 0}
      applyCount={draft.size}
    />
  );

  return (
    <div ref={rootRef} className={cn("pointer-events-auto relative", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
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
        <ChevronDown
          className={cn("h-4 w-4 transition", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open && !mobile ? (
        <div
          id={listId}
          role="dialog"
          aria-label={label}
          className="absolute right-0 top-full z-40 mt-2 w-[min(calc(100vw-1.5rem),20rem)] overflow-hidden rounded-2xl border-2 border-line bg-surface shadow-xl"
          data-testid="location-picker-panel"
        >
          {panel}
        </div>
      ) : null}

      {mobile ? (
        <BottomSheet
          open={open}
          onClose={() => setOpen(false)}
          tone="default"
          className="!z-[80]"
        >
          <div id={listId} className="px-1 pb-1" data-testid="location-picker-sheet">
            <p className="px-3 pb-2 text-sm font-bold text-ink">{label}</p>
            {panel}
          </div>
        </BottomSheet>
      ) : null}
    </div>
  );
}
