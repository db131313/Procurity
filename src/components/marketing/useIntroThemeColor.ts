"use client";

import { useLayoutEffect } from "react";

/** Top colour of the single intro gradient (matches .intro CSS). */
const INTRO_TOP = "#22d3ee";
const REST = "#0B0D0E";

/**
 * While the homepage intro runs, set theme-color to the gradient's top stop
 * so older iOS Safari chrome matches. Restores #0B0D0E when the intro ends.
 * (iOS 26 ignores theme-color — html.intro-running carries the same gradient.)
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
    meta.setAttribute("content", INTRO_TOP);

    function onDone() {
      meta.setAttribute("content", REST);
    }

    document.addEventListener("intro-done", onDone);

    return () => {
      document.removeEventListener("intro-done", onDone);
      meta.setAttribute("content", REST);
      // Restore prior only if we never finished intro (unmount mid-flight).
      if (previous && previous !== INTRO_TOP) {
        /* keep REST after intro */
      }
    };
  }, [active]);
}
