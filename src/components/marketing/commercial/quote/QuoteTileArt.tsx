/** Outline / texture tile art for place, lighting, mount, materials, conditions. */

type P = { className?: string };

const s = {
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 1.1,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function ExteriorPlaceArt({ className }: P) {
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden>
      <rect x={10} y={18} width={100} height={44} {...s} />
      <rect x={18} y={28} width={28} height={22} {...s} />
      <rect x={54} y={28} width={28} height={22} {...s} />
      <rect x={90} y={28} width={12} height={34} {...s} />
      <rect x={30} y={12} width={48} height={12} {...s} />
      <line x1={10} y1={62} x2={110} y2={62} {...s} />
    </svg>
  );
}

export function InteriorPlaceArt({ className }: P) {
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden>
      <path d="M10 62 L10 20 L60 8 L110 20 L110 62" {...s} />
      <line x1={10} y1={62} x2={110} y2={62} {...s} />
      <rect x={42} y={28} width={36} height={14} {...s} />
      <line x1={48} y1={35} x2={72} y2={35} {...s} />
    </svg>
  );
}

export function LightingNoneArt({ className }: P) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <path
        d="M28 58 V22 H40 C52 22 56 30 56 38 C56 46 52 58 40 58 Z M34 50 H40 C46 50 48 46 48 38 C48 30 46 30 40 30 H34 Z"
        {...s}
      />
    </svg>
  );
}

export function LightingInternalArt({ className }: P) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <path
        d="M28 58 V22 H40 C52 22 56 30 56 38 C56 46 52 58 40 58 Z M34 50 H40 C46 50 48 46 48 38 C48 30 46 30 40 30 H34 Z"
        {...s}
      />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const r = (deg * Math.PI) / 180;
        return (
          <line
            key={deg}
            x1={42 + Math.cos(r) * 22}
            y1={40 + Math.sin(r) * 22}
            x2={42 + Math.cos(r) * 28}
            y2={40 + Math.sin(r) * 28}
            {...s}
            strokeWidth={0.9}
          />
        );
      })}
    </svg>
  );
}

export function LightingHaloArt({ className }: P) {
  const dots = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return (
      <circle
        key={i}
        cx={42 + Math.cos(a) * 24}
        cy={40 + Math.sin(a) * 20}
        r={0.8}
        fill="currentColor"
      />
    );
  });
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      {dots}
      <path
        d="M28 58 V22 H40 C52 22 56 30 56 38 C56 46 52 58 40 58 Z M34 50 H40 C46 50 48 46 48 38 C48 30 46 30 40 30 H34 Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

export function LightingExternalArt({ className }: P) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <path
        d="M28 58 V28 H40 C50 28 54 34 54 40 C54 46 50 56 40 56 Z M34 50 H40 C44 50 46 46 46 40 C46 34 44 34 40 34 H34 Z"
        {...s}
      />
      <circle cx={58} cy={18} r={4} {...s} />
      <line x1={58} y1={22} x2={58} y2={26} {...s} />
      <path d="M48 30 L68 30 L62 52 L54 52 Z" {...s} strokeDasharray="2 2" />
    </svg>
  );
}

function Turbulence({ id, base = 0.9 }: { id: string; base?: number }) {
  return (
    <filter id={id}>
      <feTurbulence type="fractalNoise" baseFrequency={base} numOctaves={3} stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
  );
}

export function MountTexture({
  kind,
  className,
}: {
  kind: string;
  className?: string;
}) {
  const id = `mt-${kind}`;
  if (kind === "brick") {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden>
        {Array.from({ length: 5 }, (_, row) =>
          Array.from({ length: 4 }, (_, col) => {
            const offset = row % 2 ? 10 : 0;
            return (
              <rect
                key={`${row}-${col}`}
                x={4 + col * 18 + offset}
                y={6 + row * 14}
                width={16}
                height={12}
                {...s}
                strokeWidth={0.9}
              />
            );
          }),
        )}
      </svg>
    );
  }
  if (kind === "glass") {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden>
        <rect x={8} y={8} width={64} height={64} {...s} />
        <line x1={12} y1={20} x2={40} y2={12} {...s} opacity={0.5} />
        <line x1={20} y1={68} x2={68} y2={28} {...s} opacity={0.35} />
      </svg>
    );
  }
  if (kind === "ground") {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden>
        <line x1={8} y1={40} x2={72} y2={40} {...s} />
        <rect x={28} y={28} width={24} height={12} {...s} />
        <path d="M24 40 L24 56 L56 56 L56 40" {...s} strokeDasharray="2 2" />
        {Array.from({ length: 8 }, (_, i) => (
          <line
            key={i}
            x1={12 + i * 8}
            y1={56}
            x2={8 + i * 8}
            y2={62}
            {...s}
            strokeWidth={0.8}
          />
        ))}
      </svg>
    );
  }
  if (kind === "not_sure") {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden>
        <circle cx={40} cy={40} r={18} {...s} />
        <path d="M32 36 C32 28 48 28 48 36 C48 42 40 42 40 48" {...s} />
        <circle cx={40} cy={56} r={1.5} fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <defs>
        <Turbulence id={id} base={kind === "stucco" ? 1.2 : kind === "wood" ? 0.4 : 0.7} />
      </defs>
      <rect x="0" y="0" width="80" height="80" filter={`url(#${id})`} opacity={0.55} />
      <rect x="4" y="4" width="72" height="72" {...s} />
      {kind === "metal" ? (
        <>
          <line x1="12" y1="20" x2="68" y2="20" {...s} opacity={0.4} />
          <line x1="12" y1="40" x2="68" y2="40" {...s} opacity={0.4} />
          <line x1="12" y1="60" x2="68" y2="60" {...s} opacity={0.4} />
        </>
      ) : null}
      {kind === "wood" ? (
        <>
          <path d="M10 20 Q40 16 70 22" {...s} opacity={0.5} />
          <path d="M10 40 Q40 36 70 42" {...s} opacity={0.5} />
          <path d="M10 60 Q40 56 70 62" {...s} opacity={0.5} />
        </>
      ) : null}
    </svg>
  );
}

