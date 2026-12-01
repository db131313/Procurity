"use client";

import Link from "next/link";
import type {
  BestLocation,
  NeighborhoodStat,
  PipelineStat,
  StageStat,
} from "@/lib/dashboard/home-stats";
import { MiniModules } from "./MiniModules";
import { BestLocations } from "./BestLocations";
import styles from "./dashboard.module.css";

export type DashboardHomeProps = {
  areaLabel: string;
  syncLabel: string | null;
  neighborhoods: NeighborhoodStat[];
  stages: StageStat[];
  pipeline: PipelineStat;
  best: BestLocation[];
  total: number;
};

export function DashboardHome({
  areaLabel,
  syncLabel,
  neighborhoods,
  stages,
  pipeline,
  best,
  total,
}: DashboardHomeProps) {
  return (
    <main className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Today&apos;s opportunities</h1>
          <p className={styles.sub}>
            {areaLabel}
            {syncLabel ? ` · synced ${syncLabel}` : ""}
          </p>
        </div>
        <Link href="/app/map" className={styles.cta}>
          <span className={styles.ctaGlow} aria-hidden />
          <span className={styles.ctaLabel}>Find my opportunities</span>
        </Link>
      </div>

      <MiniModules
        neighborhoods={neighborhoods}
        stages={stages}
        pipeline={pipeline}
      />

      <BestLocations best={best} total={total} />

      <div className={styles.footerLinks}>
        <Link href="/app/plan-my-day">Plan my day</Link>
        <Link href="/app/map?route=1">Plan today&apos;s route</Link>
      </div>
    </main>
  );
}
