import type { Metadata } from "next";
import { CommercialPage } from "@/components/marketing/commercial/CommercialPage";

export const metadata: Metadata = {
  title:
    "Procurity Commercial | Signage design, fabrication and installation",
  description:
    "Design, fabrication and installation for commercial signs — channel letters, monuments, pylons and more, handled by one team.",
  openGraph: {
    title:
      "Procurity Commercial | Signage design, fabrication and installation",
    description:
      "Design, fabrication and installation for commercial signs — channel letters, monuments, pylons and more, handled by one team.",
  },
};

export default function CommercialRoute() {
  return <CommercialPage />;
}
