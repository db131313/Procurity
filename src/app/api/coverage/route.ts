import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { PICKER_CITIES } from "@/lib/cities/picker";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import { listProjects } from "@/lib/db/store";
import type { Project } from "@/lib/db/types";
import { getCitySyncStatus } from "@/lib/map/sync-status";

export const dynamic = "force-dynamic";

const CORE_FIELDS = [
  "address",
  "coordinates",
  "cost",
  "permitType",
  "occupancy",
  "status",
] as const;

type CoreField = (typeof CORE_FIELDS)[number];

function fillRates(projects: Project[]): Record<CoreField, number> {
  const n = projects.length;
  const empty = {
    address: 0,
    coordinates: 0,
    cost: 0,
    permitType: 0,
    occupancy: 0,
    status: 0,
  };
  if (n === 0) return empty;

  let address = 0;
  let coordinates = 0;
  let cost = 0;
  let permitType = 0;
  let occupancy = 0;
  let status = 0;

  for (const p of projects) {
    if (p.address?.trim()) address += 1;
    if (
      Number.isFinite(p.latitude) &&
      Number.isFinite(p.longitude) &&
      !(p.latitude === 0 && p.longitude === 0)
    ) {
      coordinates += 1;
    }
    if (p.estimatedJobCost != null && p.estimatedJobCost > 0) cost += 1;
    if (p.jobType?.trim()) permitType += 1;
    if (p.occupancy?.trim()) occupancy += 1;
    // Status is not a first-class Project column; treat phase as filled status signal.
    if (p.phase) status += 1;
  }

  const pct = (c: number) => Math.round((c / n) * 1000) / 10;
  return {
    address: pct(address),
    coordinates: pct(coordinates),
    cost: pct(cost),
    permitType: pct(permitType),
    occupancy: pct(occupancy),
    status: pct(status),
  };
}

function newestPermitIso(projects: Project[]): string | null {
  let best: string | null = null;
  for (const p of projects) {
    const at = p.filingDate || p.permitIssuedAt || p.lastActivityAt || null;
    if (at && (!best || at > best)) best = at;
  }
  return best;
}

