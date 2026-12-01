/** 24px stroke icons for commercial sections (1.75 stroke, currentColor). */

type P = { className?: string };

const base = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
};

export function RulerIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M4 20 L20 4" />
      <path d="M7 17 L8.5 15.5 M10 14 L11.5 12.5 M13 11 L14.5 9.5 M16 8 L17.5 6.5" />
    </svg>
  );
}

export function PencilGridIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M4 4 H14 V14 H4 Z" />
      <path d="M4 9 H14 M9 4 V14" opacity={0.5} />
      <path d="M14 10 L19 5 L21 7 L16 12 L14 12 Z" />
    </svg>
  );
}

export function FactoryIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M3 20 V10 L8 14 V10 L13 14 V8 H21 V20 Z" />
      <path d="M16 8 V5 H19 V8" />
    </svg>
  );
}

export function LightningIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M13 2 L5 13 H11 L9 22 L19 10 H13 Z" />
    </svg>
  );
}

export function LiftIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M8 20 V6 H16 V20" />
      <path d="M6 20 H18" />
      <path d="M10 10 H14 M10 14 H14" />
      <path d="M12 6 V3" />
    </svg>
  );
}

export function CheckIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M5 12.5 L10 17.5 L19 7" />
    </svg>
  );
}

export function CameraIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <rect x="3" y="7" width="18" height="13" rx="1" />
      <circle cx="12" cy="13.5" r="3.5" />
      <path d="M8 7 L9.5 4 H14.5 L16 7" />
    </svg>
  );
}

export function CalendarIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <rect x="3" y="5" width="18" height="16" rx="1" />
      <path d="M3 10 H21 M8 3 V7 M16 3 V7" />
    </svg>
  );
}

export function MapPinIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M12 21 C12 21 5 14.5 5 10 A7 7 0 0 1 19 10 C19 14.5 12 21 12 21 Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}
