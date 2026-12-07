import type { Metadata } from "next";
import { CommercialPage } from "@/components/marketing/commercial/CommercialPage";
import { SITE_URL } from "@/lib/company";

const title = "Procurity | Signage done right, the first time";
const description =
  "Design, fabrication and installation for commercial signs. One team from site survey to final install.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: SITE_URL },
  openGraph: {
    title,
    description,
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

/** Signage company homepage (full redesign lands in PR 2). */
export default function Page() {
  return <CommercialPage />;
}
