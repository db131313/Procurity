# Media needed for the Procurity homepage

Until these files land in the repo, the site uses fallbacks (poster + slow pan for the hero; `SignStyleArt` line drawings for the signs scroller).

## Hero installation clip

Source (owner supplies):

- `public/commercial/hero/install.mp4` — 8–12 s loop of a sign install (channel letters or lit sign), ideally 1080p, **no audio**
- Matching poster frame (or we extract one during encode)

Encoded outputs (from `scripts/encode-hero.sh`):

- `public/commercial/hero/install.v2.1280.mp4` (desktop, target &lt; 1.2 MB)
- `public/commercial/hero/install.v2.640.mp4` (mobile, target &lt; 600 KB)
- Matching `.webm` companions + poster stills when available

**Current fallback:** `/commercial/install-letters.jpg` with a slow CSS pan.

After adding encoded files, set `HERO_VIDEO_READY = true` in
`src/lib/commercial/media-availability.ts`.

## Sign type photos (4:5, ~900×1125, under ~120 KB + `.avif`)

Place under `public/commercial/signs/`:

| File | Sign |
|---|---|
| `channel-letters.jpg` | Channel letters |
| `halo-lit.jpg` | Halo-lit letters |
| `monument.jpg` | Monument |
| `pylon.jpg` | Pylon |
| `blade.jpg` | Blade |
| `cabinet.jpg` | Cabinet |
| `dimensional.jpg` | Dimensional letters |
| `window-graphics.jpg` | Window graphics |
| `wayfinding.jpg` | Wayfinding and interior |

Real project photos preferred; licensed stock is fine — note the license here when adding files.

**Current fallback:** dark cards with `SignStyleArt` outlines.

After adding a photo, add its slug to `SIGN_PHOTO_SLUGS` in
`src/lib/commercial/media-availability.ts` (avoids runtime 404 probes).
Image generation prompts live in `docs/sign-image-prompts.md`.
