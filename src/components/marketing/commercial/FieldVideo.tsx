"use client";

import styles from "./Commercial.module.css";

/** Portrait field clip — muted via ref so iOS will autoplay. */
export function FieldVideo() {
  return (
    <div className={styles.vcard}>
      <video
        autoPlay
        loop
        playsInline
        preload="auto"
        poster="/home/field-3.jpg"
        aria-hidden
        ref={(el) => {
          if (!el) return;
          el.muted = true;
          void el.play().catch(() => {});
        }}
      >
        <source src="/home/field-3.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
