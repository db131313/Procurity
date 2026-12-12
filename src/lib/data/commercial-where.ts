/**
 * Shared Prisma filter: every product read of Project must include this.
 * Unknown / non-commercial rows stay in DB only when pipeline/job-referenced
 * (hidden); they must never appear on map, teaser, dashboard, or coverage.
 */

export function commercialWhere(): { isCommercial: true } {
  return { isCommercial: true };
}

/** Merge commercial gate into an existing where clause. */
export function withCommercialWhere<T extends Record<string, unknown>>(
  where?: T,
): T & { isCommercial: true } {
  return { ...(where ?? ({} as T)), isCommercial: true };
}
