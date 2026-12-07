import type { Metadata } from "next";
import { HomePage } from "@/components/marketing/HomePage";
import { DEFAULT_CITY_ID } from "@/lib/cities/picker";
import { SLIDES } from "@/content/carousel";

const poster = SLIDES[0]!.video.poster;

export const metadata: Metadata = {
  title: "Procurity — Be first to the job",
  description:
    "Find commercial projects ready to buy signage. Live map intel for field sales.",
};

/** Static marketing home — default city; visitor city resolved client-side via /api/geo. */
export default function Page() {
  return (
    <>
      <link rel="preload" as="image" href={poster} fetchPriority="high" />
      <HomePage initialCityId={DEFAULT_CITY_ID} />
    </>
  );
}
