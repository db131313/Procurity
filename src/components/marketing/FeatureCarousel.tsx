"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from "react";
import Link from "next/link";
import { SLIDES, uniqueVideos } from "@/content/carousel";
import { PhoneScreen } from "./phone-screens";
import { ConnectOverlay } from "./ConnectOverlay";
import { DesignOverlay } from "./DesignOverlay";
import { cn } from "@/lib/cn";
import styles from "./FeatureCarousel.module.css";

const N = SLIDES.length;
/** Crossfade length — must match CSS transition + encode fade overlap. */
const CROSSFADE_MS = 1200;
/** Hard wait for first presented frame of the incoming clip. */
const FIRST_FRAME_CAP_MS = 400;
/** If next clip never becomes ready, wait this long then poster-fallback. */
const NEXT_READY_WAIT_MS = 1500;

function connectionIsSlow() {
  if (typeof navigator === "undefined") return false;
  const c = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (!c) return false;
  if (c.saveData) return true;
  return c.effectiveType === "2g" || c.effectiveType === "3g";
}

function subscribeReduced(onStoreChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

function getReducedSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getPostersOnlySnapshot() {
  return connectionIsSlow() || getReducedSnapshot();
}

type Props = {
  ready: boolean;
  firstVideoRef?: RefObject<HTMLVideoElement | null>;
};

type RvfcVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (
    cb: (now: number, meta: { mediaTime: number }) => void,
  ) => number;
  cancelVideoFrameCallback?: (id: number) => void;
};

/**
 * Full-bleed carousel hero with clock-driven A/B crossfades.
 * Headline/caption visible from first paint. Only slide 1 preloads at start;
 * N+1 warms while N plays. No blobify second-download.
 */
