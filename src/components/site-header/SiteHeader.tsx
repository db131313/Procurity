"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/actions/session";
import { cn } from "@/lib/cn";
import styles from "./SiteHeader.module.css";

export type SiteHeaderMode = "public" | "app";
export type HeaderScrollState = "top" | "hidden" | "shown";

type Props = {
  mode: SiteHeaderMode;
};

const APP_LINKS = [
  { href: "/app/home", label: "Home" },
  { href: "/app/map", label: "Map" },
  { href: "/app/route", label: "Route" },
  { href: "/app/jobs", label: "Jobs" },
  { href: "/app/pipeline", label: "Pipeline" },
  { href: "/app/alerts", label: "Alerts" },
  { href: "/app/settings", label: "Settings" },
  { href: "/app/billing", label: "Billing" },
] as const;

const TOP_EPS = 8;
const DOWN_RUN = 40;

function clampScrollY() {
  const max = Math.max(
    0,
    (document.documentElement.scrollHeight || 0) - window.innerHeight,
  );
  // Ignore iOS rubber-band (negative / past bottom)
  return Math.min(Math.max(0, window.scrollY || window.pageYOffset || 0), max);
}

function headerHeightPx() {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--site-header-h")
    .trim();
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : 64;
}

function modalOpen() {
  return Boolean(
    document.querySelector(
      '[aria-modal="true"], [data-pc-sheet], dialog[open]',
    ),
  );
}

function publishHeaderState(state: HeaderScrollState) {
  document.documentElement.dataset.siteHeaderState = state;
  document.documentElement.style.setProperty(
    "--site-header-offset",
    state === "hidden" ? "0px" : "var(--site-header-h)",
  );
}

/**
 * Single global header. Scroll rules (every page / viewport):
 * - top (<8px): transparent
 * - scroll down past header + ~40px run: slide away
 * - scroll up: slide back with rgba(0,0,0,0.4) + blur
 * - menu / focus / modal: stay visible with shown chrome
 */
