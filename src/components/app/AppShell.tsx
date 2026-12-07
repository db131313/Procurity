"use client";

import { useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Briefcase,
  Home,
  Map,
  MoreHorizontal,
  Kanban,
  Route,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/brand/Logo";

const TABS = [
  { href: "/app/home", label: "Home", icon: Home },
  { href: "/app/map", label: "Map", icon: Map },
  { href: "/app/route", label: "Route", icon: Route },
  { href: "/app/jobs", label: "Jobs", icon: Briefcase },
  { href: "/app/pipeline", label: "Pipeline", icon: Kanban },
  { href: "/app/alerts", label: "Alerts", icon: Bell },
  { href: "/app/settings", label: "More", icon: MoreHorizontal },
] as const;

/**
 * Bottom / side nav: navigate immediately via router.push in a transition.
 * Global SiteHeader overlays on mobile; map stays full-height under the bar.
 * Bottom tab bar sits on a black safe-area strip so Safari chrome stays dark.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isMap = pathname.startsWith("/app/map");

  function go(href: string) {
    startTransition(() => {
      router.push(href);
    });
  }

  return (
    <div
      className={
        isMap
          ? "flex h-[100dvh] overflow-hidden bg-offwhite md:flex-row"
          : "light-canvas min-h-[100dvh] md:flex"
      }
    >
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-[#0B0D0E] px-4 pt-[calc(var(--site-header-h)+12px)] pb-6 md:flex">
        <Logo variant="light" size={32} />
        <nav className="mt-8 flex flex-col gap-1">
          {TABS.map((tab) => {
            const active = pathname.startsWith(tab.href);
            const Icon = tab.icon;
            return (
              <button
                key={tab.href}
                type="button"
                onClick={() => go(tab.href)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition",
                  active
                    ? "bg-accent text-[#0B0D0E]"
                    : "text-slate hover:bg-surface-2 hover:text-fg",
                  pending && !active && "opacity-70",
                )}
              >
                <Icon className={cn("h-5 w-5", active && "text-[#0B0D0E]")} />
                {tab.label === "More" ? "Settings" : tab.label}
              </button>
            );
          })}
        </nav>
      </aside>

      <div
        className={
          isMap
            ? "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pb-[calc(64px+var(--safe-bottom))] md:pb-0"
            : "with-site-header flex min-h-[100dvh] flex-1 flex-col pb-[calc(64px+var(--safe-bottom))] md:pb-0"
        }
      >
        {children}
      </div>

      {/* Black safe-area strip under tabs keeps Safari bottom chrome dark */}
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
                  {tab.label}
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