export function MaterialSwatch({
  kind,
  className,
}: {
  kind: string;
  className?: string;
}) {
  const fills: Record<string, string> = {
    aluminum: "#C0C4C8",
    acrylic: "#E8EEF4",
    stainless: "#A8AEB4",
    brass: "#B5A06A",
    wood: "#8B6914",
    pvc: "#D8DADF",
    not_sure: "#F3F4F5",
  };
  const fill = fills[kind] ?? "#F3F4F5";
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <defs>
        <linearGradient id={`ms-${kind}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="50%" stopColor={fill} />
          <stop offset="100%" stopColor="#000" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="80" height="80" fill={`url(#ms-${kind})`} />
      <rect x="1" y="1" width="78" height="78" {...s} strokeWidth={1} />
    </svg>
  );
}

export function FinishSwatch({
  kind,
  className,
}: {
  kind: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      {kind === "brushed" ? (
        Array.from({ length: 16 }, (_, i) => (
          <line
            key={i}
            x1={4}
            y1={6 + i * 4.5}
            x2={76}
            y2={6 + i * 4.5}
            stroke="currentColor"
            strokeWidth={0.6}
            opacity={0.35}
          />
        ))
      ) : kind === "polished" ? (
        <>
          <rect x="0" y="0" width="80" height="80" fill="#DDE1E5" />
          <line x1="10" y1="10" x2="50" y2="4" stroke="#fff" strokeWidth="3" opacity="0.7" />
        </>
      ) : kind === "matte" ? (
        <rect x="0" y="0" width="80" height="80" fill="#2A2E31" />
      ) : kind === "painted" ? (
        <rect x="0" y="0" width="80" height="80" fill="#1a1a1a" />
      ) : (
        <rect x="0" y="0" width="80" height="80" fill="#F3F4F5" stroke="currentColor" />
      )}
      <rect x="1" y="1" width="78" height="78" {...s} strokeWidth={1} />
    </svg>
  );
}

export function ConditionArt({
  kind,
  className,
}: {
  kind: string;
  className?: string;
}) {
  if (kind === "salt_air") {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden>
        <path d="M8 50 Q20 40 32 50 Q44 60 56 50 Q68 40 72 48" {...s} />
        <circle cx={24} cy={28} r={1} fill="currentColor" />
        <circle cx={40} cy={22} r={1.2} fill="currentColor" />
        <circle cx={56} cy={30} r={0.9} fill="currentColor" />
        <circle cx={48} cy={36} r={0.8} fill="currentColor" />
      </svg>
    );
  }
  if (kind === "high_wind") {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden>
        <path d="M10 28 H50 C60 28 60 40 50 40 H20" {...s} />
        <path d="M10 44 H58 C68 44 68 56 58 56 H24" {...s} />
        <path d="M10 60 H42 C50 60 50 70 42 70" {...s} />
      </svg>
    );
  }
  if (kind === "heavy_snow") {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden>
        {[20, 40, 60].map((x) =>
          [22, 40, 58].map((y) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
              <line x1={-5} y1={0} x2={5} y2={0} {...s} strokeWidth={0.8} />
              <line x1={0} y1={-5} x2={0} y2={5} {...s} strokeWidth={0.8} />
              <line x1={-3.5} y1={-3.5} x2={3.5} y2={3.5} {...s} strokeWidth={0.8} />
              <line x1={-3.5} y1={3.5} x2={3.5} y2={-3.5} {...s} strokeWidth={0.8} />
            </g>
          )),
        )}
      </svg>
    );
  }
  if (kind === "full_sun") {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden>
        <circle cx={40} cy={40} r={12} {...s} />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => {
          const r = (d * Math.PI) / 180;
          return (
            <line
              key={d}
              x1={40 + Math.cos(r) * 18}
              y1={40 + Math.sin(r) * 18}
              x2={40 + Math.cos(r) * 28}
              y2={40 + Math.sin(r) * 28}
              {...s}
            />
          );
        })}
      </svg>
    );
  }
  if (kind === "busy_sidewalk") {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden>
        <circle cx={28} cy={28} r={5} {...s} />
        <path d="M28 34 V48 L20 62 M28 48 L36 62 M20 42 H36" {...s} />
        <circle cx={56} cy={26} r={5} {...s} />
        <path d="M56 32 V46 L48 62 M56 46 L64 62 M48 40 H64" {...s} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <rect x={16} y={20} width={48} height={40} {...s} />
      <path d="M16 28 H64 M28 20 V60" {...s} />
      <path d="M36 36 H52 M36 44 H48" {...s} />
    </svg>
  );
}

export const COLOR_SWATCHES: Record<string, string> = {
  black: "#111111",
  white: "#F7F7F7",
  silver: "#C0C4C8",
  navy: "#1B2A4A",
  blue: "#2563EB",
  red: "#DC2626",
  orange: "#EA580C",
  gold: "#C9A227",
  green: "#15803D",
  brand: "url(#brand-diag)",
};
