import Link from "next/link";
import { cn } from "@/lib/cn";
import {
  company,
  companyAddressLines,
} from "@/lib/company";
import styles from "./SiteFooter.module.css";

type Props = {
  /** When true, signage service links use in-page hashes. */
  onHome?: boolean;
  /** @deprecated use onHome */
  onCommercial?: boolean;
  className?: string;
};

/**
 * Shared marketing footer — Procurity (signs), Procurity IQ, company.
 */
export function SiteFooter({
  onHome = false,
  onCommercial = false,
  className,
}: Props) {
  const year = new Date().getFullYear();
  const address = companyAddressLines();
  const atHome = onHome || onCommercial;
  const signsHref = atHome ? "#signs" : "/#signs";
  const designHref = atHome ? "#design" : "/#design";
  const fabHref = atHome ? "#fabrication" : "/#fabrication";
  const installHref = atHome ? "#installation" : "/#installation";

  return (
    <footer className={cn(styles.footer, className)} data-testid="site-footer">
      <div className={styles.w}>
        <div className={styles.fg}>
          <div>
            <span className={styles.fl2}>Procurity</span>
            <p>Signage and construction-lead intelligence for commercial buildings.</p>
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
            <h4>Procurity</h4>
            <Link href={signsHref}>Signs</Link>
            <Link href={designHref}>Design</Link>
            <Link href={fabHref}>Fabrication</Link>
            <Link href={installHref}>Installation</Link>
            <Link href="/get-quote">Get quote</Link>
          </div>
          <div>
            <h4>Procurity IQ</h4>
            <Link href="/iq">Product</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/login">Log in</Link>
            <Link href="/signup">Start free</Link>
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
