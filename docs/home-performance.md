# Homepage performance

Notes for the fast-home / seamless-hero work.

## Goals

| Metric | Target |
|--------|--------|
| LCP (mobile, slow 4G) | &lt; 2.0 s |
| CLS | &lt; 0.05 |
| Bytes before first scroll (mobile) | &lt; 1.2 MB |
| MapLibre in initial `/` JS | No |

## What changed

1. **First-visit blob (2 s)** — aurora wipe plays ~2000 ms on first load per session (`pc_home_intro_seen`); hard-cap 2600 ms if poster/video lag. Skipped on return visits / `prefers-reduced-motion` / `saveData` (2g/3g no longer skips — blob is CSS-only). Poster + first video load under the blob; carousel crossfade clock arms at `intro-done`.
2. **Static `/`** — HTML is cacheable at the edge (`s-maxage=300`). Logged-in redirect lives in `src/proxy.ts` (cookie only). City resolves via `/api/geo` after paint.
3. **Lazy map + below-fold** — `HomeSwarmMap` / `HomeBelowBw` via `next/dynamic` + IntersectionObserver / idle.
4. **Versioned slim media** — `scripts/encode-hero.sh` writes `*.v2.1280.*` / `*.v2.640.*`. Phones use `(max-width:700px)` sources. Long-cache headers on `/home/*`, `/commercial/*`, `/brand/*`.
5. **Clock-driven crossfades** — next clip parked at frame 0; advance at `duration − 1.2 s`; 1.2 s opacity fade; no `blobify()` second download; only slide N+1 warms while N plays.

## Measuring

```bash
npm run build   # confirm `/` is ○ static (or ● ISR)
npx playwright ... scripts/verify-home-carousel-hero.mjs
# Optional: Lighthouse mobile slow-4G against a warm preview
```

### Before (approx, prior main)

- Intro blocked hero ~4.6–5.0 s even when video ready
- `/` `force-dynamic` — no edge HTML cache
- Five desktop mp4s ≈ 0.6–1.0 MB each + 2–3 MB animated WebPs competing on first load
- All videos `preload=auto` after intro; MapLibre in first render

### After (this branch)

- First poster in SSR HTML (`data-testid="home-lcp-poster"`) + preload link
- Desktop mp4 ≈ ≤ 450 KB, mobile ≈ ≤ 220 KB, posters ≤ 40 KB (`*.v2.*`)
- MapLibre only after swarm sentinel intersects / idle
- Transfer before first scroll dominated by first poster + first 640/1280 clip + app JS (MapLibre deferred)

### Intro blob (2 s) — local Playwright

| Metric | Observed (local `next start`) |
|--------|-------------------------------|
| LCP element | `home-lcp-poster` (SSR, under blob) |
| Time to hero visible (intro removed) | ~2000–2600 ms first visit |
| Second visit same session | intro skipped (0 ms) |
| LCP regression vs ≤700 ms intro | none expected — poster still SSR + `fetchpriority=high`; blob is a CSS overlay only |

Fill exact Lighthouse numbers from a deployed preview when available; local turbo builds skew LCP.
