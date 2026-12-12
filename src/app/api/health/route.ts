import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { stripeConfigured } from "@/lib/stripe";
import { getSyncMeta, listProjects } from "@/lib/db/store";
import { getCitySyncStatus } from "@/lib/map/sync-status";
import { peekMapFreshness } from "@/lib/map/ensure-fresh";

function errorClass(err: unknown): string {
  if (!err) return "Error";
  if (typeof err === "object" && err && "name" in err) {
    const n = String((err as { name: string }).name || "").trim();
    if (n) return n;
  }
  if (err instanceof Error) return err.constructor.name || "Error";
  return "Error";
}

/**
 * Public readiness probe (no secrets). Used to verify Netlify env wiring.
 */
export async function GET() {
  let projectCount = 0;
  let lastSyncAt: string | null = null;
  let storeError: string | null = null;
  let dbErrorClass: string | null = null;
  let dbReachableMs: number | null = null;
  let db: "ok" | "fail" | "unset" = "unset";

  const dbStarted = Date.now();
  if (!isDatabaseConfigured()) {
    db = "unset";
    dbReachableMs = 0;
  } else {
    try {
      const meta = await getSyncMeta();
      projectCount = meta.projectCount;
      lastSyncAt = meta.lastSyncAt;
      if (!projectCount) {
        projectCount = (await listProjects()).length;
      }
      db = "ok";
      dbReachableMs = Date.now() - dbStarted;
    } catch (err) {
      storeError = err instanceof Error ? err.message : String(err);
      dbErrorClass = errorClass(err);
      db = "fail";
      dbReachableMs = Date.now() - dbStarted;
    }
  }

  let prismaEngine: "ok" | "fail" = "fail";
  let prismaEngineError: string | null = null;
  try {
    const { PrismaClient } = await import("@prisma/client");
    const client = new PrismaClient({
      datasources: isDatabaseConfigured()
        ? undefined
        : {
            db: {
              url: "postgresql://prisma:prisma@127.0.0.1:1/prisma?connect_timeout=1",
            },
          },
    });
    // Construction + disconnect proves the query engine binary loads.
    await client.$disconnect();
    prismaEngine = "ok";
  } catch (err) {
    prismaEngine = "fail";
    prismaEngineError = errorClass(err);
    console.error("[health] prismaEngine check failed", err);
  }

  let citySync: Record<string, { at: string; ok: boolean; error?: string | null }> =
    {};
  try {
    const raw = await getCitySyncStatus();
    for (const [k, v] of Object.entries(raw)) {
      citySync[k] = {
        at: v.at,
        ok: v.ok,
        error: v.error ?? null,
      };
    }
  } catch {
    citySync = {};
  }

  let freshness: {
    empty: boolean;
    stale: boolean;
    missing: string[];
    projectCount: number;
    lastSyncAt: string | null;
    reachable: boolean;
  } | null = null;
  try {
    const peek = await peekMapFreshness();
    freshness = {
      empty: peek.empty,
      stale: peek.stale,
      missing: peek.missing,
      projectCount: peek.projectCount,
      lastSyncAt: peek.lastSyncAt,
      reachable: peek.reachable,
    };
  } catch {
    freshness = null;
  }

  const commit =
    process.env.COMMIT_REF ||
    process.env.GITHUB_SHA ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    null;
  const context = process.env.CONTEXT || process.env.NODE_ENV || null;
  const region =
    process.env.AWS_REGION ||
    process.env.AWS_DEFAULT_REGION ||
    process.env.NETLIFY_REGION ||
    null;

  return NextResponse.json(
    {
      ok: true,
      host: "procurity",
      commit: commit ? String(commit).slice(0, 40) : null,
      context,
      region,
      db,
      dbErrorClass,
      prismaEngine,
      prismaEngineError,
      databaseConfigured: isDatabaseConfigured(),
      databaseReachable: db === "ok",
      databaseLatencyMs: dbReachableMs,
      firebaseConfigured: isFirebaseConfigured(),
      stripeConfigured: stripeConfigured(),
      projectCount,
      lastSyncAt,
      citySync,
      freshness,
      storeError,
      nodeEnv: process.env.NODE_ENV,
      env: {
        hasDatabaseUrl: Boolean(process.env.DATABASE_URL?.trim()),
        hasAuthSecret: Boolean(
          process.env.AUTH_SECRET?.trim() ||
            process.env.NEXTAUTH_SECRET?.trim(),
        ),
        hasCronSecret: Boolean(process.env.CRON_SECRET?.trim()),
        hasStripeSecret: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
        hasStripeWebhookSecret: Boolean(
          process.env.STRIPE_WEBHOOK_SECRET?.trim(),
        ),
        hasStripePublishable: Boolean(
          process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() ||
            process.env.STRIPE_PUBLISHABLE_KEY?.trim(),
        ),
        hasFirebaseApiKey: Boolean(
          process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim(),
        ),
        hasResend: Boolean(process.env.RESEND_API_KEY?.trim()),
        hasAdminEmails: Boolean(
          process.env.ADMIN_EMAILS?.trim() || process.env.ADMIN_EMAIL?.trim(),
        ),
        hasAppUrl: Boolean(process.env.NEXT_PUBLIC_APP_URL?.trim()),
        hasNycOpenDataToken: Boolean(
          process.env.NYC_OPEN_DATA_APP_TOKEN?.trim() ||
            process.env.NYC_OPENDATA_APP_TOKEN?.trim(),
        ),
        hasSocrataToken: Boolean(process.env.SOCRATA_APP_TOKEN?.trim()),
      },
      appUrl: process.env.NEXT_PUBLIC_APP_URL || null,
      netlify: Boolean(process.env.NETLIFY),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
