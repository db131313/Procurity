import { SIGN_STYLES, SIGN_STYLE_LABELS } from "./quote-schema";

export type SignTypeSlug = (typeof SIGN_STYLES)[number];

export type SignTypeMeta = {
  slug: SignTypeSlug;
  /** URL segment for /customize/[type] and photo filenames */
  hrefSlug: string;
  title: string;
  /** Seven words or fewer */
  line: string;
  photo: string;
};

const LINES: Record<SignTypeSlug, string> = {
  channel_letters: "Lit wall-mounted letters",
  halo_lit: "Soft glow behind letters",
  monument: "Ground-mounted building mark",
  pylon: "Tall roadside identity",
  blade: "Sidewalk projecting sign",
  cabinet: "Lit face panel box",
  dimensional: "Raised solid letters",
  window_graphics: "Vinyl and glass graphics",
  wayfinding: "Interior directory signs",
};

/** Homepage scroller + customize routes — order is product-owned. */
export const SIGN_TYPE_CARDS: SignTypeMeta[] = SIGN_STYLES.map((slug) => ({
  slug,
  hrefSlug: slug.replace(/_/g, "-"),
  title: SIGN_STYLE_LABELS[slug],
  line: LINES[slug],
  photo: `/commercial/signs/${slug.replace(/_/g, "-")}.jpg`,
}));

export function signTypeByHrefSlug(hrefSlug: string): SignTypeMeta | undefined {
  return SIGN_TYPE_CARDS.find((c) => c.hrefSlug === hrefSlug);
}
