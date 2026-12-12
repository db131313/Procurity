import { promises as fs } from "fs";
import path from "path";
import { DEMO_USER, SEED_EVENTS, SEED_PROJECTS } from "./seed";
import { classifyUse } from "@/lib/data/commercial-use";
import { classifyRelevance } from "@/lib/data/commercial-relevance";
import type {
  PipelineItem,
  PipelineStage,
  PlanTier,
  Project,
  ProjectEvent,
  TradeScores,
  UserRecord,
} from "./types";
import { PLAN_LIMITS, effectiveZipAllowance, trimZipsToAllowance } from "./types";

type DbShape = {
  projects: Project[];
  events: ProjectEvent[];
  users: UserRecord[];
  pipeline: PipelineItem[];
  lastSyncAt: string | null;
};

const DATA_PATH = path.join(process.cwd(), "data", "store.json");

/** Backfill tradeScores + contact fields for older store rows. */
function hydrateProject(raw: Project): Project {
  const score = raw.score ?? 0;
  const tradeScores: TradeScores = raw.tradeScores ?? {
    signage: score,
    lighting: score,
    glass: score,
    security: score,
    flooring: score,
  };
  const isSignal = /new business signal/i.test(String(raw.jobType || ""));
  const classified =
    typeof raw.isCommercial === "boolean" && raw.useClass
      ? { keep: raw.isCommercial, use: raw.useClass }
      : isSignal
        ? { keep: true, use: "commercial" as const }
        : classifyUse({
            occupancy: raw.occupancy,
            buildingType: raw.buildingType,
            jobType: raw.jobType,
            permitType: raw.jobType,
            description: [raw.description, ...(raw.scoreReasons ?? [])]
              .filter(Boolean)
              .join(" "),
            useGroup: raw.occupancy,
          });
  const relevance =
    typeof raw.isRelevant === "boolean" && raw.workClass
      ? { keep: raw.isRelevant, workClass: raw.workClass }
      : classifyRelevance({
          occupancy: raw.occupancy,
          buildingType: raw.buildingType,
          jobType: raw.jobType,
          permitType: raw.jobType,
          description: [raw.description, ...(raw.scoreReasons ?? [])]
            .filter(Boolean)
            .join(" "),
          workType: raw.jobType,
          isSignal,
        });
  return {
    ...raw,
    tradeScores,
    scoreConfidence: raw.scoreConfidence ?? "medium",
    architectFirm: raw.architectFirm ?? null,
    architectPhone: raw.architectPhone ?? null,
    architectEmail: raw.architectEmail ?? null,
    architectWebsite: raw.architectWebsite ?? null,
    architectLicense: raw.architectLicense ?? null,
    engineerName: raw.engineerName ?? null,
    engineerFirm: raw.engineerFirm ?? null,
    engineerPhone: raw.engineerPhone ?? null,
    engineerEmail: raw.engineerEmail ?? null,
    engineerWebsite: raw.engineerWebsite ?? null,
    engineerLicense: raw.engineerLicense ?? null,
    filerName: raw.filerName ?? null,
    filerFirm: raw.filerFirm ?? null,
    sourceDataset: raw.sourceDataset ?? null,
    isCommercial: classified.keep,
    useClass: classified.use,
    isRelevant: relevance.keep,
    workClass: relevance.workClass,
  };
}

function hydrateUser(raw: UserRecord): UserRecord {
  return {
    ...raw,
    devPlanOverride: raw.devPlanOverride ?? null,
    promotionCode: raw.promotionCode ?? null,
  };
}

/** Netlify / Lambda / other serverless — filesystem is read-only. */
function isServerlessRuntime() {
  return Boolean(
    process.env.NETLIFY ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT ||
      process.env.VERCEL,
  );
}

let memoryDb: DbShape | null = null;
let warnedEphemeral = false;

function warnEphemeralOnce() {
  if (warnedEphemeral) return;
  warnedEphemeral = true;
  console.warn(
    "[procurity/store] DATABASE_URL is not set — using ephemeral in-memory data on a read-only host. Paste a Neon DATABASE_URL into Netlify env and redeploy for durable storage.",
  );
}

