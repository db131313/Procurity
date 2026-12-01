import Link from "next/link";
import { company } from "@/lib/company";
import { cn } from "@/lib/cn";
import { HomeChrome } from "../HomeChrome";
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
  LightningIcon,
  PencilGridIcon,
  RulerIcon,
} from "./icons";
import { InstallationDrawing } from "./InstallationDrawing";
import { PhotoBack } from "./PhotoBack";
import {
  BladeIcon,
  CabinetIcon,
  ChannelLettersIcon,
  DimensionalIcon,
  HaloLitIcon,
  MonumentIcon,
  PylonIcon,
  WayfindingIcon,
} from "./SignTypeIcons";
import styles from "./Commercial.module.css";

const SIGN_TYPES = [
  {
    title: "Channel letters",
    caption: "Lit wall letters",
    slug: "channel_letters",
    Icon: ChannelLettersIcon,
  },
  {
    title: "Halo-lit letters",
    caption: "Soft back glow",
    slug: "halo_lit",
    Icon: HaloLitIcon,
  },
  {
    title: "Monument",
    caption: "Ground-mounted mark",
    slug: "monument",
    Icon: MonumentIcon,
  },
  {
    title: "Pylon",
    caption: "Tall roadside sign",
    slug: "pylon",
    Icon: PylonIcon,
  },
  {
    title: "Blade",
    caption: "Sidewalk projection",
    slug: "blade",
    Icon: BladeIcon,
  },
  {
    title: "Cabinet",
    caption: "Lit face panel",
    slug: "cabinet",
    Icon: CabinetIcon,
  },
  {
    title: "Dimensional",
    caption: "Raised solid letters",
    slug: "dimensional",
    Icon: DimensionalIcon,
  },
  {
    title: "Wayfinding",
    caption: "Interior directories",
    slug: "wayfinding",
    Icon: WayfindingIcon,
  },
] as const;

const STEPS = [
  { label: "Site survey", Icon: RulerIcon },
  { label: "Design", Icon: PencilGridIcon },
  { label: "Build", Icon: FactoryIcon },
  { label: "Install", Icon: LiftIcon },
  { label: "Care", Icon: CheckIcon },
] as const;

const HERO_CHIPS = [
  { href: "#design", title: "Design", Icon: PencilGridIcon },
  { href: "#fabrication", title: "Fabrication", Icon: FactoryIcon },
  { href: "#installation", title: "Installation", Icon: LightningIcon },
] as const;

/**
 * Public /commercial marketing page — shorter copy, one visual per section.
 */
export function CommercialPage() {
  return (
    <div
      className={cn("marketing-bw", styles.page, shell.ready)}
      data-testid="commercial-page"
    >
      <HomeChrome commercialLogo current="commercial" quoteCta />

      <main id="top">
        <section className={cn(styles.bgs, styles.fadeBottom, styles.hero)}>
          <PhotoBack
            src="/commercial/install-letters.jpg"
            pos="50% 28%"
            w1={0.3}
            w2={0.72}
            sideWash
            priority
            kenBurns
          />
          <div className={styles.w}>
            <p className={cn(styles.brandMark, styles.rise, styles.riseTitle)}>
              Procurity Commercial
            </p>
            <h1 className={cn(styles.heroTitle, styles.rise, styles.riseLede)}>
              Signs, designed, built and installed.
            </h1>
            <p className={cn(styles.heroLede, styles.rise, styles.riseCta)}>
              One team from first measurement to final switch-on.
            </p>
            <div className={cn(styles.heroCta, styles.rise, styles.riseHs)}>
              <Link
                className={cn(styles.b, "pc-press")}
                href="/commercial/quote"
              >
                Get quote
              </Link>
              <a className={cn(styles.kText, "pc-press")} href="#design">
                See how it works
              </a>
            </div>
            <ul className={cn(styles.heroChips, styles.rise, styles.riseHs)}>
              {HERO_CHIPS.map(({ href, title, Icon }) => (
                <li key={href}>
                  <a href={href}>
                    <Icon />
                    <span>{title}</span>
                  </a>
                </li>
              ))}
            </ul>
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
            <CommercialReveal
              className={styles.svc}
              as="div"
            >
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

        <section className={cn(styles.bgs, styles.section)} id="sign-types">
          <PhotoBack
            src="/commercial/acrylic-panels.jpg"
            pos="30% 50%"
            w1={0.5}
            w2={0.68}
          />
          <div className={styles.w}>
            <h2 className={styles.h2}>Every kind of building sign.</h2>
            <p className={styles.lede}>
              From one blade sign to a full package.
            </p>
            <ul className={styles.tp}>
              {SIGN_TYPES.map(({ title, caption, slug, Icon }) => (
                <li key={slug}>
                  <Link
                    href={`/commercial/quote?type=${slug}`}
                    className={styles.tpLink}
                  >
                    <span className={styles.ti}>
                      <Icon />
                    </span>
                    <h3>{title}</h3>
                    <p>{caption}</p>
                  </Link>
                </li>
              ))}
            </ul>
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
              <Link
                className={cn(styles.b, "pc-press")}
                href="/commercial/quote"
              >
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
      </main>

      <SiteFooter onCommercial />
    </div>
  );
}
