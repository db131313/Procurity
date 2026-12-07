"use client";

import { useEffect, useMemo, useState } from "react";
import {
  SIGN_STYLE_LABELS,
  type QuoteSign,
} from "@/lib/commercial/quote-schema";
import { copyLines } from "@/lib/commercial/sign-copy";
import {
  isPreviewableLogo,
  kindFromExt,
  type LogoKind,
} from "@/lib/commercial/logo-magic";
import { cn } from "@/lib/cn";
import styles from "./SignLivePreview.module.css";

export type SignLivePreviewProps = {
  sign: Pick<
    QuoteSign,
    | "style"
    | "copy"
    | "fontStyle"
    | "lighting"
    | "mount"
    | "place"
    | "width"
    | "height"
    | "unit"
    | "faceMaterial"
    | "logoFileName"
    | "logoMime"
  >;
  /** Object URL or data URL for SVG/PNG/JPG preview (never inline SVG). */
  logoUrl?: string | null;
  logoKind?: LogoKind | null;
  compact?: boolean;
  className?: string;
  /** When true, wrap stage in a button that expands (mobile strip). */
  expandable?: boolean;
  expanded?: boolean;
  onToggleExpand?: () => void;
};

const FONT_FAMILY: Record<string, string> = {
  sans: '"Segoe UI", "Helvetica Neue", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  script: '"Palatino Linotype", "Book Antiqua", cursive',
  condensed: '"Arial Narrow", "Helvetica Condensed", sans-serif',
  block: '"Arial Black", "Helvetica Neue", sans-serif',
  match_logo: '"Segoe UI", "Helvetica Neue", Arial, sans-serif',
};

const FACE_COLOR: Record<string, string> = {
  acrylic: "#f4f7fb",
  aluminum: "#c5ccd3",
  stainless: "#d9dee3",
  pvc: "#ebe6dc",
  brass: "#c9a24a",
  wood: "#8b5a2b",
  painted: "#f0f0f0",
};

