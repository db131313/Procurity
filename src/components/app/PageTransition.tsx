"use client";

import type { ReactNode } from "react";

/**
 * Dark page shell for authenticated routes.
 * Intentionally no enter opacity animation — a stuck opacity:0 left app
 * pages blank in production; route changes stay instant and dark.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-offwhite text-fg">
      {children}
    </div>
  );
}
