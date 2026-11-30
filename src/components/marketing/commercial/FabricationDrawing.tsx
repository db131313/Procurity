import styles from "./Commercial.module.css";

/** Router toolpath cutting letter shapes from aluminum. */
export function FabricationDrawing() {
  return (
    <svg
      viewBox="0 0 560 400"
      role="img"
      aria-label="A router cutting letter shapes out of an aluminum sheet"
    >
      <defs>
        <linearGradient id="comm-al" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b3035" />
          <stop offset=".5" stopColor="#3a4046" />
          <stop offset="1" stopColor="#262a2e" />
        </linearGradient>
      </defs>
      <rect width="560" height="400" fill="#0E1012" />
      <rect
        x="40"
        y="50"
        width="480"
        height="300"
        rx="6"
        fill="url(#comm-al)"
        stroke="#fff"
        strokeOpacity=".15"
      />
      <g fill="#fff" fillOpacity=".25">
        <circle cx="56" cy="66" r="3" />
        <circle cx="504" cy="66" r="3" />
        <circle cx="56" cy="334" r="3" />
        <circle cx="504" cy="334" r="3" />
      </g>
      <g fill="none" strokeLinejoin="round">
        <path
          d="M90 300L150 100H200L260 300H212L200 258H150L138 300Z M161 222H189L175 170Z"
          stroke="#fff"
          strokeOpacity=".28"
          strokeWidth="2"
        />
        <path
          d="M310 100H470V142H362V176H448V214H362V300H310Z"
          stroke="#fff"
          strokeOpacity=".28"
          strokeWidth="2"
        />
        <path
          className={styles.cut}
          d="M90 300L150 100H200L260 300H212L200 258H150L138 300Z M161 222H189L175 170Z"
          stroke="#fff"
          strokeWidth="3"
          pathLength="100"
        />
        <path
          className={`${styles.cut} ${styles.cutC2}`}
          d="M310 100H470V142H362V176H448V214H362V300H310Z"
          stroke="#fff"
          strokeWidth="3"
          pathLength="100"
        />
      </g>
      <circle r="7" fill="#fff">
        <animateMotion
          dur="6s"
          repeatCount="indefinite"
          path="M90 300L150 100H200L260 300H212L200 258H150L138 300Z"
        />
      </circle>
      <circle r="16" fill="#fff" opacity=".18">
        <animateMotion
          dur="6s"
          repeatCount="indefinite"
          path="M90 300L150 100H200L260 300H212L200 258H150L138 300Z"
        />
      </circle>
      <g
        fontFamily="Inter,system-ui,sans-serif"
        fontSize="12"
        fontWeight="600"
        fill="#fff"
      >
        <text x="40" y="378" fillOpacity=".6">
          Toolpath, 1/8″ router bit
        </text>
        <text x="520" y="378" textAnchor="end" fillOpacity=".6">
          .080″ aluminum
        </text>
      </g>
    </svg>
  );
}
