import type { CSSProperties } from "react";
import Image from "next/image";
import styles from "./Commercial.module.css";

type Props = {
  src: string;
  /** CSS object-position, e.g. "50% 40%" */
  pos: string;
  /** Top wash opacity 0–1 */
  w1: number;
  /** Bottom wash opacity 0–1 */
  w2: number;
};

/** Decorative full-bleed section photo under a dark wash. */
export function PhotoBack({ src, pos, w1, w2 }: Props) {
  return (
    <div
      className={styles.bgi}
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
        priority={false}
        className={styles.bgiImg}
      />
      <div className={styles.wash} />
    </div>
  );
}
