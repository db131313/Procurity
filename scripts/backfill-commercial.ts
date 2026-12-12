/**
 * Backfill Project.isCommercial / useClass from classifyUse.
 *
 * Usage:
 *   DATABASE_URL=... npx tsx scripts/backfill-commercial.ts --dry-run
 *   DATABASE_URL=... npx tsx scripts/backfill-commercial.ts
 *
 * After migrate deploy, run this against production before relying on map pins
 * (new column defaults to false until backfilled).
 *
 * Never deletes rows referenced by PipelineItem or Job — marks them hidden
 * (isCommercial=false) instead.
 */
import { PrismaClient } from "@prisma/client";
import { classifyUse } from "../src/lib/data/commercial-use";

const DRY = process.argv.includes("--dry-run");
const BATCH = 200;

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL required");
    process.exit(1);
  }
  const prisma = new PrismaClient();
  const totals = {
    scanned: 0,
    commercial: 0,
    hidden: 0,
    deleted: 0,
    protected: 0,
  };
  const byCity: Record<
    string,
    { total: number; commercial: number; deleted: number; hidden: number; reasons: Record<string, number> }
  > = {};
  const byClass: Record<string, number> = {};

  const referenced = new Set<string>();
  const [pipe, jobs] = await Promise.all([
    prisma.pipelineItem.findMany({ select: { projectId: true } }),
    prisma.job.findMany({ select: { projectId: true } }),
  ]);
  for (const r of pipe) referenced.add(r.projectId);
  for (const r of jobs) {
    if (r.projectId) referenced.add(r.projectId);
  }
  console.log(
    `backfill-commercial dryRun=${DRY} pipeline/job protected ids=${referenced.size}`,
  );

  let cursor: string | undefined;
  for (;;) {
    const rows = await prisma.project.findMany({
      take: BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: "asc" },
      select: {
        id: true,
        city: true,
        address: true,
        occupancy: true,
        buildingType: true,
        jobType: true,
        description: true,
        scoreReasons: true,
      },
    });
    if (!rows.length) break;
    cursor = rows[rows.length - 1]!.id;

    const updates: { id: string; isCommercial: boolean; useClass: string }[] =
      [];
    const toDelete: string[] = [];

    for (const row of rows) {
      totals.scanned += 1;
      const city = row.city;
      if (!byCity[city]) {
        byCity[city] = {
          total: 0,
          commercial: 0,
          deleted: 0,
          hidden: 0,
          reasons: {},
        };
      }
      byCity[city]!.total += 1;

      const c = classifyUse({
        occupancy: row.occupancy,
        buildingType: row.buildingType,
        jobType: row.jobType,
        permitType: row.jobType,
        description: [row.description, ...(row.scoreReasons ?? [])]
          .filter(Boolean)
          .join(" "),
        useGroup: row.occupancy,
      });
      byClass[c.use] = (byClass[c.use] ?? 0) + 1;
      byCity[city]!.reasons[c.reason] =
        (byCity[city]!.reasons[c.reason] ?? 0) + 1;

      if (c.keep) {
        totals.commercial += 1;
        byCity[city]!.commercial += 1;
        updates.push({
          id: row.id,
          isCommercial: true,
          useClass: c.use,
        });
      } else if (referenced.has(row.id)) {
        totals.protected += 1;
        totals.hidden += 1;
        byCity[city]!.hidden += 1;
        updates.push({
          id: row.id,
          isCommercial: false,
          useClass: c.use,
        });
      } else {
        totals.deleted += 1;
        byCity[city]!.deleted += 1;
        toDelete.push(row.id);
        updates.push({
          id: row.id,
          isCommercial: false,
          useClass: c.use,
        });
      }
    }

    if (!DRY) {
      for (const u of updates) {
        await prisma.project.update({
          where: { id: u.id },
          data: { isCommercial: u.isCommercial, useClass: u.useClass },
        });
      }
      if (toDelete.length) {
        await prisma.project.deleteMany({ where: { id: { in: toDelete } } });
      }
    }
    process.stdout.write(
      `\r scanned=${totals.scanned} commercial=${totals.commercial} delete=${totals.deleted} hidden=${totals.hidden}`,
    );
  }

  console.log("\n--- by city ---");
  for (const [city, s] of Object.entries(byCity).sort()) {
    console.log(
      `${city}\ttotal=${s.total}\tcommercial=${s.commercial}\tdeleted=${s.deleted}\thidden=${s.hidden}`,
    );
  }
  console.log("--- by class ---", byClass);
  console.log("--- totals ---", totals);

  if (!DRY) {
    const commercialCount = await prisma.project.count({
      where: { isCommercial: true },
    });
    await prisma.syncMeta.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        lastSyncAt: new Date(),
        projectCount: commercialCount,
      },
      update: { projectCount: commercialCount },
    });
    console.log("syncMeta.projectCount →", commercialCount);
  }

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
