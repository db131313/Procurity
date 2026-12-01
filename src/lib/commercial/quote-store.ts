import { createHash, randomInt } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import type { QuoteDraft } from "./quote-schema";

export type QuoteRequestStatus =
  | "new"
  | "contacted"
  | "quoted"
  | "won"
  | "lost";

export type QuoteFileMeta = {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  storageKey: string;
};

export type QuoteRequestRecord = {
  id: string;
  reference: string;
  createdAt: string;
  status: QuoteRequestStatus;
  name: string;
  company: string;
  email: string;
  phone: string;
  building: Record<string, unknown>;
  signs: unknown;
  look: Record<string, unknown>;
  site: Record<string, unknown>;
  timing: Record<string, unknown>;
  files: QuoteFileMeta[];
  source: string;
  ipHash: string;
};

const FILE_PATH = path.join(process.cwd(), "data", "quote-requests.json");
const UPLOAD_ROOT = path.join(process.cwd(), "data", "uploads", "commercial-quotes");

function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

export function makeReference(): string {
  return `PQ-${randomInt(1000, 9999)}`;
}

async function readFileStore(): Promise<QuoteRequestRecord[]> {
  try {
    const raw = await fs.readFile(FILE_PATH, "utf8");
    return JSON.parse(raw) as QuoteRequestRecord[];
  } catch {
    return [];
  }
}

async function writeFileStore(rows: QuoteRequestRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(FILE_PATH), { recursive: true });
  await fs.writeFile(FILE_PATH, JSON.stringify(rows, null, 2));
}

export async function storeQuoteUpload(input: {
  reference: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
}): Promise<QuoteFileMeta> {
  const id = createHash("sha1")
    .update(`${input.reference}:${input.fileName}:${Date.now()}`)
    .digest("hex")
    .slice(0, 16);
  const safe = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storageKey = `${input.reference}/${id}-${safe}`;
  const abs = path.join(UPLOAD_ROOT, storageKey);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, input.bytes);
  return {
    id,
    fileName: input.fileName,
    mimeType: input.mimeType,
    size: input.bytes.length,
    storageKey,
  };
}

export async function readQuoteUpload(
  storageKey: string,
): Promise<Buffer | null> {
  try {
    return await fs.readFile(path.join(UPLOAD_ROOT, storageKey));
  } catch {
    return null;
  }
}

function draftToRecord(
  draft: QuoteDraft,
  files: QuoteFileMeta[],
  ip: string,
  reference: string,
): Omit<QuoteRequestRecord, "id" | "createdAt"> {
  return {
    reference,
    status: "new",
    name: draft.name,
    company: draft.company || "",
    email: draft.email,
    phone: draft.phone,
    building: {
      address: draft.address,
      role: draft.role ?? null,
      rent: draft.rent ?? null,
      permit: draft.permit ?? null,
    },
    signs: draft.signs,
    look: {
      materials: draft.materials,
      finishes: draft.finishes,
      colors: draft.colors,
      colorNotes: draft.colorNotes || "",
    },
    site: {
      conditions: draft.conditions,
      access: draft.access ?? null,
      installHours: draft.installHours ?? null,
    },
    timing: {
      installBy: draft.installFlexible ? null : draft.installBy || null,
      installFlexible: Boolean(draft.installFlexible),
      budget: draft.budget ?? null,
      siteVisit: draft.siteVisit ?? null,
    },
    files,
    source: draft.source || "commercial",
    ipHash: hashIp(ip),
  };
}

export async function createQuoteRequest(
  draft: QuoteDraft,
  files: QuoteFileMeta[],
  ip: string,
  reference = makeReference(),
): Promise<QuoteRequestRecord> {
  const base = draftToRecord(draft, files, ip, reference);

  if (isDatabaseConfigured()) {
    const { getPrisma } = await import("@/lib/db/prisma");
    const row = await getPrisma().quoteRequest.create({
      data: {
        reference: base.reference,
        status: "new",
        name: base.name,
        company: base.company,
        email: base.email,
        phone: base.phone,
        building: base.building as object,
        signs: base.signs as object[],
        look: base.look as object,
        site: base.site as object,
        timing: base.timing as object,
        files: base.files as object[],
        source: base.source,
        ipHash: base.ipHash,
      },
    });
    return {
      id: row.id,
      reference: row.reference,
      createdAt: row.createdAt.toISOString(),
      status: row.status,
      name: row.name,
      company: row.company,
      email: row.email,
      phone: row.phone,
      building: row.building as Record<string, unknown>,
      signs: row.signs,
      look: row.look as Record<string, unknown>,
      site: row.site as Record<string, unknown>,
      timing: row.timing as Record<string, unknown>,
      files: (row.files as QuoteFileMeta[]) ?? [],
      source: row.source,
      ipHash: row.ipHash,
    };
  }

  const row: QuoteRequestRecord = {
    id: `local-${reference}`,
    createdAt: new Date().toISOString(),
    ...base,
  };
  const all = await readFileStore();
  all.unshift(row);
  await writeFileStore(all);
  return row;
}

export async function listQuoteRequests(): Promise<QuoteRequestRecord[]> {
  if (isDatabaseConfigured()) {
    const { getPrisma } = await import("@/lib/db/prisma");
    const rows = await getPrisma().quoteRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      createdAt: row.createdAt.toISOString(),
      status: row.status,
      name: row.name,
      company: row.company,
      email: row.email,
      phone: row.phone,
      building: row.building as Record<string, unknown>,
      signs: row.signs,
      look: row.look as Record<string, unknown>,
      site: row.site as Record<string, unknown>,
      timing: row.timing as Record<string, unknown>,
      files: (row.files as QuoteFileMeta[]) ?? [],
      source: row.source,
      ipHash: row.ipHash,
    }));
  }
  return readFileStore();
}

export async function getQuoteRequest(
  id: string,
): Promise<QuoteRequestRecord | null> {
  if (isDatabaseConfigured()) {
    const { getPrisma } = await import("@/lib/db/prisma");
    const row = await getPrisma().quoteRequest.findFirst({
      where: { OR: [{ id }, { reference: id }] },
    });
    if (!row) return null;
    return {
      id: row.id,
      reference: row.reference,
      createdAt: row.createdAt.toISOString(),
      status: row.status,
      name: row.name,
      company: row.company,
      email: row.email,
      phone: row.phone,
      building: row.building as Record<string, unknown>,
      signs: row.signs,
      look: row.look as Record<string, unknown>,
      site: row.site as Record<string, unknown>,
      timing: row.timing as Record<string, unknown>,
      files: (row.files as QuoteFileMeta[]) ?? [],
      source: row.source,
      ipHash: row.ipHash,
    };
  }
  const all = await readFileStore();
  return all.find((r) => r.id === id || r.reference === id) ?? null;
}

export async function updateQuoteStatus(
  id: string,
  status: QuoteRequestStatus,
): Promise<QuoteRequestRecord | null> {
  if (isDatabaseConfigured()) {
    const { getPrisma } = await import("@/lib/db/prisma");
    try {
      const row = await getPrisma().quoteRequest.update({
        where: { id },
        data: { status },
      });
      return getQuoteRequest(row.id);
    } catch {
      return null;
    }
  }
  const all = await readFileStore();
  const idx = all.findIndex((r) => r.id === id || r.reference === id);
  if (idx < 0) return null;
  all[idx]!.status = status;
  await writeFileStore(all);
  return all[idx]!;
}
