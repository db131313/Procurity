import { NextResponse } from "next/server";
import { getLiveCityStatuses } from "@/lib/cities/live-served";

export const dynamic = "force-dynamic";

/** Public served / coming-soon status driven by live project counts. */
export async function GET() {
  const cities = await getLiveCityStatuses();
  return NextResponse.json(
    { ok: true, cities },
    {
      headers: {
        "Cache-Control":
          "public, max-age=0, s-maxage=60, stale-while-revalidate=120",
      },
    },
  );
}
