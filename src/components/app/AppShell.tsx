"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Home,
  Map,
  MoreHorizontal,
  Kanban,
  Route,
  User,
} from "lucide-react";
import { signOutAction } from "@/app/actions/session";
import { cn } from "@/lib/cn";
import {
  APP_NAV_COLLAPSED_W_PX,
  APP_NAV_CONTENT_PAD_PX,
  APP_NAV_EXPANDED_W_PX,
  APP_NAV_MAP_LEFT_OFFSET_PX,
  readNavExpanded,
  subscribeNavExpanded,
  writeNavExpanded,
} from "@/lib/app/side-nav";
import {
  AnchoredPortal,
  PortalTooltip,
} from "@/components/ui/AnchoredPortal";

const TABS = [
  { href: "/app/home", label: "Home", icon: Home },
  { href: "/app/map", label: "Map", icon: Map },
  { href: "/app/route", label: "Route", icon: Route },
  { href: "/app/jobs", label: "Jobs", icon: Briefcase },
  { href: "/app/pipeline", label: "Pipeline", icon: Kanban },
  { href: "/app/alerts", label: "Alerts", icon: Bell },
  { href: "/app/settings", label: "Settings", icon: MoreHorizontal },
] as const;

const tileClass = (opts: {
  active?: boolean;
  expanded: boolean;
  pending?: boolean;
}) =>
  cn(
    "flex h-12 w-12 shrink-0 items-center justify-center rounded-[32px] outline-none transition",
    opts.expanded && "w-full justify-start gap-3 px-3",
    opts.active
      ? "bg-accent text-[#0B0D0E]"
      : "text-slate hover:bg-surface-2 hover:text-fg",
    "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0D0E]",
    opts.pending && !opts.active && "opacity-70",
  );

/**
 * Bottom / side nav: navigate immediately via router.push in a transition.
 * Desktop: floating collapsible icon rail + Account flyout. Mobile: bottom tabs.
 */
