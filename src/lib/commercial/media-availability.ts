/**
 * Owner media gates — flip when files land under public/commercial/.
 * Avoids runtime HEAD probes that spam the console with 404s.
 * See docs/media-needed.md.
 */

/** True once `public/commercial/hero/install.v2.1280.mp4` (etc.) is committed. */
export const HERO_VIDEO_READY = false;

/**
 * Href slugs with a photo at `public/commercial/signs/<slug>.jpg`.
 * Empty until owner assets are added — then uncomment the slug (or add it).
 * Keeps the console free of HEAD/404 probes; Image onError still falls back.
 * See docs/media-needed.md and docs/sign-image-prompts.md.
 */
export const SIGN_PHOTO_SLUGS = new Set<string>([
  // "channel-letters",
  // "halo-lit",
  // "monument",
  // "pylon",
  // "blade",
  // "cabinet",
  // "dimensional",
  // "window-graphics",
  // "wayfinding",
]);

export function signPhotoReady(hrefSlug: string): boolean {
  return SIGN_PHOTO_SLUGS.has(hrefSlug);
}
