import styles from "./Commercial.module.css";

/** Sign lowered into place on a building wall. */
export function InstallationDrawing() {
  return (
    <svg
      viewBox="0 0 560 400"
      role="img"
      aria-label="A sign lowered into position on a building wall by two lifting lines"
    >
      <rect width="560" height="400" fill="#0E1012" />
      <rect x="40" y="40" width="480" height="320" fill="#171A1D" />
      <g stroke="#fff" strokeOpacity=".06">
        <path d="M100 40V360" />
        <path d="M160 40V360" />
        <path d="M220 40V360" />
        <path d="M280 40V360" />
        <path d="M340 40V360" />
        <path d="M400 40V360" />
        <path d="M460 40V360" />
      </g>
      <g
        fill="none"
        stroke="#fff"
        strokeOpacity=".5"
        strokeWidth="1.5"
        strokeDasharray="5 5"
      >
        <rect x="170" y="190" width="220" height="90" rx="3" />
      </g>
      <g fill="#fff">
        <circle cx="182" cy="202" r="4" />
        <circle cx="378" cy="202" r="4" />
        <circle cx="182" cy="268" r="4" />
        <circle cx="378" cy="268" r="4" />
      </g>
      <path d="M0 360H560" stroke="#fff" strokeOpacity=".15" />
      <g className={styles.lift}>
        <path
          d="M200 0V150M360 0V150"
          stroke="#fff"
          strokeOpacity=".7"
          strokeWidth="1.5"
        />
        <rect
          x="170"
          y="150"
          width="220"
          height="90"
          rx="3"
          fill="#0b0d0e"
          stroke="#fff"
          strokeWidth="1.5"
        />
        <g
          fontFamily="Inter,system-ui,sans-serif"
          fontWeight="800"
          letterSpacing="2"
        >
          <g transform="translate(280 215)">
            <text
              x="5.4"
              y="5.4"
              fontSize="54"
              fill="#34373c"
              textAnchor="middle"
              className={styles.sg}
            >
              AF
            </text>
            <text
              x="4.5"
              y="4.5"
              fontSize="54"
              fill="#3f4248"
              textAnchor="middle"
              className={styles.sg}
            >
              AF
            </text>
            <text
              x="3.6"
              y="3.6"
              fontSize="54"
              fill="#4a4e54"
              textAnchor="middle"
              className={styles.sg}
            >
              AF
            </text>
            <text
              x="2.7"
              y="2.7"
              fontSize="54"
              fill="#565a60"
              textAnchor="middle"
              className={styles.sg}
            >
              AF
            </text>
            <text
              x="1.8"
              y="1.8"
              fontSize="54"
              fill="#61666c"
              textAnchor="middle"
              className={styles.sg}
            >
              AF
            </text>
            <text
              x="0.9"
              y="0.9"
              fontSize="54"
              fill="#6c7278"
              textAnchor="middle"
              className={styles.sg}
            >
              AF
            </text>
            <text
              x="0"
              y="0"
              fontSize="54"
              fill="#fff"
              textAnchor="middle"
            >
              AF
            </text>
          </g>
        </g>
        <circle cx="200" cy="150" r="4" fill="#fff" />
        <circle cx="360" cy="150" r="4" fill="#fff" />
      </g>
      <g
        className={styles.chip}
        fontFamily="Inter,system-ui,sans-serif"
        fontSize="12"
        fontWeight="700"
      >
        <rect x="400" y="302" width="104" height="28" rx="14" fill="#fff" />
        <text x="452" y="320" textAnchor="middle" fill="#0B0D0E">
          Level and seated
        </text>
      </g>
    </svg>
  );
}
