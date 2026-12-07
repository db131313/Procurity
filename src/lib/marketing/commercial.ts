import { classifyUse } from "@/lib/data/commercial-use";

/**
 * Public-facing commercial filter — thin wrapper over classifyUse.
 * Unknown / blank use does NOT pass (map shows commercial work only).
 */
export function isCommercialProject(
  occupancy?: string | null,
  buildingType?: string | null,
  jobType?: string | null,
): boolean {
  return classifyUse({
    occupancy,
    buildingType,
    jobType,
    permitType: jobType,
  }).keep;
}
