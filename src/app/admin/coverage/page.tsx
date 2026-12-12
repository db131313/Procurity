import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import { listProjects } from "@/lib/db/store";
import type { Project } from "@/lib/db/types";
import { getCitySyncStatus } from "@/lib/map/sync-status";

export const dynamic = "force-dynamic";

const CORE = [
  "address",
  "coordinates",
  "cost",
  "permitType",
  "occupancy",
  "status",
] as const;

function pct(n: number, d: number) {
  if (d <= 0) return 0;
  return Math.round((n / d) * 1000) / 10;
}

function fillsFor(rows: Project[]) {
  const n = rows.length;
  if (!n) {
    return Object.fromEntries(CORE.map((k) => [k, 0])) as Record<
      (typeof CORE)[number],
      number
    >;
  }
  let address = 0;
  let coordinates = 0;
  let cost = 0;
  let permitType = 0;
  let occupancy = 0;
  let status = 0;
  for (const p of rows) {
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
    if (p.phase) status += 1;
  }
  return {
    address: pct(address, n),
    coordinates: pct(coordinates, n),
    cost: pct(cost, n),
    permitType: pct(permitType, n),
    occupancy: pct(occupancy, n),
    status: pct(status, n),
  };
}

export default async function AdminCoveragePage() {
  const session = await getSession();
  if (!session) {
    redirect("/login?next=/admin/coverage");
  }
  if (session.demo) {
    redirect("/login?next=/admin/coverage");
  }
  if (!isAdminEmail(session.email)) {
    return (
      <main className="mx-auto max-w-5xl px-5 py-12">
        <p className="text-xs font-bold uppercase tracking-wide text-slate">
          Internal · 403
        </p>
        <h1 className="mt-1 text-2xl font-bold text-ink">Admin · Coverage</h1>
        <p className="mt-3 text-sm text-slate">
          Your account ({session.email}) is not on the admin allow-list.
        </p>
        <Link
          href="/app/home"
          className="mt-6 inline-block text-sm font-semibold text-purple"
        >
          ← Back to app
        </Link>
      </main>
    );
  }

  const status = await getCitySyncStatus();
  const byCity = new Map<string, Project[]>();

  if (isDatabaseConfigured()) {
    const { getPrisma } = await import("@/lib/db/prisma");
    const { commercialWhere } = await import("@/lib/data/commercial-where");
    const rows = await getPrisma().project.findMany({
      where: commercialWhere(),
      take: 5000,
      orderBy: { updatedAt: "desc" },
    });
    const capped = new Map<string, number>();
    for (const r of rows) {
      const n = capped.get(r.city) ?? 0;
      if (n >= 250) continue;
      capped.set(r.city, n + 1);
      const list = byCity.get(r.city) ?? [];
      list.push({
        id: r.id,
        city: r.city as Project["city"],
        bin: r.bin,
        jobNumber: r.jobNumber,
        address: r.address,
        borough: r.borough,
        zip: r.zip,
        latitude: r.latitude,
        longitude: r.longitude,
        jobType: r.jobType,
        buildingType: r.buildingType,
        occupancy: r.occupancy,
        description: r.description,
        estimatedJobCost: r.estimatedJobCost,
        phase: r.phase as Project["phase"],
        phaseConfidence: r.phaseConfidence,
        score: r.score,
        scoreConfidence: r.scoreConfidence as Project["scoreConfidence"],
        scoreReasons: r.scoreReasons,
        tradeScores: r.tradeScores as Project["tradeScores"],
        estValueLow: r.estValueLow,
        estValueHigh: r.estValueHigh,
        buyingWindowEstimate: r.buyingWindowEstimate,
        gcName: r.gcName,
        architectName: r.architectName,
        architectFirm: r.architectFirm,
        architectPhone: r.architectPhone,
        architectEmail: r.architectEmail,
        architectWebsite: r.architectWebsite,
        architectLicense: r.architectLicense,
        engineerName: r.engineerName,
        engineerFirm: r.engineerFirm,
        engineerPhone: r.engineerPhone,
        engineerEmail: r.engineerEmail,
        engineerWebsite: r.engineerWebsite,
        engineerLicense: r.engineerLicense,
        ownerName: r.ownerName,
        filerName: r.filerName,
        filerFirm: r.filerFirm,
        hasSignPermit: r.hasSignPermit,
        lastActivityAt: r.lastActivityAt.toISOString(),
        filingDate: r.filingDate ? r.filingDate.toISOString() : null,
        sourceDataset: r.sourceDataset,
        updatedAt: r.updatedAt.toISOString(),
      });
      byCity.set(r.city, list);
    }
  } else {
    for (const p of await listProjects()) {
      const list = byCity.get(p.city) ?? [];
      list.push(p);
      byCity.set(p.city, list);
    }
  }

  const { resolvePickerCities, DYNAMIC_SERVED_CITIES } = await import(
    "@/lib/cities/live-served"
  );
  const picker = await resolvePickerCities();
  const rows = picker
    .filter(
      (c) =>
        c.served ||
        (c.cityCode && DYNAMIC_SERVED_CITIES.has(c.cityCode)),
    )
    .map((c) => {
    const code = c.cityCode!;
    const projects = byCity.get(code) ?? [];
    // Prefer full DB count when available via sync status count / sample length
    const sync = status[code];
    const rowCount = sync?.count ?? projects.length;
    const fills = fillsFor(projects);
    const newest =
      sync?.newestPermitDate ??
      projects.reduce<string | null>((best, p) => {
        const at = p.filingDate || p.lastActivityAt || null;
        if (at && (!best || at > best)) return at;
        return best;
      }, null);
    const stale =
      newest != null &&
      Date.now() - new Date(newest).getTime() > 90 * 86400000;
    const lowFill = CORE.some((f) => fills[f] < 70 && rowCount > 0);
    return {
      id: c.id,
      label: c.label,
      rowCount,
      newest,
      fills,
      dropped: sync?.dropped ?? null,
      flag: lowFill || stale || Boolean(sync?.error),
      stale,
      lowFill,
      lastSyncAt: sync?.at ?? null,
      syncedOnce: Boolean(sync?.at),
      served: c.served,
      reason: c.comingSoonReason ?? sync?.error ?? sync?.reason ?? null,
      fetched: sync?.fetched ?? null,
      parcelKept: sync?.parcelKept ?? null,
      parcelDropped: sync?.parcelDropped ?? null,
      durationMs: sync?.durationMs ?? null,
      lastError: sync?.error ?? null,
    };
  });

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <p className="text-xs font-bold uppercase tracking-wide text-slate">
        Internal
      </p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">
        Coverage report
      </h1>
      <p className="mt-2 text-sm text-slate">
        Per-area rows, newest permit date, and core-field fill rates. Red flag
        when any core field is under 70% or the newest permit is older than 90
        days.
      </p>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line text-[11px] font-bold uppercase tracking-wide text-slate">
              <th className="py-2 pr-3">Area</th>
              <th className="py-2 pr-3">Served</th>
              <th className="py-2 pr-3">Rows</th>
              <th className="py-2 pr-3">Newest permit</th>
              {CORE.map((f) => (
                <th key={f} className="py-2 pr-3">
                  {f}
                </th>
              ))}
              <th className="py-2 pr-3">Last sync</th>
              <th className="py-2 pr-3">Drops</th>
              <th className="py-2">Flag</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className={
                  r.flag
                    ? "border-b border-line bg-red-50/60"
                    : "border-b border-line"
                }
              >
                <td className="py-2.5 pr-3 font-semibold text-ink">
                  {r.label}
                  {r.reason && !r.served ? (
                    <div className="mt-0.5 text-[11px] font-normal text-amber-800">
                      {r.reason}
                    </div>
                  ) : null}
                  {r.lastError ? (
                    <div className="mt-0.5 text-[11px] font-normal text-red-700">
                      {r.lastError}
                    </div>
                  ) : null}
                </td>
                <td className="py-2.5 pr-3 text-slate">
                  {r.served ? "yes" : "soon"}
                </td>
                <td className="py-2.5 pr-3 text-slate">
                  {r.rowCount.toLocaleString()}
                  {r.fetched != null ? (
                    <div className="text-[10px] text-slate">
                      fetched {r.fetched}
                      {r.parcelKept != null
                        ? ` · parcel ${r.parcelKept}/${(r.parcelKept ?? 0) + (r.parcelDropped ?? 0)}`
                        : ""}
                    </div>
                  ) : null}
                </td>
                <td className="py-2.5 pr-3 text-slate">
                  {r.newest ? r.newest.slice(0, 10) : "—"}
                </td>
                {CORE.map((f) => (
                  <td
                    key={f}
                    className={
                      r.fills[f] < 70 && r.rowCount > 0
                        ? "py-2.5 pr-3 font-semibold text-red-700"
                        : "py-2.5 pr-3 text-slate"
                    }
                  >
                    {r.rowCount ? `${r.fills[f]}%` : "—"}
                  </td>
                ))}
                <td className="py-2.5 pr-3 text-xs text-slate">
                  {r.lastSyncAt ? r.lastSyncAt.slice(0, 19) : "—"}
                  {r.durationMs != null ? (
                    <div className="text-[10px]">{r.durationMs}ms</div>
                  ) : null}
                </td>
                <td className="py-2.5 pr-3 text-xs text-slate">
                  {r.dropped
                    ? Object.entries(r.dropped)
                        .map(([k, v]) => `${k}:${v}`)
                        .join(" ") || "—"
                    : "—"}
                </td>
                <td className="py-2.5">
                  {r.flag ? (
                    <span className="font-bold text-red-700">!</span>
                  ) : (
                    <span className="text-slate">ok</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Link
        href="/app/home"
        className="mt-8 inline-block text-sm font-semibold text-purple"
      >
        ← Back to app
      </Link>
    </main>
  );
}
