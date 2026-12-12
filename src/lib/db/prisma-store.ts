/**
 * Postgres-backed store (Prisma). Active when DATABASE_URL is set.
 * Same public surface as file-store.ts.
 */

import { getPrisma } from "./prisma";
import { DEMO_USER } from "./seed";
import type {
  CityCode,
  PipelineItem,
  PipelineStage,
  PlanTier,
  Project,
  ProjectEvent,
  ScoreConfidence,
  TradeScores,
  UserRecord,
} from "./types";
import { PLAN_LIMITS, effectiveZipAllowance, trimZipsToAllowance } from "./types";
import type {
  PlanTier as PrismaPlan,
  ProjectPhase as PrismaPhase,
  PipelineStage as PrismaPipe,
  Project as PrismaProject,
  User as PrismaUser,
  ProjectEvent as PrismaEvent,
  PipelineItem as PrismaPipeItem,
} from "@prisma/client";

function toIso(d: Date | string | null | undefined): string | null {
  if (!d) return null;
  return d instanceof Date ? d.toISOString() : String(d);
}

function asTradeScores(raw: unknown, fallbackScore = 0): TradeScores {
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, number>;
    return {
      signage: o.signage ?? fallbackScore,
      lighting: o.lighting ?? fallbackScore,
      glass: o.glass ?? fallbackScore,
      security: o.security ?? fallbackScore,
      flooring: o.flooring ?? fallbackScore,
    };
  }
  return {
    signage: fallbackScore,
    lighting: fallbackScore,
    glass: fallbackScore,
    security: fallbackScore,
    flooring: fallbackScore,
  };
}

function asNotificationPrefs(raw: unknown): UserRecord["notificationPrefs"] {
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, boolean>;
    return {
      email: o.email ?? true,
      hotOpportunities: o.hotOpportunities ?? true,
      phaseChanges: o.phaseChanges ?? true,
    };
  }
  return { email: true, hotOpportunities: true, phaseChanges: true };
}

function mapProject(p: PrismaProject): Project {
  return {
    id: p.id,
    city: p.city as CityCode,
    bin: p.bin,
    jobNumber: p.jobNumber,
    address: p.address,
    borough: p.borough,
    zip: p.zip,
    latitude: p.latitude,
    longitude: p.longitude,
    jobType: p.jobType,
    buildingType: p.buildingType,
    occupancy: p.occupancy,
    description: p.description,
    estimatedJobCost: p.estimatedJobCost,
    phase: p.phase,
    phaseConfidence: p.phaseConfidence,
    score: p.score,
    scoreConfidence: (p.scoreConfidence as ScoreConfidence) || "medium",
    scoreReasons: p.scoreReasons ?? [],
    tradeScores: asTradeScores(p.tradeScores, p.score),
    estValueLow: p.estValueLow,
    estValueHigh: p.estValueHigh,
    buyingWindowEstimate: p.buyingWindowEstimate,
    gcName: p.gcName,
    architectName: p.architectName,
    architectFirm: p.architectFirm,
    architectPhone: p.architectPhone,
    architectEmail: p.architectEmail,
    architectWebsite: p.architectWebsite,
    architectLicense: p.architectLicense,
    engineerName: p.engineerName,
    engineerFirm: p.engineerFirm,
    engineerPhone: p.engineerPhone,
    engineerEmail: p.engineerEmail,
    engineerWebsite: p.engineerWebsite,
    engineerLicense: p.engineerLicense,
    ownerName: p.ownerName,
    filerName: p.filerName,
    filerFirm: p.filerFirm,
    hasSignPermit: p.hasSignPermit,
    lastActivityAt: toIso(p.lastActivityAt)!,
    filingDate: toIso(p.filingDate),
    sourceDataset: p.sourceDataset,
    isCommercial:
      "isCommercial" in p
        ? Boolean((p as { isCommercial?: boolean }).isCommercial)
        : undefined,
    useClass:
      "useClass" in p
        ? ((p as { useClass?: string | null }).useClass ?? null)
        : null,
    isRelevant:
      "isRelevant" in p
        ? Boolean((p as { isRelevant?: boolean }).isRelevant)
        : undefined,
    workClass:
      "workClass" in p
        ? ((p as { workClass?: string | null }).workClass ?? null)
        : null,
    updatedAt: toIso(p.updatedAt)!,
  };
}

