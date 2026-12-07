import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, legalStyles as styles } from "@/components/marketing/LegalPage";
import {
  company,
  companyAddressLines,
  SITE_URL,
} from "@/lib/company";

export const metadata: Metadata = {
  title: "Contact | Procurity",
  description:
    "Email, phone, hours and address for Procurity IQ software, billing and Procurity signage projects.",
  alternates: { canonical: `${SITE_URL}/contact` },
  openGraph: {
    title: "Contact | Procurity",
    description:
      "Email, phone, hours and address for Procurity IQ software, billing and Procurity signage projects.",
    url: `${SITE_URL}/contact`,
  },
  twitter: {
    card: "summary",
    title: "Contact | Procurity",
    description:
      "Email, phone, hours and address for Procurity IQ software, billing and Procurity signage projects.",
  },
};

export default function ContactPage() {
  const address = companyAddressLines();
  return (
    <LegalPage title="Contact us">
      <div className="mt-6 text-[17px] leading-[1.7] text-[#C9CCCF]">
        <p>
          Questions about the software, billing or a signage project? Reach us
          any of these ways. We reply within 2 business days.
        </p>
      </div>

      <dl className={styles.methods}>
        <div className={styles.method}>
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${company.email}`}>{company.email}</a>
          </dd>
        </div>
        <div className={styles.method}>
          <dt>Phone</dt>
          <dd>
            <a href={`tel:${company.phoneTel}`}>{company.phone}</a>
          </dd>
        </div>
        <div className={styles.method}>
          <dt>Hours</dt>
          <dd>{company.hours}</dd>
        </div>
        <div className={styles.method}>
          <dt>Address</dt>
          <dd>
            {company.legalName}
            <br />
            {address.map((line) => (
              <span key={line}>
                {line}
                <br />
              </span>
            ))}
          </dd>
        </div>
      </dl>

      <div className={styles.boxes}>
        <div className={styles.box}>
          <h2>Software and billing</h2>
          <p>Email us from the address on your account.</p>
        </div>
        <div className={styles.box}>
          <h2>Procurity signage</h2>
          <p>
            Email the building address, a few photos and what you have in mind,
            and we will schedule a site visit.
          </p>
        </div>
      </div>

      <p className={styles.links}>
        <Link href="/refunds">Refunds and cancellation</Link>
        {" · "}
        <Link href="/terms">Terms of service</Link>
      </p>
    </LegalPage>
  );
}
