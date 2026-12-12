"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

export type AnchorPlacement =
  | "right-center"
  | "right-end"
  | "below-right"
  | "above-right";

type Coords = { top: number; left: number };

type PanelBox = {
  top: number;
  left: number;
  transform: string;
  maxHeight: number;
};

const VIEWPORT_PAD = 12;

function computeCoords(
  rect: DOMRect,
  placement: AnchorPlacement,
  gap: number,
): Coords {
  if (placement === "right-center") {
    return {
      left: Math.round(rect.right + gap),
      top: Math.round(rect.top + rect.height / 2),
    };
  }
  if (placement === "right-end") {
    return {
      left: Math.round(rect.right + gap),
      top: Math.round(rect.bottom),
    };
  }
  if (placement === "above-right") {
    return {
      left: Math.round(rect.right),
      top: Math.round(rect.top - gap),
    };
  }
  return {
    left: Math.round(rect.right),
    top: Math.round(rect.bottom + gap),
  };
}

function coordsKey(coords: Coords | null): string {
  return coords ? `${coords.top},${coords.left}` : "";
}

function parseCoords(key: string): Coords | null {
  if (!key) return null;
  const [top, left] = key.split(",").map(Number);
  if (!Number.isFinite(top) || !Number.isFinite(left)) return null;
  return { top, left };
}

function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/** Live fixed coords for an anchor; updates on scroll/resize while active. */
function useAnchorCoords(
  anchorRef: RefObject<HTMLElement | null>,
  active: boolean,
  placement: AnchorPlacement,
  gap: number,
): Coords | null {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!active) return () => {};
      window.addEventListener("resize", onStoreChange);
      window.addEventListener("scroll", onStoreChange, true);
      const id = window.requestAnimationFrame(onStoreChange);
      return () => {
        window.cancelAnimationFrame(id);
        window.removeEventListener("resize", onStoreChange);
        window.removeEventListener("scroll", onStoreChange, true);
      };
    },
    [active],
  );

  const getSnapshot = useCallback(() => {
    if (!active) return "";
    const el = anchorRef.current;
    if (!el) return "";
    return coordsKey(
      computeCoords(el.getBoundingClientRect(), placement, gap),
    );
  }, [active, anchorRef, placement, gap]);

  const getServerSnapshot = useCallback(() => "", []);

  return parseCoords(
    useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot),
  );
}

function defaultTransform(placement: AnchorPlacement): string {
  if (placement === "right-center") return "translateY(-50%)";
  if (placement === "right-end") return "translateY(-100%)";
  if (placement === "above-right") return "translate(-100%, -100%)";
  return "translateX(-100%)";
}

/**
 * Clamp a below-right panel so it stays inside the viewport (flip/shift).
 * Anchor's right edge is the preferred right edge of the panel.
 */
function clampBelowRight(
  anchor: DOMRect,
  panelW: number,
  panelH: number,
  gap: number,
  pad = VIEWPORT_PAD,
): PanelBox {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxH = Math.max(120, vh - pad * 2);

  let left = anchor.right;
  // Visual left after translateX(-100%)
  const visualLeft = left - panelW;
  if (visualLeft < pad) left = pad + panelW;
  if (left > vw - pad) left = vw - pad;

  const spaceBelow = vh - pad - (anchor.bottom + gap);
  const spaceAbove = anchor.top - gap - pad;
  const need = Math.min(panelH, maxH);

  if (need > spaceBelow && spaceAbove > spaceBelow) {
    // Flip above the trigger
    let top = anchor.top - gap;
    const visualTop = top - need;
    if (visualTop < pad) top = pad + need;
    return {
      top: Math.round(top),
      left: Math.round(left),
      transform: "translate(-100%, -100%)",
      maxHeight: Math.min(maxH, Math.max(120, spaceAbove)),
    };
  }

  let top = anchor.bottom + gap;
  if (top + need > vh - pad) {
    top = Math.max(pad, vh - pad - need);
  }
  return {
    top: Math.round(top),
    left: Math.round(left),
    transform: "translateX(-100%)",
    maxHeight: Math.min(maxH, Math.max(120, vh - pad - top)),
  };
}

/**
 * Renders children in a document.body portal, fixed to an anchor element.
 * Repositions on scroll/resize. Optional full-screen dismiss backdrop.
 * `below-right` panels get viewport collision clamping (flip/shift).
 */
