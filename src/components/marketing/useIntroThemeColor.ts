"use client";

import { useLayoutEffect } from "react";

/** Brighter blob-following tints for iOS ≤18 theme-color chrome. */
const TINTS = ["#1B7F94", "#5B3FC4", "#B02F78", "#B97A12"] as const;
const REST = "#0B0D0E";

function prefersReducedMotion() {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * While the homepage intro blob runs, cycle theme-color so older iOS Safari
 * status/tool bars tint with the blob. Restores the prior meta value on end.
 * (iOS 26 ignores theme-color — see IntroBarTint for edge strips.)
 */
export function useIntroThemeColor(active: boolean) {
  useLayoutEffect(() => {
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
      meta.setAttribute("content", REST);
    };
  }, [active]);
}
