"use client";

import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

/** Title row for mobile map control sheets (handle comes from BottomSheet). */
export function MapSheetTitle({
  title,
  onClose,
  tone = "light",
}: {
  title: string;
  onClose: () => void;
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 px-1 pb-2">
      <h2
        className={cn(
          "text-[17px] font-bold",
          dark ? "text-white" : "text-ink",
        )}
      >
        {title}
      </h2>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className={cn(
          "rounded-full p-2",
          dark
            ? "text-white/70 hover:bg-white/10"
            : "text-slate hover:bg-offwhite",
        )}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

/**
 * Sticky Clear (outline ~40%) + Apply (white pill ~60%) footer for mobile sheets.
 */
export function MapSheetFooter({
  onClear,
  onApply,
  applyLabel,
  applyDisabled,
  clearDisabled,
  pending,
  tone = "light",
}: {
  onClear: () => void;
  onApply: () => void;
  applyLabel: string;
  applyDisabled?: boolean;
  clearDisabled?: boolean;
  pending?: boolean;
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";
  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 flex shrink-0 items-center gap-2 border-t px-1 pt-3",
        dark ? "border-white/10 bg-[#0B0D0E]" : "border-line bg-surface",
      )}
      style={{ paddingBottom: "max(4px, env(safe-area-inset-bottom, 0px))" }}
    >
      <button
        type="button"
        disabled={clearDisabled}
        onClick={onClear}
        className={cn(
          "flex h-12 w-[40%] items-center justify-center rounded-full border-2 text-sm font-bold",
          dark
            ? "border-white/25 text-white"
            : "border-line text-ink",
          clearDisabled && "opacity-40",
        )}
      >
        Clear
      </button>
      <button
        type="button"
        disabled={applyDisabled || pending}
        onClick={onApply}
        className={cn(
          "flex h-12 flex-1 items-center justify-center rounded-full text-sm font-bold",
          applyDisabled || pending
            ? dark
              ? "cursor-not-allowed bg-white/15 text-white/40"
              : "cursor-not-allowed bg-white/20 text-ink/40"
            : "bg-white text-[#0B0D0E]",
        )}
        aria-busy={pending || undefined}
      >
        {applyLabel}
      </button>
    </div>
  );
}

export function MapSheetShell({
  testId,
  children,
  tone = "light",
}: {
  testId: string;
  children: ReactNode;
  tone?: "light" | "dark";
}) {
  return (
    <div
      data-testid={testId}
      className={cn(
        "flex max-h-[calc(100dvh-var(--site-header-h)-16px)] flex-col",
        tone === "dark" && "-mx-4 bg-[#0B0D0E] px-4 text-white",
      )}
    >
      {children}
    </div>
  );
}
