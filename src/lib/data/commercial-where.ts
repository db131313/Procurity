/**
 * Shared Prisma filter: every product read of Project must include this.
 * Unknown / non-commercial / trade-only rows stay out of map, teaser,
 * dashboard, and coverage.
 */

export function commercialWhere(): {
  isCommercial: true;
  isRelevant: true;
} {
  return { isCommercial: true, isRelevant: true };
}

/** Merge commercial + relevance gates into an existing where clause. */
export function withCommercialWhere<T extends Record<string, unknown>>(
  where?: T,
): T & { isCommercial: true; isRelevant: true } {
  return {
    ...(where ?? ({} as T)),
    isCommercial: true,
    isRelevant: true,
  };
}
