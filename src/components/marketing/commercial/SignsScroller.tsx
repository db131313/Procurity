"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { signPhotoReady } from "@/lib/commercial/media-availability";
import { SIGN_TYPE_CARDS } from "@/lib/commercial/sign-types";
import { SignStyleArt } from "./quote/SignStyleArt";
import styles from "./SignsScroller.module.css";

const AUTO_PX_PER_SEC = 14;

/**
 * Horizontal "Signs we make" scroller — CSS scroll-snap, drag, arrows, progress,
 * plus a slow seamless auto-scroll that stops permanently on first interaction.
 */
export function SignsScroller() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLUListElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startScroll: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScroll: 0, moved: false });
  const [progress, setProgress] = useState(0);
  const [photoFailed, setPhotoFailed] = useState<Record<string, boolean>>({});
  const [autoStopped, setAutoStopped] = useState(false);
  const [snapOn, setSnapOn] = useState(false);

  const autoStoppedRef = useRef(false);
  const pausedRef = useRef(false);
  const reducedRef = useRef(false);
  const floatLeftRef = useRef(0);
  const rafRef = useRef(0);
  const lastTsRef = useRef(0);
  const loopWidthRef = useRef(0);

  const measureLoopWidth = useCallback(() => {
    const el = trackRef.current;
    if (!el) return 0;
    // Two identical lists; loop width is half of scrollWidth (minus gap symmetry).
    const half = el.scrollWidth / 2;
    loopWidthRef.current = half;
    return half;
  }, []);

  const updateProgress = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const loop = loopWidthRef.current || measureLoopWidth();
    if (loop <= 0) {
      setProgress(1);
      return;
    }
    const pos = ((el.scrollLeft % loop) + loop) % loop;
    setProgress(Math.min(1, Math.max(0, pos / loop)));
  }, [measureLoopWidth]);

  const stopAuto = useCallback(() => {
    if (autoStoppedRef.current) return;
    autoStoppedRef.current = true;
    setAutoStopped(true);
    setSnapOn(true);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    // Snap to nearest card after stopping.
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-sign-card]");
    if (!card) return;
    const step = card.offsetWidth + 16;
    if (step <= 0) return;
    const nearest = Math.round(el.scrollLeft / step) * step;
    el.scrollTo({ left: nearest, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    measureLoopWidth();
    updateProgress();
    el.addEventListener("scroll", updateProgress, { passive: true });
    const ro = new ResizeObserver(() => {
      measureLoopWidth();
      updateProgress();
    });
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", updateProgress);
      ro.disconnect();
    };
  }, [measureLoopWidth, updateProgress]);

  // Intersection + visibility + reduced motion → pause / never start
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncReduced = () => {
      reducedRef.current = mq.matches;
      if (mq.matches) {
        stopAuto();
        setSnapOn(true);
      }
    };
    syncReduced();
    mq.addEventListener("change", syncReduced);

    const io = new IntersectionObserver(
      ([entry]) => {
        pausedRef.current = !entry?.isIntersecting;
      },
      { threshold: 0.05 },
    );
    io.observe(root);

    return () => {
      mq.removeEventListener("change", syncReduced);
      io.disconnect();
    };
  }, [stopAuto]);

  // Auto-scroll rAF loop
  useEffect(() => {
    if (autoStopped || reducedRef.current) return;
    const el = trackRef.current;
    if (!el) return;

    floatLeftRef.current = el.scrollLeft;
    lastTsRef.current = 0;

    const tick = (ts: number) => {
      if (autoStoppedRef.current) return;
      const last = lastTsRef.current || ts;
      lastTsRef.current = ts;
      const dt = Math.min(64, ts - last) / 1000;

      const hidden = document.hidden;
      const offscreen = pausedRef.current;
      if (!hidden && !offscreen && !reducedRef.current) {
        const loop = loopWidthRef.current || measureLoopWidth();
        if (loop > 0) {
          floatLeftRef.current += AUTO_PX_PER_SEC * dt;
          if (floatLeftRef.current >= loop) {
            floatLeftRef.current -= loop;
          }
          el.scrollLeft = floatLeftRef.current;
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, [autoStopped, measureLoopWidth]);

  // First interaction anywhere in #signs block / scroller root stops auto forever
  useEffect(() => {
    const root = rootRef.current;
    const section = document.getElementById("signs");
    const target = section || root;
    if (!target) return;

    const onInteract = () => stopAuto();
    const opts = { capture: true, passive: true } as const;
    target.addEventListener("pointerdown", onInteract, opts);
    target.addEventListener("touchstart", onInteract, opts);
    target.addEventListener("click", onInteract, opts);
    target.addEventListener("wheel", onInteract, opts);
    target.addEventListener("keydown", onInteract, opts);
    target.addEventListener("focusin", onInteract, opts);
    return () => {
      target.removeEventListener("pointerdown", onInteract, opts);
      target.removeEventListener("touchstart", onInteract, opts);
      target.removeEventListener("click", onInteract, opts);
      target.removeEventListener("wheel", onInteract, opts);
      target.removeEventListener("keydown", onInteract, opts);
      target.removeEventListener("focusin", onInteract, opts);
    };
  }, [stopAuto]);

  const scrollByCard = (dir: -1 | 1) => {
    stopAuto();
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>(`[data-sign-card]`);
    const step = card ? card.offsetWidth + 16 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      scrollByCard(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      scrollByCard(-1);
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLUListElement>) => {
    if (e.pointerType === "touch") return;
    const el = trackRef.current;
    if (!el) return;
    stopAuto();
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startScroll: el.scrollLeft,
      moved: false,
    };
    el.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLUListElement>) => {
    const d = dragRef.current;
    const el = trackRef.current;
    if (!d.active || !el) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > 4) d.moved = true;
    el.scrollLeft = d.startScroll - dx;
    floatLeftRef.current = el.scrollLeft;
  };

  const endDrag = (e: ReactPointerEvent<HTMLUListElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    try {
      trackRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const renderCards = (clone: boolean) =>
    SIGN_TYPE_CARDS.map((card, i) => {
      const hasPhoto =
        signPhotoReady(card.hrefSlug) && !photoFailed[card.slug];
      return (
        <li
          key={`${clone ? "c" : "a"}-${card.slug}`}
          className={styles.card}
          data-sign-card={clone ? undefined : true}
          tabIndex={clone ? -1 : 0}
          aria-hidden={clone || undefined}
          {...(clone ? ({ inert: true } as HTMLAttributes<HTMLLIElement>) : {})}
        >
          <div className={styles.media}>
            {hasPhoto ? (
              <Image
                src={card.photo}
                alt=""
                fill
                sizes="(max-width: 820px) 62vw, 300px"
                priority={!clone && i < 2}
                className={styles.photo}
                onError={() =>
                  setPhotoFailed((prev) => ({ ...prev, [card.slug]: true }))
                }
              />
            ) : (
              <div className={styles.art} aria-hidden>
                <SignStyleArt style={card.slug} className={styles.artSvg} />
              </div>
            )}
          </div>
          {clone ? (
            <span className={styles.customize} aria-hidden>
              Customize
            </span>
          ) : (
            <Link
              href={`/customize/${card.hrefSlug}`}
              className={styles.customize}
              onClick={(e) => {
                if (dragRef.current.moved) {
                  e.preventDefault();
                  dragRef.current.moved = false;
                }
              }}
            >
              Customize
            </Link>
          )}
          <h3 className={styles.title}>{card.title}</h3>
          <p className={styles.line}>{card.line}</p>
        </li>
      );
    });

  return (
    <div
      ref={rootRef}
      className={styles.wrap}
      data-testid="signs-scroller"
      data-auto-stopped={autoStopped ? "1" : "0"}
    >
      <div className={styles.head}>
        <div>
          <h2 className={styles.h2}>Every kind of building sign.</h2>
          <p className={styles.srOnly}>From one blade to a full package.</p>
        </div>
        <div className={styles.arrows} aria-hidden={false}>
          <button
            type="button"
            className={styles.arrow}
            aria-label="Previous signs"
            onClick={() => scrollByCard(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            className={styles.arrow}
            aria-label="Next signs"
            onClick={() => scrollByCard(1)}
          >
            ›
          </button>
        </div>
      </div>

      <ul
        ref={trackRef}
        className={styles.track}
        data-snap={snapOn || autoStopped ? "on" : "off"}
        tabIndex={0}
        aria-label="Sign types"
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {renderCards(false)}
        {renderCards(true)}
      </ul>

      <div
        className={styles.progress}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-label="Scroll progress"
      >
        <span style={{ width: `${Math.max(8, progress * 100)}%` }} />
      </div>
    </div>
  );
}
