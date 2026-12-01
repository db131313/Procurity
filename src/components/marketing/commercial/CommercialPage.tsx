import Link from "next/link";
import { HomeChrome } from "../HomeChrome";
import { SiteFooter } from "../SiteFooter";
import { DesignDrawing } from "./DesignDrawing";
import { FabricationDrawing } from "./FabricationDrawing";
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
import { CommercialSwarmMap } from "./CommercialSwarmMap";
import styles from "./Commercial.module.css";
import shell from "../HomeShell.module.css";
import { cn } from "@/lib/cn";

const SIGN_TYPES = [
  {
    title: "Channel letters",
    body: "Individual lit letters, mounted straight to the wall.",
    Icon: ChannelLettersIcon,
  },
  {
    title: "Halo-lit letters",
    body: "Letters that glow softly against the wall behind them.",
    Icon: HaloLitIcon,
  },
  {
    title: "Monument signs",
    body: "Freestanding signs at the entrance or the curb.",
    Icon: MonumentIcon,
  },
  {
    title: "Pylon signs",
    body: "Tall, visible from the road, built to carry several tenants.",
    Icon: PylonIcon,
  },
  {
    title: "Blade signs",
    body: "Projecting signs that read from down the sidewalk.",
    Icon: BladeIcon,
  },
  {
    title: "Cabinet signs",
    body: "A lit box with a printed or routed face.",
    Icon: CabinetIcon,
  },
  {
    title: "Dimensional letters",
    body: "Raised letters in metal or acrylic, no lighting needed.",
    Icon: DimensionalIcon,
  },
  {
    title: "Wayfinding and interior",
    body: "Directories, room signs and lobby feature walls.",
    Icon: WayfindingIcon,
  },
] as const;

const STEPS = [
  {
    title: "Walk the site",
    body: "We visit, measure and talk through what you need.",
  },
  {
    title: "Design and approve",
    body: "Renderings, drawings and permits, signed off by you.",
  },
  {
    title: "Fabricate",
    body: "Your sign is built and tested to the drawing.",
  },
  {
    title: "Install",
    body: "Mounted, powered and checked on site.",
  },
  {
    title: "Look after it",
    body: "We stay your contact if anything needs service.",
  },
] as const;

const HERO_CARDS = [
  {
    href: "#design",
    title: "Design",
    body: "Site survey, permit drawings and day and night mockups.",
  },
  {
    href: "#fabrication",
    title: "Fabrication",
    body: "Letters, cabinets and lighting built and tested to the drawing.",
  },
  {
    href: "#installation",
    title: "Installation",
    body: "Mounted, powered and signed off on site.",
  },
] as const;

/**
 * Public /commercial marketing page — design, fabrication, installation.
 * Server-rendered; HomeChrome is the only client island.
 */
