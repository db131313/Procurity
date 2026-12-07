"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/cn";
import styles from "./SignageHeroMedia.module.css";

const POSTER = "/commercial/install-letters.jpg";
/** TODO(owner media): replace with encoded outputs from scripts/encode-hero.sh */
const DESK_MP4 = "/commercial/hero/install.v2.1280.mp4";
const MOB_MP4 = "/commercial/hero/install.v2.640.mp4";
const DESK_WEBM = "/commercial/hero/install.v2.1280.webm";
const MOB_WEBM = "/commercial/hero/install.v2.640.webm";

/**
 * Full-bleed hero media: poster first, then muted looping video when assets
 * and connection allow. Falls back to a slow CSS pan on the poster when video
 * is missing, reduced-motion, or saveData.
 */
export function SignageHeroMedia() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [useVideo, setUseVideo] = useState(false);
  const [posterOnly, setPosterOnly] = useState(true);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData =
      "connection" in navigator &&
      Boolean(
        (navigator as Navigator & { connection?: { saveData?: boolean } })
          .connection?.saveData,
      );
    if (reduced || saveData) {
      setPosterOnly(true);
      setUseVideo(false);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const probe = await fetch(DESK_MP4, { method: "HEAD" });
        if (cancelled) return;
        if (!probe.ok) {
          setPosterOnly(true);
          setUseVideo(false);
          return;
        }
        setPosterOnly(false);
        setUseVideo(true);
      } catch {
        if (!cancelled) {
          setPosterOnly(true);
          setUseVideo(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    const root = rootRef.current;
    if (!useVideo || !v || !root) return;

    const sync = () => {
      if (document.hidden || !root.isConnected) {
        v.pause();
        return;
      }
      const rect = root.getBoundingClientRect();
      const onScreen = rect.bottom > 0 && rect.top < window.innerHeight;
      if (onScreen) {
        void v.play().catch(() => {});
      } else {
        v.pause();
      }
    };

    sync();
    const io = new IntersectionObserver(sync, { threshold: 0.15 });
    io.observe(root);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [useVideo]);

  return (
    <div
      ref={rootRef}
      className={cn(styles.root, posterOnly && styles.pan)}
      aria-hidden
      data-testid="signage-hero-media"
    >
      {/* Server-friendly LCP poster */}
      <Image
        src={POSTER}
        alt=""
        fill
        priority
        fetchPriority="high"
        sizes="100vw"
        className={styles.poster}
      />
      <div className={styles.overlay} />
      {useVideo ? (
        <video
          ref={videoRef}
          className={styles.video}
          muted
          loop
          playsInline
          preload="metadata"
          poster={POSTER}
        >
          <source
            media="(max-width: 640px)"
            src={MOB_WEBM}
            type="video/webm"
          />
          <source
            media="(max-width: 640px)"
            src={MOB_MP4}
            type="video/mp4"
          />
          <source src={DESK_WEBM} type="video/webm" />
          <source src={DESK_MP4} type="video/mp4" />
        </video>
      ) : null}
    </div>
  );
}
