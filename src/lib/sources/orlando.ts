import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchSocrataRows } from "@/lib/cities/fetch";
import { mapOrlandoRow } from "@/lib/cities/east-mappers";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";
import { geocodeAddress, flushGeocodeCache } from "@/lib/geo/census-geocode";
import type { SocrataRow } from "./socrata-generic";

const execFileAsync = promisify(execFile);

/**
 * Orlando FL — Permit Applications (Socrata ryhf-m453).
 * Always filter Building Permit + Commercial + issue date (dataset is huge).
 * Akamai occasionally 403s undici fetch; curl fallback used when that happens.
 */
const URL = "https://data.cityoforlando.net/resource/ryhf-m453.json";

async function fetchOrlandoRows(
  since: string,
  limit: number,
): Promise<SocrataRow[]> {
  try {
    const rows = await fetchSocrataRows(
      URL,
      {
        $where: `application_type='Building Permit' AND plan_review_type='Commercial' AND issue_permit_date >= '${since}'`,
        $order: "issue_permit_date DESC",
      },
      { limit, throwOnError: true },
    );
    if (rows.length) return rows;
  } catch (err) {
    console.warn("[orlando] fetch failed, trying curl fallback", err);
  }
  const where = encodeURIComponent(
    `application_type='Building Permit' AND plan_review_type='Commercial' AND issue_permit_date >= '${since}'`,
  );
  const order = encodeURIComponent("issue_permit_date DESC");
  const curlUrl = `${URL}?$limit=${limit}&$where=${where}&$order=${order}`;
  const { stdout } = await execFileAsync(
    "curl",
    [
      "-sS",
      "-A",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "--max-time",
      "60",
      curlUrl,
    ],
    { maxBuffer: 20 * 1024 * 1024 },
  );
  const parsed = JSON.parse(stdout) as SocrataRow[] | { message?: string };
  if (!Array.isArray(parsed)) {
    throw new Error(`[orlando] curl fallback non-array: ${JSON.stringify(parsed).slice(0, 200)}`);
  }
  return parsed;
}

export class OrlandoSource implements DataSource {
  meta = {
    id: "orlando" as const,
    name: "Orlando",
    county: "Orange County",
    state: "FL",
    status: "live" as const,
    description:
      "City of Orlando permitting applications (Building Permit / Commercial plan review).",
  };

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 365;
    const since = new Date(Date.now() - days * 86400000)
      .toISOString()
      .slice(0, 10);
    const rows = await fetchOrlandoRows(since, 1200);
    if (!rows.length) {
      throw new Error("Orlando returned 0 commercial building permits in window");
    }

    const permits = [];
    for (const row of rows) {
      let mapped = mapOrlandoRow(row);
      if (!mapped) {
        const address = String(row.permit_address || "");
        if (!address) continue;
        const hit = await geocodeAddress({
          street: address,
          city: "Orlando",
          state: "FL",
        });
        if (!hit) continue;
        mapped = mapOrlandoRow({
          ...row,
          location: { coordinates: [hit.lng, hit.lat], type: "Point" },
        });
      }
      if (mapped) permits.push(mapped);
    }
    await flushGeocodeCache();
    if (!permits.length) {
      throw new Error("Orlando: no geocoded commercial building permits");
    }
    const { projects } = buildScoredProjects("orlando", permits);
    await replaceProjects(projects, [], { cities: ["orlando"] });
    return projects;
  }
}

export const orlandoSource = new OrlandoSource();