function asLastMapView(
  raw: unknown,
): UserRecord["lastMapView"] {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const center = v.center;
  if (
    !Array.isArray(v.areas) ||
    !v.areas.every((a) => typeof a === "string") ||
    !Array.isArray(center) ||
    center.length !== 2 ||
    typeof center[0] !== "number" ||
    typeof center[1] !== "number" ||
    typeof v.zoom !== "number"
  ) {
    return null;
  }
  return {
    areas: v.areas as string[],
    center: [center[0], center[1]],
    zoom: v.zoom,
  };
}

function mapUser(u: PrismaUser): UserRecord {
  return {
    id: u.id,
    firebaseUid: u.firebaseUid,
    email: u.email,
    name: u.name,
    plan: u.plan,
    devPlanOverride: u.devPlanOverride ?? null,
    zipCodes: u.zipCodes ?? [],
    trialEndsAt: toIso(u.trialEndsAt),
    stripeCustomerId: u.stripeCustomerId,
    stripeSubscriptionId: u.stripeSubscriptionId,
    promotionCode:
      "promotionCode" in u
        ? ((u as { promotionCode?: string | null }).promotionCode ?? null)
        : null,
    zipAllowance: u.zipAllowance,
    notificationPrefs: asNotificationPrefs(u.notificationPrefs),
    onboardingComplete: u.onboardingComplete,
    lastMapView:
      "lastMapView" in u
        ? asLastMapView((u as { lastMapView?: unknown }).lastMapView)
        : null,
    createdAt: toIso(u.createdAt)!,
  };
}

function mapEvent(e: PrismaEvent): ProjectEvent {
  return {
    id: e.id,
    projectId: e.projectId,
    type: e.type as ProjectEvent["type"],
    title: e.title,
    body: e.body,
    createdAt: toIso(e.createdAt)!,
  };
}

function mapPipeline(p: PrismaPipeItem): PipelineItem {
  return {
    id: p.id,
    userId: p.userId,
    projectId: p.projectId,
    stage: p.stage,
    notes: p.notes,
    dealValue: p.dealValue,
    createdAt: toIso(p.createdAt)!,
    updatedAt: toIso(p.updatedAt)!,
  };
}

function projectToPrisma(p: Project) {
  return {
    id: p.id,
    city: p.city,
    bin: p.bin,
    jobNumber: p.jobNumber,
    address: p.address,
    borough: p.borough,
    zip: p.zip,
    latitude: p.latitude,
    longitude: p.longitude,
    jobType: p.jobType,
    buildingType: p.buildingType,
    occupancy: p.occupancy,
    description: p.description,
    estimatedJobCost: p.estimatedJobCost,
    phase: p.phase as PrismaPhase,
    phaseConfidence: p.phaseConfidence,
    score: p.score,
    scoreConfidence: p.scoreConfidence,
    scoreReasons: p.scoreReasons,
    tradeScores: p.tradeScores,
    estValueLow: p.estValueLow,
    estValueHigh: p.estValueHigh,
    buyingWindowEstimate: p.buyingWindowEstimate,
    gcName: p.gcName,
    architectName: p.architectName,
    architectFirm: p.architectFirm,
    architectPhone: p.architectPhone,
    architectEmail: p.architectEmail,
    architectWebsite: p.architectWebsite,
    architectLicense: p.architectLicense,
    engineerName: p.engineerName,
    engineerFirm: p.engineerFirm,
    engineerPhone: p.engineerPhone,
    engineerEmail: p.engineerEmail,
    engineerWebsite: p.engineerWebsite,
    engineerLicense: p.engineerLicense,
    ownerName: p.ownerName,
    filerName: p.filerName,
    filerFirm: p.filerFirm,
    hasSignPermit: p.hasSignPermit,
    lastActivityAt: new Date(p.lastActivityAt),
    filingDate: p.filingDate ? new Date(p.filingDate) : null,
    sourceDataset: p.sourceDataset,
    isCommercial: p.isCommercial !== false,
    useClass: p.useClass ?? null,
    isRelevant: p.isRelevant !== false,
    workClass: p.workClass ?? null,
  };
}

