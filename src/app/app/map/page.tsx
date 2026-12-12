import { MapViewLazy } from "@/components/app/MapViewLazy";
import { PersistCityCookie } from "@/components/app/PersistCityCookie";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import { CITY_COOKIE } from "@/lib/cities/picker";
import {
  defaultMetroSelection,
  formatCitySelection,
  parseCitySelection,
} from "@/lib/cities/location-picker";
import { resolvePickerCities } from "@/lib/cities/live-served";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import {
  loadPickerCitiesSafe,
  resolveMapAuthOutcome,
} from "@/lib/app/map-page-safe";
import { needsZipTerritoryPick } from "@/lib/db/types";
import {
  MAP_VIEW_COOKIE,
  parseMapViewCookieHeader,
  type SavedMapView,
} from "@/lib/map/view-memory";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ city?: string; pin?: string }>;
};

/**
 * Map HTML paints immediately — no pin dump, no request-time sync.
 * Pins load client-side against the live viewport.
 *
 * City precedence: `?city=` / `?pin=` URL > saved view (cookie / user) >
 * default NY/NJ/CT metro (not NYC alone).
 */
export default async function MapPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  const auth = resolveMapAuthOutcome(user, needsZipTerritoryPick);
  if (auth.kind === "redirect") {
    redirect(auth.to);
  }

  const sp = await searchParams;
  const jar = await cookies();
  const picker = await loadPickerCitiesSafe(() => resolvePickerCities());
  const servedIds = new Set(picker.filter((c) => c.served).map((c) => c.id));
  const metroDefault = defaultMetroSelection(servedIds);

  const urlCity =
    typeof sp.city === "string" && sp.city.trim() ? sp.city.trim() : null;
  const hasPin = typeof sp.pin === "string" && Boolean(sp.pin.trim());

  const cookieView = parseMapViewCookieHeader(jar.get(MAP_VIEW_COOKIE)?.value);
  const userView = (user?.lastMapView ?? null) as SavedMapView | null;
  const savedView = cookieView ?? userView;

  let cityParam: string;
  let initialView: SavedMapView | null = null;

  if (urlCity) {
    const selected = parseCitySelection(urlCity, servedIds);
    cityParam = formatCitySelection(
      selected.length ? selected : metroDefault,
    );
  } else if (!hasPin && savedView?.areas?.length) {
    const selected = parseCitySelection(savedView.areas.join(","), servedIds);
    const areas = selected.length ? selected : metroDefault;
    cityParam = formatCitySelection(areas);
    initialView = {
      areas,
      center: savedView.center,
      zoom: savedView.zoom,
    };
  } else {
    const cookieCity = jar.get(CITY_COOKIE)?.value;
    const fromCookie = cookieCity
      ? parseCitySelection(cookieCity, servedIds)
      : [];
    cityParam = formatCitySelection(
      fromCookie.length ? fromCookie : metroDefault,
    );
  }

  const showDbHint =
    !isDatabaseConfigured() && process.env.NETLIFY === "true";

  return (
    <main className="relative h-full min-h-0 w-full flex-1 overflow-hidden">
      <PersistCityCookie cityId={cityParam} />
      {showDbHint && (
        <div className="pointer-events-none absolute left-3 top-12 z-30 max-w-xs md:left-[var(--app-nav-map-left,7.5rem)]">
          <p className="rounded-xl border border-warning/40 bg-warning/15 px-2.5 py-1.5 text-[11px] font-medium text-warning">
            DATABASE_URL is not set — map data cannot persist on Netlify until
            Neon is connected.
          </p>
        </div>
      )}
      <MapViewLazy
        projects={[]}
        city={cityParam}
        initialView={initialView}
      />
    </main>
  );
}
