import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalPage,
  LegalSection,
} from "@/components/marketing/LegalPage";
import {
  company,
  SITE_URL,
  trialSentence,
} from "@/lib/company";

export const metadata: Metadata = {
  title: "Refunds and cancellation | Procurity",
  description:
    "How to cancel Procurity IQ subscriptions and Procurity signage projects, when we refund, and how deposits work.",
  alternates: { canonical: `${SITE_URL}/refunds` },
  openGraph: {
    title: "Refunds and cancellation | Procurity",
    description:
      "How to cancel Procurity IQ subscriptions and Procurity signage projects, when we refund, and how deposits work.",
    url: `${SITE_URL}/refunds`,
  },
  twitter: {
    card: "summary",
    title: "Refunds and cancellation | Procurity",
    description:
      "How to cancel Procurity IQ subscriptions and Procurity signage projects, when we refund, and how deposits work.",
  },
};

export default function RefundsPage() {
  return (
    <LegalPage title="Refunds and cancellation">
      <div className="mt-6 text-[17px] leading-[1.7] text-[#C9CCCF]">
        <p>
          This page explains how to cancel, when we refund, and how projects are
          handled. It applies to the Procurity IQ subscription and to Procurity
          signage projects.
        </p>
      </div>

      <LegalSection id="subscription" title="Procurity IQ subscription">
        <p>
          Plans are billed monthly in US dollars through Stripe. Your plan
          renews automatically each month until you cancel.
        </p>
        <p>{trialSentence()}</p>
        <p>
          Cancel any time from your account settings or by emailing{" "}
          <a href={`mailto:${company.email}`}>{company.email}</a>. If you
          cancel, you keep access until the end of the period you already paid
          for. We do not charge you again.
        </p>
        <p>
          Refunds: if you were charged and want to reverse it, email{" "}
          <a href={`mailto:${company.email}`}>{company.email}</a> within{" "}
          {company.subscriptionRefundDays} days of the charge and we will refund
          it. After that, charges for a month already started are not refunded,
          and we do not prorate partial months. If we charge you in error, we
          refund the error in full.
        </p>
        <p>
          Changing plans: upgrades take effect immediately and are prorated.
          Downgrades take effect at the next renewal.
        </p>
        <p>
          Refunds go back to the original card. Your bank usually shows them
          within 5 to 10 business days.
        </p>
      </LegalSection>

      <LegalSection id="commercial" title="Procurity signage projects">
        <p>
          Procurity designs, fabricates and installs commercial signs. Each
          project has a written quote.
        </p>
        <p>
          A quote is valid for 30 days. Work begins after you approve the design
          and we receive the deposit.
        </p>
        <p>
          A deposit of {company.commercialDepositPercent} percent is due at
          design approval. The balance is due {company.commercialBalanceDueDays}{" "}
          days after installation is complete, unless the quote says otherwise.
        </p>
        <p>
          Before design work starts: full deposit refund. After design work
          starts but before fabrication: refund of the deposit minus the design
          time already spent. After fabrication starts: the deposit covers
          materials and work already done and is not refundable. Custom signs
          cannot be resold or returned.
        </p>
        <p>
          Changes after design approval are handled as a written change order
          and may change the price and schedule.
        </p>
        <p>
          We prepare permit drawings and landlord packages. Permit fees are
          billed at cost. Timelines depend on city and landlord approval, which
          we do not control.
        </p>
        <p>
          Fabrication and installation dates are estimates until permits are
          approved and the site is ready. We schedule installation with you and
          your contractor and confirm the date in writing.
        </p>
        <p>
          If a sign has a defect in materials or workmanship within{" "}
          {company.warrantyMonths} months of installation, we repair or replace
          it at no charge. Damage from accidents, weather events, vandalism or
          changes made by others is not covered.
        </p>
        {company.serviceArea.trim() ? (
          <p>Service area: {company.serviceArea}.</p>
        ) : null}
      </LegalSection>

      <LegalSection id="disputes" title="Disputes">
        <p>
          If something is wrong with a charge or a project, email{" "}
          <a href={`mailto:${company.email}`}>{company.email}</a> or call{" "}
          <a href={`tel:${company.phoneTel}`}>{company.phone}</a> first. We
          respond within 2 business days and will work with you to fix it. This
          helps us resolve problems faster than a card dispute.
        </p>
        <p>
          See also our <Link href="/terms">Terms of service</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
