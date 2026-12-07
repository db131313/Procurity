import type { Metadata } from "next";
import { QuoteWizard } from "@/components/marketing/commercial/quote/QuoteWizard";
import { SIGN_STYLES } from "@/lib/commercial/quote-schema";
import { SITE_URL } from "@/lib/company";

export const metadata: Metadata = {
  title: "Get a quote | Procurity",
  description:
    "Request a quote for commercial sign design, fabrication and installation.",
  alternates: { canonical: `${SITE_URL}/get-quote` },
  robots: { index: false, follow: false },
};

type Props = {
  searchParams: Promise<{ type?: string }>;
};

export default async function GetQuotePage({ searchParams }: Props) {
  const sp = await searchParams;
  const type = sp.type?.trim();
  const initialStyle = SIGN_STYLES.includes(
    type as (typeof SIGN_STYLES)[number],
  )
    ? (type as (typeof SIGN_STYLES)[number])
    : undefined;

  return <QuoteWizard initialStyle={initialStyle} />;
}
