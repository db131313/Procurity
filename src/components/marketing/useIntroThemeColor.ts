"use client";

import { useEffect } from "react";

const TINTS = ["#16323A", "#241C3F", "#3A1C30", "#3B2F1B"] as const;
const REST = "#0B0D0E";

function prefersReducedMotion() {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * While the homepage intro blob runs, cycle theme-color so older iOS Safari
 * status/tool bars tint with the blob. Restores the prior meta value on end.
 */
export function useIntroThemeColor(active: boolean) {
  useEffect(() => {
    if (!active) return;
    if (typeof document === "undefined") return;

    const meta =
      document.querySelector('meta[name="theme-color"]') ||
      (() => {
        const el = document.createElement("meta");
        el.setAttribute("name", "theme-color");
        document.head.appendChild(el);
        return el;
      })();

    const previous = meta.getAttribute("content") || REST;

    if (prefersReducedMotion()) {
      meta.setAttribute("content", REST);
      return () => {
        meta.setAttribute("content", previous);
      };
    }

    let i = 0;
    meta.setAttribute("content", TINTS[0]!);
    const timer = window.setInterval(() => {
      i = (i + 1) % TINTS.length;
      meta.setAttribute("content", TINTS[i]!);
    }, 400);

    function onDone() {
      meta.setAttribute("content", REST);
      window.clearInterval(timer);
    }

    document.addEventListener("intro-done", onDone);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("intro-done", onDone);
      meta.setAttribute("content", previous);
    };
  }, [active]);
}
