import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

const STEPS = [
  {
    title: "See what's about to be built",
    body: "Open the map for your city and spot new construction that's ready for outreach.",
  },
  {
    title: "Know who to contact and why now",
    body: "Each project includes a contact path and a Buy Score with plain-English reasons.",
  },
  {
    title: "Measure, quote, and get paid in one place",
    body: "Take the job from the map to a deposit without juggling tools.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="light-canvas">
      <section className="relative border-b border-line bg-offwhite pb-16 with-site-header">
        <div className="relative z-10 mx-auto max-w-3xl px-5 pt-12 text-center md:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#2563EB]">
            How it works
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink md:text-5xl">
            From map to paid job
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-slate">
            Procurity IQ helps sales teams that sell to new construction find
            projects that are ready to buy, reach the right person, and close
            without juggling tools.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-16 md:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <article key={step.title}>
              <span className="text-3xl font-bold tabular-nums text-[#2563EB]">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h2 className="mt-3 text-xl font-bold text-ink">{step.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate">
                {step.body}
              </p>
            </article>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap gap-3">
          <Link
            href="/iq"
            className="inline-flex h-12 items-center justify-center rounded-full bg-accent px-6 text-sm font-bold text-[#0B0D0E]"
          >
            Open the map
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-12 items-center justify-center rounded-full border border-line bg-surface px-6 text-sm font-bold text-ink"
          >
            Start free trial
          </Link>
        </div>
      </section>

      <footer className="border-t border-line px-5 py-10 md:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Logo variant="dark" size={28} />
          <Link href="/pricing" className="text-sm font-semibold text-slate">
            Pricing
          </Link>
        </div>
      </footer>
    </div>
  );
}