export function AppShell({
  children,
  userEmail,
}: {
  children: React.ReactNode;
  userEmail?: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isMap = pathname.startsWith("/app/map");
  const tipBase = useId();

  const expanded = useSyncExternalStore(
    subscribeNavExpanded,
    readNavExpanded,
    () => false,
  );
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [tip, setTip] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);

  const tipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const accountBtnRef = useRef<HTMLButtonElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const setExpandedPersist = useCallback((next: boolean) => {
    writeNavExpanded(next);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "[" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      writeNavExpanded(!readNavExpanded());
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Close account flyout on route change.
  if (pathname !== menuPath) {
    setMenuPath(pathname);
    if (accountOpen) setAccountOpen(false);
  }

  useEffect(() => {
    if (!accountOpen) return;
    const first = accountMenuRef.current?.querySelector<HTMLElement>(
      '[role="menuitem"]',
    );
    first?.focus();
  }, [accountOpen]);

  function go(href: string) {
    startTransition(() => {
      router.push(href);
    });
  }

  function closeAccount() {
    setAccountOpen(false);
    accountBtnRef.current?.focus();
  }

  const width = expanded ? APP_NAV_EXPANDED_W_PX : APP_NAV_COLLAPSED_W_PX;
  const showTips = hydrated && !expanded;

  return (
    <div
      className={
        isMap
          ? "flex h-[100dvh] overflow-hidden bg-offwhite md:flex-row"
          : "light-canvas min-h-[100dvh] md:flex"
      }
      style={
        {
          "--app-nav-map-left": `${APP_NAV_MAP_LEFT_OFFSET_PX}px`,
          "--app-nav-content-pad": `${APP_NAV_CONTENT_PAD_PX}px`,
        } as React.CSSProperties
      }
    >
      <aside
        data-testid="app-side-nav"
        data-expanded={expanded ? "true" : "false"}
        className={cn(
          "pointer-events-none fixed z-[55] hidden md:block",
          "left-8 bottom-8 top-[calc(var(--site-header-h)+32px)]",
        )}
        style={{ width }}
      >
        <div
          className={cn(
            "pointer-events-auto flex h-full w-full flex-col overflow-hidden border border-white/12 bg-[#0B0D0E]/[0.92] shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-[12px]",
            "rounded-[32px]",
            "motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out",
            "motion-reduce:transition-none",
          )}
          style={{ width }}
        >
          <nav
            aria-label="Primary"
            data-testid="app-side-nav-list"
            className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {TABS.map((tab) => {
              const active = pathname.startsWith(tab.href);
              const Icon = tab.icon;
              const tipId = `${tipBase}-${tab.href}`;
              const tipOpen = showTips && tip === tab.href;
              return (
                <div key={tab.href} className="relative flex justify-center">
                  <button
                    type="button"
                    ref={(el) => {
                      tipRefs.current[tab.href] = el;
                    }}
                    data-testid={`app-nav-${tab.label.toLowerCase()}`}
                    onClick={() => go(tab.href)}
                    onMouseEnter={() => setTip(tab.href)}
                    onMouseLeave={() => setTip(null)}
                    onFocus={() => setTip(tab.href)}
                    onBlur={() => setTip(null)}
                    aria-current={active ? "page" : undefined}
                    aria-describedby={showTips ? tipId : undefined}
                    className={tileClass({
                      active,
                      expanded,
                      pending,
                    })}
                  >
                    <Icon
                      className={cn(
                        "h-5 w-5 shrink-0",
                        active && "text-[#0B0D0E]",
                      )}
                    />
                    {expanded ? (
                      <span className="truncate text-sm font-semibold">
                        {tab.label}
                      </span>
                    ) : null}
                  </button>
                  {showTips ? (
                    <PortalTooltip
                      id={tipId}
                      label={tab.label}
                      show={tipOpen}
                      anchorRef={{
                        get current() {
                          return tipRefs.current[tab.href] ?? null;
                        },
                      }}
                    />
                  ) : null}
                </div>
              );
            })}
          </nav>

          <div className="relative flex shrink-0 flex-col gap-1 border-t border-white/10 px-3 py-3">
            <div className="relative flex justify-center">
              <button
                type="button"
                ref={accountBtnRef}
                data-testid="app-nav-account"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                aria-label="Account"
                aria-describedby={
                  showTips && !accountOpen ? `${tipBase}-account` : undefined
                }
                onClick={() => setAccountOpen((v) => !v)}
                onMouseEnter={() => setTip("account")}
                onMouseLeave={() => setTip(null)}
                onFocus={() => setTip("account")}
                onBlur={() => setTip(null)}
                className={tileClass({
                  active: accountOpen,
                  expanded,
                })}
              >
                <User className="h-5 w-5 shrink-0" />
                {expanded ? (
                  <span className="truncate text-sm font-semibold">Account</span>
                ) : null}
              </button>
              {showTips && !accountOpen ? (
                <PortalTooltip
                  id={`${tipBase}-account`}
                  label="Account"
                  show={tip === "account"}
                  anchorRef={accountBtnRef}
                />
              ) : null}
            </div>

            <div className="relative flex justify-center">
              <button
                type="button"
                ref={(el) => {
                  tipRefs.current.toggle = el;
                }}
                data-testid="app-side-nav-toggle"
                aria-expanded={expanded}
                aria-label={expanded ? "Collapse menu" : "Expand menu"}
                aria-describedby={`${tipBase}-toggle`}
                onClick={() => setExpandedPersist(!expanded)}
                onMouseEnter={() => setTip("toggle")}
                onMouseLeave={() => setTip(null)}
                onFocus={() => setTip("toggle")}
                onBlur={() => setTip(null)}
                className={tileClass({ expanded })}
              >
                {expanded ? (
                  <ChevronLeft className="h-5 w-5 shrink-0" />
                ) : (
                  <ChevronRight className="h-5 w-5 shrink-0" />
                )}
                {expanded ? (
                  <span className="truncate text-sm font-semibold">
                    Collapse
                  </span>
                ) : null}
              </button>
              <PortalTooltip
                id={`${tipBase}-toggle`}
                label={expanded ? "Collapse menu" : "Expand menu"}
                show={tip === "toggle"}
                anchorRef={{
                  get current() {
                    return tipRefs.current.toggle ?? null;
                  },
                }}
              />
            </div>
          </div>
        </div>
      </aside>

      <AnchoredPortal
        open={accountOpen}
        anchorRef={accountBtnRef}
        placement="right-end"
        gap={12}
        zIndex={90}
        backdropZIndex={89}
        onDismiss={closeAccount}
        role="menu"
        aria-label="Account"
        data-testid="app-account-menu"
        className="min-w-[12rem] max-w-[16rem] rounded-xl border border-white/12 bg-[#0B0D0E] p-2 shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
      >
        <div ref={accountMenuRef}>
          {userEmail ? (
            <p className="truncate px-3 py-2 text-[11px] font-medium text-white/50">
              {userEmail}
            </p>
          ) : null}
          <Link
            href="/app/settings"
            role="menuitem"
            className="block rounded-[2px] px-3 py-2.5 text-sm font-semibold text-white outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
            onClick={closeAccount}
          >
            Settings
          </Link>
          <Link
            href="/app/billing"
            role="menuitem"
            className="block rounded-[2px] px-3 py-2.5 text-sm font-semibold text-white outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
            onClick={closeAccount}
          >
            Billing
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              role="menuitem"
              className="block w-full rounded-[2px] px-3 py-2.5 text-left text-sm font-semibold text-white outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
            >
              Log out
            </button>
          </form>
        </div>
      </AnchoredPortal>

      <div
        className={
          isMap
            ? "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pb-[calc(64px+var(--safe-bottom))] md:pb-0"
            : "with-site-header flex min-h-[100dvh] flex-1 flex-col pb-[calc(64px+var(--safe-bottom))] md:pb-0 md:pl-[var(--app-nav-content-pad)]"
        }
      >
        {children}
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-[60] bg-[#0B0D0E] md:hidden"
        style={{ paddingBottom: "var(--safe-bottom)" }}
        aria-label="Primary"
        data-testid="app-bottom-nav"
      >
        <div className="border-t border-line bg-[#0B0D0E]">
          <div className="mx-auto flex max-w-lg items-stretch justify-between px-1 pt-1">
            {TABS.map((tab) => {
              const active = pathname.startsWith(tab.href);
              const Icon = tab.icon;
              const mobileLabel =
                tab.label === "Settings" ? "More" : tab.label;
              return (
                <button
                  key={tab.href}
                  type="button"
                  onClick={() => go(tab.href)}
                  className={cn(
                    "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[9px] font-bold",
                    active ? "text-accent" : "text-slate",
                    pending && !active && "opacity-60",
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {mobileLabel}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="hidden" aria-hidden>
        {TABS.map((tab) => (
          <Link key={tab.href} href={tab.href} prefetch />
        ))}
      </div>
    </div>
  );
}
