"use client";

import { useEffect, useState, useTransition } from "react";
import { Lock, Navigation, X } from "lucide-react";
import { StreetViewHeader } from "@/components/app/StreetViewHeader";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { StatusChip } from "@/components/ui/StatusChip";
import { Skeleton } from "@/components/ui/Skeleton";
import { WorkingSpinner } from "@/components/ui/WorkingIndicator";
import { ThinkingBlob } from "@/components/ui/ThinkingBlob";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  formatMoneyRange,
  relativeTime,
  scoreBandLabel,
} from "@/lib/format";
import { formatSourceLine } from "@/lib/data/standard";
import { addProjectToPipeline } from "@/app/actions/pipeline";
import { startJobFromProject } from "@/app/actions/jobs";
import type { ProcurementLead } from "@/lib/projects/leads";
import { searchLink } from "@/lib/projects/leads";
import type { ProjectPhase, TradeScores } from "@/lib/db/types";
import { navigateToStopUrl } from "@/lib/route/maps-links";
import { saveMapRoute, type RouteResult } from "@/lib/route/types";
import {
  pinColorForScore,
  pinColorForScorePublic,
} from "@/lib/map/pin-filters";

type OverlayProject = {
  id: string;
  address: string;
  borough?: string | null;
  zip?: string | null;
  latitude: number;
  longitude: number;
  score: number;
  scoreConfidence?: "high" | "medium" | "low";
  estValueLow: number;
  estValueHigh: number;
  buyingWindowEstimate: string;
  phase: ProjectPhase;
  phaseLabel?: string;
  lastActivityAt?: string;
  tradeScores?: TradeScores;
  scoreReasons?: string[];
  gcName?: string | null;
  architectName?: string | null;
  hasSignPermit?: boolean;
  description?: string | null;
  city?: string | null;
  filingDate?: string | null;
  sourceDataset?: string | null;
  sourceName?: string | null;
  permitIssuedAt?: string | null;
  dataAsOf?: string | null;
};

type DetailPayload = {
  project: OverlayProject & {
    phaseLabel: string;
    lastActivityAt: string;
    tradeScores: TradeScores;
    scoreReasons: string[];
    gcName: string | null;
    architectName: string | null;
    hasSignPermit: boolean;
    description: string | null;
  };
  inPipeline: boolean;
  sourcing: { trade: string; score: number; reason: string }[];
  leads: ProcurementLead[];
  lastSyncAt: string | null;
};

type Props = {
  project: OverlayProject | null;
  open: boolean;
  onClose: () => void;
  /** Pin score already adjusted for trade filter mode */
  displayScore: number;
  /** Build a single-stop route on the same map (optional — map page). */
  onDirections?: (route: RouteResult) => void;
  /**
   * `app` (default) uses /api/projects/:id.
   * `public` uses /api/teaser/detail, locks contacts, and gates Start job.
   */
  mode?: "app" | "public";
  /** Fired when an anonymous visitor tries Start job / pipeline / contacts. */
  onRequirePlan?: (reason: "start_job" | "pipeline" | "contacts") => void;
  /** After a successful public detail load (for free-view counter). */
  onPublicViewed?: (info: {
    projectId: string;
    viewedCount: number;
    remaining: number;
  }) => void;
};

function scoreBand(score: number) {
  if (score >= 90) return "Hot · 90+";
  if (score >= 80) return "Strong · 80–89";
  if (score >= 70) return "Solid · 70–79";
  if (score >= 60) return "Warm · 60–69";
  return "Watch · <60";
}

