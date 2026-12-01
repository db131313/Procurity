"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import styles from "./dashboard.module.css";

type Props = {
  lat: number;
  lng: number;
  projectId: string;
  address: string;
};

type MetaResponse = {
  available?: boolean;
  imagePath?: string | null;
};

const cacheKey = (id: string) => `pc-street-thumb:${id}`;

function readCache(id: string): string | null | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = sessionStorage.getItem(cacheKey(id));
    if (raw == null) return undefined;
    if (raw === "") return null;
    return raw;
  } catch {
    return undefined;
  }
}

function writeCache(id: string, path: string | null) {
  try {
    sessionStorage.setItem(cacheKey(id), path ?? "");
  } catch {
    /* ignore quota */
  }
}

export function StreetThumb({ lat, lng, projectId, address }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [src, setSrc] = useState<string | null>(() => {
    const cached = readCache(projectId);
    return cached === undefined ? null : cached;
  });
  const [ready, setReady] = useState(() => readCache(projectId) !== undefined);
  const loadedRef = useRef(ready);

  useEffect(() => {
    if (loadedRef.current) return;
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const ac = new AbortController();

    async function load() {
      if (loadedRef.current) return;
      loadedRef.current = true;
      try {
        const qs = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          projectId,
        });
        const res = await fetch(`/api/streetview?${qs.toString()}`, {
          credentials: "same-origin",
          signal: ac.signal,
        });
        if (!res.ok) {
          writeCache(projectId, null);
          if (!cancelled) {
            setSrc(null);
            setReady(true);
          }
          return;
        }
        const meta = (await res.json()) as MetaResponse;
        const path =
          meta.available && meta.imagePath ? meta.imagePath : null;
        writeCache(projectId, path);
        if (!cancelled) {
          setSrc(path);
          setReady(true);
        }
      } catch {
        if (!cancelled && !ac.signal.aborted) {
          writeCache(projectId, null);
          setSrc(null);
          setReady(true);
        }
      }
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          void load();
        }
      },
      { rootMargin: "120px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      ac.abort();
      io.disconnect();
    };
  }, [lat, lng, projectId]);

  return (
    <div
      ref={ref}
      className={styles.thumb}
      title={src ? "Imagery © Google" : undefined}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className={styles.thumbImg}
          src={src}
          alt={`Street-level photo of ${address}`}
          loading="lazy"
          width={88}
          height={64}
        />
      ) : (
        <div className={styles.thumbPlaceholder} aria-hidden={!ready}>
          <MapPin size={20} strokeWidth={1.75} />
        </div>
      )}
    </div>
  );
}
