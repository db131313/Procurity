import type { Metadata } from "next";
import { HomePage } from "@/components/marketing/HomePage";
import { DEFAULT_CITY_ID } from "@/lib/cities/picker";
import { SLIDES } from "@/content/carousel";
import { SITE_URL } from "@/lib/company";

const poster = SLIDES[0]!.video.poster;

const title = "Procurity IQ | Find your next job before anyone else does";
const description =
  "Find commercial projects ready to buy signage. Live map intel for field sales.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${SITE_URL}/iq` },
  openGraph: {
    title,
    description,
    url: `${SITE_URL}/iq`,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

/** Procurity IQ marketing home — default city; visitor city via /api/geo. */
export default function IqPage() {
  return (
    <>
      <link rel="preload" as="image" href={poster} fetchPriority="high" />
      <HomePage initialCityId={DEFAULT_CITY_ID} />
    </>
  );
}
