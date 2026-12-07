"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { FeatureCarousel } from "./FeatureCarousel";
import { cn } from "@/lib/cn";
import { SLIDES } from "@/content/carousel";
import {
  hideSiteHeader,
  showSiteHeader,
} from "@/components/site-header/visibility";
import shell from "./HomeShell.module.css";

type Props = {
  initialCityId: string;
};

type MapHeroProps = {
  initialCityId: string;
  panel?: boolean;
  onBack?: () => void;
  focusProjectId?: string | null;
};

type SwarmProps = {
  onExplore: (opts?: { cityId?: string; projectId?: string }) => void;
  className?: string;
  cityId?: string;
};

const HomeSwarmMap = dynamic(
  () => import("./HomeSwarmMap").then((m) => m.HomeSwarmMap),
  { ssr: false, loading: () => <SwarmPlaceholder /> },
) as ComponentType<SwarmProps>;

const HomeBelowBw = dynamic(
  () => import("./HomeBelowBw").then((m) => m.HomeBelowBw),
  { ssr: false },
);

const HomeMapHero = dynamic(
  () => import("./HomeMapHero").then((m) => m.HomeMapHero),
  { ssr: false },
) as ComponentType<MapHeroProps>;

function SwarmPlaceholder() {
  return (
    <div
      className="absolute inset-0 bg-[#0B0D0E]"
      aria-hidden
      data-testid="swarm-placeholder"
    />
  );
}

