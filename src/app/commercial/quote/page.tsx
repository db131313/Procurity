import { redirect } from "next/navigation";

type Props = {
  searchParams: Promise<{ type?: string }>;
};

/** Legacy /commercial/quote → /get-quote (also configured in next.config). */
export default async function CommercialQuoteLegacyRedirect({
  searchParams,
}: Props) {
  const sp = await searchParams;
  const type = sp.type?.trim();
  redirect(type ? `/get-quote?type=${encodeURIComponent(type)}` : "/get-quote");
}
