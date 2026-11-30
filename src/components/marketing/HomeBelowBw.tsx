"use client";

import Link from "next/link";
import { PricingCards } from "./PricingCards";
import { SiteFooter } from "./SiteFooter";
import { trialSentence } from "@/lib/company";

const STEPS = [
  {
    n: "01",
    title: "See what's about to be built",
    body: "A live national map of commercial sites, scored by how ready they are to buy.",
    soon: false,
  },
  {
    n: "02",
    title: "Know who to call and why now",
    body: "Open a project for the street view, score reasons, and the right moment to reach out.",
    soon: false,
  },
  {
    n: "03",
    title: "Measure, quote, and get paid",
    body: "Take the job from the map to a deposit in one workflow — no tool-juggling.",
    /** LiDAR AR measure + storefront design mockup are not fully live on web. */
    soon: true,
  },
] as const;

/** Below-fold: how it works, pricing, closing CTA (carousel lives above). */
export function HomeBelowBw() {
  return (
    <div className="relative bg-[var(--night,#0B0D0E)] text-white">
      <section
        id="how-it-works"
        className="border-t border-[var(--line)] px-5 py-16 md:px-10 md:py-24"
      >
        <div className="mx-auto grid max-w-5xl gap-12 md:grid-cols-3 md:gap-10">
          {STEPS.map((s) => (
            <div key={s.n}>
              <p className="text-xs font-medium tabular-nums text-[var(--mute)]">
                {s.n}
              </p>
              <h3 className="mt-3 text-xl font-semibold tracking-tight">
                {s.title}
                {s.soon ? (
                  <span className="ml-2 inline-block align-middle rounded-full border border-white/25 px-2 py-0.5 text-[11px] font-medium text-neutral-300">
                    Coming soon
                  </span>
                ) : null}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--mute)]">
                {s.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="pricing"
        className="border-t border-[var(--line)] px-5 py-16 md:px-10 md:py-24"
      >
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center text-3xl font-semibold tracking-tight md:text-4xl">
            Simple pricing
          </h2>
          <p className="mx-auto mt-2 max-w-md text-center text-[var(--mute)]">
            Start free. Upgrade when your coverage grows.
          </p>
          <div className="mt-10">
            <PricingCards variant="bw" ctaHref="/signup" />
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-center text-sm text-[var(--mute)]">
            Prices are in US dollars, billed monthly. Taxes may apply.{" "}
            {trialSentence()} Cancel any time. See{" "}
            <Link
              href="/refunds#subscription"
              className="text-white underline underline-offset-2"
            >
              Refunds and cancellation
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="border-t border-[var(--line)] px-5 py-20 md:px-10 md:py-28">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">
            Know which projects are about to need you.
          </h2>
          <p className="mt-4 max-w-lg text-[var(--mute)]">
            Commercial builds near you, scored by how soon they will buy — then
            measure, quote, and get paid in one place.
          </p>
          <Link
            href="/signup"
            className="bw-btn-primary pc-press mt-8 h-12 px-8 text-sm"
          >
            Start free
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
