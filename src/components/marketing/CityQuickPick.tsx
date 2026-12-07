"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NY_METRO_REGION, PICKER_CITIES } from "@/lib/cities/picker";
import { cn } from "@/lib/cn";

/** City quick-pick links — used on secondary pages. Home uses the map dropdown. */
export function CityQuickPick({
  className,
  variant = "light",
}: {
  className?: string;
  variant?: "light" | "dark";
}) {
  const dark = variant === "dark";
  const [servedIds, setServedIds] = useState<Set<string>>(
    () => new Set(PICKER_CITIES.filter((c) => c.served).map((c) => c.id)),
  );

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/cities/status")
      .then((r) => r.json())
      .then((body: { cities?: Array<{ id: string; served: boolean }> }) => {
        if (cancelled || !Array.isArray(body.cities)) return;
        setServedIds(
          new Set(body.cities.filter((c) => c.served).map((c) => c.id)),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const metro = PICKER_CITIES.filter((c) => c.region === NY_METRO_REGION);
  const other = PICKER_CITIES.filter((c) => c.region !== NY_METRO_REGION);

  function renderCity(city: (typeof PICKER_CITIES)[number]) {
    const served = servedIds.has(city.id);
    return (
      <Link
        key={city.id}
        href={served ? `/iq?city=${city.id}` : `/waitlist`}
        title={!served ? city.comingSoonReason : undefined}
        className={cn(
          "inline-flex h-11 items-center justify-center rounded-full border px-3.5 text-sm font-bold transition active:scale-[0.98]",
          dark
            ? served
              ? "border-white/25 bg-surface/10 text-white hover:bg-surface/20"
              : "border-white/15 bg-transparent text-white/55 hover:bg-surface/10"
            : served
              ? "border-line bg-surface text-ink shadow-sm hover:border-[#2563EB]/40"
              : "border-dashed border-line bg-offwhite text-slate hover:border-ink/20",
        )}
      >
        {city.shortLabel}
        <span
          className={cn(
            "ml-1.5 text-[10px] font-semibold uppercase",
            dark ? "text-white/45" : "text-slate",
          )}
        >
          {city.state}
        </span>
        {!served && (
          <span className="ml-1 text-[10px] font-semibold text-amber-700">
            soon
          </span>
        )}
      </Link>
    );
  }

  return (
    <div className={cn("w-full", className)}>
      <p
        className={cn(
          "text-sm font-bold",
          dark ? "text-white" : "text-ink",
        )}
      >
        Pick your city to see projects near you
      </p>
      <p
        className={cn(
          "mt-1 text-sm",
          dark ? "text-white/75" : "text-slate",
        )}
      >
        Open the map — sign up when you&apos;re ready for full scores and
        contacts.
      </p>

      <p
        className={cn(
          "mt-5 text-[11px] font-semibold uppercase tracking-wide",
          dark ? "text-white/50" : "text-slate",
        )}
      >
        NY / NJ / CT metro
      </p>
      <div className="mt-2 flex flex-wrap gap-2">{metro.map(renderCity)}</div>

      <p
        className={cn(
          "mt-5 text-[11px] font-semibold uppercase tracking-wide",
          dark ? "text-white/50" : "text-slate",
        )}
      >
        Other cities
      </p>
      <div className="mt-2 flex flex-wrap gap-2">{other.map(renderCity)}</div>
    </div>
  );
}