function initialDb(): DbShape {
  return {
    projects: SEED_PROJECTS.map(hydrateProject),
    events: [...SEED_EVENTS],
    users: [{ ...DEMO_USER }],
    pipeline: [],
    lastSyncAt: null,
  };
}

async function ensureDb(): Promise<DbShape> {
  if (memoryDb) return memoryDb;

  // Never attempt writes on serverless without Postgres.
  if (isServerlessRuntime()) {
    warnEphemeralOnce();
    memoryDb = initialDb();
    return memoryDb;
  }

  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    const db = JSON.parse(raw) as DbShape;
    db.projects = (db.projects ?? []).map(hydrateProject);
    db.users = (db.users ?? []).map(hydrateUser);
    memoryDb = db;
    return db;
  } catch {
    const initial = initialDb();
    memoryDb = initial;
    try {
      await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
      await fs.writeFile(DATA_PATH, JSON.stringify(initial, null, 2));
    } catch (err) {
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code: string }).code)
          : "";
      if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
        warnEphemeralOnce();
        return initial;
      }
      throw err;
    }
    return initial;
  }
}

async function save(db: DbShape) {
  memoryDb = db;
  if (isServerlessRuntime()) {
    warnEphemeralOnce();
    return;
  }
  try {
    await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
    await fs.writeFile(DATA_PATH, JSON.stringify(db, null, 2));
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code: string }).code)
        : "";
    if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
      warnEphemeralOnce();
      return;
    }
    throw err;
  }
}

export async function listProjects(opts?: {
  zipCodes?: string[];
  minScore?: number;
  filter?: "all" | "hot" | "buying" | "new";
  city?: string;
}): Promise<Project[]> {
  const db = await ensureDb();
  let items = [...db.projects];
  if (opts?.city) {
    items = items.filter((p) => p.city === opts.city);
  }
  if (Array.isArray(opts?.zipCodes)) {
    items = items.filter((p) => p.zip && opts.zipCodes!.includes(p.zip));
  }
  if (opts?.minScore) items = items.filter((p) => p.score >= opts.minScore!);
  if (opts?.filter === "hot") items = items.filter((p) => p.score >= 85);
  if (opts?.filter === "buying") {
    items = items.filter(
      (p) =>
        p.phase === "interior_finishing" ||
        p.phase === "sign_ready" ||
        p.score >= 80,
    );
  }
  if (opts?.filter === "new") {
    const week = Date.now() - 7 * 86400000;
    items = items.filter((p) => new Date(p.updatedAt).getTime() >= week);
  }
  return items
    .filter((p) => p.isCommercial === true && p.isRelevant !== false)
    .sort((a, b) => b.score - a.score);
}

export async function getProject(id: string) {
  const db = await ensureDb();
  return db.projects.find((p) => p.id === id) ?? null;
}

/**
 * Upsert projects for the cities represented in `projects` (or explicit `cities`).
 * Other cities' rows are preserved — required for multi-metro sync.
 */
