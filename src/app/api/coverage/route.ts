import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { PICKER_CITIES } from "@/lib/cities/picker";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import { listProjects } from "@/lib/db/store";
import { getCitySyncStatus } from "@/lib/map/sync-status";

export const dynamic = "force-dynamic";

/**
 * Signed-in coverage report: per picker city row counts + last sync error.
 * GET /api/coverage
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status = await getCitySyncStatus();
  const counts = new Map<string, number>();
  const newest = new Map<string, string | null>();

  if (isDatabaseConfigured()) {
    const { getPrisma } = await import("@/lib/db/prisma");
    const prisma = getPrisma();
    const groups = await prisma.project.groupBy({
      by: ["city"],
      _count: { _all: true },
      _max: { updatedAt: true },
    });
    for (const g of groups) {
      counts.set(g.city, g._count._all);
      newest.set(
        g.city,
        g._max.updatedAt ? g._max.updatedAt.toISOString() : null,
      );
    }
  } else {
    const projects = await listProjects();
    for (const p of projects) {
      counts.set(p.city, (counts.get(p.city) ?? 0) + 1);
      const prev = newest.get(p.city);
      const at = p.updatedAt ?? null;
      if (at && (!prev || at > prev)) newest.set(p.city, at);
    }
  }

  const cities = PICKER_CITIES.map((c) => {
    const code = c.cityCode;
    const key = code ?? c.id;
    const sync = status[key];
    return {
      id: c.id,
      label: c.label,
      cityCode: code,
      served: c.served,
      rowCount: code ? (counts.get(code) ?? 0) : 0,
      newestUpdatedAt: code ? (newest.get(code) ?? null) : null,
      lastSyncAt: sync?.at ?? null,
      lastSyncOk: sync?.ok ?? null,
      lastSyncError: sync?.error ?? null,
      lastSyncCount: sync?.count ?? null,
      /** NJ DCA: newest non-future permit date used for the ingest window. */
      newestPermitDate: sync?.newestPermitDate ?? null,
      /** NJ DCA: parcel join match rate from the last run (0–1). */
      matchRate: sync?.matchRate ?? null,
      partial: sync?.partial ?? false,
      remaining: sync?.remaining ?? null,
    };
  });

  const served = cities.filter((c) => c.served);
  const missing = served.filter((c) => c.rowCount === 0);

  return NextResponse.json({
    ok: true,
    databaseConfigured: isDatabaseConfigured(),
    servedCount: served.length,
    missingServed: missing.map((c) => c.id),
    cities,
  });
}
