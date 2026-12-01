import { DashboardHome } from "@/components/dashboard/DashboardHome";
import { getCurrentUser } from "@/lib/auth/session";
import {
  computeBestLocations,
  computeNeighborhoods,
  computePipeline,
  computeStages,
  countAreas,
} from "@/lib/dashboard/home-stats";
import { allowedZipFilter } from "@/lib/db/types";
import { getSyncMeta, listPipeline, listProjects } from "@/lib/db/store";
import { relativeTime } from "@/lib/format";

export default async function AppHomePage({
  searchParams,
}: {
  searchParams: Promise<{ shot?: string }>;
}) {
  const user = await getCurrentUser();
  const sync = await getSyncMeta();
  const zipCodes = user ? allowedZipFilter(user) : undefined;
  const projects = await listProjects(
    Array.isArray(zipCodes) ? { zipCodes } : undefined,
  );
  const pipelineItems = user ? await listPipeline(user.id) : [];
  const { shot } = await searchParams;

  // Screenshot helpers (demo / non-prod only) — never fabricate live data.
  const allowShot =
    process.env.NODE_ENV !== "production" || Boolean(user && user.email === "demo@procurity.pro");

  if (allowShot && shot === "empty-pipeline") {
    return (
      <DashboardHome
        areaLabel="3 cities or areas"
        syncLabel="2 hours ago"
        neighborhoods={computeNeighborhoods(projects)}
        stages={computeStages(projects)}
        pipeline={{ new: 0, contacted: 0, quoted: 0 }}
        best={computeBestLocations(projects)}
        total={projects.length}
      />
    );
  }

  if (allowShot && shot === "empty-areas") {
    return (
      <DashboardHome
        areaLabel="0 cities or areas"
        syncLabel={sync.lastSyncAt ? relativeTime(sync.lastSyncAt) : null}
        neighborhoods={[]}
        stages={computeStages([])}
        pipeline={{ new: 0, contacted: 0, quoted: 0 }}
        best={[]}
        total={0}
      />
    );
  }

  const areas = countAreas(
    projects,
    Array.isArray(zipCodes) ? zipCodes : undefined,
  );
  const areaLabel =
    areas === 1 ? "1 city or area" : `${areas} cities or areas`;

  return (
    <DashboardHome
      areaLabel={areaLabel}
      syncLabel={sync.lastSyncAt ? relativeTime(sync.lastSyncAt) : null}
      neighborhoods={computeNeighborhoods(projects)}
      stages={computeStages(projects)}
      pipeline={computePipeline(pipelineItems)}
      best={computeBestLocations(projects)}
      total={projects.length}
    />
  );
}
