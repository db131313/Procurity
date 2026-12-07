import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { resolvePickerCities } from "@/lib/cities/live-served";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ city: string }>;
};

/**
 * Legacy /teaser/[city] URLs redirect to the home map with that city selected.
 */
export default async function TeaserCityPage({ params }: Props) {
  const { city: cityParam } = await params;
  const picker = await resolvePickerCities();
  const key = cityParam.trim().toLowerCase();
  const city =
    picker.find((c) => c.id === key || c.shortLabel.toLowerCase() === key) ??
    null;
  if (!city) notFound();

  if (!city.served) {
    return (
      <div className="mx-auto max-w-lg px-5 py-20 text-center">
        <h1 className="text-2xl font-bold text-ink">
          We&apos;re not in {city.label} yet
        </h1>
        <p className="mt-3 text-slate">
          {city.comingSoonReason ||
            "Join the waitlist and we'll email you when this city goes live."}
        </p>
        <Link
          href={`/waitlist`}
          className="mt-6 inline-flex h-12 items-center rounded-full bg-accent px-5 text-sm font-bold text-[#0B0D0E]"
        >
          Join waitlist
        </Link>
        <p className="mt-4">
          <Link href="/iq" className="text-sm font-semibold text-fg">
            ← Back to map
          </Link>
        </p>
      </div>
    );
  }

  redirect(`/iq?city=${encodeURIComponent(city.id)}`);
}
