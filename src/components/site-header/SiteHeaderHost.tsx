"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { SiteHeader } from "./SiteHeader";

function subscribeHide(onStoreChange: () => void) {
  if (typeof document === "undefined") return () => {};
  const obs = new MutationObserver(onStoreChange);
  obs.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-hide-site-header"],
  });
  return () => obs.disconnect();
}

function getHidden() {
  return document.documentElement.dataset.hideSiteHeader === "1";
}

/**
 * Mounted once in the root layout. Chooses public vs app header from the path,
 * and respects the homepage map-panel hide flag + print CSS.
 */
export function SiteHeaderHost() {
  const pathname = usePathname() || "/";
  const hidden = useSyncExternalStore(subscribeHide, getHidden, () => false);

  if (hidden) return null;

  const isApp =
    pathname.startsWith("/app") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/dashboard");

  return <SiteHeader mode={isApp ? "app" : "public"} />;
}
