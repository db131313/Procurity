"use client";

import {
  useCallback,
  useEffect,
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
    // Bottom-align menu with the trigger (Account flyout).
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
  // below-right — align panel's top-right near trigger bottom-right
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
      // One frame so layout settles after open/toggle.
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

/**
 * Renders children in a document.body portal, fixed to an anchor element.
 * Repositions on scroll/resize. Optional full-screen dismiss backdrop.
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
}: {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  placement?: AnchorPlacement;
  gap?: number;
  zIndex?: number;
  backdropZIndex?: number;
  onDismiss?: () => void;
  children: ReactNode;
  /** Applied as CSS transform (e.g. translateY(-50%) for right-center). */
  transformOrigin?: string;
  className?: string;
  role?: string;
  id?: string;
  "aria-label"?: string;
  "data-testid"?: string;
}) {
  const mounted = useIsClient();
  const coords = useAnchorCoords(anchorRef, open, placement, gap);

  useEffect(() => {
    if (!open || !onDismiss) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onDismiss]);

  if (!mounted || !open || !coords) return null;

  const style: CSSProperties = {
    position: "fixed",
    top: coords.top,
    left: coords.left,
    zIndex,
    transform:
      placement === "right-center"
        ? "translateY(-50%)"
        : placement === "right-end"
          ? "translateY(-100%)"
          : placement === "above-right"
            ? "translate(-100%, -100%)"
            : "translateX(-100%)",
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

  // Keep last position while fading out (opacity transition).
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
