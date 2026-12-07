"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/actions/session";
import { cn } from "@/lib/cn";
import { showSiteHeader } from "./visibility";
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

function isIqActive(pathname: string) {
  return (
    pathname === "/iq" ||
    pathname.startsWith("/iq/") ||
    pathname === "/pricing" ||
    pathname === "/how-it-works" ||
    pathname === "/signup" ||
    pathname.startsWith("/signup")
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
  const ignoreUntilRef = useRef(0);

  const isHome = pathname === "/";
  const isQuote =
    pathname === "/get-quote" || pathname.startsWith("/get-quote/");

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

  const onHashNav = useCallback(
    (hash: string) => (e: MouseEvent<HTMLAnchorElement>) => {
      if (!isHome) return;
      const id = hash.replace(/^#/, "");
      const el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      setMenu(false);
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      history.replaceState(null, "", `#${id}`);
    },
    [isHome, setMenu],
  );

  useEffect(() => {
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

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

      // Programmatic scrolls (quote wizard, etc.) should not hide the bar.
      if (Date.now() < ignoreUntilRef.current) {
        downRunRef.current = 0;
        return;
      }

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

  useEffect(() => {
    if (pathRef.current === pathname) return;
    pathRef.current = pathname;
    queueMicrotask(() => {
      showSiteHeader();
      setMenu(false);
      setAccountOpen(false);
      lastYRef.current = clampScrollY();
      downRunRef.current = 0;
      applyState(clampScrollY() < TOP_EPS ? "top" : "shown");
    });
  }, [pathname, setMenu, applyState]);

  useEffect(() => {
    const onShow = () => {
      showSiteHeader();
      ignoreUntilRef.current = Date.now() + 600;
      downRunRef.current = 0;
      lastYRef.current = clampScrollY();
      applyState(clampScrollY() < TOP_EPS ? "top" : "shown");
    };
    document.addEventListener("site-header:show", onShow);
    return () => document.removeEventListener("site-header:show", onShow);
  }, [applyState]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        burgerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, setMenu]);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const onFocusIn = () => {
      headerFocusRef.current = true;
      if (clampScrollY() >= TOP_EPS) applyState("shown");
    };
    const onFocusOut = (e: FocusEvent) => {
      const next = e.relatedTarget as Node | null;
      if (next && header.contains(next)) return;
      headerFocusRef.current = false;
    };
    header.addEventListener("focusin", onFocusIn);
    header.addEventListener("focusout", onFocusOut);
    return () => {
      header.removeEventListener("focusin", onFocusIn);
      header.removeEventListener("focusout", onFocusOut);
    };
  }, [applyState]);

  const isCurrent = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const signsHref = isHome ? "#signs" : "/#signs";
  const processHref = isHome ? "#process" : "/#process";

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
          aria-label={mode === "app" ? "Procurity IQ home" : "Procurity home"}
        >
          {mode === "app" ? (
            <>
              Procurity
              <span className={styles.logoIq}> IQ</span>
            </>
          ) : (
            "Procurity"
          )}
        </Link>

        {mode === "public" ? (
          <nav
            className={styles.dl}
            data-testid="site-desktop-nav"
            aria-label="Primary"
          >
            <Link href={signsHref} onClick={onHashNav("signs")}>
              Signs
            </Link>
            <Link href={processHref} onClick={onHashNav("process")}>
              How it works
            </Link>
            <Link
              href="/iq"
              aria-current={isIqActive(pathname) ? "page" : undefined}
              className={isIqActive(pathname) ? styles.navCurrent : undefined}
            >
              Procurity IQ
            </Link>
            <Link
              href="/login"
              aria-current={pathname === "/login" ? "page" : undefined}
            >
              Log in
            </Link>
            <Link
              href="/get-quote"
              className={cn(styles.quotePill, "pc-press")}
              aria-current={isQuote ? "page" : undefined}
            >
              Get quote
            </Link>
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
          {mode === "public" ? (
            <Link
              href="/get-quote"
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
              <Link href={signsHref} onClick={onHashNav("signs")}>
                Signs
              </Link>
              <Link href={processHref} onClick={onHashNav("process")}>
                How it works
              </Link>
              <Link
                href="/iq"
                aria-current={isIqActive(pathname) ? "page" : undefined}
                onClick={() => setMenu(false)}
              >
                Procurity IQ
              </Link>
              <Link href="/login" onClick={() => setMenu(false)}>
                Log in
              </Link>
              <Link href="/get-quote" onClick={() => setMenu(false)}>
                Get quote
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
              <Link
                href="/get-quote"
                className={cn(styles.mcta, "pc-press")}
                onClick={() => setMenu(false)}
              >
                Get quote
              </Link>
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