function parseDim(raw: string, unit: "ft" | "in"): number {
  const n = Number.parseFloat(String(raw).replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return 4;
  return unit === "in" ? n / 12 : n;
}

function lightingLabel(v: string): string {
  switch (v) {
    case "internal":
      return "lit from inside";
    case "halo":
      return "halo glow";
    case "external":
      return "lit from outside";
    default:
      return "unlit";
  }
}

function mountLabel(v: string): string {
  if (!v || v === "not_sure") return "surface";
  return v.replace(/_/g, " ");
}

export function SignLivePreview({
  sign,
  logoUrl,
  logoKind,
  compact = false,
  className,
  expandable = false,
  expanded = false,
  onToggleExpand,
}: SignLivePreviewProps) {
  const lines = copyLines(sign.copy || "");
  const kind =
    logoKind ??
    (sign.logoFileName ? kindFromExt(sign.logoFileName) : null);
  const previewable = Boolean(
    logoUrl && kind && isPreviewableLogo(kind),
  );
  const vectorPending =
    Boolean(sign.logoFileName) &&
    kind != null &&
    !isPreviewableLogo(kind);

  const widthFt = parseDim(sign.width || "", sign.unit || "ft");
  const heightFt = parseDim(sign.height || "", sign.unit || "ft");
  // Scale relative to a 12 ft facade span — clamp for layout.
  const scale = Math.min(0.92, Math.max(0.28, widthFt / 12));
  const aspect = Math.min(2.4, Math.max(0.35, widthFt / Math.max(heightFt, 0.5)));
  const signW = `${scale * 100}%`;
  const signH = `${(scale / aspect) * 70}%`;

  const face =
    FACE_COLOR[sign.faceMaterial || ""] ||
    FACE_COLOR.acrylic ||
    "#f4f7fb";
  const fontFamily =
    FONT_FAMILY[sign.fontStyle || "sans"] || FONT_FAMILY.sans!;
  const glow =
    sign.lighting === "internal" || sign.lighting === "halo";
  const external = sign.lighting === "external";

  const summary = useMemo(() => {
    const bits = [
      SIGN_STYLE_LABELS[sign.style] || sign.style,
      lines[0] ? `'${lines.join(" / ")}'` : null,
      lightingLabel(sign.lighting || "none"),
      sign.width || sign.height
        ? `${sign.width || "?"} ${sign.unit || "ft"} by ${sign.height || "?"} ${sign.unit || "ft"}`
        : null,
      sign.logoFileName ? `logo ${sign.logoFileName}` : null,
    ].filter(Boolean);
    return bits.join(", ");
  }, [sign, lines]);

  const caption = `${mountLabel(sign.mount || "not_sure")} wall, ${
    sign.place === "interior" ? "interior" : "exterior"
  }`;

  const stage = (
    <div
      className={cn(styles.stage, compact && !expanded && styles.mini)}
      data-testid="sign-live-preview-stage"
    >
      <div
        className={styles.facade}
        data-mount={sign.mount || "brick"}
        aria-hidden
      />
      <div
        className={styles.signWrap}
        style={{ width: signW, height: signH }}
        aria-hidden
      >
        <svg
          className={cn(styles.svg, glow && styles.glow)}
          viewBox="0 0 240 120"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <filter id="signGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.2" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <linearGradient id="finishGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
              <stop offset="45%" stopColor="#fff" stopOpacity="0" />
              <stop offset="100%" stopColor="#000" stopOpacity="0.25" />
            </linearGradient>
          </defs>

          {/* Sign panel / letter plate */}
          <rect
            x="24"
            y="28"
            width="192"
            height="64"
            rx={sign.style === "blade" ? 28 : 2}
            fill={face}
            opacity={0.95}
          />
          <rect
            x="24"
            y="28"
            width="192"
            height="64"
            rx={sign.style === "blade" ? 28 : 2}
            fill="url(#finishGrad)"
            opacity={0.55}
          />

          {/* Outline style cue */}
          <rect
            x="28"
            y="32"
            width="184"
            height="56"
            rx={sign.style === "blade" ? 24 : 1}
            fill="none"
            stroke="rgba(0,0,0,0.35)"
            strokeWidth="1.2"
          />

          {lines.length ? (
            lines.map((line, i) => {
              const total = lines.length;
              const y = 52 + (i - (total - 1) / 2) * 16;
              const fontSize = Math.max(
                10,
                Math.min(22, 56 / Math.max(line.length * 0.42, total * 1.1)),
              );
              return (
                <text
                  key={i}
                  x="120"
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#0b0d0e"
                  fontFamily={fontFamily}
                  fontSize={fontSize}
                  fontWeight={
                    sign.fontStyle === "sans" || sign.fontStyle === "condensed"
                      ? 700
                      : 600
                  }
                >
                  {line}
                </text>
              );
            })
          ) : previewable ? null : (
            <text
              x="120"
              y="62"
              textAnchor="middle"
              dominantBaseline="middle"
              fill="rgba(11,13,14,0.45)"
              fontFamily={fontFamily}
              fontSize="14"
            >
              Your sign
            </text>
          )}

          {external ? (
            <g>
              <circle cx="210" cy="18" r="6" fill="#f5e6a6" opacity="0.9" />
              <path
                d="M210 24 L170 70 L230 70 Z"
                fill="#f5e6a6"
                opacity="0.18"
              />
            </g>
          ) : null}

          {/* Dimension lines */}
          <g opacity="0.7" stroke="#cfd3d7" strokeWidth="0.8" fill="none">
            <line x1="24" y1="104" x2="216" y2="104" />
            <line x1="24" y1="101" x2="24" y2="107" />
            <line x1="216" y1="101" x2="216" y2="107" />
            <line x1="10" y1="28" x2="10" y2="92" />
            <line x1="7" y1="28" x2="13" y2="28" />
            <line x1="7" y1="92" x2="13" y2="92" />
          </g>
          <text
            x="120"
            y="114"
            textAnchor="middle"
            fill="#cfd3d7"
            fontSize="7"
          >
            {sign.width || "—"} {sign.unit || "ft"}
          </text>
          <text
            x="16"
            y="62"
            textAnchor="middle"
            fill="#cfd3d7"
            fontSize="7"
            transform="rotate(-90 16 62)"
          >
            {sign.height || "—"} {sign.unit || "ft"}
          </text>
        </svg>

        {previewable && logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt=""
            className={styles.logoImg}
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              opacity: lines.length ? 0.9 : 1,
            }}
          />
        ) : null}
      </div>

      {vectorPending ? (
        <div className={styles.logoChip}>
          {sign.logoFileName} · Vector artwork received, we&apos;ll review it
          for your quote
        </div>
      ) : null}
    </div>
  );

  return (
    <div
      className={cn(
        styles.root,
        compact && styles.compact,
        className,
      )}
      data-testid="sign-live-preview"
    >
      <p className={styles.srOnly} aria-live="polite">
        {summary}
      </p>
      {expandable ? (
        <button
          type="button"
          className={styles.expandBtn}
          aria-expanded={expanded}
          onClick={onToggleExpand}
        >
          {stage}
        </button>
      ) : (
        stage
      )}
      {!compact || expanded ? (
        <p className={styles.caption}>{caption}</p>
      ) : null}
    </div>
  );
}

/** Hook: object URL for a File/Blob, revoked on change. */
export function useLogoObjectUrl(
  file: Blob | null | undefined,
): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}