export async function replaceProjects(
  projects: Project[],
  events: ProjectEvent[],
  opts?: { cities?: string[] },
) {
  const db = await ensureDb();
  const cities = new Set(
    (opts?.cities?.length
      ? opts.cities
      : projects.map((p) => p.city)
    ).map(String),
  );
  if (projects.length && cities.size) {
    const { classifyUse } = await import("@/lib/data/commercial-use");
    const { classifyRelevance } = await import(
      "@/lib/data/commercial-relevance"
    );
    const commercial = projects
      .map((p) => {
        const isSignal = /new business signal/i.test(String(p.jobType || ""));
        const c = isSignal
          ? { keep: true, use: "commercial" as const }
          : classifyUse({
              occupancy: p.occupancy,
              buildingType: p.buildingType,
              jobType: p.jobType,
              description: [p.description, ...(p.scoreReasons ?? [])]
                .filter(Boolean)
                .join(" "),
              permitType: p.jobType,
              useGroup: p.occupancy,
            });
        const rel = classifyRelevance({
          occupancy: p.occupancy,
          buildingType: p.buildingType,
          jobType: p.jobType,
          description: [p.description, ...(p.scoreReasons ?? [])]
            .filter(Boolean)
            .join(" "),
          permitType: p.jobType,
          workType: p.jobType,
          isSignal,
        });
        return {
          ...p,
          isCommercial: c.keep,
          useClass: c.use,
          isRelevant: rel.keep,
          workClass: rel.workClass,
        };
      })
      .filter((p) => p.isCommercial && p.isRelevant);
    const kept = db.projects.filter((p) => !cities.has(p.city));
    db.projects = [...kept, ...commercial];
  }
  db.events = [...events, ...db.events].slice(0, 500);
  db.lastSyncAt = new Date().toISOString();
  await save(db);
  return db;
}

