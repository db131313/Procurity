# Sign type photo prompts

Photorealistic stills for the homepage signs carousel. Place finished files at
`public/commercial/signs/<slug>.jpg` (900×1125, under ~120 KB) plus a matching
`.avif` when available. See `docs/media-needed.md` for the slug list.

**Do not commit generated placeholders.** When a real photo lands, add its
href slug to `SIGN_PHOTO_SLUGS` in `src/lib/commercial/media-availability.ts`
(or run the discover helper if one is added later).

Shared treatment for all nine:

- Clean, minimal, photorealistic
- Centered, eye-level framing on a plain wall
- Soft dusk or overcast light
- No people, no real brand names
- No overlay text on the photo

Per-type prompts (owner / design can expand):

| Slug | Subject |
|---|---|
| `channel-letters` | Lit channel letters on a plain brick or stucco wall |
| `halo-lit` | Reverse-halo letters with soft glow on a dark facade |
| `monument` | Low ground monument on a landscaped pad |
| `pylon` | Tall roadside pylon against an overcast sky |
| `blade` | Projecting blade sign above a quiet sidewalk |
| `cabinet` | Illuminated cabinet face on a plain wall |
| `dimensional` | Raised solid letters on a smooth interior wall |
| `window-graphics` | Clean vinyl / frosted graphics on glass |
| `wayfinding` | Interior directory / ADA-style panel |