/**
 * Signed-in coverage report: per picker city row counts, fill rates, drop reasons.
 * GET /api/coverage
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status = await getCitySyncStatus();
  const byCity = new Map<string, Project[]>();

  if (isDatabaseConfigured()) {
    const { getPrisma } = await import("@/lib/db/prisma");
    const prisma = getPrisma();
    // Cap per-city sample for fill-rate math (full counts still via groupBy).
    const { commercialWhere } = await import("@/lib/data/commercial-where");
    const groups = await prisma.project.groupBy({
      by: ["city"],
      where: commercialWhere(),
      _count: { _all: true },
      _max: { filingDate: true, updatedAt: true },
    });
    const counts = new Map<string, number>();
    const newestFiling = new Map<string, string | null>();
    const newestUpdated = new Map<string, string | null>();
    for (const g of groups) {
      counts.set(g.city, g._count._all);
      newestFiling.set(
        g.city,
        g._max.filingDate ? g._max.filingDate.toISOString() : null,
      );
      newestUpdated.set(
        g.city,
        g._max.updatedAt ? g._max.updatedAt.toISOString() : null,
      );
    }

    // Sample up to 200 projects per city for fill rates (one query).
    const sample = await prisma.project.findMany({
      where: commercialWhere(),
      take: 4000,
      orderBy: { updatedAt: "desc" },
      select: {
        city: true,
        address: true,
        latitude: true,
        longitude: true,
        estimatedJobCost: true,
        jobType: true,
        occupancy: true,
        phase: true,
        filingDate: true,
        lastActivityAt: true,
        sourceDataset: true,
        updatedAt: true,
      },
    });
    const sampled = new Map<string, number>();
    for (const row of sample) {
      const n = sampled.get(row.city) ?? 0;
      if (n >= 200) continue;
      sampled.set(row.city, n + 1);
      const list = byCity.get(row.city) ?? [];
      list.push({
        id: `${row.city}-sample-${n}`,
        city: row.city as Project["city"],
        bin: null,
        jobNumber: "",
        address: row.address,
        borough: null,
        zip: null,
        latitude: row.latitude,
        longitude: row.longitude,
        jobType: row.jobType,
        buildingType: null,
        occupancy: row.occupancy,
        description: null,
        estimatedJobCost: row.estimatedJobCost,
        phase: row.phase as Project["phase"],
        phaseConfidence: 0,
        score: 0,
        scoreConfidence: "low",
        scoreReasons: [],
        tradeScores: {
          signage: 0,
          lighting: 0,
          glass: 0,
          security: 0,
          flooring: 0,
        },
        estValueLow: 0,
        estValueHigh: 0,
        buyingWindowEstimate: "",
        gcName: null,
        architectName: null,
        architectFirm: null,
        architectPhone: null,
        architectEmail: null,
        architectWebsite: null,
        architectLicense: null,
        engineerName: null,
        engineerFirm: null,
        engineerPhone: null,
        engineerEmail: null,
        engineerWebsite: null,
        engineerLicense: null,
        ownerName: null,
        filerName: null,
        filerFirm: null,
        hasSignPermit: false,
        lastActivityAt: row.lastActivityAt.toISOString(),
        filingDate: row.filingDate ? row.filingDate.toISOString() : null,
        sourceDataset: row.sourceDataset,
        updatedAt: row.updatedAt.toISOString(),
      });
      byCity.set(row.city, list);
    }

    const cities = PICKER_CITIES.map((c) => {
      const code = c.cityCode;
      const key = code ?? c.id;
      const sync = status[key];
      const rows = code ? (byCity.get(code) ?? []) : [];
      const rowCount = code ? (counts.get(code) ?? 0) : 0;
      const newestPermitDate =
        sync?.newestPermitDate ??
        (code ? newestFiling.get(code) : null) ??
        null;
      const fills = fillRates(rows);
      const flags = {
        lowFill: CORE_FIELDS.some((f) => fills[f] < 70 && rowCount > 0),
        stale:
          newestPermitDate != null &&
          Date.now() - new Date(newestPermitDate).getTime() >
            90 * 86400000,
      };
      return {
        id: c.id,
        label: c.label,
        cityCode: code,
        served: c.served,
        rowCount,
        newestUpdatedAt: code ? (newestUpdated.get(code) ?? null) : null,
        newestPermitDate,
        fillRates: fills,
        dropped: sync?.dropped ?? null,
        lastSyncAt: sync?.at ?? null,
        lastSyncOk: sync?.ok ?? null,
        lastSyncError: sync?.error ?? null,
        lastSyncCount: sync?.count ?? null,
        matchRate: sync?.matchRate ?? null,
        partial: sync?.partial ?? false,
        remaining: sync?.remaining ?? null,
        syncedOnce: Boolean(sync?.at),
        flags,
      };
    });

    const served = cities.filter((c) => c.served);
    const missing = served.filter((c) => c.rowCount === 0);

    return NextResponse.json({
      ok: true,
      databaseConfigured: true,
      servedCount: served.length,
      missingServed: missing.map((c) => c.id),
      coreFields: CORE_FIELDS,
      cities,
    });
  }

  const projects = await listProjects();
  for (const p of projects) {
    const list = byCity.get(p.city) ?? [];
    list.push(p);
    byCity.set(p.city, list);
  }

  const cities = PICKER_CITIES.map((c) => {
    const code = c.cityCode;
    const key = code ?? c.id;
    const sync = status[key];
    const rows = code ? (byCity.get(code) ?? []) : [];
    const fills = fillRates(rows);
    const newestPermitDate =
      sync?.newestPermitDate ?? newestPermitIso(rows);
    return {
      id: c.id,
      label: c.label,
      cityCode: code,
      served: c.served,
      rowCount: rows.length,
      newestUpdatedAt: rows.reduce<string | null>((best, p) => {
        const at = p.updatedAt ?? null;
        if (at && (!best || at > best)) return at;
        return best;
      }, null),
      newestPermitDate,
      fillRates: fills,
      dropped: sync?.dropped ?? null,
      lastSyncAt: sync?.at ?? null,
      lastSyncOk: sync?.ok ?? null,
      lastSyncError: sync?.error ?? null,
      lastSyncCount: sync?.count ?? null,
      matchRate: sync?.matchRate ?? null,
      partial: sync?.partial ?? false,
      remaining: sync?.remaining ?? null,
      syncedOnce: Boolean(sync?.at),
      flags: {
        lowFill: CORE_FIELDS.some((f) => fills[f] < 70 && rows.length > 0),
        stale:
          newestPermitDate != null &&
          Date.now() - new Date(newestPermitDate).getTime() > 90 * 86400000,
      },
    };
  });

  const served = cities.filter((c) => c.served);
  const missing = served.filter((c) => c.rowCount === 0);

  return NextResponse.json({
    ok: true,
    databaseConfigured: false,
    servedCount: served.length,
    missingServed: missing.map((c) => c.id),
    coreFields: CORE_FIELDS,
    cities,
  });
}