export async function listEvents() {
  const db = await ensureDb();
  return [...db.events].sort(
    (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
  );
}

export async function getUserByFirebaseUid(uid: string) {
  const db = await ensureDb();
  return db.users.find((u) => u.firebaseUid === uid) ?? null;
}

export async function getUserByEmail(email: string) {
  const db = await ensureDb();
  return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
}

export async function getUserByStripeCustomerId(customerId: string) {
  const db = await ensureDb();
  return (
    db.users.find((u) => u.stripeCustomerId === customerId) ?? null
  );
}

export async function getDemoUser() {
  const db = await ensureDb();
  return db.users.find((u) => u.email === DEMO_USER.email) ?? DEMO_USER;
}

export async function upsertUser(
  partial: Partial<UserRecord> & { firebaseUid: string; email: string },
) {
  const db = await ensureDb();
  const existing = db.users.find(
    (u) =>
      u.firebaseUid === partial.firebaseUid ||
      u.email.toLowerCase() === partial.email.toLowerCase(),
  );
  if (existing) {
    Object.assign(existing, partial, { updatedAt: new Date().toISOString() });
    await save(db);
    return existing;
  }
  const user: UserRecord = {
    id: `user-${Date.now()}`,
    firebaseUid: partial.firebaseUid,
    email: partial.email,
    name: partial.name ?? null,
    plan: partial.plan ?? "trial",
    devPlanOverride: partial.devPlanOverride ?? null,
    zipCodes: partial.zipCodes ?? [],
    trialEndsAt:
      partial.trialEndsAt ??
      new Date(Date.now() + 7 * 86400000).toISOString(),
    stripeCustomerId: partial.stripeCustomerId ?? null,
    stripeSubscriptionId: partial.stripeSubscriptionId ?? null,
    promotionCode: partial.promotionCode ?? null,
    zipAllowance: partial.zipAllowance ?? PLAN_LIMITS.trial,
    notificationPrefs: partial.notificationPrefs ?? {
      email: true,
      hotOpportunities: true,
      phaseChanges: true,
    },
    onboardingComplete: partial.onboardingComplete ?? false,
    lastMapView: partial.lastMapView ?? null,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  await save(db);
  return user;
}

export async function updateUserLastMapView(
  userId: string,
  view: NonNullable<UserRecord["lastMapView"]>,
) {
  const db = await ensureDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;
  user.lastMapView = view;
  await save(db);
  return user;
}

export async function updateUserPlan(
  userId: string,
  plan: PlanTier,
  stripe?: {
    customerId?: string;
    subscriptionId?: string | null;
    promotionCode?: string | null;
  },
) {
  const db = await ensureDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;
  user.plan = plan;
  user.zipAllowance = PLAN_LIMITS[plan];
  user.zipCodes = trimZipsToAllowance(user.zipCodes, PLAN_LIMITS[plan]);
  // Paid/plan change: non-Pro with no zips must finish territory pick.
  if (plan === "pro") {
    user.onboardingComplete = true;
  } else if (user.zipCodes.length === 0) {
    user.onboardingComplete = false;
  }
  if (stripe?.customerId) user.stripeCustomerId = stripe.customerId;
  if (stripe && "subscriptionId" in stripe) {
    user.stripeSubscriptionId = stripe.subscriptionId ?? null;
  }
  if (stripe && "promotionCode" in stripe && stripe.promotionCode !== undefined) {
    user.promotionCode = stripe.promotionCode;
  }
  await save(db);
  return user;
}

export async function setDevPlanOverride(
  userId: string,
  override: PlanTier | null,
) {
  const db = await ensureDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;
  user.devPlanOverride = override;
  const allowance = override
    ? PLAN_LIMITS[override]
    : PLAN_LIMITS[user.plan];
  user.zipAllowance = allowance;
  user.zipCodes = trimZipsToAllowance(user.zipCodes, allowance);
  const effective = override ?? user.plan;
  if (effective === "pro") {
    user.onboardingComplete = true;
  } else if (user.zipCodes.length === 0) {
    user.onboardingComplete = false;
  }
  await save(db);
  return user;
}

export async function setUserZips(userId: string, zipCodes: string[]) {
  const db = await ensureDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { ok: false as const, reason: "not_found" as const };
  const allowance = effectiveZipAllowance(user);
  if (zipCodes.length > allowance) {
    return {
      ok: false as const,
      reason: "limit" as const,
      allowance,
    };
  }
  user.zipCodes = zipCodes;
  user.onboardingComplete = true;
  await save(db);
  return { ok: true as const, user };
}

export async function listPipeline(userId: string) {
  const db = await ensureDb();
  return db.pipeline.filter((p) => p.userId === userId);
}

export async function addToPipeline(userId: string, projectId: string) {
  const db = await ensureDb();
  const existing = db.pipeline.find(
    (p) => p.userId === userId && p.projectId === projectId,
  );
  if (existing) return existing;
  const item: PipelineItem = {
    id: `pipe-${Date.now()}`,
    userId,
    projectId,
    stage: "new",
    notes: null,
    dealValue: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.pipeline.push(item);
  await save(db);
  return item;
}

export async function movePipelineItem(
  itemId: string,
  stage: PipelineStage,
  dealValue?: number | null,
) {
  const db = await ensureDb();
  const item = db.pipeline.find((p) => p.id === itemId);
  if (!item) return null;
  item.stage = stage;
  item.updatedAt = new Date().toISOString();
  if (dealValue !== undefined) item.dealValue = dealValue;
  await save(db);
  return item;
}

export async function getSyncMeta() {
  const db = await ensureDb();
  return { lastSyncAt: db.lastSyncAt, projectCount: db.projects.length };
}

/** Keep the demo account unrestricted after sync. Never touch paid/trial users. */
export async function expandDemoCoverage(limit = 25) {
  const db = await ensureDb();
  const counts = new Map<string, number>();
  for (const p of db.projects) {
    if (!p.zip) continue;
    counts.set(p.zip, (counts.get(p.zip) ?? 0) + 1);
  }
  const topZips = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([z]) => z);

  for (const user of db.users) {
    if (user.email !== DEMO_USER.email) continue;
    // Demo stays Full US: empty zip list + pro (no filter on map API).
    user.zipCodes = [];
    user.zipAllowance = PLAN_LIMITS.pro;
    user.plan = "pro";
    user.onboardingComplete = true;
    void topZips;
  }
  await save(db);
  return db;
}

/**
 * Citywide demo mode for the demo account only.
 * Must NOT promote trial users or wipe Starter/Growth zip allowlists —
 * that broke zip-tier enforcement after every DOB sync.
 */
export async function enableCitywideDemo() {
  const db = await ensureDb();
  for (const user of db.users) {
    if (user.email !== DEMO_USER.email) continue;
    user.zipCodes = [];
    user.zipAllowance = PLAN_LIMITS.pro;
    user.onboardingComplete = true;
    user.plan = "pro";
  }
  await save(db);
  return db;
}
