import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CustomizeScreen } from "@/components/marketing/commercial/customize/CustomizeScreen";
import {
  SIGN_TYPE_CARDS,
  signTypeByHrefSlug,
} from "@/lib/commercial/sign-types";
import { SITE_URL } from "@/lib/company";

type Props = {
  params: Promise<{ type: string }>;
};

export function generateStaticParams() {
  return SIGN_TYPE_CARDS.map((c) => ({ type: c.hrefSlug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { type } = await params;
  const meta = signTypeByHrefSlug(type);
  if (!meta) return { title: "Customize | Procurity" };
  const title = `Customize ${meta.title.toLowerCase()} | Procurity`;
  return {
    title,
    description: `Configure ${meta.title.toLowerCase()} for a free Procurity quote.`,
    alternates: { canonical: `${SITE_URL}/customize/${meta.hrefSlug}` },
  };
}

export default async function CustomizeTypePage({ params }: Props) {
  const { type } = await params;
  const meta = signTypeByHrefSlug(type);
  if (!meta) notFound();
  return <CustomizeScreen meta={meta} />;
}
