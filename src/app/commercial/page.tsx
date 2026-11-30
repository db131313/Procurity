import type { Metadata } from "next";
import { CommercialPage } from "@/components/marketing/commercial/CommercialPage";
import { SITE_URL } from "@/lib/company";

const title =
  "Procurity Commercial | Signage design, fabrication and installation";
const description =
  "Design, fabrication and installation for commercial signs. One team from site survey to final install.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${SITE_URL}/commercial` },
  openGraph: {
    title,
    description,
    url: `${SITE_URL}/commercial`,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function CommercialRoute() {
  return <CommercialPage />;
}
