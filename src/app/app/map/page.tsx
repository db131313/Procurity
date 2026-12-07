import { MapViewLazy } from "@/components/app/MapViewLazy";
import { PersistCityCookie } from "@/components/app/PersistCityCookie";
import { ensureMapDataFresh } from "@/lib/map/ensure-fresh";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import {
  CITY_COOKIE,
  DEFAULT_CITY_ID,
} from "@/lib/cities/picker";
import {
  formatCitySelection,
  parseCitySelection,
} from "@/lib/cities/location-picker";
import { resolvePickerCities } from "@/lib/cities/live-served";
import { after } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { needsZipTerritoryPick } from "@/lib/db/types";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ city?: string; pin?: string }>;
};

/**
 * Map HTML paints immediately — no pin dump, no sync await.
 * Pins load client-side against the live viewport; freshness sync runs in `after()`.
 * Zip allowlists are enforced on `/api/map/pins` (not SSR).
 * `?city=` / `pc_city` accept a single id or a comma-separated list.
 */
export default async function MapPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (user && needsZipTerritoryPick(user)) {
    redirect("/app/onboarding");
  }

  const sp = await searchParams;
  const jar = await cookies();
  const rawCity =
    (typeof sp.city === "string" && sp.city.trim()) ||
    jar.get(CITY_COOKIE)?.value ||
    DEFAULT_CITY_ID;
  const picker = await resolvePickerCities();
  const servedIds = new Set(picker.filter((c) => c.served).map((c) => c.id));
  const selected = parseCitySelection(rawCity, servedIds);
  const cityParam = formatCitySelection(
    selected.length ? selected : [DEFAULT_CITY_ID],
  );
  const defaultCity = selected[0] ?? DEFAULT_CITY_ID;

  after(() => {
    void ensureMapDataFresh().catch((err) =>
      console.warn("[map] background ensureMapDataFresh", err),
    );
  });

  const showDbHint =
    !isDatabaseConfigured() && process.env.NETLIFY === "true";

  return (
    <main className="relative h-full min-h-0 w-full flex-1 overflow-hidden">
      <PersistCityCookie cityId={cityParam} />
      {showDbHint && (
        <div className="pointer-events-none absolute left-3 top-12 z-30 max-w-xs md:left-5">
          <p className="rounded-xl border border-warning/40 bg-warning/15 px-2.5 py-1.5 text-[11px] font-medium text-warning">
            DATABASE_URL is not set — map data cannot persist on Netlify until
            Neon is connected.
          </p>
        </div>
      )}
      <MapViewLazy projects={[]} city={cityParam} />
    </main>
  );
}
