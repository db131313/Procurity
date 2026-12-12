# Commercial audit

## Part 1 — live signal score histograms (API sample, Dec 2026)

Scored with `scoreSignalProject` against live open-data pulls (NY SLA last ~24 months capped at 400 rows; CT ACTIVE Stamford). Parcel filter not applied in this offline sample for Suffolk/Westchester — production still requires commercial parcels.

| Area | Kept | 90+ | 80-89 | 70-79 | 60-69 | 50-59 | &lt;50 | Stale drop |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Nassau (licence-class gate) | 397 | 23 | 102 | 139 | 133 | 0 | 0 | 0 |
| Suffolk | 400 | 16 | 91 | 182 | 111 | 0 | 0 | 0 |
| Westchester | 400 | 14 | 66 | 121 | 152 | 47 | 0 | 0 |
| Stamford CT | 213 | 0 | 40 | 17 | 66 | 90 | 0 | 174 |

> Live DB commercial audit was not run in this environment (no `DATABASE_URL`). Re-run after migrate against production:

```bash
DATABASE_URL=... npx prisma migrate deploy
DATABASE_URL=... npx tsx scripts/audit-commercial.ts --write
DATABASE_URL=... npx tsx scripts/backfill-commercial.ts --dry-run
DATABASE_URL=... npx tsx scripts/backfill-commercial.ts
```

## What changed

- `Project.isCommercial` (default `false`) and `Project.useClass` persist the gate at ingest in `replaceProjects` (single place — adapters cannot bypass).
- Every product `findMany` / `count` / `groupBy` on `project` uses `commercialWhere()`.
- `classifyUse`: residential keywords beat generic commercial words when both appear (unless text explicitly says `mixed-use`). `INCLUDE_MULTIFAMILY` stays `false`.
- Fixture CI covers NYC, NJ, Chicago, LA, SF, Seattle, Boston, Philly, Austin, Fort Worth, Miami-Dade, New Orleans, Portland, Vancouver.

## Prior snapshot (2026-12-07 ingest classify)

| city | fetched | kept | residential | unknown | kept % |
|---|---:|---:|---:|---:|---:|
| nyc | 200 | 127 | 65 | 8 | 63.5% |
| chicago | 3 | 2 | 1 | 0 | 66.7% |
| austin | 200 | 27 | 173 | 0 | 13.5% |
| seattle | 200 | 59 | 141 | 0 | 29.5% |
| los_angeles | 2 | 1 | 1 | 0 | 50% |
| san_francisco | 200 | 92 | 107 | 1 | 46% |
| miami_dade | 200 | 83 | 117 | 0 | 41.5% |
| bergen | 3 | 1 | 1 | 1 | 33.3% |
| nassau | 199 | 199 | 0 | 0 | 100% |
| suffolk | 197 | 197 | 0 | 0 | 100% |
| westchester | 198 | 198 | 0 | 0 | 100% |
| fairfield_ct | 200 | 200 | 0 | 0 | 100% |

## Post-merge ops

1. Deploy migration `20261212080000_project_commercial_flags`.
2. Dry-run then apply `scripts/backfill-commercial.ts` (protects PipelineItem/Job refs by hiding instead of delete).
3. Spot-check 10 kept rows per city on the signed-in map.
4. Re-sync Nassau / Suffolk / Westchester / Fairfield CT to pick up signal scores + histograms in sync logs.
