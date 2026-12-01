"use client";

import Link from "next/link";
import type { BestLocation } from "@/lib/dashboard/home-stats";
import { StreetThumb } from "./StreetThumb";
import styles from "./dashboard.module.css";

type Props = {
  best: BestLocation[];
  total: number;
};

function metaLine(row: BestLocation): string {
  return [row.type, row.stage, row.estValue].filter(Boolean).join(" · ");
}

export function BestLocations({ best, total }: Props) {
  return (
    <section className={styles.bestWrap}>
      <div className={styles.bestHeader}>
        <h2 className={styles.bestTitle}>Best locations to visit today</h2>
        <Link href="/app/map" className={styles.seeAll}>
          See all {total.toLocaleString()}
        </Link>
      </div>

      {best.length === 0 ? (
        <div className={styles.emptyBest}>
          <p>No projects in your areas yet</p>
          <Link href="/app/map" className={styles.mapBtn}>
            Choose areas
          </Link>
        </div>
      ) : (
        best.map((row) => (
          <div key={row.id} className={styles.row}>
            <StreetThumb
              lat={row.lat}
              lng={row.lng}
              projectId={row.id}
              address={row.address}
            />
            <div style={{ minWidth: 0 }}>
              <p className={styles.rowTitle}>{row.address}</p>
              {metaLine(row) ? (
                <p className={styles.rowMeta}>{metaLine(row)}</p>
              ) : null}
            </div>
            <Link
              href={`/app/map?pin=${encodeURIComponent(row.id)}`}
              className={`${styles.mapBtn} ${styles.rowAction}`}
            >
              View on map
            </Link>
          </div>
        ))
      )}
    </section>
  );
}
