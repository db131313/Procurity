"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { HomeSwarmMap } from "./HomeSwarmMap";
import { HomeMapHero } from "./HomeMapHero";
import { FeatureCarousel } from "./FeatureCarousel";
import { HomeBelowBw } from "./HomeBelowBw";
import { HomeChrome } from "./HomeChrome";
import { useIntroThemeColor } from "./useIntroThemeColor";
import { cn } from "@/lib/cn";
import { SLIDES } from "@/content/carousel";
import shell from "./HomeShell.module.css";

type Props = {
  initialCityId: string;
};

function prefersReducedMotion() {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Public home:
 * 1. Fixed header (+ mobile hamburger)
 * 2. Single full-screen gradient intro → FeatureCarousel hero
 * 3. Swarm map section
 * 4. Steps / pricing
 */
export function HomeExperience({ initialCityId }: Props) {
  const [mapOpen, setMapOpen] = useState(false);
  const [mapCityId, setMapCityId] = useState(initialCityId);
  const [focusProjectId, setFocusProjectId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [mapLoad] = useState(true);
  const firstVideoRef = useRef<HTMLVideoElement | null>(null);
  useIntroThemeColor(!introDone);

  // html.intro-running: same gradient on <html> so Safari bars sample it.
  useEffect(() => {
    if (introDone) {
      document.documentElement.classList.remove("intro-running");
      return;
    }
    document.documentElement.classList.add("intro-running");
    function onDone() {
      document.documentElement.classList.remove("intro-running");
    }
    document.addEventListener("intro-done", onDone);
    return () => {
      document.removeEventListener("intro-done", onDone);
      document.documentElement.classList.remove("intro-running");
    };
  }, [introDone]);

  const openMap = useCallback(
    (opts?: { cityId?: string; projectId?: string }) => {
      if (opts?.cityId) setMapCityId(opts.cityId);
      setFocusProjectId(opts?.projectId ?? null);
      setMapOpen(true);
    },
    [],
  );

  const closeMap = useCallback(() => {
    setMapOpen(false);
    setFocusProjectId(null);
  }, []);

  // Intro: gradient drift ~3s (or 300ms if reduced-motion), wait up to +0.6s for video
  useEffect(() => {
    const t0 = performance.now();
    const rm = prefersReducedMotion();
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function finish() {
      if (done) return;
      done = true;
      setIntroDone(true);
      setReady(true);
      document.dispatchEvent(new Event("intro-done"));
    }

    function tryFinish() {
      const elapsed = performance.now() - t0;
      const v = firstVideoRef.current;
      const videoReady = !v || v.readyState >= 3 || v.currentTime > 0;
      const min = rm ? 300 : 3000;
      if (elapsed >= min && (videoReady || elapsed > 3600)) {
        finish();
      } else {
        timer = setTimeout(tryFinish, 100);
      }
    }

    tryFinish();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <div
      className={cn(
        "marketing-bw min-h-dvh bg-[var(--night,#0B0D0E)] text-white",
        ready && shell.ready,
      )}
      data-testid="home-shell"
    >
      <link rel="preload" as="image" href={SLIDES[0]!.video.poster} />

      {!mapOpen && (
        <>
          <HomeChrome current="home" />

          <div
            className={cn(shell.intro, introDone && shell.introDone)}
            id="intro"
            role="status"
            aria-label="Loading"
            data-testid="home-intro"
          />

          <FeatureCarousel ready={ready} firstVideoRef={firstVideoRef} />

          <section
            className={cn(shell.swarm, "relative")}
            data-testid="home-swarm-section"
            id="map"
          >
            <div className="mx-auto flex max-w-3xl flex-col items-center px-5 pb-4 pt-8 text-center md:pt-10">
              <p
                className="max-w-[560px] text-base leading-[1.4] md:text-lg"
                style={{ color: "#C9CCCF" }}
              >
                Every commercial build, scored by how soon it will buy.
              </p>
              <div className="mt-4 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
                <Link
                  href="/signup"
                  className="bw-btn-primary pc-press h-11 w-full px-6 text-sm sm:w-auto"
                >
                  Start free
                </Link>
                <button
                  type="button"
                  onClick={() => openMap()}
                  className="bw-btn-ghost pc-press h-11 w-full px-6 text-sm sm:w-auto"
                  data-testid="explore-map"
                >
                  Explore the map
                </button>
              </div>
            </div>
            <div className="relative h-[min(78svh,680px)] min-h-[360px] w-full md:h-[min(80vh,760px)]">
              {mapLoad ? (
                <HomeSwarmMap
                  onExplore={openMap}
                  className="absolute inset-0"
                />
              ) : null}
            </div>
          </section>

          <HomeBelowBw />
        </>
      )}

      {mapOpen && (
        <div
          className={cn("fixed inset-0 z-50 bg-black")}
          data-testid="home-map-panel"
        >
          <HomeMapHero
            initialCityId={mapCityId}
            panel
            onBack={closeMap}
            focusProjectId={focusProjectId}
          />
        </div>
      )}
    </div>
  );
}
