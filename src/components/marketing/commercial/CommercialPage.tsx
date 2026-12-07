import Link from "next/link";
import { company } from "@/lib/company";
import { cn } from "@/lib/cn";
import { SiteFooter } from "../SiteFooter";
import shell from "../HomeShell.module.css";
import { CommercialReveal } from "./CommercialReveal";
import { CommercialSwarmMap } from "./CommercialSwarmMap";
import { DesignDrawing } from "./DesignDrawing";
import { FabricationDrawing } from "./FabricationDrawing";
import {
  CheckIcon,
  FactoryIcon,
  LiftIcon,
  PencilGridIcon,
  RulerIcon,
} from "./icons";
import { InstallationDrawing } from "./InstallationDrawing";
import { PhotoBack } from "./PhotoBack";
import { SignageHeroMedia } from "./SignageHeroMedia";
import { SignsScroller } from "./SignsScroller";
import styles from "./Commercial.module.css";

const STEPS = [
  { label: "Site survey", Icon: RulerIcon },
  { label: "Design", Icon: PencilGridIcon },
  { label: "Build", Icon: FactoryIcon },
  { label: "Install", Icon: LiftIcon },
  { label: "Care", Icon: CheckIcon },
] as const;

const HERO_LINKS = [
  { href: "#design", title: "Design" },
  { href: "#fabrication", title: "Fabrication" },
  { href: "#installation", title: "Installation" },
] as const;

/**
 * Procurity signage homepage — hero, signs scroller, services, map, process.
 */
export function CommercialPage() {
  return (
    <div
      className={cn("marketing-bw", styles.page, shell.ready)}
      data-testid="commercial-page"
    >
      <main id="top">
        <section className={cn(styles.bgs, styles.fadeBottom, styles.hero)}>
          <SignageHeroMedia />
          <div className={cn(styles.w, styles.heroInner)}>
            <p className={cn(styles.brandMark, styles.rise, styles.riseTitle)}>
              Procurity
            </p>
            <h1 className={cn(styles.heroTitle, styles.rise, styles.riseLede)}>
              Signage done right, the first time.
            </h1>
            <p
              className={cn(styles.heroLinks, styles.rise, styles.riseCta)}
              aria-label="Jump to services"
            >
              {HERO_LINKS.map(({ href, title }, i) => (
                <span key={href}>
                  {i > 0 ? (
                    <span className={styles.heroDot} aria-hidden>
                      ·
                    </span>
                  ) : null}
                  <a href={href}>{title}</a>
                </span>
              ))}
            </p>
            <div className={cn(styles.heroCta, styles.rise, styles.riseHs)}>
              <Link className={cn(styles.b, "pc-press")} href="/get-quote">
                Get quote
              </Link>
            </div>
          </div>
        </section>

        <section className={cn(styles.bgs, styles.section)} id="signs">
          <div className={styles.w}>
            <SignsScroller />
          </div>
        </section>

        <section className={cn(styles.bgs, styles.section)} id="services">
          <PhotoBack
            src="/commercial/window-store.jpg"
            pos="50% 40%"
            w1={0.66}
            w2={0.74}
          />
          <div className={styles.w}>
            <CommercialReveal className={styles.svc} as="div">
              <div className={styles.svcTx} id="design">
                <h2 className={styles.h3}>We design it on your building.</h2>
                <p>Site survey, permit drawings, day and night mockups.</p>
              </div>
              <div className={cn(styles.vis, styles.drawHost)}>
                <DesignDrawing />
              </div>
            </CommercialReveal>

            <CommercialReveal
              className={cn(styles.svc, styles.svcRev)}
              as="div"
            >
              <div className={styles.svcTx} id="fabrication">
                <h2 className={styles.h3}>Built to the approved drawing.</h2>
                <p>Metal, acrylic and LED, tested before it ships.</p>
              </div>
              <div className={cn(styles.vis, styles.drawHost)}>
                <FabricationDrawing />
              </div>
            </CommercialReveal>

            <CommercialReveal className={styles.svc} as="div">
              <div className={styles.svcTx} id="installation">
                <h2 className={styles.h3}>Installed and switched on.</h2>
                <p>We mount it, power it and walk the site with you.</p>
              </div>
              <div className={cn(styles.vis, styles.drawHost)}>
                <InstallationDrawing />
              </div>
            </CommercialReveal>
          </div>
        </section>

        <section
          className={cn(styles.bgs, styles.section)}
          id="map"
          data-testid="commercial-map"
        >
          <div className={styles.w}>
            <h2 className={styles.h2}>Commercial jobs near you.</h2>
            <p className={styles.lede}>
              Live commercial permits from the markets we cover.
            </p>
          </div>
          <div className={styles.mapFrame}>
            <CommercialSwarmMap />
          </div>
        </section>

        <section
          className={cn(styles.bgs, styles.section, styles.process)}
          id="process"
        >
          <PhotoBack
            src="/commercial/wood-letters.jpg"
            pos="50% 40%"
            w1={0.55}
            w2={0.72}
          />
          <div className={styles.w}>
            <h2 className={styles.h2}>Five steps, one contact.</h2>
            <p className={styles.lede}>
              You approve the design before we build.
            </p>
            <CommercialReveal as="div">
              <ol className={styles.timeline}>
                {STEPS.map(({ label, Icon }, i) => (
                  <li key={label}>
                    <span className={styles.tlIcon}>
                      <Icon />
                    </span>
                    <span className={styles.tlLabel}>{label}</span>
                    {i < STEPS.length - 1 ? (
                      <span className={styles.tlLine} aria-hidden />
                    ) : null}
                  </li>
                ))}
              </ol>
            </CommercialReveal>
          </div>
        </section>

        <section className={cn(styles.bgs, styles.section, styles.end)}>
          <PhotoBack
            src="/commercial/lightbox-blade.jpg"
            pos="50% 30%"
            w1={0.45}
            w2={0.68}
            fadeIn
          />
          <div className={styles.w}>
            <h2 className={styles.h2}>Ready for a quote?</h2>
            <p className={styles.lede}>
              Tell us about the building. Quotes are free.
            </p>
            <div className={styles.cta}>
              <Link className={cn(styles.b, "pc-press")} href="/get-quote">
                Get quote
              </Link>
              <a
                className={cn(styles.k, "pc-press")}
                href={`tel:${company.phoneTel}`}
              >
                {company.phone}
              </a>
            </div>
            <p className={styles.mail}>
              <a href={`mailto:${company.email}`}>{company.email}</a>
            </p>
            <p className={cn(styles.mail, styles.mailWide)}>
              Work starts after you approve the design and we receive the
              deposit. See our{" "}
              <Link href="/terms#commercial-projects">terms</Link> and{" "}
              <Link href="/refunds#commercial">refund policy</Link>.
            </p>
          </div>
        </section>

        <p className={styles.iqNudge}>
          Looking for construction leads?{" "}
          <Link href="/iq">See Procurity IQ</Link>
        </p>
      </main>

      <SiteFooter onHome />
    </div>
  );
}
