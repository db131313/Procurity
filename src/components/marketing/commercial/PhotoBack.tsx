import type { CSSProperties } from "react";
import Image from "next/image";
import { cn } from "@/lib/cn";
import styles from "./Commercial.module.css";

type Props = {
  src: string;
  /** CSS object-position, e.g. "50% 40%" */
  pos: string;
  /** Top wash opacity 0–1 */
  w1: number;
  /** Bottom wash opacity 0–1 */
  w2: number;
  /** Left-to-right dark gradient for hero readability */
  sideWash?: boolean;
  priority?: boolean;
  /** Slow hero scale idle (1 → 1.04 over 8s) */
  kenBurns?: boolean;
  /** Single subtle fade-in for photos */
  fadeIn?: boolean;
};

/** Decorative full-bleed section photo under a dark wash. */
export function PhotoBack({
  src,
  pos,
  w1,
  w2,
  sideWash = false,
  priority = false,
  kenBurns = false,
  fadeIn = false,
}: Props) {
  return (
    <div
      className={cn(
        styles.bgi,
        sideWash && styles.bgiSide,
        kenBurns && styles.bgiKen,
        fadeIn && styles.bgiFade,
      )}
      style={
        {
          "--pos": pos,
          "--w1": w1,
          "--w2": w2,
        } as CSSProperties
      }
      aria-hidden
    >
      <Image
        src={src}
        alt=""
        fill
        sizes="100vw"
        priority={priority}
        className={styles.bgiImg}
      />
      <div className={styles.wash} />
    </div>
  );
}