async function enrichCommercialFlags(projects: Project[]): Promise<Project[]> {
  const { classifyUse } = await import("@/lib/data/commercial-use");
  const { classifyRelevance } = await import(
    "@/lib/data/commercial-relevance"
  );
  return projects.map((p) => {
    const isSignal = /new business signal/i.test(String(p.jobType || ""));
    const c = isSignal
      ? { keep: true, use: "commercial" as const }
      : classifyUse({
          occupancy: p.occupancy,
          buildingType: p.buildingType,
          jobType: p.jobType,
          description: [
            p.description,
            ...(p.scoreReasons ?? []),
          ]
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
  });
}

export async function listProjects(opts?: {
  zipCodes?: string[];
  minScore?: number;
  filter?: "all" | "hot" | "buying" | "new";
  city?: string;
}): Promise<Project[]> {
  const { withCommercialWhere } = await import("@/lib/data/commercial-where");
  const prisma = getPrisma();
  const where: Record<string, unknown> = {};
  if (opts?.city) where.city = opts.city;
  if (Array.isArray(opts?.zipCodes)) where.zip = { in: opts.zipCodes };
  if (opts?.minScore) where.score = { gte: opts.minScore };
  if (opts?.filter === "hot") where.score = { gte: 85 };
  if (opts?.filter === "buying") {
    where.OR = [
      { phase: { in: ["interior_finishing", "sign_ready"] } },
      { score: { gte: 80 } },
    ];
  }
  if (opts?.filter === "new") {
    where.updatedAt = { gte: new Date(Date.now() - 7 * 86400000) };
  }
  const rows = await prisma.project.findMany({
    where: withCommercialWhere(where),
    orderBy: { score: "desc" },
  });
  return rows.map(mapProject);
}

export async function getProject(id: string) {
  const row = await getPrisma().project.findUnique({ where: { id } });
  return row ? mapProject(row) : null;
}

export async function replaceProjects(
  projects: Project[],
  events: ProjectEvent[],
  opts?: { cities?: string[] },
) {
  const { commercialWhere } = await import("@/lib/data/commercial-where");
  const prisma = getPrisma();
  const cities = [
    ...new Set(
      (opts?.cities?.length ? opts.cities : projects.map((p) => p.city)).map(
        String,
      ),
    ),
  ];

  // Single ingest gate: classify + relevance; drop non-commercial / trade-only.
  const enriched = await enrichCommercialFlags(projects);
  const commercial = enriched.filter((p) => p.isCommercial && p.isRelevant);
  const dropped = enriched.length - commercial.length;
  if (dropped > 0) {
    console.log(
      `[replaceProjects] dropped ${dropped} non-commercial/irrelevant of ${enriched.length}`,
    );
  }

  await prisma.$transaction(async (tx) => {
    // Always clear city when ingest ran (even if every row failed the gate).
    if (cities.length && projects.length) {
      await tx.project.deleteMany({ where: { city: { in: cities } } });
      const chunk = 100;
      for (let i = 0; i < commercial.length; i += chunk) {
        const slice = commercial.slice(i, i + chunk);
        await tx.project.createMany({
          data: slice.map(projectToPrisma),
          skipDuplicates: true,
        });
      }
    }
    if (events.length) {
      const commercialIds = new Set(commercial.map((p) => p.id));
      const keepEvents = events
        .filter((e) => commercialIds.has(e.projectId))
        .slice(0, 200);
      if (keepEvents.length) {
        await tx.projectEvent.createMany({
          data: keepEvents.map((e) => ({
            id: e.id,
            projectId: e.projectId,
            type: e.type,
            title: e.title,
            body: e.body,
            createdAt: new Date(e.createdAt),
          })),
          skipDuplicates: true,
        });
      }
    }
    const projectCount = await tx.project.count({ where: commercialWhere() });
    await tx.syncMeta.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        lastSyncAt: new Date(),
        projectCount,
      },
      update: { lastSyncAt: new Date(), projectCount },
    });
  });

  const meta = await getSyncMeta();
  const all = await listProjects();
  return {
    projects: all,
    events: await listEvents(),
    users: [],
    pipeline: [],
    lastSyncAt: meta.lastSyncAt,
  };
}

