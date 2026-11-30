import Link from "next/link";
import { cn } from "@/lib/cn";
import {
  company,
  companyAddressLines,
} from "@/lib/company";
import styles from "./SiteFooter.module.css";

type Props = {
  /** When true, commercial service links use in-page hashes. */
  onCommercial?: boolean;
  className?: string;
};

/**
 * Shared marketing footer — legal entity, product links, commercial, company.
 */
export function SiteFooter({ onCommercial = false, className }: Props) {
  const year = new Date().getFullYear();
  const address = companyAddressLines();
  const designHref = onCommercial ? "#design" : "/commercial#design";
  const fabHref = onCommercial ? "#fabrication" : "/commercial#fabrication";
  const installHref = onCommercial
    ? "#installation"
    : "/commercial#installation";
  const howHref = "/#how-it-works";
  const pricingHref = "/#pricing";

  return (
    <footer className={cn(styles.footer, className)} data-testid="site-footer">
      <div className={styles.w}>
        <div className={styles.fg}>
          <div>
            <span className={styles.fl2}>Procurity</span>
            <p>Software and signage services for commercial buildings.</p>
            <p>
              {company.legalName}
              <br />
              {address.map((line) => (
                <span key={line}>
                  {line}
                  <br />
                </span>
              ))}
            </p>
            <p>
              <a href={`tel:${company.phoneTel}`}>{company.phone}</a>
              <a href={`mailto:${company.email}`}>{company.email}</a>
            </p>
          </div>
          <div>
            <h4>Product</h4>
            <Link href={howHref}>How it works</Link>
            <Link href={pricingHref}>Pricing</Link>
            <Link href="/login">Log in</Link>
            <Link href="/signup">Start free</Link>
          </div>
          <div>
            <h4>Procurity Commercial</h4>
            <Link href={designHref}>Design</Link>
            <Link href={fabHref}>Fabrication</Link>
            <Link href={installHref}>Installation</Link>
            <a href={`mailto:${company.email}`}>Start a project</a>
          </div>
          <div>
            <h4>Company</h4>
            <Link href="/contact">Contact</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/refunds">Refunds and cancellation</Link>
          </div>
        </div>
        <div className={styles.fb}>
          <span>
            © {year} {company.legalName}. All rights reserved.
          </span>
          <nav aria-label="Legal">
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/refunds">Refunds</Link>
            <Link href="/contact">Contact</Link>
          </nav>
          <span>
            Payments are processed securely by Stripe. We do not store card
            numbers.
          </span>
        </div>
      </div>
    </footer>
  );
}