function shouldSkipIntro() {
  if (typeof window === "undefined") return false;
  try {
    if (sessionStorage.getItem("pc_home_intro_seen") === "1") return true;
  } catch {
    /* ignore */
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  const c = (
    navigator as Navigator & {
      connection?: { saveData?: boolean };
    }
  ).connection;
  // saveData still skips; 2g/3g no longer skips — blob is CSS-only and cheap.
  if (c?.saveData) return true;
  return false;
}

function subscribeSkipIntro(onStoreChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

/**
 * Public home:
 * 1. Fixed header
 * 2. First-visit blob intro (2s, skippable) → FeatureCarousel hero
 * 3. Lazy swarm map (idle / near viewport)
 * 4. Steps / pricing (lazy)
 */
export function HomeExperience({ initialCityId }: Props) {
  const skipIntro = useSyncExternalStore(
    subscribeSkipIntro,
    shouldSkipIntro,
    () => false,
  );
  const [mapOpen, setMapOpen] = useState(false);
  const [mapCityId, setMapCityId] = useState(initialCityId);
  const [focusProjectId, setFocusProjectId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [mapLoad, setMapLoad] = useState(false);
  const [belowLoad, setBelowLoad] = useState(false);
  const firstVideoRef = useRef<HTMLVideoElement | null>(null);
  const swarmSentinelRef = useRef<HTMLDivElement | null>(null);

  const openMap = useCallback(
    (opts?: { cityId?: string; projectId?: string }) => {
      if (opts?.cityId) setMapCityId(opts.cityId);
      setFocusProjectId(opts?.projectId ?? null);
      setMapOpen(true);
      hideSiteHeader();
    },
    [],
  );

  const closeMap = useCallback(() => {
    setMapOpen(false);
    setFocusProjectId(null);
    showSiteHeader();
  }, []);

  useEffect(() => {
    return () => showSiteHeader();
  }, []);

  // Resolve visitor city after static HTML paint (cookie / geo edge route).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/geo", { credentials: "same-origin" });
        if (!res.ok) return;
        const data = (await res.json()) as { cityId?: string };
        if (!cancelled && data.cityId && data.cityId !== mapCityId) {
          setMapCityId(data.cityId);
        }
      } catch {
        /* keep default */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on mount
  }, []);

  // First-visit blob: always plays ~2s; hard-cap 2.6s if poster/video lag.
  // Skip on return visit / reduced-motion / saveData. Does not delay SSR poster.
  useEffect(() => {
    const t0 = performance.now();
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let posterReady = false;

    function finish() {
      if (done) return;
      done = true;
      setIntroDone(true);
      setReady(true);
      // Keep node for the 0.45s CSS fade, then unmount.
      window.setTimeout(() => setShowIntro(false), 450);
      try {
        sessionStorage.setItem("pc_home_intro_seen", "1");
      } catch {
        /* ignore */
      }
      document.dispatchEvent(new Event("intro-done"));
    }

    if (skipIntro) {
      // Defer so we don't setState sync in the effect body.
      timer = setTimeout(finish, 0);
      return () => {
        if (timer) clearTimeout(timer);
      };
    }

    const poster = new Image();
    poster.onload = () => {
      posterReady = true;
    };
    poster.src = SLIDES[0]!.video.poster;
    if (poster.complete) posterReady = true;

    // Kick first clip under the blob immediately (crossfade clock waits for ready).
    const kickVideo = () => {
      const v = firstVideoRef.current;
      if (!v) return;
      v.muted = true;
      const p = v.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    };
    kickVideo();
    const kickTimer = window.setInterval(kickVideo, 200);

    function tryFinish() {
      const elapsed = performance.now() - t0;
      const v = firstVideoRef.current;
      const videoReady = !v || v.readyState >= 2 || v.currentTime > 0;
      const introCap = 2000;
      const hardCap = 2600;

      if (elapsed >= hardCap) {
        finish();
        return;
      }
      if (posterReady && videoReady && elapsed >= introCap) {
        finish();
        return;
      }
      timer = setTimeout(tryFinish, 50);
    }

    tryFinish();
    return () => {
      if (timer) clearTimeout(timer);
      clearInterval(kickTimer);
    };
  }, [skipIntro]);

  // Lazy-load swarm when near viewport (or idle).
  useEffect(() => {
    if (mapLoad) return;
    const el = swarmSentinelRef.current;
    let idleId: number | undefined;
    let io: IntersectionObserver | undefined;

    const arm = () => setMapLoad(true);

    if (typeof IntersectionObserver !== "undefined" && el) {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) arm();
        },
        { rootMargin: "600px" },
      );
      io.observe(el);
    }

    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback;
    if (ric) {
      idleId = ric(arm, { timeout: 2500 });
    } else {
      idleId = window.setTimeout(arm, 1800) as unknown as number;
    }

    return () => {
      io?.disconnect();
      if (idleId != null) {
        const cic = (
          window as Window & { cancelIdleCallback?: (id: number) => void }
        ).cancelIdleCallback;
        if (cic) cic(idleId);
        else clearTimeout(idleId);
      }
    };
  }, [mapLoad]);

  // Below-fold after map or on scroll
  useEffect(() => {
    if (belowLoad) return;
    const onScroll = () => {
      if (window.scrollY > 200) setBelowLoad(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const t = window.setTimeout(() => setBelowLoad(true), 3500);
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(t);
    };
  }, [belowLoad]);

  return (
    <div
      className={cn(
        "marketing-bw min-h-dvh bg-[var(--night,#0B0D0E)] text-white",
        ready && shell.ready,
      )}
      data-testid="home-shell"
    >
      {!mapOpen && (
        <>
          {showIntro ? (
            <div
              className={cn(shell.intro, introDone && shell.introDone)}
              id="intro"
              role="status"
              aria-label="Loading"
              data-testid="home-intro"
            >
              <div className={shell.bl} aria-hidden>
                <i />
                <i />
                <i />
                <i />
              </div>
            </div>
          ) : null}

          <FeatureCarousel ready={ready} firstVideoRef={firstVideoRef} />

          <section
            className={cn(shell.swarm, "relative")}
            data-testid="home-swarm-section"
            id="map"
          >
            <div
              ref={swarmSentinelRef}
              className="pointer-events-none absolute -top-[600px] h-px w-px"
              aria-hidden
            />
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
                  cityId={mapCityId}
                />
              ) : (
                <SwarmPlaceholder />
              )}
            </div>
          </section>

          {belowLoad ? <HomeBelowBw /> : (
            <div className="min-h-[40vh]" aria-hidden data-testid="below-placeholder" />
          )}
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
