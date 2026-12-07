import type { Metadata } from "next";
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
  title: "Privacy policy | Procurity",
  description:
    "What Procurity collects, why, and your choices. We do not sell personal information.",
  alternates: { canonical: `${SITE_URL}/privacy` },
  openGraph: {
    title: "Privacy policy | Procurity",
    description:
      "What Procurity collects, why, and your choices. We do not sell personal information.",
    url: `${SITE_URL}/privacy`,
  },
  twitter: {
    card: "summary",
    title: "Privacy policy | Procurity",
    description:
      "What Procurity collects, why, and your choices. We do not sell personal information.",
  },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <LegalSection id="summary" title="Summary">
        <p>
          {company.legalName} runs Procurity (signage) and Procurity IQ
          (construction-lead intelligence). This policy explains what we
          collect, why, and your choices. We do not sell personal information.
        </p>
      </LegalSection>

      <LegalSection id="what-we-collect" title="What we collect">
        <p>
          Account: name, email, work zip code, password (stored hashed through
          our login provider). Billing: handled by Stripe; we receive plan,
          status and the last four card digits, never the full number. Usage:
          pages viewed, features used, device and browser type, IP address.
          Commercial projects: the building address, photos, measurements,
          drawings and contact details you send us. Project data about
          businesses: business contact information for project owners,
          contractors and decision makers, collected from{" "}
          {company.dataSourcesLine}.
        </p>
      </LegalSection>

      <LegalSection id="how-we-use-it" title="How we use it">
        <p>
          Provide and secure the services; process payments; send service
          messages and, if you opt in, product updates; quote and deliver
          Commercial projects; improve the product; meet legal obligations.
        </p>
      </LegalSection>

      <LegalSection id="who-we-share-it-with" title="Who we share it with">
        <p>
          Service providers that run the service for us: Stripe (payments), our
          login/authentication, database and hosting providers, and our email
          provider. We share information when the law requires, to protect
          rights and safety, or in a sale or merger of the business. We do not
          sell personal information or share it for advertising.
        </p>
      </LegalSection>

      <LegalSection id="cookies" title="Cookies">
        <p>
          We use cookies and similar storage that are needed to keep you signed
          in and keep the site secure. We do not use advertising cookies.
        </p>
      </LegalSection>

      <LegalSection id="how-long-we-keep-it" title="How long we keep it">
        <p>
          While your account is active and as needed for legal, tax and
          accounting records. You can ask us to delete your account.
        </p>
      </LegalSection>

      <LegalSection
        id="your-choices-and-rights"
        title="Your choices and rights"
      >
        <p>
          Email <a href={`mailto:${company.email}`}>{company.email}</a> to
          access, correct or delete your information, or to opt out of marketing
          email. If you are a business contact listed in our project data, email{" "}
          <a href={`mailto:${company.email}`}>{company.email}</a> and we will
          remove your information. California residents have additional rights
          to know, delete and correct, and we honor those requests.
        </p>
      </LegalSection>

      <LegalSection id="security" title="Security">
        <p>
          We use encryption in transit, access controls and trusted providers.
          No system is perfectly secure.
        </p>
      </LegalSection>

      <LegalSection id="children" title="Children">
        <p>
          The services are for businesses and are not directed to anyone under
          18.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Changes">
        <p>We will post updates here and change the date above.</p>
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