export function SiteHeader({ mode }: Props) {
  const pathname = usePathname() || "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrollState, setScrollState] = useState<HeaderScrollState>("top");
  const menuRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const burgerRef = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();
  const pathRef = useRef(pathname);
  const menuOpenRef = useRef(false);
  const headerFocusRef = useRef(false);
  const lastYRef = useRef(0);
  const downRunRef = useRef(0);
  const stateRef = useRef<HeaderScrollState>("top");
  const rafRef = useRef(0);

  const isHome = pathname === "/";
  const isCommercial =
    pathname === "/commercial" || pathname.startsWith("/commercial/");
  const isQuote = pathname.startsWith("/commercial/quote");
  const showQuoteCta = isCommercial && !isQuote;
  const commercialLogo = isCommercial;

  const applyState = useCallback((next: HeaderScrollState) => {
    if (stateRef.current === next) return;
    stateRef.current = next;
    setScrollState(next);
    publishHeaderState(next);
  }, []);

  const setMenu = useCallback(
    (open: boolean) => {
      setMenuOpen(open);
      menuOpenRef.current = open;
      if (typeof document !== "undefined") {
        document.body.style.overflow = open ? "hidden" : "";
      }
      if (open) {
        applyState("shown");
      } else {
        const y = typeof window !== "undefined" ? clampScrollY() : 0;
        applyState(y < TOP_EPS ? "top" : "shown");
      }
    },
    [applyState],
  );

  useEffect(() => {
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Scroll-driven show / hide
  useEffect(() => {
    lastYRef.current = clampScrollY();
    downRunRef.current = 0;
    publishHeaderState(stateRef.current);

    const tick = () => {
      rafRef.current = 0;
      const y = clampScrollY();
      const last = lastYRef.current;
      const dy = y - last;
      lastYRef.current = y;

      const locked =
        menuOpenRef.current || headerFocusRef.current || modalOpen();

      if (y < TOP_EPS) {
        downRunRef.current = 0;
        applyState(locked && menuOpenRef.current ? "shown" : "top");
        return;
      }

      if (locked) {
        downRunRef.current = 0;
        applyState("shown");
        return;
      }

      if (dy > 0) {
        downRunRef.current += dy;
        const pastHeader = y > headerHeightPx();
        if (pastHeader && downRunRef.current >= DOWN_RUN) {
          applyState("hidden");
        }
      } else if (dy < 0) {
        downRunRef.current = 0;
        applyState("shown");
      }
    };

    const onScroll = () => {
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(tick);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    // Initial classify after paint
    const t = window.setTimeout(() => {
      lastYRef.current = clampScrollY();
      tick();
    }, 0);

    return () => {
      window.clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [applyState]);

  // Close menus when the route changes
  useEffect(() => {
    if (pathRef.current === pathname) return;
    pathRef.current = pathname;
    queueMicrotask(() => {
      setMenu(false);
      setAccountOpen(false);
      lastYRef.current = clampScrollY();
      downRunRef.current = 0;
      applyState(clampScrollY() < TOP_EPS ? "top" : "shown");
    });
  }, [pathname, setMenu, applyState]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        setAccountOpen(false);
      }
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

  // Focus trap while mobile menu is open
  useEffect(() => {
    if (!menuOpen || !menuRef.current) return;
    const root = menuRef.current;
    const focusables = () =>
      [
        ...root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((el) => !el.hasAttribute("disabled"));
    const first = focusables()[0];
    first?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) return;
      const i = list.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey) {
        if (i <= 0) {
          e.preventDefault();
          list[list.length - 1]?.focus();
        }
      } else if (i === list.length - 1) {
        e.preventDefault();
        list[0]?.focus();
      }
    };
    const burger = burgerRef.current;
    root.addEventListener("keydown", onKeyDown);
    return () => {
      root.removeEventListener("keydown", onKeyDown);
      burger?.focus();
    };
  }, [menuOpen]);

  // Keep header visible while a control inside it has keyboard focus
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const onIn = () => {
      headerFocusRef.current = true;
      if (!menuOpenRef.current && clampScrollY() >= TOP_EPS) {
        applyState("shown");
      }
    };
    const onOut = (e: FocusEvent) => {
      const next = e.relatedTarget as Node | null;
      if (next && el.contains(next)) return;
      headerFocusRef.current = false;
    };
    el.addEventListener("focusin", onIn);
    el.addEventListener("focusout", onOut);
    return () => {
      el.removeEventListener("focusin", onIn);
      el.removeEventListener("focusout", onOut);
    };
  }, [applyState]);

  const howHref = isHome ? "#how-it-works" : "/how-it-works";
  const pricingHref = isHome ? "#pricing" : "/pricing";

  const isCurrent = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      <header
        ref={headerRef}
        className={styles.root}
        data-testid="site-header"
        data-mode={mode}
        data-state={scrollState}
      >
        <Link
          href={mode === "app" ? "/app/home" : "/"}
          className={styles.logo}
          aria-label={
            commercialLogo ? "Procurity Commercial home" : "Procurity home"
          }
        >
          Procurity
          {commercialLogo ? (
            <span className={styles.logoCommercial}>Commercial</span>
          ) : null}
        </Link>

        {mode === "public" ? (
          <nav
            className={styles.dl}
            data-testid="site-desktop-nav"
            aria-label="Primary"
          >
            <Link
              href={howHref}
              aria-current={pathname === "/how-it-works" ? "page" : undefined}
            >
              How it works
            </Link>
            <Link
              href={pricingHref}
              aria-current={pathname === "/pricing" ? "page" : undefined}
            >
              Pricing
            </Link>
            <Link
              href="/commercial"
              aria-current={isCommercial ? "page" : undefined}
              className={isCommercial ? styles.navCurrent : undefined}
            >
              Commercial
            </Link>
            <Link
              href="/login"
              aria-current={pathname === "/login" ? "page" : undefined}
            >
              Log in
            </Link>
            {showQuoteCta ? (
              <Link
                href="/commercial/quote"
                className={cn(styles.quotePill, "pc-press")}
              >
                Get quote
              </Link>
            ) : (
              <Link href="/signup" className={cn(styles.cta, "pc-press")}>
                Start free
              </Link>
            )}
          </nav>
        ) : (
          <nav
            className={styles.dl}
            data-testid="site-desktop-nav"
            aria-label="Account"
          >
            <div className="relative">
              <button
                type="button"
                className={styles.accountBtn}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                data-testid="site-account-menu"
                onClick={() => setAccountOpen((v) => !v)}
              >
                Account
              </button>
              {accountOpen ? (
                <div className={styles.accountMenu} role="menu">
                  <Link
                    href="/app/settings"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    Settings
                  </Link>
                  <Link
                    href="/app/billing"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    Billing
                  </Link>
                  <form action={signOutAction}>
                    <button type="submit" role="menuitem">
                      Log out
                    </button>
                  </form>
                </div>
              ) : null}
            </div>
          </nav>
        )}

        <div className={styles.mobileActions}>
          {mode === "public" && showQuoteCta ? (
            <Link
              href="/commercial/quote"
              className={cn(
                styles.quotePill,
                styles.quotePillMobile,
                "pc-press",
              )}
            >
              Get quote
            </Link>
          ) : null}
          <button
            ref={burgerRef}
            type="button"
            className={cn(styles.burger, menuOpen && styles.burgerOpen)}
            data-testid="site-burger"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenu(!menuOpen)}
          >
            <i />
            <i />
          </button>
        </div>
      </header>

      <div
        ref={menuRef}
        className={cn(styles.menu, menuOpen && styles.menuOpen)}
        id={menuId}
        data-testid="site-menu"
        aria-hidden={!menuOpen}
        inert={!menuOpen ? true : undefined}
      >
        {mode === "public" ? (
          <>
            <div className={styles.ml2}>
              <Link href={howHref} onClick={() => setMenu(false)}>
                How it works
              </Link>
              <Link href={pricingHref} onClick={() => setMenu(false)}>
                Pricing
              </Link>
              <Link href="/commercial" onClick={() => setMenu(false)}>
                Commercial
              </Link>
              {!isQuote ? (
                <Link href="/commercial/quote" onClick={() => setMenu(false)}>
                  Get quote
                </Link>
              ) : null}
              <Link href="/login" onClick={() => setMenu(false)}>
                Log in
              </Link>
              <Link href="/signup" onClick={() => setMenu(false)}>
                Start free
              </Link>
            </div>
            <div className={styles.mb}>
              <div className={styles.m2}>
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
              {showQuoteCta ? (
                <Link
                  href="/commercial/quote"
                  className={cn(styles.mcta, "pc-press")}
                  onClick={() => setMenu(false)}
                >
                  Get quote
                </Link>
              ) : (
                <Link
                  href="/signup"
                  className={cn(styles.mcta, "pc-press")}
                  onClick={() => setMenu(false)}
                >
                  Start free
                </Link>
              )}
            </div>
          </>
        ) : (
          <>
            <div className={styles.ml2}>
              {APP_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isCurrent(link.href) ? "page" : undefined}
                  onClick={() => setMenu(false)}
                >
                  {link.label}
                </Link>
              ))}
              <form action={signOutAction}>
                <button type="submit" onClick={() => setMenu(false)}>
                  Log out
                </button>
              </form>
            </div>
            <div className={styles.mb} />
          </>
        )}
      </div>
    </>
  );
}