export async function listEvents() {
  const rows = await getPrisma().projectEvent.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map(mapEvent);
}

export async function getUserByFirebaseUid(uid: string) {
  const row = await getPrisma().user.findUnique({ where: { firebaseUid: uid } });
  return row ? mapUser(row) : null;
}

export async function getUserByEmail(email: string) {
  const row = await getPrisma().user.findUnique({
    where: { email: email.toLowerCase() },
  });
  return row ? mapUser(row) : null;
}

export async function getUserByStripeCustomerId(customerId: string) {
  const row = await getPrisma().user.findFirst({
    where: { stripeCustomerId: customerId },
  });
  return row ? mapUser(row) : null;
}

export async function getDemoUser() {
  const existing = await getUserByEmail(DEMO_USER.email);
  if (existing) return existing;
  return upsertUser({
    firebaseUid: DEMO_USER.firebaseUid,
    email: DEMO_USER.email,
    name: DEMO_USER.name,
    plan: "pro",
    onboardingComplete: true,
    zipCodes: [],
    zipAllowance: PLAN_LIMITS.pro,
  });
}

export async function upsertUser(
  partial: Partial<UserRecord> & { firebaseUid: string; email: string },
) {
  const prisma = getPrisma();
  const email = partial.email.toLowerCase();
  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ firebaseUid: partial.firebaseUid }, { email }],
    },
  });

  const data = {
    firebaseUid: partial.firebaseUid,
    email,
    name: partial.name ?? existing?.name ?? null,
    plan: (partial.plan ?? existing?.plan ?? "trial") as PrismaPlan,
    devPlanOverride:
      partial.devPlanOverride !== undefined
        ? (partial.devPlanOverride as PrismaPlan | null)
        : existing?.devPlanOverride ?? null,
    zipCodes: partial.zipCodes ?? existing?.zipCodes ?? [],
    trialEndsAt: partial.trialEndsAt
      ? new Date(partial.trialEndsAt)
      : existing?.trialEndsAt ??
        new Date(Date.now() + 7 * 86400000),
    stripeCustomerId:
      partial.stripeCustomerId !== undefined
        ? partial.stripeCustomerId
        : existing?.stripeCustomerId ?? null,
    stripeSubscriptionId:
      partial.stripeSubscriptionId !== undefined
        ? partial.stripeSubscriptionId
        : existing?.stripeSubscriptionId ?? null,
    promotionCode:
      partial.promotionCode !== undefined
        ? partial.promotionCode
        : ((existing as { promotionCode?: string | null } | null)
            ?.promotionCode ?? null),
    zipAllowance:
      partial.zipAllowance ??
      existing?.zipAllowance ??
      PLAN_LIMITS[partial.plan ?? existing?.plan ?? "trial"],
    notificationPrefs:
      partial.notificationPrefs ??
      existing?.notificationPrefs ??
      { email: true, hotOpportunities: true, phaseChanges: true },
    onboardingComplete:
      partial.onboardingComplete ?? existing?.onboardingComplete ?? false,
  };

  const row = existing
    ? await prisma.user.update({ where: { id: existing.id }, data })
    : await prisma.user.create({ data });
  return mapUser(row);
}

export async function updateUserLastMapView(
  userId: string,
  view: NonNullable<UserRecord["lastMapView"]>,
) {
  const prisma = getPrisma();
  try {
    const row = await prisma.user.update({
      where: { id: userId },
      data: { lastMapView: view },
    });
    return mapUser(row);
  } catch {
    // Column may not exist until migrate — ignore quietly.
    return null;
  }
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
  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) return null;
  const zipCodes = trimZipsToAllowance(
    existing.zipCodes ?? [],
    PLAN_LIMITS[plan],
  );
  const onboardingComplete =
    plan === "pro" ? true : zipCodes.length === 0 ? false : existing.onboardingComplete;
  const row = await prisma.user.update({
    where: { id: userId },
    data: {
      plan: plan as PrismaPlan,
      zipAllowance: PLAN_LIMITS[plan],
      zipCodes,
      onboardingComplete,
      ...(stripe?.customerId
        ? { stripeCustomerId: stripe.customerId }
        : {}),
      ...(stripe && "subscriptionId" in stripe
        ? { stripeSubscriptionId: stripe.subscriptionId }
        : {}),
      ...(stripe && "promotionCode" in stripe
        ? { promotionCode: stripe.promotionCode }
        : {}),
    },
  });
  return mapUser(row);
}