export function AnchoredPortal({
  open,
  anchorRef,
  placement = "below-right",
  gap = 8,
  zIndex = 85,
  backdropZIndex = 84,
  onDismiss,
  children,
  transformOrigin,
  className,
  role,
  id,
  "aria-label": ariaLabel,
  "data-testid": testId,
  clamp = placement === "below-right",
}: {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  placement?: AnchorPlacement;
  gap?: number;
  zIndex?: number;
  backdropZIndex?: number;
  onDismiss?: () => void;
  children: ReactNode;
  transformOrigin?: string;
  className?: string;
  role?: string;
  id?: string;
  "aria-label"?: string;
  "data-testid"?: string;
  /** When true (default for below-right), clamp inside the viewport. */
  clamp?: boolean;
}) {
  const mounted = useIsClient();
  const coords = useAnchorCoords(anchorRef, open, placement, gap);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState<PanelBox | null>(null);

  useEffect(() => {
    if (!open || !onDismiss) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onDismiss]);

  useLayoutEffect(() => {
    if (!open || !clamp || placement !== "below-right") return;
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!anchor || !panel) return;

    const update = () => {
      const rect = anchor.getBoundingClientRect();
      const w = panel.offsetWidth || Math.min(372, window.innerWidth - 24);
      const h = panel.scrollHeight || panel.offsetHeight || 320;
      setBox(clampBelowRight(rect, w, h, gap));
    };
    // Measure after paint — ResizeObserver / rAF, not a sync setState gate.
    const id = window.requestAnimationFrame(update);
    const ro = new ResizeObserver(update);
    ro.observe(panel);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.cancelAnimationFrame(id);
      ro.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, clamp, placement, gap, anchorRef, coords]);

  if (!mounted || !open || !coords) return null;

  const style: CSSProperties = clamp && box
    ? {
        position: "fixed",
        top: box.top,
        left: box.left,
        zIndex,
        transform: box.transform,
        maxHeight: box.maxHeight,
        ...(transformOrigin ? { transformOrigin } : null),
      }
    : {
        position: "fixed",
        top: coords.top,
        left: coords.left,
        zIndex,
        transform: defaultTransform(placement),
        ...(transformOrigin ? { transformOrigin } : null),
      };

  return createPortal(
    <>
      {onDismiss ? (
        <button
          type="button"
          aria-label="Dismiss"
          className="fixed inset-0 cursor-default bg-transparent"
          style={{ zIndex: backdropZIndex }}
          onClick={onDismiss}
        />
      ) : null}
      <div
        ref={panelRef}
        id={id}
        role={role}
        aria-label={ariaLabel}
        data-testid={testId}
        className={className}
        style={style}
      >
        {children}
      </div>
    </>,
    document.body,
  );
}

/** Fixed tooltip to the right of an anchor; fades in/out. */
export function PortalTooltip({
  id,
  label,
  show,
  anchorRef,
}: {
  id: string;
  label: string;
  show: boolean;
  anchorRef: RefObject<HTMLElement | null>;
}) {
  const mounted = useIsClient();
  const live = useAnchorCoords(anchorRef, show, "right-center", 10);
  const [fadeCoords, setFadeCoords] = useState<Coords | null>(null);

  if (live && (fadeCoords?.top !== live.top || fadeCoords?.left !== live.left)) {
    setFadeCoords(live);
  }
  const coords = live ?? (!show ? fadeCoords : null);

  if (!mounted || !coords) return null;

  return createPortal(
    <span
      id={id}
      role="tooltip"
      className={
        show
          ? "pointer-events-none fixed z-[90] -translate-y-1/2 whitespace-nowrap rounded-[2px] bg-[#0B0D0E] px-2.5 py-1.5 text-xs font-semibold text-white opacity-100 shadow-lg transition-opacity duration-[120ms] ease-out after:absolute after:right-full after:top-1/2 after:-translate-y-1/2 after:border-4 after:border-transparent after:border-r-[#0B0D0E] after:content-['']"
          : "pointer-events-none fixed z-[90] -translate-y-1/2 whitespace-nowrap rounded-[2px] bg-[#0B0D0E] px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity duration-[120ms] ease-out after:absolute after:right-full after:top-1/2 after:-translate-y-1/2 after:border-4 after:border-transparent after:border-r-[#0B0D0E] after:content-['']"
      }
      style={{ top: coords.top, left: coords.left }}
    >
      {label}
    </span>,
    document.body,
  );
}
