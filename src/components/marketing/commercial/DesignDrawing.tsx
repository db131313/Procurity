import styles from "./Commercial.module.css";

/** Technical elevation drawing with dimension lines and material callouts. */
export function DesignDrawing() {
  return (
    <svg
      viewBox="0 0 560 400"
      role="img"
      aria-label="A technical drawing of a sign elevation with dimensions and numbered material notes"
    >
      <defs>
        <pattern
          id="comm-gr"
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M20 0H0V20"
            fill="none"
            stroke="#fff"
            strokeOpacity=".06"
          />
        </pattern>
      </defs>
      <rect width="560" height="400" fill="#0E1012" />
      <rect width="560" height="400" fill="url(#comm-gr)" />
      <g
        fill="none"
        stroke="#fff"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <rect
          x="60"
          y="120"
          width="440"
          height="190"
          rx="3"
          strokeOpacity=".5"
        />
        <rect
          x="84"
          y="146"
          width="392"
          height="86"
          rx="2"
          strokeOpacity=".9"
        />
        <path d="M84 280H250M310 280H476" strokeOpacity=".35" />
      </g>
      <g
        fontFamily="Inter,system-ui,sans-serif"
        fontWeight="800"
        fontSize="46"
        letterSpacing="1"
        fill="none"
        stroke="#fff"
        strokeWidth="1.4"
        textAnchor="middle"
      >
        <text className={styles.dd} x="280" y="206">
          ALDER & FINCH
        </text>
      </g>
      <g
        className={styles.dl2}
        fill="none"
        stroke="#fff"
        strokeWidth="1.2"
        strokeLinecap="round"
      >
        <path d="M84 96H476M84 89V103M476 89V103" />
        <path d="M522 146V232M515 146H529M515 232H529" />
        <path
          d="M60 340H500M60 333V347M500 333V347"
          strokeOpacity=".5"
        />
      </g>
      <g
        fontFamily="Inter,system-ui,sans-serif"
        fontSize="13"
        fontWeight="600"
        fill="#fff"
      >
        <text x="280" y="86" textAnchor="middle">
          13′ 0″
        </text>
        <text
          transform="translate(540 192) rotate(-90)"
          textAnchor="middle"
        >
          2′ 10″
        </text>
        <text x="280" y="362" textAnchor="middle" fillOpacity=".55">
          Storefront width 14′ 6″
        </text>
      </g>
      <g
        fontFamily="Inter,system-ui,sans-serif"
        fontSize="12"
        fill="#C9CCCF"
      >
        <g>
          <circle cx="120" cy="146" r="11" fill="#fff" />
          <text
            x="120"
            y="150"
            textAnchor="middle"
            fill="#0B0D0E"
            fontWeight="700"
          >
            1
          </text>
          <path
            d="M120 135V110"
            stroke="#fff"
            strokeOpacity=".6"
          />
          <text x="30" y="40" fontWeight="600" fill="#fff">
            1  Painted aluminum returns
          </text>
        </g>
        <g>
          <circle cx="280" cy="232" r="11" fill="#fff" />
          <text
            x="280"
            y="236"
            textAnchor="middle"
            fill="#0B0D0E"
            fontWeight="700"
          >
            2
          </text>
          <path
            d="M280 243V262"
            stroke="#fff"
            strokeOpacity=".6"
          />
          <text x="30" y="58" fontWeight="600" fill="#fff">
            2  3/16″ acrylic faces
          </text>
        </g>
        <g>
          <circle cx="440" cy="146" r="11" fill="#fff" />
          <text
            x="440"
            y="150"
            textAnchor="middle"
            fill="#0B0D0E"
            fontWeight="700"
          >
            3
          </text>
          <text x="330" y="40" fontWeight="600" fill="#fff">
            3  White LED modules
          </text>
        </g>
        <g>
          <circle cx="84" cy="310" r="11" fill="#fff" />
          <text
            x="84"
            y="314"
            textAnchor="middle"
            fill="#0B0D0E"
            fontWeight="700"
          >
            4
          </text>
          <text x="330" y="58" fontWeight="600" fill="#fff">
            4  1/2″ stainless anchors
          </text>
        </g>
      </g>
    </svg>
  );
}
