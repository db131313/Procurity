"use client";

import { useEffect, useMemo, useState } from "react";
import { MapPin, Maximize2, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { WorkingSpinner } from "@/components/ui/WorkingIndicator";
import { ThinkingBlob } from "@/components/ui/ThinkingBlob";

type Props = {
  lat: number;
  lng: number;
  className?: string;
  /** When set, anonymous street-view is authorized via the teaser cookie. */
  projectId?: string;
  /**
   * When false, stay on the loading frame and do not fetch.
   * Public map waits until teaser detail has unlocked the project cookie.
   */
  enabled?: boolean;
};

type MetaResponse = {
  configured?: boolean;
  available?: boolean;
  dateLabel?: string | null;
  imagePath?: string | null;
  reportProblemUrl?: string | null;
  attribution?: string | null;
  provider?: "google" | "mapillary" | null;
  status?: string;
  heading?: number | null;
  panoId?: string | null;
  panoLat?: number | null;
  panoLng?: number | null;
  distanceM?: number | null;
  lat?: number;
  lng?: number;
  code?: string;
  error?: string;
};

const EMBED_KEY =
  typeof process !== "undefined"
    ? process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY?.trim() || ""
    : "";

/**
 * Full-width street-imagery header for project overlays.
 * Google Street View primary → Mapillary fallback → clean empty state.
 * Optional "Look around" embed when Google + embed key are available.
 */
export function StreetViewHeader({
  lat,
  lng,
  className,
  projectId,
  enabled = true,
}: Props) {
  const [svDebug, setSvDebug] = useState(false);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgRetry, setImgRetry] = useState(0);
  const [lookAround, setLookAround] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);

  useEffect(() => {
    try {
      setSvDebug(
        new URLSearchParams(window.location.search).get("svdebug") === "1",
      );
    } catch {
      setSvDebug(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setMeta(null);
      setImgError(false);
      setImgLoaded(false);
      setLookAround(false);
      setFullScreen(false);
      return;
    }

    const ac = new AbortController();
    setMeta(null);
    setImgError(false);
    setImgLoaded(false);
    setImgRetry(0);
    setLookAround(false);
    setFullScreen(false);

    const qs = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
    });
    if (projectId) qs.set("projectId", projectId);

    async function load(retry: boolean) {
      try {
        const res = await fetch(`/api/streetview?${qs.toString()}`, {
          credentials: "same-origin",
          signal: ac.signal,
        });
        if (res.status === 403) {
          const body = (await res.json().catch(() => null)) as MetaResponse | null;
          if (body?.code === "not_unlocked" && retry) {
            await new Promise((r) => setTimeout(r, 400));
            if (ac.signal.aborted) return;
            return load(false);
          }
          setMeta({ available: false, configured: true });
          return;
        }
        if (!res.ok) {
          setMeta({ available: false, configured: false });
          return;
        }
        const data = (await res.json()) as MetaResponse;
        if (!ac.signal.aborted) setMeta(data);
      } catch {
        if (ac.signal.aborted) return;
        setMeta({ available: false, configured: false });
      }
    }

    void load(true);
    return () => ac.abort();
  }, [lat, lng, projectId, enabled]);

  useEffect(() => {
    if (!fullScreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullScreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullScreen]);

  const imgSrc = useMemo(() => {
    if (!meta?.imagePath) return null;
    if (imgRetry === 0) return meta.imagePath;
    const join = meta.imagePath.includes("?") ? "&" : "?";
    return `${meta.imagePath}${join}r=1`;
  }, [meta?.imagePath, imgRetry]);

  const showImage = Boolean(
    enabled && meta?.available && imgSrc && !imgError,
  );
  const isGoogle = meta?.provider === "google" || meta?.attribution === "Google";
  const canLookAround = Boolean(
    showImage && isGoogle && EMBED_KEY && meta?.available,
  );

  const embedSrc = useMemo(() => {
    if (!canLookAround || !meta) return null;
    const params = new URLSearchParams({
      key: EMBED_KEY,
      pitch: "0",
      fov: "70",
    });
    if (meta.heading != null && Number.isFinite(meta.heading)) {
      params.set("heading", String(meta.heading));
    }
    if (meta.panoId) {
      params.set("pano", meta.panoId);
    } else {
      params.set("location", `${lat},${lng}`);
    }
    return `https://www.google.com/maps/embed/v1/streetview?${params.toString()}`;
  }, [canLookAround, meta, lat, lng]);

  // Fixed height so sheet animation doesn't jump when imagery resolves
  const frameClass = "h-56 w-full sm:h-72 md:h-80";

  const debugStrip = svDebug ? (
    <div
      className="bg-black px-3 py-2 font-mono text-[10px] leading-relaxed text-emerald-300"
      data-testid="streetview-debug"
    >
      <div>projectId={projectId || "—"}</div>
      <div>
        lat={lat.toFixed(6)} lng={lng.toFixed(6)}
      </div>
      <div>
        provider={meta?.provider ?? "—"} status={meta?.status ?? "—"}
      </div>
      <div>panoId={meta?.panoId ?? "—"}</div>
      <div>
        panoLat=
        {meta?.panoLat != null ? meta.panoLat.toFixed(6) : "—"} panoLng=
        {meta?.panoLng != null ? meta.panoLng.toFixed(6) : "—"}
      </div>
      <div>
        distanceM=
        {meta?.distanceM != null ? meta.distanceM.toFixed(1) : "—"} heading=
        {meta?.heading != null ? meta.heading.toFixed(1) : "—"}
      </div>
      <div className="break-all">imagePath={imgSrc ?? meta?.imagePath ?? "—"}</div>
    </div>
  ) : null;

  const attributionBar = showImage && (imgLoaded || lookAround) && (
    <div className="absolute inset-x-0 bottom-0 z-[5] flex items-end justify-between gap-2 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-8 text-[11px] text-white">
      <div>
        <p className="font-bold tracking-wide">
          Street View
          {meta?.dateLabel ? `: ${meta.dateLabel}` : ""}
        </p>
        <p className="text-white/75">
          {isGoogle
            ? "Imagery © Google — not live / not real-time"
            : "Imagery © Mapillary — not live / not real-time"}
        </p>
      </div>
      {meta?.reportProblemUrl && (
        <a
          href={meta.reportProblemUrl}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 underline decoration-white/50 underline-offset-2 hover:decoration-white"
        >
          {isGoogle ? "Report a problem" : "Open in Mapillary"}
        </a>
      )}
    </div>
  );

  const lookAroundFrame = lookAround && embedSrc && (
    <div
      className={cn(
        "relative bg-[#0B0D0E]",
        fullScreen
          ? "fixed inset-0 z-[90]"
          : frameClass,
      )}
      style={{
        touchAction: "none",
        ...(fullScreen
          ? { paddingTop: "env(safe-area-inset-top, 0px)" }
          : {}),
      }}
      onPointerDown={(e) => e.stopPropagation()}
      data-testid="streetview-lookaround"
    >
      <iframe
        src={embedSrc}
        title="Street view look-around"
        className="h-full w-full border-0"
        loading="lazy"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <button
        type="button"
        className="absolute left-3 top-3 z-10 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm"
        style={{
          top: fullScreen
            ? "calc(0.75rem + env(safe-area-inset-top, 0px))"
            : undefined,
        }}
        onClick={() => {
          setLookAround(false);
          setFullScreen(false);
        }}
        data-testid="streetview-back-photo"
      >
        Back to photo
      </button>
      {fullScreen ? (
        <button
          type="button"
          className="absolute right-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-sm"
          style={{
            top: "calc(0.75rem + env(safe-area-inset-top, 0px))",
          }}
          aria-label="Close full screen"
          onClick={() => setFullScreen(false)}
          data-testid="streetview-close-fs"
        >
          <X className="h-4 w-4" />
        </button>
      ) : (
        <button
          type="button"
          className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm"
          onClick={() => setFullScreen(true)}
          data-testid="streetview-fullscreen"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          Full screen
        </button>
      )}
      {!fullScreen && attributionBar}
      {fullScreen && (
        <div className="absolute inset-x-0 bottom-0 z-[5] bg-gradient-to-t from-black/70 to-transparent px-3 pb-3 pt-8 text-[11px] text-white">
          <p className="text-white/75">
            Imagery © Google — not live / not real-time
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className={cn("relative overflow-hidden bg-[#0B0D0E]", className)}>
      {lookAroundFrame}

      {!lookAround && showImage ? (
        <>
          {!imgLoaded && (
            <div
              className={cn(
                frameClass,
                "absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0B0D0E] to-slate/80 text-white/70",
              )}
            >
              <ThinkingBlob
                size="panel"
                className="h-16 w-16"
                label="Loading street imagery"
              />
            </div>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element -- proxied API image */}
          <img
            key={imgSrc!}
            src={imgSrc!}
            alt="Street-level photo of project location"
            className={cn(
              frameClass,
              "object-cover transition-opacity duration-300",
              imgLoaded ? "opacity-100" : "opacity-0",
            )}
            onLoad={() => setImgLoaded(true)}
            onError={() => {
              if (imgRetry === 0) {
                setImgLoaded(false);
                setImgRetry(1);
                return;
              }
              setImgError(true);
            }}
          />
          {canLookAround && imgLoaded && (
            <button
              type="button"
              className="absolute bottom-14 right-3 z-10 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm"
              onClick={() => setLookAround(true)}
              data-testid="streetview-look-around"
            >
              Look around
            </button>
          )}
          {attributionBar}
        </>
      ) : null}

      {!lookAround && !showImage ? (
        <div
          className={cn(
            frameClass,
            "flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0B0D0E] to-slate/80 text-white/70",
          )}
        >
          {meta == null || !enabled ? (
            <WorkingSpinner className="text-white/80" size="md" />
          ) : (
            <MapPin className="h-7 w-7" aria-hidden />
          )}
          <p className="text-xs font-semibold tracking-wide">
            {meta == null || !enabled
              ? "Checking street imagery…"
              : meta.configured === false
                ? "Street imagery not configured"
                : "No street imagery for this location"}
          </p>
        </div>
      ) : null}
      {debugStrip}
    </div>
  );
}
