import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalPage,
  LegalSection,
} from "@/components/marketing/LegalPage";
import {
  company,
  companyAddressInline,
  SITE_URL,
} from "@/lib/company";

export const metadata: Metadata = {
  title: "Terms of service | Procurity",
  description:
    "Terms for the Procurity software service and Procurity Commercial signage services.",
  alternates: { canonical: `${SITE_URL}/terms` },
  openGraph: {
    title: "Terms of service | Procurity",
    description:
      "Terms for the Procurity software service and Procurity Commercial signage services.",
    url: `${SITE_URL}/terms`,
  },
  twitter: {
    card: "summary",
    title: "Terms of service | Procurity",
    description:
      "Terms for the Procurity software service and Procurity Commercial signage services.",
  },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service">
      <LegalSection id="who-we-are" title="Who we are">
        <p>
          These terms apply to your use of the Procurity software service and to
          Procurity Commercial signage services (together, the services),
          provided by {company.legalName}, a {company.entityType} formed in{" "}
          {company.stateOfFormation} (&apos;Procurity&apos;, &apos;we&apos;,
          &apos;us&apos;). By creating an account or requesting a quote, you
          agree to these terms.
        </p>
      </LegalSection>

      <LegalSection id="who-can-use-it" title="Who can use it">
        <p>
          The services are for business use by people 18 or older. You confirm
          you have authority to bind your company.
        </p>
      </LegalSection>

      <LegalSection id="your-account" title="Your account">
        <p>
          Keep your login secure. You are responsible for activity under your
          account. Tell us at{" "}
          <a href={`mailto:${company.email}`}>{company.email}</a> if you think
          it was accessed without permission.
        </p>
      </LegalSection>

      <LegalSection
        id="subscriptions-and-billing"
        title="Subscriptions and billing"
      >
        <p>
          Paid plans are billed monthly in US dollars through Stripe. We do not
          store card numbers; Stripe does. Prices shown at checkout apply to
          your plan. We give at least 30 days&apos; notice before changing a
          price. Taxes are added where required. Free trial, cancellation and
          refunds are covered in the{" "}
          <Link href="/refunds">Refunds and cancellation</Link> page, which is
          part of these terms.
        </p>
      </LegalSection>

      <LegalSection
        id="what-the-software-provides"
        title="What the software provides"
      >
        <p>
          Procurity shows information about commercial construction projects,
          compiled from {company.dataSourcesLine}, and a Buy Score that
          estimates how soon a project may buy signage. Information and scores
          are estimates. We do not guarantee that they are complete, current or
          accurate, or that you will win any job.
        </p>
      </LegalSection>

      <LegalSection id="acceptable-use" title="Acceptable use">
        <p>
          Do not resell or republish our data, scrape or copy the service in
          bulk, share your login outside your plan&apos;s seats, or use the
          service unlawfully. You are responsible for how you contact people,
          including following laws on email and phone marketing (such as
          CAN-SPAM and the TCPA). We may suspend accounts that break these
          rules.
        </p>
      </LegalSection>

      <LegalSection id="features-coming-soon" title="Features coming soon">
        <p>
          Features marked &apos;coming soon&apos; are not available yet and may
          change. Paying for a plan does not entitle you to a feature that is
          not live.
        </p>
      </LegalSection>

      <LegalSection id="commercial-projects" title="Procurity Commercial">
        <p>
          Commercial projects are provided under a written quote that refers to
          these terms. Deposits, cancellation, changes, permits, schedule and
          warranty are described in the{" "}
          <Link href="/refunds#commercial">Refunds and cancellation</Link> page.
          Title to a sign passes to you when the final balance is paid. You
          confirm that you have the right to place the sign on the property and
          that artwork and logos you give us are yours to use.
        </p>
      </LegalSection>

      <LegalSection id="your-content" title="Your content">
        <p>
          You own the information and files you upload. You give us permission
          to use them to provide the services.
        </p>
      </LegalSection>

      <LegalSection id="our-property" title="Our property">
        <p>
          We own the service, the Buy Score, and our designs. Your plan gives
          you a limited, non-transferable right to use the service.
        </p>
      </LegalSection>

      <LegalSection id="third-party-services" title="Third-party services">
        <p>
          The services use third parties, including Stripe for payments, and
          hosting, mapping and data providers. Their terms apply to their
          services.
        </p>
      </LegalSection>

      <LegalSection id="disclaimers" title="Disclaimers">
        <p>
          The software is provided &apos;as is&apos;. To the extent the law
          allows, we disclaim all implied warranties. This does not limit the
          Commercial workmanship warranty in the{" "}
          <Link href="/refunds#commercial">Refunds and cancellation</Link> page.
        </p>
      </LegalSection>

      <LegalSection id="limit-of-liability" title="Limit of liability">
        <p>
          To the extent the law allows, our total liability for any claim is
          limited to the amount you paid us for the service in the 12 months
          before the claim. We are not liable for lost profits or indirect
          damages.
        </p>
      </LegalSection>

      <LegalSection id="ending-the-relationship" title="Ending the relationship">
        <p>
          You can stop using the services at any time. We may suspend or end
          access if you break these terms or do not pay. Sections that by their
          nature should survive will survive.
        </p>
      </LegalSection>

      <LegalSection id="governing-law" title="Governing law">
        <p>
          These terms are governed by the laws of {company.governingLawState},
          without regard to conflict rules. Disputes will be brought in the
          state or federal courts located in {company.governingLawState}.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Changes">
        <p>
          We may update these terms. For material changes we will give notice by
          email or in the app. Continuing to use the services after the change
          means you accept it.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="Contact">
        <p>
          {company.legalName}, {companyAddressInline()}. Email{" "}
          <a href={`mailto:${company.email}`}>{company.email}</a>. Phone{" "}
          <a href={`tel:${company.phoneTel}`}>{company.phone}</a>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
