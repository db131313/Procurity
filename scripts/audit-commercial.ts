/**
 * Per-city commercial audit: totals + top permitType/occupancy strings kept.
 * Writes docs/commercial-audit.md when --write is passed.
 *
 *   DATABASE_URL=... npx tsx scripts/audit-commercial.ts --write
 */
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { classifyUse } from "../src/lib/data/commercial-use";

const WRITE = process.argv.includes("--write");

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL required — writing placeholder audit from classifier fixtures only");
    const placeholder = `# Commercial audit

> Live DB audit was not run (no DATABASE_URL). Re-run after migrate:

\`\`\`bash
DATABASE_URL=... npx tsx scripts/audit-commercial.ts --write
DATABASE_URL=... npx tsx scripts/backfill-commercial.ts --dry-run
DATABASE_URL=... npx tsx scripts/backfill-commercial.ts
\`\`\`

## Classifier tighten

Residential keywords now beat generic commercial words when both appear
(unless the text explicitly says \`mixed-use\`). \`INCLUDE_MULTIFAMILY\` remains false.

## Post-merge ops

1. \`prisma migrate deploy\`
2. \`npx tsx scripts/backfill-commercial.ts --dry-run\` then without dry-run
3. Spot-check 10 kept rows per city on the map
`;
    if (WRITE) {
      fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
      fs.writeFileSync(
        path.join(process.cwd(), "docs/commercial-audit.md"),
        placeholder,
      );
      console.log("wrote docs/commercial-audit.md (placeholder)");
    } else {
      console.log(placeholder);
    }
    return;
  }

  const prisma = new PrismaClient();
  const groups = await prisma.project.groupBy({
    by: ["city"],
    _count: { _all: true },
  });

  const lines: string[] = [
    `# Commercial audit`,
    ``,
    `Generated: ${new Date().toISOString()}`,
    ``,
    `## Per-city totals (pre-backfill classify)`,
    ``,
    `| City | Total | Keep | Drop | Top kept occupancy/permitType |`,
    `| --- | ---: | ---: | ---: | --- |`,
  ];

  const spotChecks: string[] = [`## Spot-check (up to 10 kept per city)`, ``];

  for (const g of groups.sort((a, b) => a.city.localeCompare(b.city))) {
    const rows = await prisma.project.findMany({
      where: { city: g.city },
      take: 5000,
      select: {
        id: true,
        address: true,
        occupancy: true,
        buildingType: true,
        jobType: true,
        description: true,
        scoreReasons: true,
      },
    });
    let keep = 0;
    let drop = 0;
    const keyCounts = new Map<string, number>();
    const keptSamples: { address: string; description: string | null }[] = [];
    for (const row of rows) {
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
      if (c.keep) {
        keep += 1;
        const key = `${row.occupancy || "—"} / ${row.jobType || "—"}`;
        keyCounts.set(key, (keyCounts.get(key) ?? 0) + 1);
        if (keptSamples.length < 10) {
          keptSamples.push({
            address: row.address,
            description: row.description,
          });
        }
      } else {
        drop += 1;
      }
    }
    const top = [...keyCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([k, n]) => `${k} (${n})`)
      .join("; ");
    lines.push(
      `| ${g.city} | ${g._count._all} | ${keep} | ${drop} | ${top.slice(0, 180)}${top.length > 180 ? "…" : ""} |`,
    );

    spotChecks.push(`### ${g.city}`);
    for (const s of keptSamples) {
      spotChecks.push(
        `- ${s.address} — ${(s.description || "").slice(0, 120)}`,
      );
    }
    spotChecks.push(``);
  }

  lines.push(``);
  lines.push(`## Ops`);
  lines.push(``);
  lines.push(`\`\`\`bash`);
  lines.push(`DATABASE_URL=... npx prisma migrate deploy`);
  lines.push(`DATABASE_URL=... npx tsx scripts/backfill-commercial.ts --dry-run`);
  lines.push(`DATABASE_URL=... npx tsx scripts/backfill-commercial.ts`);
  lines.push(`\`\`\``);
  lines.push(``);
  lines.push(...spotChecks);

  const md = lines.join("\n");
  console.log(md);
  if (WRITE) {
    fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
    fs.writeFileSync(
      path.join(process.cwd(), "docs/commercial-audit.md"),
      md,
    );
    console.log("wrote docs/commercial-audit.md");
  }
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