export async function setDevPlanOverride(
  userId: string,
  override: PlanTier | null,
) {
  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) return null;
  const zipAllowance = override
    ? PLAN_LIMITS[override]
    : PLAN_LIMITS[existing.plan];
  const zipCodes = trimZipsToAllowance(existing.zipCodes ?? [], zipAllowance);
  const effective = override ?? existing.plan;
  const onboardingComplete =
    effective === "pro"
      ? true
      : zipCodes.length === 0
        ? false
        : existing.onboardingComplete;
  const row = await prisma.user.update({
    where: { id: userId },
    data: {
      devPlanOverride: override as PrismaPlan | null,
      zipAllowance,
      zipCodes,
      onboardingComplete,
    },
  });
  return mapUser(row);
}

export async function setUserZips(userId: string, zipCodes: string[]) {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { ok: false as const, reason: "not_found" as const };
  const allowance = effectiveZipAllowance({
    plan: user.plan,
    devPlanOverride: user.devPlanOverride ?? null,
  });
  if (zipCodes.length > allowance) {
    return {
      ok: false as const,
      reason: "limit" as const,
      allowance,
    };
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { zipCodes, onboardingComplete: true },
  });
  return { ok: true as const, user: mapUser(updated) };
}

export async function listPipeline(userId: string) {
  const rows = await getPrisma().pipelineItem.findMany({ where: { userId } });
  return rows.map(mapPipeline);
}

export async function addToPipeline(userId: string, projectId: string) {
  const prisma = getPrisma();
  const existing = await prisma.pipelineItem.findUnique({
    where: { userId_projectId: { userId, projectId } },
  });
  if (existing) return mapPipeline(existing);
  const row = await prisma.pipelineItem.create({
    data: { userId, projectId, stage: "new" },
  });
  return mapPipeline(row);
}

export async function movePipelineItem(
  itemId: string,
  stage: PipelineStage,
  dealValue?: number | null,
) {
  const row = await getPrisma().pipelineItem.update({
    where: { id: itemId },
    data: {
      stage: stage as PrismaPipe,
      ...(dealValue !== undefined ? { dealValue } : {}),
    },
  });
  return mapPipeline(row);
}

export async function getSyncMeta() {
  const { commercialWhere } = await import("@/lib/data/commercial-where");
  const prisma = getPrisma();
  const meta = await prisma.syncMeta.findUnique({ where: { id: "default" } });
  const projectCount =
    meta?.projectCount ??
    (await prisma.project.count({ where: commercialWhere() }));
  return {
    lastSyncAt: toIso(meta?.lastSyncAt) ?? null,
    projectCount,
  };
}

/** Keep the demo account unrestricted after sync. Never touch paid/trial users. */
export async function expandDemoCoverage(_limit = 25) {
  const prisma = getPrisma();
  await prisma.user.updateMany({
    where: { email: DEMO_USER.email },
    data: {
      zipCodes: [],
      zipAllowance: PLAN_LIMITS.pro,
      plan: "pro",
      onboardingComplete: true,
    },
  });
}

/**
 * Citywide demo mode for the demo account only.
 * Must NOT promote trial users or wipe Starter/Growth zip allowlists —
 * that broke zip-tier enforcement after every DOB sync.
 */
export async function enableCitywideDemo() {
  const prisma = getPrisma();
  await prisma.user.updateMany({
    where: { email: DEMO_USER.email },
    data: {
      zipCodes: [],
      zipAllowance: PLAN_LIMITS.pro,
      onboardingComplete: true,
      plan: "pro",
    },
  });
}
