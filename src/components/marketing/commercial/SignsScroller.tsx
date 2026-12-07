"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { SIGN_TYPE_CARDS } from "@/lib/commercial/sign-types";
import { SignStyleArt } from "./quote/SignStyleArt";
import styles from "./SignsScroller.module.css";

function photoExistsCache() {
  // Per-session cache so we don't HEAD every scroll remount.
  return (globalThis as unknown as { __pcSignPhotos?: Map<string, boolean> })
    .__pcSignPhotos;
}

function setPhotoCache(map: Map<string, boolean>) {
  (globalThis as unknown as { __pcSignPhotos?: Map<string, boolean> }).__pcSignPhotos =
    map;
}

/**
 * Horizontal "Signs we make" scroller — CSS scroll-snap, drag, arrows, progress.
 */
export function SignsScroller() {
  const trackRef = useRef<HTMLUListElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startScroll: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScroll: 0, moved: false });
  const [progress, setProgress] = useState(0);
  const [photos, setPhotos] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    const cached = photoExistsCache();
    if (cached && cached.size === SIGN_TYPE_CARDS.length) {
      const next: Record<string, boolean> = {};
      for (const c of SIGN_TYPE_CARDS) next[c.slug] = Boolean(cached.get(c.photo));
      setPhotos(next);
      return;
    }
    void (async () => {
      const map = new Map<string, boolean>();
      await Promise.all(
        SIGN_TYPE_CARDS.map(async (c) => {
          try {
            const res = await fetch(c.photo, { method: "HEAD" });
            map.set(c.photo, res.ok);
          } catch {
            map.set(c.photo, false);
          }
        }),
      );
      if (cancelled) return;
      setPhotoCache(map);
      const next: Record<string, boolean> = {};
      for (const c of SIGN_TYPE_CARDS) next[c.slug] = Boolean(map.get(c.photo));
      setPhotos(next);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateProgress = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setProgress(max <= 0 ? 1 : Math.min(1, Math.max(0, el.scrollLeft / max)));
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    updateProgress();
    el.addEventListener("scroll", updateProgress, { passive: true });
    const ro = new ResizeObserver(updateProgress);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", updateProgress);
      ro.disconnect();
    };
  }, [updateProgress]);

  const scrollByCard = (dir: -1 | 1) => {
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

  return (
    <div className={styles.wrap} data-testid="signs-scroller">
      <div className={styles.head}>
        <div>
          <h2 className={styles.h2}>Every kind of building sign.</h2>
          <p className={styles.lede}>From one blade to a full package.</p>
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
        tabIndex={0}
        aria-label="Sign types"
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {SIGN_TYPE_CARDS.map((card, i) => {
          const hasPhoto = photos[card.slug];
          return (
            <li
              key={card.slug}
              className={styles.card}
              data-sign-card
              tabIndex={0}
            >
              <div className={styles.media}>
                {hasPhoto ? (
                  <Image
                    src={card.photo}
                    alt=""
                    fill
                    sizes="(max-width: 820px) 78vw, 380px"
                    priority={i < 2}
                    className={styles.photo}
                  />
                ) : (
                  <div className={styles.art} aria-hidden>
                    <SignStyleArt style={card.slug} className={styles.artSvg} />
                  </div>
                )}
              </div>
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
              <h3 className={styles.title}>{card.title}</h3>
              <p className={styles.line}>{card.line}</p>
            </li>
          );
        })}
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