export function CommercialPage() {
  return (
    <div
      className={cn("marketing-bw", styles.page, shell.ready)}
      data-testid="commercial-page"
    >
      <HomeChrome commercialLogo current="commercial" />

      <main id="top">
        <section className={cn(styles.bgs, styles.fadeBottom, styles.hero)}>
          <PhotoBack
            src="/commercial/install-letters.jpg"
            pos="50% 28%"
            w1={0.3}
            w2={0.72}
            sideWash
            priority
          />
          <div className={styles.w}>
            <h1 className={cn(styles.heroTitle, styles.rise, styles.riseTitle)}>
              Signs for commercial buildings, designed, built and installed.
            </h1>
            <p className={cn(styles.heroLede, styles.rise, styles.riseLede)}>
              Procurity Commercial handles the whole sign. We survey the site,
              draw it, fabricate it and put it on the wall, with one team and
              one schedule.
            </p>
            <div className={cn(styles.heroCta, styles.rise, styles.riseCta)}>
              <a
                className={cn(styles.b, "pc-press")}
                href="mailto:info@procurity.pro"
              >
                Start a project
              </a>
              <a className={cn(styles.k, "pc-press")} href="#process">
                How a project runs
              </a>
            </div>
            <ul className={cn(styles.hs, styles.rise, styles.riseHs)}>
              {HERO_CARDS.map((card) => (
                <li key={card.href}>
                  <a href={card.href}>
                    <b>{card.title}</b>
                    <span>{card.body}</span>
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
            <div className={styles.svc} id="design">
              <div className={styles.svcTx}>
                <h2 className={styles.h3}>Design</h2>
                <p>
                  We measure the facade, check landlord and city requirements,
                  and show you the sign on your real storefront before anything
                  is cut.
                </p>
                <ul className={styles.fl}>
                  <li>
                    <b>Site survey</b>
                    <span>
                      Exact dimensions, mounting surface and power access,
                      recorded on site.
                    </span>
                  </li>
                  <li>
                    <b>Approvals</b>
                    <span>
                      Permit drawings and landlord packages prepared for you.
                    </span>
                  </li>
                  <li>
                    <b>Mockups</b>
                    <span>
                      Day and night renderings on a photo of your building.
                    </span>
                  </li>
                  <li>
                    <b>Specs</b>
                    <span>
                      Materials, finishes and lighting chosen to fit your
                      budget.
                    </span>
                  </li>
                </ul>
              </div>
              <div className={styles.vis}>
                <DesignDrawing />
              </div>
            </div>

            <div className={cn(styles.svc, styles.svcRev)} id="fabrication">
              <div className={styles.svcTx}>
                <h2 className={styles.h3}>Fabrication</h2>
                <p>
                  Every letter, cabinet and bracket is cut and assembled to the
                  approved drawing, then lit and tested before it ships.
                </p>
                <ul className={styles.fl}>
                  <li>
                    <b>Metal and acrylic</b>
                    <span>
                      Aluminum returns and acrylic faces, painted to match your
                      color.
                    </span>
                  </li>
                  <li>
                    <b>LED lighting</b>
                    <span>
                      Modules and drivers sized to the sign and tested before
                      delivery.
                    </span>
                  </li>
                  <li>
                    <b>Quality check</b>
                    <span>
                      Each piece is checked against the drawing before it
                      leaves.
                    </span>
                  </li>
                  <li>
                    <b>Ready for site</b>
                    <span>
                      Labeled, crated and scheduled to arrive when the building
                      is ready.
                    </span>
                  </li>
                </ul>
              </div>
              <div className={styles.vis}>
                <FabricationDrawing />
              </div>
            </div>

            <div className={styles.svc} id="installation">
              <div className={styles.svcTx}>
                <h2 className={styles.h3}>Installation</h2>
                <p>
                  Our crews work with your contractor, mount the sign, connect
                  power and walk the site with you before we close out.
                </p>
                <ul className={styles.fl}>
                  <li>
                    <b>Scheduling</b>
                    <span>
                      Delivery and install dates set around your construction
                      schedule.
                    </span>
                  </li>
                  <li>
                    <b>Mounting</b>
                    <span>
                      Anchors and backing chosen for the wall, whether brick,
                      stucco or metal panel.
                    </span>
                  </li>
                  <li>
                    <b>Power</b>
                    <span>
                      Connected and tested on site before we leave.
                    </span>
                  </li>
                  <li>
                    <b>Close-out</b>
                    <span>
                      Punch list, photos and care instructions handed over.
                    </span>
                  </li>
                </ul>
              </div>
              <div className={styles.vis}>
                <InstallationDrawing />
              </div>
            </div>
          </div>
        </section>

        <section className={cn(styles.bgs, styles.section)}>
          <PhotoBack
            src="/commercial/acrylic-panels.jpg"
            pos="30% 50%"
            w1={0.5}
            w2={0.68}
          />
          <div className={styles.w}>
            <h2 className={styles.h2}>
              From one blade sign to a full building package.
            </h2>
            <p className={styles.lede}>
              If it needs to be read from the street or from the lobby, we can
              make it.
            </p>
            <ul className={styles.tp}>
              {SIGN_TYPES.map(({ title, body, Icon }) => (
                <li key={title}>
                  <span className={styles.ti}>
                    <Icon />
                  </span>
                  <h3>{title}</h3>
                  <p>{body}</p>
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
            <h2 className={styles.h2}>Commercial jobs on the map.</h2>
            <p className={styles.lede}>
              Live commercial and mixed-use permits from the markets we cover —
              the same map as the home page, filtered to commercial projects.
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
            <h2 className={styles.h2}>How a project runs.</h2>
            <p className={styles.lede}>
              Five steps, one point of contact, and you approve the design
              before we build.
            </p>
            <ol className={styles.pr}>
              {STEPS.map((s) => (
                <li key={s.title}>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={cn(styles.bgs, styles.section, styles.end)}>
          <PhotoBack
            src="/commercial/lightbox-blade.jpg"
            pos="50% 30%"
            w1={0.45}
            w2={0.68}
          />
          <div className={styles.w}>
            <h2 className={styles.h2}>Tell us about the building.</h2>
            <p className={styles.lede}>
              Send the address, a few photos and what you have in mind. We will
              come back with a site visit and a clear scope.
            </p>
            <div className={styles.cta}>
              <a
                className={cn(styles.b, "pc-press")}
                href="mailto:info@procurity.pro"
              >
                Start a project
              </a>
              <Link className={cn(styles.k, "pc-press")} href="/">
                Back to Procurity
              </Link>
            </div>
            <p className={cn(styles.mail, styles.mailWide)}>
              Quotes are free. Work starts after you approve the design and we
              receive the deposit. See our{" "}
              <Link href="/terms#commercial-projects">terms</Link> and{" "}
              <Link href="/refunds#commercial">refund policy</Link>.
            </p>
            <p className={styles.mail}>
              Or write to{" "}
              <a href="mailto:info@procurity.pro">info@procurity.pro</a>
            </p>
          </div>
        </section>
      </main>

      <SiteFooter onCommercial />
    </div>
  );
}
