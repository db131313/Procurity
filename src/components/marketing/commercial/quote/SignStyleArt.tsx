/** Architectural outline drawings for sign-style picture tiles (viewBox 120×80). */

type ArtProps = { className?: string; title?: string };

const stroke = {
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 1.1,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function Ground({ y = 68 }: { y?: number }) {
  return (
    <>
      <line x1="8" y1={y} x2="112" y2={y} {...stroke} />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1={12 + i * 8}
          y1={y}
          x2={8 + i * 8}
          y2={y + 4}
          {...stroke}
          strokeWidth={0.8}
        />
      ))}
    </>
  );
}

function Dim({
  x1,
  y1,
  x2,
  y2,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}) {
  const horiz = Math.abs(y2 - y1) < 0.5;
  return (
    <g opacity={0.7}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} {...stroke} strokeWidth={0.7} />
      {horiz ? (
        <>
          <line x1={x1} y1={y1 - 2} x2={x1} y2={y1 + 2} {...stroke} strokeWidth={0.7} />
          <line x1={x2} y1={y2 - 2} x2={x2} y2={y2 + 2} {...stroke} strokeWidth={0.7} />
        </>
      ) : (
        <>
          <line x1={x1 - 2} y1={y1} x2={x1 + 2} y2={y1} {...stroke} strokeWidth={0.7} />
          <line x1={x2 - 2} y1={y2} x2={x2 + 2} y2={y2} {...stroke} strokeWidth={0.7} />
        </>
      )}
    </g>
  );
}

function WallHatch({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const lines = [];
  for (let i = 0; i < 6; i++) {
    lines.push(
      <line
        key={i}
        x1={x + 2}
        y1={y + 4 + i * ((h - 8) / 5)}
        x2={x + w - 2}
        y2={y + 4 + i * ((h - 8) / 5)}
        {...stroke}
        strokeWidth={0.55}
        opacity={0.45}
      />,
    );
  }
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} {...stroke} />
      {lines}
    </g>
  );
}

export function ChannelLettersArt({ className, title }: ArtProps) {
  return (
    <svg viewBox="0 0 120 80" className={className} role="img" aria-hidden={!title}>
      {title ? <title>{title}</title> : null}
      <WallHatch x={8} y={10} w={104} h={50} />
      <path d="M28 48 V28 H36 L44 48 H38 L36.5 44 H31.5 L30 48 Z M32.2 38 H35.8 L34 32 Z" {...stroke} />
      <rect x={52} y={28} width={14} height={20} rx={0} {...stroke} />
      <path d="M78 48 V28 H90 V34 H84 V36 H89 V42 H84 V48 Z" {...stroke} />
      <Dim x1={28} y1={54} x2={92} y2={54} />
      <Ground />
    </svg>
  );
}

export function HaloLitArt({ className, title }: ArtProps) {
  const dots = [];
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2;
    dots.push(
      <circle
        key={a}
        cx={60 + Math.cos(ang) * 18}
        cy={36 + Math.sin(ang) * 14}
        r={0.7}
        fill="currentColor"
      />,
    );
  }
  return (
    <svg viewBox="0 0 120 80" className={className} role="img" aria-hidden={!title}>
      {title ? <title>{title}</title> : null}
      <WallHatch x={8} y={10} w={104} h={50} />
      {dots}
      <path
        d="M52 48 V24 H62 C70 24 74 30 74 36 C74 42 70 48 62 48 Z M58 42 H62 C66 42 68 40 68 36 C68 32 66 30 62 30 H58 Z"
        fill="currentColor"
        stroke="none"
      />
      <Ground />
    </svg>
  );
}

export function MonumentArt({ className, title }: ArtProps) {
  return (
    <svg viewBox="0 0 120 80" className={className} role="img" aria-hidden={!title}>
      {title ? <title>{title}</title> : null}
      <path d="M40 58 L40 28 L80 28 L80 58" {...stroke} />
      <rect x={36} y={58} width={48} height={6} {...stroke} />
      <line x1={36} y1={64} x2={36} y2={70} {...stroke} strokeDasharray="2 2" />
      <line x1={84} y1={64} x2={84} y2={70} {...stroke} strokeDasharray="2 2" />
      <line x1={36} y1={70} x2={84} y2={70} {...stroke} strokeDasharray="2 2" />
      <line x1={48} y1={38} x2={72} y2={38} {...stroke} />
      <line x1={52} y1={44} x2={68} y2={44} {...stroke} />
      <Dim x1={40} y1={22} x2={80} y2={22} />
      <Ground y={72} />
    </svg>
  );
}

