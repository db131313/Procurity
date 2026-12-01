import type { Metadata } from "next";
import { IosBarTest } from "@/components/marketing/IosBarTest";

export const metadata: Metadata = {
  title: "iOS bar tint test — Procurity",
  robots: { index: false, follow: false },
};

export default function IosBarTestPage() {
  return <IosBarTest />;
}
