# Hosting (Netlify + Neon + GitHub Actions)

Procurity runs as a Next.js 16.3 App Router app on **Netlify** (`@netlify/plugin-nextjs`), with Postgres on **Neon** and city ingest on **GitHub Actions**.

## Deploys

- **Build command:** `npm run build` (see `netlify.toml`).
- **Migrations:** `scripts/migrate-if-configured.js` runs `prisma migrate deploy` once during build when `DATABASE_URL` is set. A failed migration fails the build.
- **Publish:** `.next` (required by the Next.js runtime plugin).
- **Plugin:** `@netlify/plugin-nextjs` v5 (compatible with Next 16.3).
- **Function timeout:** 26s (`[functions."*"] timeout`). Long syncs must not rely on request handlers.

Rollback: Netlify → Deploys → pick a prior production deploy → **Publish deploy**.

## Secrets & env

Set in **Netlify → Site settings → Environment variables** for **Production** and **Deploy Preview** (and Branch deploys if used). Names only — see `.env.example`.

| Name | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes (prod) | Neon **pooled** URL (`…pooler…` + `pgbouncer=true&connection_limit=1`) for runtime; migrate uses the same URL here |
| `AUTH_SECRET` | Yes | Session signing |
| `NEXT_PUBLIC_APP_URL` | Yes | `https://procurity.pro` |
| Firebase `NEXT_PUBLIC_*` | Yes | Auth |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / publishable + price IDs | Yes for billing | Webhook URL below |
| `CRON_SECRET` | Yes in prod | Cron routes fail closed without it |
| `ADMIN_EMAILS` / `ADMIN_EMAIL` | Recommended | Admin tools |
| `NYC_OPEN_DATA_APP_TOKEN` / `SOCRATA_APP_TOKEN` | Recommended | Feed rate limits |
| `RESEND_API_KEY` | Optional | Quote email |
| `GOOGLE_MAPS_API_KEY` / `MAPILLARY_*` | Optional | Street imagery |

Never commit secret values. `/api/health` reports booleans only.

## Jobs: where they run

| Job | Where | Why |
| --- | --- | --- |
| Multi-city / NJ / DOB ingest | **GitHub Actions** `.github/workflows/sync-cities.yml` (daily + manual) | Can run up to 180 minutes |
| `/api/cron/sync-cities` / `sync-dob` | Manual / Actions calling the route with `CRON_SECRET` | ~26s Netlify cap — not the primary scheduler |
| Map / teaser pin reads | Netlify serverless | No request-time `ensureMapDataFresh` |
| `/api/geo` | Netlify Edge | Uses `x-nf-country-code` / region headers |

There is **no** Netlify scheduled function in this repo. Actions is the only production scheduler.

## Limits

- Sync function wall time ≈ **26s** (plan-dependent). Do not set `timeout = 60`.
- Response/request body ≈ **6 MB**. Teaser pin payloads should stay compact (rounded coords, limited fields). Prefer `/api/map/pins` bbox queries for dense maps.
- `after()` work on Netlify is cut off when the response finishes — do not sync there.

## Caching

- HTML for `/` and `/iq`: `next.config.ts` → `public, max-age=0, must-revalidate, s-maxage=60, stale-while-revalidate=300`.
- Teaser / cities status APIs: short `s-maxage=60`.
- Hashed marketing assets under `/home/*`, `/brand/*`: immutable (also mirrored for `/home/*` in `netlify.toml`).
- If Netlify **Durable cache** serves very old HTML (`age` in days), purge the CDN cache or republish after a deploy.

## Domains

- Primary: `https://procurity.pro`
- `www.procurity.pro` → apex redirect
- `*.netlify.app` deploy URL should redirect to the primary domain in Domain management
- Firebase authorized domains must include `procurity.pro` (and `www` if used)
- Stripe webhook endpoint: `https://procurity.pro/api/webhooks/stripe`

## Self-check

```bash
curl -sS https://procurity.pro/api/health | jq .
curl -sS -I https://procurity.pro/ | grep -i cache
curl -sS https://procurity.pro/api/cities/status | jq '.ok,.freshness'
curl -sS https://procurity.pro/api/geo
```

`databaseReachable: false` with `databaseConfigured: true` usually means Neon is paused, the connection string is wrong, or egress/network to Neon failed — fix in Neon + Netlify env, then redeploy or wake the DB and re-run Actions sync.
