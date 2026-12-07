import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { updateQuoteStatusAction } from "@/app/actions/quotes";
import { isAdminEmail } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import {
  SIGN_STYLE_LABELS,
  type QuoteSign,
} from "@/lib/commercial/quote-schema";
import {
  getQuoteRequest,
  type QuoteRequestStatus,
} from "@/lib/commercial/quote-store";

export const dynamic = "force-dynamic";

const STATUSES: QuoteRequestStatus[] = [
  "new",
  "contacted",
  "quoted",
  "won",
  "lost",
];

type Props = { params: Promise<{ id: string }> };

export default async function AdminQuoteDetailPage({ params }: Props) {
  const session = await getSession();
  if (!session) redirect("/login?next=/admin/quotes");
  if (session.demo) redirect("/login?next=/admin/quotes");
  if (!isAdminEmail(session.email)) {
    return (
      <main className="mx-auto max-w-lg px-5 py-12">
        <p className="text-sm text-slate">Not authorized.</p>
      </main>
    );
  }

  const { id } = await params;
  const row = await getQuoteRequest(id);
  if (!row) notFound();

  const building = row.building as Record<string, unknown>;
  const look = row.look as Record<string, unknown>;
  const site = row.site as Record<string, unknown>;
  const timing = row.timing as Record<string, unknown>;
  const signs = (row.signs as QuoteSign[]) || [];

  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <Link
        href="/admin/quotes"
        className="text-sm font-semibold text-purple hover:underline"
      >
        ← All quotes
      </Link>
      <p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate">
        {row.reference}
      </p>
      <h1 className="mt-1 text-2xl font-bold text-ink">{row.name}</h1>
      <p className="mt-1 text-sm text-slate">
        {row.company || "—"} · {row.email} · {row.phone}
      </p>
      <p className="mt-1 text-sm text-slate">
        {String(building.address || "—")}
      </p>
      <p className="mt-1 text-xs text-slate">
        Submitted {new Date(row.createdAt).toLocaleString("en-US", {
          timeZone: "America/New_York",
        })}{" "}
        (ET)
      </p>

      <form action={updateQuoteStatusAction} className="mt-6 flex items-end gap-3">
        <input type="hidden" name="id" value={row.id} />
        <label className="block text-sm">
          <span className="font-semibold text-ink">Status</span>
          <select
            name="status"
            defaultValue={row.status}
            className="mt-1 block rounded border border-black/10 bg-surface px-3 py-2 text-sm"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded bg-[#0B0D0E] px-4 py-2 text-sm font-semibold text-white"
        >
          Update
        </button>
      </form>

      <section className="mt-8 space-y-4 text-sm">
        <div>
          <h2 className="font-bold">Signs</h2>
          <ul className="mt-2 list-disc pl-5 text-slate">
            {signs.map((s, i) => (
              <li key={i}>
                {SIGN_STYLE_LABELS[s.style]} · {s.place}
                {s.width || s.height
                  ? ` · ${s.width || "?"}×${s.height || "?"} ${s.unit}`
                  : ""}{" "}
                · qty {s.quantity}
                {s.copy ? ` · “${s.copy}”` : ""}
                {s.fontStyle ? ` · font ${s.fontStyle}` : ""}
                {s.logoFileName ? (
                  <>
                    {" · logo "}
                    {s.logoStorageId ? (
                      <a
                        className="font-semibold text-purple underline-offset-2 hover:underline"
                        href={`/api/admin/quotes/files?key=${encodeURIComponent(
                          row.files.find((f) => f.id === s.logoStorageId)
                            ?.storageKey || "",
                        )}`}
                      >
                        {s.logoFileName}
                      </a>
                    ) : (
                      s.logoFileName
                    )}
                  </>
                ) : null}
                {s.lighting && s.lighting !== "none"
                  ? ` · lighting ${s.lighting}`
                  : ""}
                {s.faceMaterial ? ` · ${s.faceMaterial}` : ""}
                {s.letterMount ? ` · mount ${s.letterMount}` : ""}
                {s.vinylType ? ` · ${s.vinylType}` : ""}
                {s.ada ? " · ADA" : ""}
                {s.customizedFrom ? ` · from customize` : ""}
                {s.notes ? (
                  <div className="mt-1 text-xs text-slate">{s.notes}</div>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-bold">Look</h2>
          <pre className="mt-2 overflow-x-auto rounded bg-black/[0.03] p-3 text-xs">
            {JSON.stringify(look, null, 2)}
          </pre>
        </div>
        <div>
          <h2 className="font-bold">Site</h2>
          <pre className="mt-2 overflow-x-auto rounded bg-black/[0.03] p-3 text-xs">
            {JSON.stringify(site, null, 2)}
          </pre>
        </div>
        <div>
          <h2 className="font-bold">Timing</h2>
          <pre className="mt-2 overflow-x-auto rounded bg-black/[0.03] p-3 text-xs">
            {JSON.stringify(timing, null, 2)}
          </pre>
        </div>
        <div>
          <h2 className="font-bold">Files</h2>
          {row.files.length === 0 ? (
            <p className="mt-2 text-slate">None</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {row.files.map((f) => (
                <li key={f.id}>
                  <a
                    className="font-semibold text-purple underline-offset-2 hover:underline"
                    href={`/api/admin/quotes/files?key=${encodeURIComponent(f.storageKey)}`}
                  >
                    {f.fileName}
                  </a>{" "}
                  <span className="text-slate">
                    ({Math.round(f.size / 1024)} KB)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
