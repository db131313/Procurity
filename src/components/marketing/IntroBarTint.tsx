"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { cn } from "@/lib/cn";
import styles from "./IntroBarTint.module.css";

type Props = {
  /** When true, strips stay mounted and fade out after intro-done. */
  active: boolean;
};

/**
 * Edge strips + html.intro-running so iOS Safari status/tool bars tint with the
 * intro blob (iOS 26 samples fixed edge backgrounds; older iOS uses theme-color).
 */
export function IntroBarTint({ active }: Props) {
  const [fade, setFade] = useState(false);
  const [mounted, setMounted] = useState(active);

  useLayoutEffect(() => {
    if (active) {
      setMounted(true);
      setFade(false);
      document.documentElement.classList.add("intro-running");
      return () => {
        document.documentElement.classList.remove("intro-running");
      };
    }

    document.documentElement.classList.remove("intro-running");
    setFade(true);
    const t = window.setTimeout(() => setMounted(false), 700);
    return () => window.clearTimeout(t);
  }, [active]);

  useEffect(() => {
    function onDone() {
      document.documentElement.classList.remove("intro-running");
      setFade(true);
    }
    document.addEventListener("intro-done", onDone);
    return () => document.removeEventListener("intro-done", onDone);
  }, []);

  if (!mounted) return null;

  return (
    <>
      <div
        className={cn(styles.strip, styles.top, fade && styles.fade)}
        aria-hidden
        data-testid="intro-bar-tint-top"
      />
      <div
        className={cn(styles.strip, styles.bottom, fade && styles.fade)}
        aria-hidden
        data-testid="intro-bar-tint-bottom"
      />
    </>
  );
}