export function PylonArt({ className, title }: ArtProps) {
  return (
    <svg viewBox="0 0 120 80" className={className} role="img" aria-hidden={!title}>
      {title ? <title>{title}</title> : null}
      <rect x={50} y={12} width={20} height={48} {...stroke} />
      <rect x={44} y={12} width={32} height={18} {...stroke} />
      <line x1={48} y1={20} x2={72} y2={20} {...stroke} />
      <line x1={58} y1={60} x2={58} y2={68} {...stroke} />
      <line x1={62} y1={60} x2={62} y2={68} {...stroke} />
      <line x1={50} y1={68} x2={70} y2={68} {...stroke} strokeDasharray="2 2" />
      <Dim x1={96} y1={12} x2={96} y2={60} />
      <Ground />
    </svg>
  );
}

export function BladeArt({ className, title }: ArtProps) {
  return (
    <svg viewBox="0 0 120 80" className={className} role="img" aria-hidden={!title}>
      {title ? <title>{title}</title> : null}
      <WallHatch x={8} y={8} w={40} h={54} />
      <rect x={48} y={22} width={36} height={28} {...stroke} />
      <line x1={48} y1={28} x2={84} y2={28} {...stroke} />
      <line x1={48} y1={44} x2={84} y2={44} {...stroke} />
      <line x1={44} y1={30} x2={48} y2={30} {...stroke} />
      <line x1={44} y1={42} x2={48} y2={42} {...stroke} />
      <Dim x1={48} y1={56} x2={84} y2={56} />
      <Ground />
    </svg>
  );
}

export function CabinetArt({ className, title }: ArtProps) {
  return (
    <svg viewBox="0 0 120 80" className={className} role="img" aria-hidden={!title}>
      {title ? <title>{title}</title> : null}
      <WallHatch x={8} y={10} w={70} h={50} />
      <rect x={22} y={24} width={42} height={22} {...stroke} />
      <line x1={28} y1={35} x2={58} y2={35} {...stroke} />
      {/* side section */}
      <rect x={88} y={24} width={14} height={22} {...stroke} />
      <line x1={91} y1={24} x2={91} y2={46} {...stroke} strokeWidth={0.7} />
      <line x1={99} y1={24} x2={99} y2={46} {...stroke} strokeWidth={0.7} />
      <Ground />
    </svg>
  );
}

export function DimensionalArt({ className, title }: ArtProps) {
  return (
    <svg viewBox="0 0 120 80" className={className} role="img" aria-hidden={!title}>
      {title ? <title>{title}</title> : null}
      <WallHatch x={8} y={10} w={104} h={50} />
      <path d="M40 48 V26 H54 V32 H46 V48 Z" {...stroke} />
      <path d="M44 46 V24 H58 V30 H50 V46 Z" {...stroke} opacity={0.55} />
      <path d="M62 48 V26 H72 C80 26 84 32 84 37 C84 42 80 48 72 48 Z" {...stroke} />
      <path
        d="M66 46 V24 H76 C84 24 88 30 88 35 C88 40 84 46 76 46 Z"
        {...stroke}
        opacity={0.55}
      />
      <Ground />
    </svg>
  );
}

export function WindowGraphicsArt({ className, title }: ArtProps) {
  return (
    <svg viewBox="0 0 120 80" className={className} role="img" aria-hidden={!title}>
      {title ? <title>{title}</title> : null}
      <rect x={20} y={14} width={80} height={48} {...stroke} />
      <line x1={60} y1={14} x2={60} y2={62} {...stroke} />
      <line x1={20} y1={38} x2={100} y2={38} {...stroke} />
      <rect x={28} y={22} width={24} height={10} {...stroke} strokeDasharray="2 1.5" />
      <rect x={68} y={44} width={24} height={10} {...stroke} strokeDasharray="2 1.5" />
      <Ground />
    </svg>
  );
}

export function WayfindingArt({ className, title }: ArtProps) {
  return (
    <svg viewBox="0 0 120 80" className={className} role="img" aria-hidden={!title}>
      {title ? <title>{title}</title> : null}
      <line x1={36} y1={18} x2={36} y2={64} {...stroke} />
      <rect x={36} y={18} width={40} height={12} {...stroke} />
      <rect x={36} y={34} width={32} height={10} {...stroke} />
      <path d="M70 23 L78 24 L70 25" {...stroke} />
      <path d="M62 38 L68 39 L62 40" {...stroke} />
      <circle cx={36} cy={64} r={3} {...stroke} />
      <Ground />
    </svg>
  );
}

const MAP = {
  channel_letters: ChannelLettersArt,
  halo_lit: HaloLitArt,
  monument: MonumentArt,
  pylon: PylonArt,
  blade: BladeArt,
  cabinet: CabinetArt,
  dimensional: DimensionalArt,
  window_graphics: WindowGraphicsArt,
  wayfinding: WayfindingArt,
} as const;

export function SignStyleArt({
  style,
  className,
}: {
  style: keyof typeof MAP;
  className?: string;
}) {
  const Comp = MAP[style];
  return <Comp className={className} />;
}
