/**
 * Commercial-use audit helpers for sync:cities --commercial-audit.
 */

import { classifyUse, type ClassifyUseInput } from "./commercial-use";
import type { RawCityPermit } from "@/lib/cities/score-permits";

export type AuditRow = {
  city: string;
  fetched: number;
  kept: number;
  residential: number;
  unknown: number;
  keptPct: number;
  keptSamples: { address: string; useText: string; reason: string }[];
  topResidential: { reason: string; count: number }[];
  topUnknown: { reason: string; count: number }[];
};

function topN(map: Map<string, number>, n: number) {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([reason, count]) => ({ reason, count }));
}

export function auditPermits(
  city: string,
  permits: RawCityPermit[],
): AuditRow {
  let kept = 0;
  let residential = 0;
  let unknown = 0;
  const resReasons = new Map<string, number>();
  const unkReasons = new Map<string, number>();
  const keptSamples: AuditRow["keptSamples"] = [];

  for (const p of permits) {
    const input: ClassifyUseInput = {
      occupancy: p.occupancy,
      buildingType: p.buildingType,
      permitType: p.permitType,
      workType: p.workType,
      description: p.description,
      useGroup: p.occupancy,
      cost: p.estimatedJobCost ?? null,
    };
    const r = classifyUse(input);
    const useText = [
      p.occupancy,
      p.buildingType,
      p.permitType,
      p.description,
    ]
      .filter(Boolean)
      .join(" · ")
      .slice(0, 120);

    if (r.keep) {
      kept += 1;
      if (keptSamples.length < 5) {
        keptSamples.push({
          address: p.address,
          useText,
          reason: r.reason,
        });
      }
    } else if (r.use === "residential") {
      residential += 1;
      resReasons.set(r.reason, (resReasons.get(r.reason) ?? 0) + 1);
      // also bucket by short description snippet
      const descKey = (p.description || p.permitType || "n/a").slice(0, 60);
      resReasons.set(`desc:${descKey}`, (resReasons.get(`desc:${descKey}`) ?? 0) + 1);
    } else {
      unknown += 1;
      unkReasons.set(r.reason, (unkReasons.get(r.reason) ?? 0) + 1);
      const descKey = (p.description || p.permitType || "n/a").slice(0, 60);
      unkReasons.set(`desc:${descKey}`, (unkReasons.get(`desc:${descKey}`) ?? 0) + 1);
    }
  }

  const fetched = permits.length;
  return {
    city,
    fetched,
    kept,
    residential,
    unknown,
    keptPct: fetched ? Math.round((kept / fetched) * 1000) / 10 : 0,
    keptSamples,
    topResidential: topN(resReasons, 10),
    topUnknown: topN(unkReasons, 10),
  };
}

export function formatAuditTable(rows: AuditRow[]): string {
  const lines = [
    "| city | fetched | kept | residential | unknown | kept % |",
    "|---|---:|---:|---:|---:|---:|",
    ...rows.map(
      (r) =>
        `| ${r.city} | ${r.fetched} | ${r.kept} | ${r.residential} | ${r.unknown} | ${r.keptPct}% |`,
    ),
  ];
  return lines.join("\n");
}

export function formatAuditMarkdown(rows: AuditRow[]): string {
  const parts = [
    `# Commercial-use audit`,
    ``,
    `Generated ${new Date().toISOString()}`,
    ``,
    formatAuditTable(rows),
    ``,
  ];
  for (const r of rows) {
    parts.push(`## ${r.city}`);
    parts.push(``);
    parts.push(`Kept samples:`);
    for (const s of r.keptSamples) {
      parts.push(`- ${s.address} — ${s.useText} (${s.reason})`);
    }
    if (!r.keptSamples.length) parts.push(`- _(none)_`);
    parts.push(``);
    parts.push(`Top residential reasons/descriptions:`);
    for (const t of r.topResidential) {
      parts.push(`- ${t.count}× ${t.reason}`);
    }
    parts.push(``);
    parts.push(`Top unknown reasons/descriptions:`);
    for (const t of r.topUnknown) {
      parts.push(`- ${t.count}× ${t.reason}`);
    }
    parts.push(``);
    if (r.keptPct < 20 || r.kept < 25) {
      parts.push(
        `> **Flag:** kept ${r.kept} (${r.keptPct}%) — check field mapping / server-side filter.`,
      );
      parts.push(``);
    }
  }
  return parts.join("\n");
}
