"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import shell from "./HomeShell.module.css";

type Props = {
  /** Show "Procurity Commercial" wordmark. */
  commercialLogo?: boolean;
  /** Mark Commercial as current page. */
  current?: "home" | "commercial";
  /** Persistent Get quote CTA (commercial page). */
  quoteCta?: boolean;
};

/**
 * Shared fixed header + mobile menu used by the homepage and /commercial.
 */
export function HomeChrome({
  commercialLogo = false,
  current = "home",
  quoteCta = false,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [solid, setSolid] = useState(false);

  const setMenu = useCallback((open: boolean) => {
    setMenuOpen(open);
    if (typeof document !== "undefined") {
      document.body.style.overflow = open ? "hidden" : "";
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    const mq = window.matchMedia("(min-width:821px)");
    const onMq = (e: MediaQueryListEvent) => {
      if (e.matches) setMenu(false);
    };
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [setMenu]);

  const howHref = current === "home" ? "#how-it-works" : "/#how-it-works";
  const pricingHref = current === "home" ? "#pricing" : "/#pricing";

  return (
    <>
      <header
        className={cn(shell.sh, solid && shell.shSolid)}
        id="sh"
        data-testid="home-header"
      >
        <Link
          href="/"
          className={shell.logo}
          aria-label={
            commercialLogo ? "Procurity Commercial home" : "Procurity home"
          }
        >
          Procurity
          {commercialLogo ? (
            <span className={shell.logoCommercial}>Commercial</span>
          ) : null}
        </Link>
        <nav className={shell.dl} data-testid="home-desktop-nav">
          <Link href={howHref}>How it works</Link>
          <Link href={pricingHref}>Pricing</Link>
          <Link
            href="/commercial"
            aria-current={current === "commercial" ? "page" : undefined}
            className={
              current === "commercial" ? shell.navCurrent : undefined
            }
          >
            Commercial
          </Link>
          <Link href="/contact">Contact</Link>
          <Link href="/login">Log in</Link>
          {quoteCta ? (
            <Link
              href="/commercial/quote"
              className={cn(shell.quotePill, "pc-press")}
            >
              Get quote
            </Link>
          ) : (
            <Link
              href="/signup"
              className="bw-btn-primary pc-press h-9 px-4 text-sm"
            >
              Start free
            </Link>
          )}
        </nav>
        <div className={shell.mobileActions}>
          {quoteCta ? (
            <Link
              href="/commercial/quote"
              className={cn(shell.quotePill, shell.quotePillMobile, "pc-press")}
            >
              Get quote
            </Link>
          ) : null}
          <button
            type="button"
            className={cn(shell.burger, menuOpen && shell.burgerOpen)}
            id="burger"
            data-testid="home-burger"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="menu"
            onClick={() => setMenu(!menuOpen)}
          >
            <i />
            <i />
          </button>
        </div>
      </header>

      <div
        className={cn(shell.menu, menuOpen && shell.menuOpen)}
        id="menu"
        data-testid="home-menu"
        aria-hidden={!menuOpen}
        inert={!menuOpen ? true : undefined}
      >
        <div className={shell.ml2}>
          <Link href={howHref} onClick={() => setMenu(false)}>
            How it works
          </Link>
          <Link href={pricingHref} onClick={() => setMenu(false)}>
            Pricing
          </Link>
          <Link href="/login" onClick={() => setMenu(false)}>
            Log in
          </Link>
          <Link href="/commercial" onClick={() => setMenu(false)}>
            Procurity Commercial
          </Link>
        </div>
        <div className={shell.mb}>
          <div className={shell.m2}>
            <Link href="/contact" onClick={() => setMenu(false)}>
              Contact
            </Link>
            <Link href="/terms" onClick={() => setMenu(false)}>
              Terms
            </Link>
            <Link href="/privacy" onClick={() => setMenu(false)}>
              Privacy
            </Link>
            <Link href="/refunds" onClick={() => setMenu(false)}>
              Refunds and cancellation
            </Link>
          </div>
          {quoteCta ? (
            <Link
              href="/commercial/quote"
              className={cn("bw-btn-primary pc-press", shell.mcta)}
              onClick={() => setMenu(false)}
            >
              Get quote
            </Link>
          ) : (
            <Link
              href="/signup"
              className={cn("bw-btn-primary pc-press", shell.mcta)}
              onClick={() => setMenu(false)}
            >
              Start free
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
