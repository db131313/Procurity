"use client";

import { useEffect, useState, type CSSProperties } from "react";

type Variant = "A" | "B" | "C" | "D" | "E";

/** Same aurora stops as homepage intro / --aurora-a…d. */
const INTRO_GRADIENT =
  "linear-gradient(to bottom, #5ee7ff 0%, #a78bfa 35%, #ff7ac6 70%, #ffc46b 100%)";

function parseIosVersion(ua: string): string {
  const m = ua.match(/OS (\d+)[_.](\d+)(?:[_.](\d+))?/);
  if (!m) return "not iOS / unknown";
  return `iOS ${m[1]}.${m[2]}${m[3] ? `.${m[3]}` : ""}`;
}

/**
 * Device-only Safari chrome experiment page. Founder opens on iPhone and
 * reports which variants tint the status/tool bars.
 */
function readUa() {
  if (typeof navigator === "undefined") return "";
  return navigator.userAgent;
}

export function IosBarTest() {
  const [variant, setVariant] = useState<Variant>("A");
  const [ua] = useState(readUa);
  const ios = ua ? parseIosVersion(ua) : "…";

  useEffect(() => {
    document.documentElement.classList.add("marketing-dark");
    return () => {
      document.documentElement.classList.remove("marketing-dark");
      document.documentElement.classList.remove("intro-running");
      document.documentElement.style.background = "";
      document.documentElement.style.backgroundSize = "";
      document.documentElement.style.backgroundRepeat = "";
      document.body.style.background = "";
    };
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    if (variant === "E") {
      html.classList.add("intro-running");
      html.style.background = INTRO_GRADIENT;
      html.style.backgroundSize = "100% 100lvh";
      html.style.backgroundRepeat = "no-repeat";
      body.style.background = "transparent";
    } else {
      html.classList.remove("intro-running");
      html.style.background = "#0B0D0E";
      html.style.backgroundSize = "";
      html.style.backgroundRepeat = "";
      body.style.background = "#0B0D0E";
    }
  }, [variant]);

  const showStrip = variant === "B" || variant === "C" || variant === "D";
  const animated = variant === "C" || variant === "D";
  const tall = variant === "C" || variant === "D";
  const stickyWrap = variant === "D";
  const singleGradient = variant === "E";

  const stripStyle = (edge: "top" | "bottom"): CSSProperties => ({
    position: "fixed",
    left: 0,
    right: 0,
    [edge]: 0,
    height: tall
      ? `calc(env(safe-area-inset-${edge}, 0px) + 44px)`
      : `calc(env(safe-area-inset-${edge}, 0px) + 6px)`,
    minHeight: tall ? 44 : 6,
    zIndex: 100,
    pointerEvents: "none",
    backgroundColor: animated ? "#0b0d0e" : "#ff00aa",
    backgroundImage: animated
      ? "linear-gradient(110deg, #22d3ee, #8b5cf6, #ec4899, #f59e0b)"
      : undefined,
    animation: animated ? "iosBarTestTint 3.2s ease-out infinite" : undefined,
  });

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: singleGradient ? "transparent" : "#0B0D0E",
        color: "#f5f5f5",
        fontFamily:
          "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        padding:
          "calc(env(safe-area-inset-top, 0px) + 24px) 20px calc(env(safe-area-inset-bottom, 0px) + 24px)",
        boxSizing: "border-box",
        position: "relative",
      }}
      data-testid="ios-bar-test"
    >
      <style>{`
        @keyframes iosBarTestTint {
          0% { background-color: #0b0d0e; }
          18% { background-color: #1b7f94; }
          38% { background-color: #5b3fc4; }
          58% { background-color: #b02f78; }
          78% { background-color: #b97a12; }
          100% { background-color: #0b0d0e; }
        }
      `}</style>

      {singleGradient && (
        <div
          aria-hidden
          data-testid="ios-bar-variant-E-layer"
          style={{
            position: "fixed",
            inset: 0,
            height: "100lvh",
            zIndex: 0,
            pointerEvents: "none",
            background: INTRO_GRADIENT,
          }}
        />
      )}

      {stickyWrap ? (
        <div style={{ transform: "none", position: "relative" }}>
          {showStrip && <div style={stripStyle("top")} aria-hidden />}
          {showStrip && <div style={stripStyle("bottom")} aria-hidden />}
        </div>
      ) : (
        <>
          {showStrip && <div style={stripStyle("top")} aria-hidden />}
          {showStrip && <div style={stripStyle("bottom")} aria-hidden />}
        </>
      )}

      <div style={{ position: "relative", zIndex: 1 }}>
        <h1 style={{ fontSize: 22, fontWeight: 600, margin: "0 0 8px" }}>
          iOS Safari bar tint test
        </h1>
        <p
          style={{
            margin: "0 0 16px",
            opacity: 0.75,
            fontSize: 14,
            lineHeight: 1.45,
          }}
        >
          Switch variants and note whether the status and tool bars pick up the
          page colour. Noindex · not linked from the product.
        </p>

        <p
          style={{
            margin: "0 0 20px",
            fontSize: 12,
            lineHeight: 1.5,
            wordBreak: "break-word",
            opacity: 0.85,
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
          data-testid="ios-bar-test-ua"
        >
          {ios || "…"} · {ua || "…"}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 10,
            marginBottom: 24,
          }}
        >
          {(
            [
              ["A", "Dark body only"],
              ["B", "6px magenta strips"],
              ["C", "44px animated strips"],
              ["D", "C in transform-free wrap"],
              ["E", "Single intro gradient"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setVariant(id)}
              data-testid={`ios-bar-variant-${id}`}
              style={{
                padding: "14px 12px",
                borderRadius: 10,
                border:
                  variant === id ? "2px solid #22d3ee" : "1px solid #333",
                background: variant === id ? "#152028" : "#121416",
                color: "#fff",
                fontSize: 14,
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <strong style={{ display: "block", marginBottom: 4 }}>
                Variant {id}
              </strong>
              <span style={{ opacity: 0.7, fontSize: 12 }}>{label}</span>
            </button>
          ))}
        </div>

        <p style={{ fontSize: 13, opacity: 0.7, lineHeight: 1.5 }}>
          Active: <strong style={{ color: "#fff" }}>Variant {variant}</strong>
          {variant === "A" && " — html/body #0B0D0E only"}
          {variant === "B" && " — A + fixed 6px magenta edge strips"}
          {variant === "C" && " — A + fixed 44px animated gradient strips"}
          {variant === "D" &&
            " — same as C, strips inside a transform-free wrapper"}
          {variant === "E" &&
            " — homepage aurora gradient on html + fixed 100lvh layer (#5ee7ff→#a78bfa→#ff7ac6→#ffc46b)"}
        </p>

        <div style={{ height: "120vh", marginTop: 32 }} aria-hidden>
          {!singleGradient && (
            <>
              <div
                style={{
                  height: "40%",
                  background:
                    "linear-gradient(180deg, #0b0d0e, #1b7f94, #5b3fc4, #0b0d0e)",
                }}
              />
              <div style={{ height: "30%", background: "#f7f8fa" }} />
              <div style={{ height: "30%", background: "#0b0d0e" }} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
