import type { Metadata } from "next";
import { QuoteWizard } from "@/components/marketing/commercial/quote/QuoteWizard";
import { SIGN_STYLES } from "@/lib/commercial/quote-schema";

export const metadata: Metadata = {
  title: "Get a quote | Procurity Commercial",
  description:
    "Request a quote for commercial sign design, fabrication and installation.",
  robots: { index: false, follow: false },
};

type Props = {
  searchParams: Promise<{ type?: string }>;
};

export default async function CommercialQuotePage({ searchParams }: Props) {
  const sp = await searchParams;
  const type = sp.type?.trim();
  const initialStyle = SIGN_STYLES.includes(
    type as (typeof SIGN_STYLES)[number],
  )
    ? (type as (typeof SIGN_STYLES)[number])
    : undefined;

  return <QuoteWizard initialStyle={initialStyle} />;
}