export function FeatureCarousel({ ready, firstVideoRef }: Props) {
  const carRef = useRef<HTMLElement | null>(null);
  const videoByKey = useRef<Map<string, HTMLVideoElement>>(new Map());
  const touchX0 = useRef<number | null>(null);
  const curRef = useRef(-1);
  const visRef = useRef(true);
  const noVidRef = useRef(false);
  const stuckRef = useRef(0);
  const transitioning = useRef(false);
  const transitionGen = useRef(0);
  const safetyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tinRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rvfcId = useRef<number | null>(null);
  const goRef = useRef<(i: number, opts?: { manual?: boolean }) => void>(
    () => {},
  );
  const armClockRef = useRef<() => void>(() => {});
  const switchToAnimRef = useRef<() => void>(() => {});
  const timeupdateCleanup = useRef<(() => void) | null>(null);

  const [cur, setCur] = useState(0);
  const [vis, setVis] = useState(true);
  const reduced = useSyncExternalStore(
    subscribeReduced,
    getReducedSnapshot,
    () => false,
  );
  const postersOnly = useSyncExternalStore(
    subscribeReduced,
    getPostersOnlySnapshot,
    () => false,
  );
  const [phoneShow, setPhoneShow] = useState(false);
  const [playKey, setPlayKey] = useState(0);
  const [headText, setHeadText] = useState(SLIDES[0]!.head);
  const [capText, setCapText] = useState(SLIDES[0]!.caption);
  const [copyOpacity, setCopyOpacity] = useState(1);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [onKey, setOnKey] = useState<string | null>(SLIDES[0]!.video.mp4);
  const [useAnim, setUseAnim] = useState(false);
  const iosUrl = process.env.NEXT_PUBLIC_IOS_APP_URL?.trim() || "";

  const videos = useMemo(() => uniqueVideos(SLIDES), []);

  const clearPhoneTimers = useCallback(() => {
    if (tinRef.current) clearTimeout(tinRef.current);
    if (toutRef.current) clearTimeout(toutRef.current);
    tinRef.current = null;
    toutRef.current = null;
  }, []);

  const clearSafety = useCallback(() => {
    if (safetyTimer.current) clearTimeout(safetyTimer.current);
    safetyTimer.current = null;
    timeupdateCleanup.current?.();
    timeupdateCleanup.current = null;
  }, []);

  const cancelRvfc = useCallback(() => {
    if (rvfcId.current == null) return;
    const active = videoByKey.current.get(
      SLIDES[curRef.current >= 0 ? curRef.current : 0]!.video.mp4,
    ) as RvfcVideo | undefined;
    active?.cancelVideoFrameCallback?.(rvfcId.current);
    rvfcId.current = null;
  }, []);

  const playVideo = useCallback(
    (v: HTMLVideoElement | null | undefined) => {
      if (reduced || postersOnly || !v || noVidRef.current || v.ended) return;
      v.muted = true;
      const p = v.play();
      if (p && typeof p.catch === "function") {
        p.catch((e: unknown) => {
          const name =
            e && typeof e === "object" && "name" in e
              ? String((e as { name?: string }).name)
              : "";
          if (name === "NotAllowedError") {
            window.setTimeout(() => {
              if (
                !noVidRef.current &&
                v.paused &&
                !v.ended &&
                videoByKey.current.get(
                  SLIDES[curRef.current >= 0 ? curRef.current : 0]!.video.mp4,
                ) === v
              ) {
                switchToAnimRef.current();
              }
            }, 600);
          }
        });
      }
    },
    [reduced, postersOnly],
  );

  const warmNext = useCallback(
    (i: number) => {
      const next = SLIDES[(i + 1) % N]!;
      const v = videoByKey.current.get(next.video.mp4);
      if (!v) return;
      v.preload = "auto";
      // Park on frame 0 while paused — never seek at switch moment.
      if (v.paused && v.currentTime > 0.05) {
        try {
          v.currentTime = 0;
        } catch {
          /* ignore */
        }
      }
    },
    [],
  );

  const schedulePhone = useCallback(
    (i: number) => {
      clearPhoneTimers();
      const s = SLIDES[i]!;
      setPhoneShow(false);
      tinRef.current = setTimeout(() => {
        setPhoneShow(true);
        setPlayKey((k) => k + 1);
      }, s.phone.in);
      toutRef.current = setTimeout(() => setPhoneShow(false), s.phone.out);
    },
    [clearPhoneTimers],
  );

  const waitFirstFrame = useCallback((v: HTMLVideoElement): Promise<void> => {
    return new Promise((resolve) => {
      let done = false;
      const fin = () => {
        if (done) return;
        done = true;
        resolve();
      };
      const rv = v as RvfcVideo;
      if (typeof rv.requestVideoFrameCallback === "function") {
        rv.requestVideoFrameCallback(() => fin());
      } else {
        const onPlaying = () => {
          v.removeEventListener("playing", onPlaying);
          requestAnimationFrame(() => requestAnimationFrame(fin));
        };
        if (!v.paused && v.readyState >= 2) {
          requestAnimationFrame(() => requestAnimationFrame(fin));
        } else {
          v.addEventListener("playing", onPlaying);
        }
      }
      window.setTimeout(fin, FIRST_FRAME_CAP_MS);
    });
  }, []);

  const switchToAnim = useCallback(() => {
    if (noVidRef.current) return;
    noVidRef.current = true;
    setUseAnim(true);
    for (const v of videoByKey.current.values()) {
      v.pause();
      v.style.display = "none";
    }
  }, []);
  useEffect(() => {
    switchToAnimRef.current = switchToAnim;
  }, [switchToAnim]);

  /**
   * Clock-driven advance: start next at duration − 1.2s, wait first frame,
   * crossfade 1.2s, then park outgoing.
   */
  const beginTransition = useCallback(
    async (from: number, to: number, opts?: { force?: boolean }) => {
      // Manual jumps may interrupt an in-flight crossfade.
      if (transitioning.current && !opts?.force) return;
      const gen = ++transitionGen.current;
      transitioning.current = true;
      clearSafety();
      cancelRvfc();

      const nextSlide = SLIDES[to]!;
      const prevSlide = SLIDES[from]!;
      const nextKey = nextSlide.video.mp4;
      const prevKey = prevSlide.video.mp4;
      const incoming = videoByKey.current.get(nextKey);
      const outgoing = videoByKey.current.get(prevKey);

      // Optimistic UI update so keyboard spam lands on the right caption.
      curRef.current = to;
      setCur(to);
      setHeadText(nextSlide.head);
      setCapText(nextSlide.caption);
      setCopyOpacity(0);
      setPhoneShow(false);
      clearPhoneTimers();
      window.setTimeout(() => {
        if (transitionGen.current === gen) setCopyOpacity(1);
      }, CROSSFADE_MS * 0.55);

      const finishSwap = () => {
        if (transitionGen.current !== gen) return;
        setOnKey(nextKey);
        if (ready) schedulePhone(to);
        warmNext(to);

        window.setTimeout(() => {
          if (transitionGen.current !== gen) return;
          if (outgoing && outgoing !== incoming) {
            outgoing.pause();
            try {
              outgoing.currentTime = 0;
            } catch {
              /* ignore */
            }
            outgoing.preload =
              nextSlide.video.mp4 === SLIDES[(to + 1) % N]!.video.mp4
                ? "auto"
                : "metadata";
          }
          transitioning.current = false;
          armClockRef.current();
        }, CROSSFADE_MS);
      };

      if (noVidRef.current || postersOnly || reduced || !incoming) {
        setOnKey(nextKey);
        finishSwap();
        return;
      }

      // Seamless auto path: next is already parked at 0 — do not seek at switch.
      // Manual jumps may land on a clip that still has leftover currentTime; rewind those.
      incoming.preload = "auto";
      incoming.style.objectPosition = nextSlide.focus || "50% 50%";
      if (opts?.force || incoming.currentTime > 0.08) {
        try {
          incoming.pause();
          incoming.currentTime = 0;
        } catch {
          /* ignore */
        }
      }

      const readyEnough = () =>
        incoming.readyState >= 2 || incoming.networkState === 1;

      const startIncoming = async () => {
        if (transitionGen.current !== gen) return;
        playVideo(incoming);
        await waitFirstFrame(incoming);
        if (transitionGen.current !== gen) return;
        setOnKey(nextKey);
        finishSwap();
      };

      if (readyEnough()) {
        await startIncoming();
      } else {
        let resolved = false;
        const onReady = () => {
          if (resolved || transitionGen.current !== gen) return;
          resolved = true;
          incoming.removeEventListener("canplay", onReady);
          void startIncoming();
        };
        incoming.addEventListener("canplay", onReady);
        window.setTimeout(() => {
          if (resolved || transitionGen.current !== gen) return;
          resolved = true;
          incoming.removeEventListener("canplay", onReady);
          setOnKey(nextKey);
          finishSwap();
        }, NEXT_READY_WAIT_MS);
      }
    },
    [
      clearSafety,
      cancelRvfc,
      clearPhoneTimers,
      playVideo,
      waitFirstFrame,
      ready,
      schedulePhone,
      warmNext,
      postersOnly,
      reduced,
    ],
  );

  const armClock = useCallback(() => {
    clearSafety();
    cancelRvfc();
    if (reduced || postersOnly || !visRef.current || !ready) return;
    const i = curRef.current >= 0 ? curRef.current : 0;
    const slide = SLIDES[i]!;
    const v = videoByKey.current.get(slide.video.mp4) as RvfcVideo | undefined;
    if (!v || noVidRef.current) {
      safetyTimer.current = setTimeout(
        () => goRef.current(i + 1),
        slide.duration,
      );
      return;
    }

    warmNext(i);

    const overlapSec = CROSSFADE_MS / 1000;
    const triggerAt = () => {
      const dur =
        Number.isFinite(v.duration) && v.duration > 0
          ? v.duration
          : slide.duration / 1000 + overlapSec;
      return Math.max(0.2, dur - overlapSec);
    };

    const maybeAdvance = () => {
      if (transitioning.current || curRef.current !== i) return;
      if (v.currentTime >= triggerAt() - 0.02) {
        cancelRvfc();
        clearSafety();
        void beginTransition(i, (i + 1) % N);
      }
    };

    if (typeof v.requestVideoFrameCallback === "function") {
      const loop = () => {
        maybeAdvance();
        if (!transitioning.current && curRef.current === i) {
          rvfcId.current = v.requestVideoFrameCallback!(() => loop()) ?? null;
        }
      };
      rvfcId.current = v.requestVideoFrameCallback(() => loop()) ?? null;
    } else {
      const onTu = () => maybeAdvance();
      v.addEventListener("timeupdate", onTu);
      timeupdateCleanup.current = () => v.removeEventListener("timeupdate", onTu);
    }

    safetyTimer.current = setTimeout(() => {
      if (!transitioning.current && curRef.current === i) {
        void beginTransition(i, (i + 1) % N);
      }
    }, slide.duration + 500);

    const onEnded = () => {
      if (!transitioning.current && curRef.current === i && visRef.current) {
        void beginTransition(i, (i + 1) % N);
      }
    };
    v.addEventListener("ended", onEnded, { once: true });
  }, [
    clearSafety,
    cancelRvfc,
    reduced,
    postersOnly,
    ready,
    warmNext,
    beginTransition,
  ]);

  useEffect(() => {
    armClockRef.current = armClock;
  }, [armClock]);

  const go = useCallback(
    (i: number, opts?: { manual?: boolean }) => {
      const next = ((i % N) + N) % N;
      const prev = curRef.current;
      if (next === prev) return;

      if (prev < 0) {
        curRef.current = next;
        setCur(next);
        setOnKey(SLIDES[next]!.video.mp4);
        setHeadText(SLIDES[next]!.head);
        setCapText(SLIDES[next]!.caption);
        setCopyOpacity(1);
        const cv = videoByKey.current.get(SLIDES[next]!.video.mp4);
        if (cv) {
          cv.preload = "auto";
          playVideo(cv);
        }
        warmNext(next);
        if (ready) {
          schedulePhone(next);
          armClockRef.current();
        }
        return;
      }

      void beginTransition(prev, next, { force: Boolean(opts?.manual) });
    },
    [playVideo, warmNext, ready, schedulePhone, beginTransition],
  );

  useEffect(() => {
    goRef.current = go;
  }, [go]);

  // Visibility: pause when off-screen / hidden
  useEffect(() => {
    const car = carRef.current;
    if (!car) return;
    let tick = false;
    const check = () => {
      tick = false;
      const r = car.getBoundingClientRect();
      const v = r.bottom > 80 && r.top < window.innerHeight - 80;
      if (v && !visRef.current) {
        visRef.current = true;
        setVis(true);
        const i = curRef.current >= 0 ? curRef.current : 0;
        playVideo(videoByKey.current.get(SLIDES[i]!.video.mp4));
        armClock();
      } else if (!v && visRef.current) {
        visRef.current = false;
        setVis(false);
        for (const x of videoByKey.current.values()) x.pause();
        clearSafety();
        cancelRvfc();
      }
    };
    const onS = () => {
      if (!tick) {
        tick = true;
        requestAnimationFrame(check);
      }
    };
    window.addEventListener("scroll", onS, { passive: true });
    window.addEventListener("resize", onS);
    const onVis = () => {
      if (document.hidden) {
        for (const x of videoByKey.current.values()) x.pause();
        clearSafety();
        cancelRvfc();
      } else if (visRef.current) {
        const i = curRef.current >= 0 ? curRef.current : 0;
        playVideo(videoByKey.current.get(SLIDES[i]!.video.mp4));
        armClock();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("scroll", onS);
      window.removeEventListener("resize", onS);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [armClock, clearSafety, cancelRvfc, playVideo]);

  // First paint once videos mount
  useEffect(() => {
    if (curRef.current >= 0) return;
    const id = requestAnimationFrame(() => {
      if (curRef.current < 0 && (videoByKey.current.size > 0 || postersOnly)) {
        go(0);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [go, videos.length, postersOnly]);

  // When ready flips true, arm phone + clock (do NOT rewind — avoid hitch)
  useEffect(() => {
    if (!ready) return;
    const i = curRef.current >= 0 ? curRef.current : 0;
    const v = videoByKey.current.get(SLIDES[i]!.video.mp4);
    playVideo(v);
    schedulePhone(i);
    armClock();
    warmNext(i);
  }, [ready, playVideo, schedulePhone, armClock, warmNext]);

  // Autoplay recovery — no blobify
  useEffect(() => {
    const kick = () => {
      if (
        reduced ||
        postersOnly ||
        document.hidden ||
        !visRef.current ||
        noVidRef.current
      )
        return;
      const i = curRef.current >= 0 ? curRef.current : 0;
      const v = videoByKey.current.get(SLIDES[i]!.video.mp4);
      if (!v) return;
      if (v.ended) return;
      if (v.paused) {
        playVideo(v);
        if (++stuckRef.current >= 3) switchToAnim();
      } else {
        stuckRef.current = 0;
      }
    };
    const id = window.setInterval(kick, 400);
    return () => window.clearInterval(id);
  }, [playVideo, reduced, postersOnly, videos.length, switchToAnim]);

  // Gesture retries
  useEffect(() => {
    const retry = () => {
      const i = curRef.current >= 0 ? curRef.current : 0;
      const v = videoByKey.current.get(SLIDES[i]!.video.mp4);
      if (v && v.paused && visRef.current) playVideo(v);
    };
    const events = [
      "pointerdown",
      "touchstart",
      "click",
      "keydown",
    ] as const;
    for (const ev of events) window.addEventListener(ev, retry, { passive: true });
    return () => {
      for (const ev of events) window.removeEventListener(ev, retry);
    };
  }, [playVideo]);

  useEffect(() => {
    return () => {
      clearSafety();
      clearPhoneTimers();
      cancelRvfc();
    };
  }, [clearSafety, clearPhoneTimers, cancelRvfc]);

  // Preload only first poster eagerly; others idle
  useEffect(() => {
    const first = new Image();
    first.src = SLIDES[0]!.video.poster;
    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: () => void) => number;
      }
    ).requestIdleCallback;
    const loadRest = () => {
      for (let i = 1; i < SLIDES.length; i++) {
        const img = new Image();
        img.src = SLIDES[i]!.video.poster;
      }
    };
    if (ric) ric(loadRest);
    else window.setTimeout(loadRest, 800);
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(curRef.current + 1, { manual: true });
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(curRef.current - 1, { manual: true });
    }
  };

  const activeSlide = SLIDES[cur]!;
  const activePoster = activeSlide.video.poster;
  const activeKey = activeSlide.video.mp4;
  const activeScreen = activeSlide.screen;
  const phoneUi = activeSlide.ui === "phone";
  const phoneVisible = phoneShow && phoneUi;
  const connectVisible = phoneShow && activeScreen === "contact";
  const designVisible = phoneShow && activeScreen === "design";
  const fadeOnKey = onKey ?? activeKey;
  const mediaPlaying =
    !postersOnly &&
    (useAnim || playingKey === activeKey || playingKey === `anim:${activeKey}`);

  return (
    <section
      ref={carRef}
      className={cn(styles.car, (!vis || !ready) && styles.paused)}
      id="car"
      aria-roledescription="carousel"
      aria-label="App walkthrough"
      data-testid="feature-carousel"
      data-anim-fallback={useAnim ? "1" : "0"}
      data-posters-only={postersOnly ? "1" : "0"}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={() => {
        const i = curRef.current >= 0 ? curRef.current : 0;
        playVideo(videoByKey.current.get(SLIDES[i]!.video.mp4));
      }}
      onTouchStart={(e) => {
        touchX0.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchX0.current == null) return;
        const x = e.changedTouches[0]?.clientX;
        if (x == null) return;
        const d = x - touchX0.current;
        if (Math.abs(d) > 50) go(curRef.current + (d < 0 ? 1 : -1), { manual: true });
        touchX0.current = null;
      }}
    >
      <div className={styles.bgs} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={styles.poster}
          src={activePoster}
          alt=""
          decoding="async"
          style={{
            opacity: mediaPlaying ? 0 : 1,
            transition: "opacity .8s",
          }}
          fetchPriority="high"
        />
        {!postersOnly &&
          videos.map((vid, i) => (
            <video
              key={vid.mp4}
              ref={(el) => {
                if (el) {
                  videoByKey.current.set(vid.mp4, el);
                  el.muted = true;
                  el.defaultMuted = true;
                  el.autoplay = true;
                  el.loop = false;
                  el.controls = false;
                  el.removeAttribute("controls");
                  el.removeAttribute("loop");
                  el.setAttribute("muted", "");
                  el.setAttribute("autoplay", "");
                  el.setAttribute("playsinline", "");
                  el.setAttribute("webkit-playsinline", "");
                  if (useAnim) el.style.display = "none";
                  if (i === 0 && firstVideoRef) {
                    (
                      firstVideoRef as { current: HTMLVideoElement | null }
                    ).current = el;
                  }
                  if (i === 0 && curRef.current <= 0) playVideo(el);
                }
              }}
              className={cn(
                styles.bgv,
                !useAnim && fadeOnKey === vid.mp4 && styles.bgvOn,
              )}
              muted
              autoPlay
              playsInline
              loop={false}
              controls={false}
              preload={i === 0 ? "auto" : "metadata"}
              poster={vid.poster}
              disablePictureInPicture
              style={
                {
                  objectPosition:
                    SLIDES.find((s) => s.video.mp4 === vid.mp4)?.focus ||
                    "50% 50%",
                  display: useAnim ? "none" : undefined,
                } as CSSProperties
              }
              onPlaying={() => setPlayingKey(vid.mp4)}
              onLoadedData={(e) => {
                const el = e.currentTarget;
                el.removeAttribute("controls");
                if (
                  el ===
                  videoByKey.current.get(
                    SLIDES[curRef.current >= 0 ? curRef.current : 0]!.video.mp4,
                  )
                ) {
                  playVideo(el);
                }
              }}
            >
              {/* Mobile first; VP9/AV1 then mp4. Phones only pull 640. */}
              {vid.mp4640 ? (
                <>
                  {vid.webm640 ? (
                    <source
                      src={vid.webm640}
                      type="video/webm"
                      media="(max-width:700px)"
                    />
                  ) : null}
                  <source
                    src={vid.mp4640}
                    type="video/mp4"
                    media="(max-width:700px)"
                  />
                </>
              ) : null}
              <source src={vid.webm} type="video/webm" />
              <source src={vid.mp4} type="video/mp4" />
            </video>
          ))}
        {postersOnly
          ? videos.map((vid) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`p-${vid.mp4}`}
                className={cn(
                  styles.bgv,
                  styles.bgi,
                  fadeOnKey === vid.mp4 && styles.bgvOn,
                  styles.posterPan,
                )}
                src={vid.poster}
                alt=""
                decoding="async"
              />
            ))
          : null}
        {useAnim
          ? (() => {
              const slide = SLIDES[cur]!;
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className={cn(styles.bgv, styles.bgi, styles.bgvOn)}
                  src={slide.video.anim}
                  alt=""
                  decoding="async"
                />
              );
            })()
          : null}
      </div>

      <div
        className={cn(
          styles.phs,
          styles.reveal,
          styles.revealOn,
          phoneVisible && styles.phsShow,
        )}
        data-s={activeScreen}
        data-testid="car-phone"
        aria-hidden={!phoneVisible}
      >
        <div className={styles.dev}>
          <i className={styles.sb1} />
          <i className={styles.sb2} />
          <i className={styles.sb3} />
          <div className={styles.scr}>
            <div className={styles.scale}>
              {(
                ["discover", "contact", "measure", "design", "quote"] as const
              ).map((id) => {
                const slide = SLIDES.find((s) => s.screen === id);
                const active = activeScreen === id && phoneVisible;
                return (
                  <div
                    key={`${id}-${active ? playKey : "x"}`}
                    className={cn(
                      styles.sc,
                      active && styles.scOn,
                      active && styles.scPlay,
                    )}
                    data-screen={id}
                    data-testid={`car-screen-${id}`}
                    aria-hidden={!active}
                    inert={!active ? true : undefined}
                  >
                    <PhoneScreen
                      id={id}
                      screenshot={slide?.screenshot || undefined}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <ConnectOverlay
        key={`cx-${playKey}`}
        show={connectVisible}
        play={connectVisible}
      />
      <DesignOverlay
        key={`dx-${playKey}`}
        show={designVisible}
        play={designVisible}
      />

      {/* Copy visible from first paint — not gated on ready */}
      <div className={cn(styles.hh, styles.reveal, styles.revealOn)} data-testid="car-header">
        <h1 style={{ opacity: copyOpacity, transition: "opacity 0.48s cubic-bezier(.4,0,.2,1)" }}>
          {headText.split("\n").map((line, i, arr) => (
            <span key={`${i}-${line}`}>
              {line}
              {i < arr.length - 1 ? <br /> : null}
            </span>
          ))}
          {activeScreen === "measure" || activeScreen === "design" ? (
            <span
              className="ml-2 inline-block align-middle rounded-full border border-white/30 px-2.5 py-0.5 text-[12px] font-medium tracking-normal text-neutral-200"
              data-testid="car-coming-soon"
            >
              Coming soon
            </span>
          ) : null}
        </h1>
        <div className={styles.cap} aria-live="polite" data-testid="car-caption">
          <span
            style={{
              opacity: copyOpacity,
              transition: "opacity 0.48s cubic-bezier(.4,0,.2,1)",
            }}
          >
            {capText}
          </span>
        </div>
        <p
          className="mt-3 text-[12px] text-neutral-400"
          data-testid="car-illustrative"
          style={{
            opacity: copyOpacity,
            transition: "opacity 0.48s cubic-bezier(.4,0,.2,1)",
          }}
        >
          Illustrative example. Companies, contacts and numbers shown are not
          real.
        </p>
      </div>

      <div
        className={styles.tabs}
        role="tablist"
        aria-label="Feature steps"
        aria-hidden
      >
        {SLIDES.map((s, i) => (
          <button
            key={s.label}
            type="button"
            role="tab"
            className={styles.tab}
            aria-label={s.label}
            aria-selected={i === cur}
            data-testid={`car-tab-${i}`}
            onClick={() => go(i, { manual: true })}
          >
            <i />
          </button>
        ))}
      </div>

      <p
        className={cn(styles.soon, styles.reveal, styles.revealOn)}
        data-testid="car-ios-soon"
      >
        {iosUrl ? (
          <Link href={iosUrl} className="underline hover:text-white">
            Download on the App Store
          </Link>
        ) : (
          "iPhone app coming soon to the App Store"
        )}
      </p>
    </section>
  );
}