export function ProjectDetailOverlay({
  project,
  open,
  onClose,
  displayScore,
  onDirections,
  mode = "app",
  onRequirePlan,
  onPublicViewed,
}: Props) {
  const isPublic = mode === "public";
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [jobPending, setJobPending] = useState(false);
  const [jobError, setJobError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [paywalled, setPaywalled] = useState(false);

  function buildSingleStopRoute(): RouteResult | null {
    if (!project) return null;
    const src = detail?.project ?? project;
    const lat = src.latitude;
    const lng = src.longitude;
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      (lat === 0 && lng === 0)
    ) {
      return null;
    }
    const navigateUrl = navigateToStopUrl({
      latitude: lat,
      longitude: lng,
      address: src.address,
    });
    return {
      ok: true,
      mode: "near",
      stopCount: 1,
      fullRouteUrl: navigateUrl,
      start: undefined,
      stops: [
        {
          id: src.id,
          visitOrder: 1,
          address: src.address,
          score: src.score,
          buyingWindowEstimate: src.buyingWindowEstimate,
          borough: src.borough ?? null,
          zip: src.zip ?? null,
          city: (src as { city?: string }).city || "",
          latitude: lat,
          longitude: lng,
          estValueLow: src.estValueLow,
          estValueHigh: src.estValueHigh,
          milesFromPrev: 0,
          navigateUrl,
        },
      ],
    };
  }

  function handleDirections() {
    const next = buildSingleStopRoute();
    if (!next) return;
    saveMapRoute(next);
    if (onDirections) {
      onDirections(next);
    } else {
      onClose();
      window.location.assign("/app/map?route=1");
    }
  }

  useEffect(() => {
    if (!open || !project?.id) {
      setDetail(null);
      setLoadError(null);
      setAdded(false);
      setJobError(null);
      setJobPending(false);
      setPaywalled(false);
      return;
    }
    const projectId = project.id;
    let cancelled = false;
    setDetail(null);
    setLoadError(null);
    setAdded(false);
    setJobError(null);
    setJobPending(false);
    setPaywalled(false);

    const url = isPublic
      ? `/api/teaser/detail?id=${encodeURIComponent(projectId)}`
      : `/api/projects/${encodeURIComponent(projectId)}`;

    void fetch(url, { credentials: "same-origin", cache: "no-store" })
      .then(async (res) => {
        if (res.status === 402) {
          if (!cancelled) {
            setPaywalled(true);
            onRequirePlan?.("contacts");
          }
          throw new Error("free_limit");
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(body?.error || `Failed (${res.status})`);
        }
        return (await res.json()) as DetailPayload & {
          ok?: boolean;
          viewedCount?: number;
          remaining?: number;
          project?: DetailPayload["project"];
          detail?: DetailPayload["project"];
        };
      })
      .then((data) => {
        if (cancelled) return;
        // Normalize teaser payload into DetailPayload
        const projectRow = data.project || data.detail;
        if (projectRow && !data.project) {
          data.project = projectRow as DetailPayload["project"];
        }
        if (!data.sourcing) data.sourcing = [];
        if (!data.leads) data.leads = [];
        setDetail(data);
        if (isPublic && typeof data.viewedCount === "number") {
          onPublicViewed?.({
            projectId,
            viewedCount: data.viewedCount,
            remaining: data.remaining ?? 0,
          });
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "Load failed";
        if (msg !== "free_limit") setLoadError(msg);
      });
    return () => {
      cancelled = true;
    };
  }, [open, project?.id, isPublic, onPublicViewed, onRequirePlan]);

  const p = detail?.project;
  const inPipeline = Boolean(detail?.inPipeline || added);
  // Prefer live `project` coords unless detail matches this project (avoids stale
  // previous-project coords while a new detail fetch is in flight).
  const detailMatches = Boolean(detail?.project?.id === project?.id);
  const streetLat = detailMatches
    ? (p?.latitude ?? project?.latitude ?? 0)
    : (project?.latitude ?? 0);
  const streetLng = detailMatches
    ? (p?.longitude ?? project?.longitude ?? 0)
    : (project?.longitude ?? 0);
  const hasStreetCoords =
    Number.isFinite(streetLat) &&
    Number.isFinite(streetLng) &&
    !(streetLat === 0 && streetLng === 0);
  const streetEnabled = isPublic
    ? Boolean(detail?.project?.id === project?.id)
    : true;

  if (paywalled) {
    return null;
  }

  return (
    <BottomSheet
      open={open && Boolean(project)}
      onClose={onClose}
      variant="full"
      tone={isPublic ? "paper" : "default"}
    >
      {project && (
        <>
          {hasStreetCoords ? (
            <StreetViewHeader
              key={project.id}
              lat={streetLat}
              lng={streetLng}
              className="w-full"
              projectId={isPublic ? project.id : undefined}
              enabled={streetEnabled}
            />
          ) : (
            <div className="flex h-56 w-full flex-col items-center justify-center gap-3 bg-ink sm:h-72 md:h-80">
              <ThinkingBlob size="panel" label="Loading location" />
            </div>
          )}

          <div className="px-4 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-[#2563EB]">
                Project
              </p>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate hover:bg-offwhite focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2563EB]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex items-start gap-3">
              <ScoreRing
                score={displayScore}
                size={68}
                stroke={5}
                heat={isPublic}
              />
              <div className="min-w-0 flex-1">
                <p
                  className="text-[11px] font-bold uppercase tracking-wide"
                  style={{
                    color: isPublic
                      ? pinColorForScorePublic(displayScore)
                      : pinColorForScore(displayScore),
                  }}
                >
                  {scoreBand(displayScore)}
                  {p ? ` · ${scoreBandLabel(p.score)}` : ""}
                </p>
                <p className="mt-0.5 text-lg font-bold leading-snug text-ink">
                  {p?.address || project.address}
                </p>
                <p className="mt-1 text-sm text-slate">
                  {[
                    (p as { projectType?: string } | undefined)?.projectType,
                    p?.borough ?? project.borough,
                    p?.zip ?? project.zip,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="mt-1 text-sm font-semibold text-ink">
                  {formatMoneyRange(
                    p?.estValueLow ?? project.estValueLow,
                    p?.estValueHigh ?? project.estValueHigh,
                  )}
                  <span className="font-normal text-slate">
                    {" "}
                    ·{" "}
                    {p?.buyingWindowEstimate ||
                      project.buyingWindowEstimate ||
                      "Timing varies"}
                  </span>
                </p>
              </div>
            </div>

            {!isPublic && (
              <div className="mt-3">
                <DataFreshnessBadge
                  iso={detail?.lastSyncAt}
                  label="Project data"
                  variant="panel"
                />
              </div>
            )}

            {!detail && !loadError && (
              <div
                className="mt-6 flex flex-col items-center gap-3 py-6"
                aria-busy="true"
                aria-live="polite"
              >
                <ThinkingBlob size="panel" label="Loading project detail" />
              </div>
            )}
            {loadError && (
              <p className="mt-6 rounded-xl border border-dashed border-line bg-offwhite px-3 py-3 text-sm text-slate">
                Couldn’t load full detail ({loadError}). Map preview still
                available.
              </p>
            )}

            {p && (
              <>
                <div className="mt-4 text-sm text-slate">
                  <span className="font-semibold text-ink">{p.phaseLabel}</span>
                  {" · "}
                  {formatSourceLine({
                    sourceDataset: p.sourceDataset,
                    sourceName: p.sourceName,
                    permitIssuedAt: p.permitIssuedAt || p.filingDate,
                    filingDate: p.filingDate,
                  })}
                  {p.dataAsOf ? (
                    <span className="mt-1 block text-xs text-slate/80">
                      Data as of {p.dataAsOf.slice(0, 10)}
                    </span>
                  ) : null}
                  {!p.sourceDataset && p.lastActivityAt ? (
                    <span className="mt-1 block text-xs">
                      Last activity {relativeTime(p.lastActivityAt)}
                    </span>
                  ) : null}
                </div>

                <section className="mt-5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate">
                    Trade scores
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(
                      [
                        ["signage", p.tradeScores.signage, true],
                        ["lighting", p.tradeScores.lighting, false],
                        ["glass", p.tradeScores.glass, false],
                        ["security", p.tradeScores.security, false],
                        ["flooring", p.tradeScores.flooring, false],
                      ] as const
                    ).map(([label, value, primary]) => (
                      <span
                        key={label}
                        className={
                          primary
                            ? "rounded-full bg-purple px-3 py-1.5 text-xs font-bold capitalize text-white"
                            : "rounded-full bg-offwhite px-2.5 py-1 text-[11px] font-bold capitalize text-ink ring-1 ring-line"
                        }
                      >
                        {label} {value}
                      </span>
                    ))}
                  </div>
                </section>

                {isPublic ? (
                  <div className="mt-5 flex items-start gap-3 rounded-2xl border border-line bg-offwhite p-3">
                    <Lock
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]"
                      aria-hidden
                    />
                    <div>
                      <p className="text-sm font-bold text-ink">
                        Contact details unlock with a plan
                      </p>
                      <p className="mt-0.5 text-xs text-slate">
                        Owner, GC, architect, and phone stay private until you
                        subscribe.
                      </p>
                    </div>
                  </div>
                ) : (
                  <section className="mt-5 space-y-2">
                    <StatusChip status={p.gcName ? "confirmed" : "missing"}>
                      GC{p.gcName ? `: ${p.gcName}` : ""}
                    </StatusChip>
                    <StatusChip
                      status={p.architectName ? "confirmed" : "missing"}
                    >
                      Architect
                      {p.architectName ? `: ${p.architectName}` : ""}
                    </StatusChip>
                  </section>
                )}

                {!isPublic && (
                  <button
                    type="button"
                    disabled={inPipeline || pending}
                    onClick={() => {
                      startTransition(async () => {
                        try {
                          await addProjectToPipeline(project.id);
                          setAdded(true);
                        } catch {
                          // stay on overlay; user can retry / open full page
                        }
                      });
                    }}
                    className="pc-gradient-bg mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-bold text-white disabled:opacity-50"
                    aria-busy={pending || undefined}
                  >
                    {pending ? <WorkingSpinner /> : null}
                    {inPipeline
                      ? "Already in pipeline"
                      : pending
                        ? "Adding…"
                        : "Add to Pipeline"}
                  </button>
                )}

                <button
                  type="button"
                  disabled={pending || jobPending}
                  onClick={() => {
                    if (isPublic) {
                      onRequirePlan?.("start_job");
                      return;
                    }
                    setJobError(null);
                    setJobPending(true);
                    startTransition(async () => {
                      try {
                        const result = await startJobFromProject(project.id);
                        if (result && result.ok === false) {
                          if (result.error === "Unauthorized") {
                            window.location.href = "/login";
                            return;
                          }
                          setJobError(result.error);
                        }
                      } catch (e) {
                        const digest =
                          e &&
                          typeof e === "object" &&
                          "digest" in e &&
                          typeof (e as { digest?: unknown }).digest === "string"
                            ? (e as { digest: string }).digest
                            : "";
                        if (digest.startsWith("NEXT_REDIRECT")) return;
                        setJobError(
                          e instanceof Error ? e.message : "Unknown error",
                        );
                      } finally {
                        setJobPending(false);
                      }
                    });
                  }}
                  className={`${isPublic ? "bg-[#2563EB] hover:bg-[#1d4ed8]" : "pc-gradient-bg"} mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-bold text-[#FBF7F0] disabled:opacity-50`}
                  aria-busy={jobPending || undefined}
                >
                  {jobPending ? <WorkingSpinner /> : null}
                  {jobPending ? "Starting…" : "Start job"}
                </button>

                {jobError ? (
                  <div
                    className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950"
                    role="alert"
                  >
                    {jobError === "Jobs requires a paid plan" ? (
                      <p>
                        Jobs requires a paid plan.{" "}
                        <a
                          href="/app/billing"
                          className="font-bold underline"
                        >
                          Upgrade to start jobs
                        </a>
                      </p>
                    ) : (
                      <p>
                        Couldn&apos;t start the job, try again
                        {jobError ? (
                          <span className="mt-1 block text-xs opacity-80">
                            {jobError}
                          </span>
                        ) : null}
                      </p>
                    )}
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={handleDirections}
                  className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-line bg-white text-sm font-bold text-ink"
                >
                  <Navigation className="h-4 w-4" aria-hidden />
                  Directions
                </button>

                {detail.sourcing.length > 0 && (
                  <section className="mt-6">
                    <h3 className="text-sm font-bold text-ink">
                      {isPublic ? "Likely needs" : "Likely sourcing"}
                    </h3>
                    <ul className="mt-2 space-y-2">
                      {detail.sourcing.slice(0, 4).map((s) => (
                        <li
                          key={s.trade}
                          className="rounded-xl border border-line bg-offwhite/80 px-3 py-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-ink">
                              {s.trade}
                            </p>
                            <span className="text-[11px] font-bold text-purple">
                              {s.score}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate">{s.reason}</p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {!isPublic && (
                  <section className="mt-6">
                    <h3 className="text-sm font-bold text-ink">
                      Procurement Leads
                    </h3>
                    {detail.leads.length ? (
                      <ul className="mt-2 space-y-2">
                        {detail.leads.map((lead) => {
                          const display = lead.name || lead.firm;
                          return (
                            <li
                              key={lead.role}
                              className="rounded-xl border border-line px-3 py-2.5"
                            >
                              <p className="text-[10px] font-bold uppercase tracking-wide text-slate">
                                {lead.role}
                              </p>
                              <p className="mt-0.5 text-sm font-bold text-ink">
                                {display}
                              </p>
                              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-purple">
                                {lead.phone && (
                                  <a
                                    href={`tel:${lead.phone.replace(/\s+/g, "")}`}
                                    className="hover:underline"
                                  >
                                    {lead.phone}
                                  </a>
                                )}
                                {lead.email && (
                                  <a
                                    href={`mailto:${lead.email}`}
                                    className="hover:underline"
                                  >
                                    {lead.email}
                                  </a>
                                )}
                                {!lead.phone && !lead.email && (
                                  <a
                                    href={searchLink(lead.findQuery)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="hover:underline"
                                  >
                                    Find contact
                                  </a>
                                )}
                                {lead.extraLinks?.map((l) => (
                                  <a
                                    key={l.href}
                                    href={l.href}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="hover:underline"
                                  >
                                    {l.label}
                                  </a>
                                ))}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-slate">
                        No named owner, GC, architect, engineer, or filer yet.
                      </p>
                    )}
                  </section>
                )}

                {p.scoreReasons?.length > 0 && (
                  <section className="mt-6 mb-4">
                    <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate">
                      Why {p.score}?
                    </h3>
                    <ul className="mt-2 space-y-1">
                      {p.scoreReasons.slice(0, 5).map((r) => (
                        <li key={r} className="text-xs leading-relaxed text-ink">
                          · {r}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
          </div>
        </>
      )}
    </BottomSheet>
  );
}
