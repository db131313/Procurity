"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "./Commercial.module.css";

type Props = {
  children: ReactNode;
  className?: string;
  /** When true, also marks nested draw targets as in view. */
  as?: "div" | "section" | "li";
};

/**
 * Adds `.inView` once when scrolled into view (IntersectionObserver).
 * Honors prefers-reduced-motion by applying immediately.
 */
export function CommercialReveal({
  children,
  className,
  as: Tag = "div",
}: Props) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      el.classList.add(styles.inView);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            el.classList.add(styles.inView);
            io.disconnect();
            break;
          }
        }
      },
      { threshold: 0.28, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={cn(styles.reveal, className)}
    >
      {children}
    </Tag>
  );
}
