"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import type {
  NeighborhoodStat,
  PipelineStat,
  StageStat,
} from "@/lib/dashboard/home-stats";
import styles from "./dashboard.module.css";

type Props = {
  neighborhoods: NeighborhoodStat[];
  stages: StageStat[];
  pipeline: PipelineStat;
};

function Tip({
  show,
  text,
  id,
}: {
  show: boolean;
  text: string;
  id: string;
}) {
  if (!show) return null;
  return (
    <span className={styles.tooltip} role="tooltip" id={id}>
      {text}
    </span>
  );
}

function TipControl({
  className,
  style,
  tipId,
  tipText,
  ariaLabel,
  children,
}: {
  className: string;
  style?: React.CSSProperties;
  tipId: string;
  tipText: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      className={className}
      style={style}
      aria-label={ariaLabel}
      aria-describedby={open ? tipId : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      <Tip show={open} text={tipText} id={tipId} />
    </button>
  );
}

const STAGE_OPACITY = [1, 0.7, 0.42, 0.22];

export function MiniModules({ neighborhoods, stages, pipeline }: Props) {
  const uid = useId();
  const maxNeighborhood = Math.max(1, ...neighborhoods.map((n) => n.count));
  const stageTotal = stages.reduce((s, x) => s + x.count, 0);
  const pipeEntries = [
    { key: "new", label: "New", count: pipeline.new },
    { key: "contacted", label: "Contacted", count: pipeline.contacted },
    { key: "quoted", label: "Quoted", count: pipeline.quoted },
  ] as const;
  const pipeMax = Math.max(1, ...pipeEntries.map((p) => p.count));
  const pipeEmpty = pipeEntries.every((p) => p.count === 0);

  return (
    <div className={styles.modules}>
      <section>
        <h2 className={styles.moduleTitle}>Best Neighborhoods</h2>
        <div
          role="img"
          aria-label={
            neighborhoods.length
              ? `Best neighborhoods: ${neighborhoods
                  .map((n) => `${n.name} ${n.count}`)
                  .join(", ")}`
              : "No hot neighborhoods yet"
          }
        >
          {neighborhoods.length === 0 ? (
            <p className={styles.pipelineEmpty}>No 80+ projects yet</p>
          ) : (
            neighborhoods.map((n, i) => (
              <TipControl
                key={n.name}
                className={styles.barRow}
                tipId={`${uid}-n-${i}`}
                tipText={`${n.count} projects`}
              >
                <span className={styles.barLabel}>{n.name}</span>
                <span className={styles.barCount}>{n.count}</span>
                <span className={styles.barTrack}>
                  <span
                    className={`${styles.barFill} ${i === 0 ? styles.barFillHot : ""}`}
                    style={{
                      width: `${Math.max(8, (n.count / maxNeighborhood) * 100)}%`,
                    }}
                  />
                </span>
              </TipControl>
            ))
          )}
        </div>
      </section>

      <section>
        <h2 className={styles.moduleTitle}>By Stage</h2>
        {stageTotal === 0 ? (
          <p className={styles.pipelineEmpty}>No 80+ projects yet</p>
        ) : (
          <>
            <div
              className={styles.segmented}
              role="img"
              aria-label={`By stage: ${stages
                .map((s) => `${s.label} ${s.count}`)
                .join(", ")}`}
            >
              {stages.map((s, i) => {
                const share =
                  stageTotal > 0 ? s.count / stageTotal : 0.25;
                return (
                  <TipControl
                    key={s.key}
                    className={styles.segment}
                    style={{
                      flexGrow: Math.max(share, 0.12),
                      flexBasis: 0,
                    }}
                    tipId={`${uid}-s-${i}`}
                    tipText={`${s.label}: ${s.count}`}
                  >
                    <span
                      className={styles.segmentFill}
                      style={{ opacity: STAGE_OPACITY[i] ?? 0.22 }}
                    />
                    <span className={styles.segmentLabel}>{s.count}</span>
                  </TipControl>
                );
              })}
            </div>
            <div className={styles.legend}>
              {stages.map((s, i) => (
                <span key={s.key} className={styles.legendItem}>
                  <span
                    className={styles.swatch}
                    style={{ opacity: STAGE_OPACITY[i] ?? 0.22 }}
                  />
                  {s.label}
                </span>
              ))}
            </div>
          </>
        )}
      </section>

      <section>
        <h2 className={styles.moduleTitle}>My Pipeline</h2>
        {pipeEmpty ? (
          <p className={styles.pipelineEmpty}>
            <Link href="/app/map">Add a project to start your pipeline</Link>
          </p>
        ) : (
          <div
            role="img"
            aria-label={`Pipeline: ${pipeEntries
              .map((p) => `${p.label} ${p.count}`)
              .join(", ")}`}
          >
            {pipeEntries.map((p, i) => (
              <TipControl
                key={p.key}
                className={styles.meterRow}
                tipId={`${uid}-p-${i}`}
                tipText={`${p.count}`}
              >
                <span className={styles.meterLabel}>{p.label}</span>
                <span className={styles.meterTrack}>
                  <span
                    className={styles.meterFill}
                    style={{
                      width: `${Math.max(4, (p.count / pipeMax) * 100)}%`,
                    }}
                  />
                </span>
                <span className={styles.meterCount}>{p.count}</span>
              </TipControl>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
