import { company } from "@/lib/company";
import { SIGN_STYLE_LABELS, type QuoteDraft } from "./quote-schema";
import type { QuoteFileMeta, QuoteRequestRecord } from "./quote-store";

async function sendResend(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{ ok: boolean; stub?: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "quotes@procurity.pro";
  if (!key) {
    console.info("[commercial/quote email stub]", {
      to: input.to,
      subject: input.subject,
    });
    return { ok: true, stub: true };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        html: input.html,
      }),
    });
    if (!res.ok) {
      return { ok: false, error: (await res.text()).slice(0, 300) };
    }
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "send failed",
    };
  }
}

function summaryText(
  draft: QuoteDraft,
  reference: string,
  files: QuoteFileMeta[],
): string {
  const signs = draft.signs
    .map((s, i) => {
      const extras = [
        s.copy ? `copy “${s.copy.replace(/\n/g, " / ")}”` : "",
        s.fontStyle ? `font ${s.fontStyle}` : "",
        s.logoFileName
          ? `logo ${s.logoFileName}${s.logoStorageId ? ` (id ${s.logoStorageId})` : ""}`
          : "",
        s.lighting && s.lighting !== "none" ? `lighting ${s.lighting}` : "",
        s.faceMaterial,
        s.letterMount ? `mount ${s.letterMount}` : "",
        s.vinylType,
        s.ada ? "ADA" : "",
        s.notes,
      ]
        .filter(Boolean)
        .join(" · ");
      return `  ${i + 1}. ${SIGN_STYLE_LABELS[s.style]} · ${s.place} · ${s.width || "?"}×${s.height || "?"} ${s.unit} · qty ${s.quantity}${extras ? ` · ${extras}` : ""}`;
    })
    .join("\n");
  const logoLinks = draft.signs
    .filter((s) => s.logoStorageId && s.logoFileName)
    .map((s) => {
      const file = files.find((f) => f.id === s.logoStorageId);
      const key = file?.storageKey || "";
      return `  - ${s.logoFileName}: /api/admin/quotes/files?key=${encodeURIComponent(key)}`;
    })
    .join("\n");
  return [
    `Reference: ${reference}`,
    `Name: ${draft.name}`,
    `Company: ${draft.company || "—"}`,
    `Email: ${draft.email}`,
    `Phone: ${draft.phone}`,
    `Address: ${draft.address}`,
    `Signs:\n${signs}`,
    logoLinks ? `Logo files (private):\n${logoLinks}` : "Logo files: none",
    `Materials: ${draft.materials.join(", ") || "—"}`,
    `Colors: ${draft.colors.join(", ") || "—"}${draft.colorNotes ? ` (${draft.colorNotes})` : ""}`,
    `Conditions: ${draft.conditions.join(", ") || "—"}`,
    `Install by: ${draft.installFlexible ? "flexible" : draft.installBy || "—"}`,
    `Budget: ${draft.budget || "—"}`,
    `Files: ${files.map((f) => f.fileName).join(", ") || "none"}`,
  ].join("\n");
}

export async function sendQuoteRequestEmails(input: {
  draft: QuoteDraft;
  record: QuoteRequestRecord;
}): Promise<void> {
  if (process.env.QUOTE_EMAIL_FORCE_FAIL === "1") {
    throw new Error("forced email failure");
  }
  const text = summaryText(input.draft, input.record.reference, input.record.files);
  const html = `<pre style="font-family:ui-monospace,monospace;font-size:13px;white-space:pre-wrap">${text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")}</pre>`;

  await sendResend({
    to: company.email,
    subject: `New commercial quote ${input.record.reference} — ${input.draft.name}`,
    text,
    html,
  });

  await sendResend({
    to: input.draft.email,
    subject: `We received your quote request (${input.record.reference})`,
    text: `Hi ${input.draft.name},\n\nThanks for requesting a quote. Reference ${input.record.reference}.\nExpect a reply within one business day.\n\n${text}\n\n— ${company.legalName}`,
    html: `<p>Hi ${input.draft.name},</p><p>Thanks for requesting a quote. Reference <strong>${input.record.reference}</strong>.</p><p>Expect a reply within one business day.</p>${html}<p>— ${company.legalName}</p>`,
  });
}
