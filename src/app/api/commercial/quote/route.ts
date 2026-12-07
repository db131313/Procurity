import { NextResponse } from "next/server";
import { quoteDraftSchema } from "@/lib/commercial/quote-schema";
import { sendQuoteRequestEmails } from "@/lib/commercial/quote-email";
import {
  createQuoteRequest,
  makeReference,
  storeQuoteUpload,
  type QuoteFileMeta,
} from "@/lib/commercial/quote-store";
import {
  logoExtMatchesBytes,
  mimeForKind,
  LOGO_MAX_BYTES,
} from "@/lib/commercial/logo-magic";
import { sanitizeSvgBuffer } from "@/lib/commercial/sanitize-svg";
import { clientIp, rateLimitOk } from "@/lib/teaser/rate-limit";

export const dynamic = "force-dynamic";

const ALLOWED = new Set([
  "application/pdf",
  "application/postscript",
  "application/illustrator",
  "image/svg+xml",
  "image/png",
  "image/jpeg",
  "image/heic",
  "image/heif",
]);

const EXT_OK = /\.(pdf|ai|svg|png|jpe?g|heic|heif|eps)$/i;
const MAX_FILES = 10;
const MAX_BYTES = 10 * 1024 * 1024;

async function ingestLogoFile(
  item: File,
  reference: string,
): Promise<
  | { ok: true; meta: QuoteFileMeta; bytes: Buffer }
  | { ok: false; error: string; fileName: string }
> {
  if (item.size > LOGO_MAX_BYTES) {
    return { ok: false, error: "file_too_large", fileName: item.name };
  }
  let bytes: Buffer = Buffer.from(await item.arrayBuffer());
  const match = logoExtMatchesBytes(item.name, bytes);
  if (!match.ok) {
    return { ok: false, error: "logo_rejected", fileName: item.name };
  }
  if (match.kind === "svg") {
    const cleaned = sanitizeSvgBuffer(bytes);
    if (!cleaned.ok) {
      return { ok: false, error: "logo_rejected", fileName: item.name };
    }
    bytes = Buffer.from(cleaned.bytes);
  }
  const mime = mimeForKind(match.kind);
  const meta = await storeQuoteUpload({
    reference,
    fileName: item.name,
    mimeType: mime,
    bytes,
  });
  return { ok: true, meta, bytes };
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!rateLimitOk(`commercial-quote:${ip}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      { status: 429 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_form" },
      { status: 400 },
    );
  }

  const rawJson = String(form.get("payload") || "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json" },
      { status: 400 },
    );
  }

  const draftResult = quoteDraftSchema.safeParse(parsed);
  if (!draftResult.success) {
    const errors: Record<string, string> = {};
    for (const i of draftResult.error.issues) {
      const k = i.path.join(".") || "form";
      if (!errors[k]) errors[k] = i.message;
    }
    return NextResponse.json(
      { ok: false, error: "validation", errors },
      { status: 400 },
    );
  }
  const draft = draftResult.data;

  // Honeypot
  if (draft.website && draft.website.length > 0) {
    return NextResponse.json({ ok: true, reference: "PQ-0000" });
  }

  const files: QuoteFileMeta[] = [];
  const uploads = form.getAll("files");
  if (uploads.length > MAX_FILES) {
    return NextResponse.json(
      { ok: false, error: "too_many_files" },
      { status: 400 },
    );
  }

  const reference = makeReference();
  for (const item of uploads) {
    if (!(item instanceof File)) continue;
    if (item.size > MAX_BYTES) {
      return NextResponse.json(
        { ok: false, error: "file_too_large", fileName: item.name },
        { status: 400 },
      );
    }
    const mime = item.type || "application/octet-stream";
    if (!ALLOWED.has(mime) && !EXT_OK.test(item.name)) {
      return NextResponse.json(
        { ok: false, error: "file_type", fileName: item.name },
        { status: 400 },
      );
    }
    const bytes = Buffer.from(await item.arrayBuffer());
    files.push(
      await storeQuoteUpload({
        reference,
        fileName: item.name,
        mimeType: mime,
        bytes,
      }),
    );
  }

  // Per-sign logos: logo_0, logo_1, …
  const signs = draft.signs.map((s) => ({ ...s }));
  for (let i = 0; i < signs.length; i++) {
    const item = form.get(`logo_${i}`);
    if (!(item instanceof File) || item.size === 0) continue;
    const ingested = await ingestLogoFile(item, reference);
    if (!ingested.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: ingested.error,
          fileName: ingested.fileName,
        },
        { status: 400 },
      );
    }
    files.push(ingested.meta);
    signs[i] = {
      ...signs[i]!,
      logoFileName: ingested.meta.fileName,
      logoMime: ingested.meta.mimeType,
      logoSize: ingested.meta.size,
      logoStorageId: ingested.meta.id,
      logoFileId: "",
    };
  }
  const draftWithLogos = { ...draft, signs };

  try {
    const record = await createQuoteRequest(
      draftWithLogos,
      files,
      ip,
      reference,
    );
    // Emails must not fail the submission
    try {
      await sendQuoteRequestEmails({ draft: draftWithLogos, record });
    } catch (err) {
      console.warn("[commercial/quote] email failed", err);
    }
    return NextResponse.json({
      ok: true,
      reference: record.reference,
      id: record.id,
    });
  } catch (err) {
    console.error("[commercial/quote] save failed", err);
    return NextResponse.json(
      { ok: false, error: "save_failed" },
      { status: 500 },
    );
  }
}
