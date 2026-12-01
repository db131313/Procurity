import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import { listQuoteRequests } from "@/lib/commercial/quote-store";
import { SIGN_STYLE_LABELS, type QuoteSign } from "@/lib/commercial/quote-schema";

export const dynamic = "force-dynamic";

export default async function AdminQuotesPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/admin/quotes");
  if (session.demo) redirect("/login?next=/admin/quotes");
  if (!isAdminEmail(session.email)) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="text-xs font-bold uppercase tracking-wide text-slate">
          Internal · 403
        </p>
        <h1 className="mt-1 text-2xl font-bold text-ink">Admin · Quotes</h1>
        <p className="mt-3 text-sm text-slate">
          Your account ({session.email}) is not on the admin allow-list.
        </p>
        <Link
          href="/app/home"
          className="mt-6 inline-block text-sm font-semibold text-purple"
        >
          ← Back to app
        </Link>
      </main>
    );
  }

  const rows = await listQuoteRequests();

  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <p className="text-xs font-bold uppercase tracking-wide text-slate">
        Internal
      </p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">
        Commercial quotes
      </h1>
      <p className="mt-2 text-sm text-slate">
        Requests from /commercial/quote.
      </p>

      {rows.length === 0 ? (
        <p className="mt-8 text-sm text-slate">No quote requests yet.</p>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-black/10 text-xs uppercase tracking-wide text-slate">
                <th className="py-2 pr-3 font-semibold">Reference</th>
                <th className="py-2 pr-3 font-semibold">Name</th>
                <th className="py-2 pr-3 font-semibold">Company</th>
                <th className="py-2 pr-3 font-semibold">Location</th>
                <th className="py-2 pr-3 font-semibold">Signs</th>
                <th className="py-2 pr-3 font-semibold">Install by</th>
                <th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const building = r.building as { address?: string };
                const timing = r.timing as {
                  installBy?: string | null;
                  installFlexible?: boolean;
                };
                const signs = (r.signs as QuoteSign[]) || [];
                const cityHint =
                  building.address?.split(",").slice(-2).join(",").trim() ||
                  building.address ||
                  "—";
                return (
                  <tr
                    key={r.id}
                    className="border-b border-black/5 hover:bg-black/[0.02]"
                  >
                    <td className="py-3 pr-3 font-mono text-xs font-semibold">
                      <Link
                        href={`/admin/quotes/${r.id}`}
                        className="text-purple underline-offset-2 hover:underline"
                      >
                        {r.reference}
                      </Link>
                    </td>
                    <td className="py-3 pr-3">{r.name}</td>
                    <td className="py-3 pr-3 text-slate">
                      {r.company || "—"}
                    </td>
                    <td className="py-3 pr-3 text-slate">{cityHint}</td>
                    <td className="py-3 pr-3">
                      {signs.length}
                      {signs[0]
                        ? ` · ${SIGN_STYLE_LABELS[signs[0].style] ?? signs[0].style}`
                        : ""}
                    </td>
                    <td className="py-3 pr-3 text-slate">
                      {timing.installFlexible
                        ? "Flexible"
                        : timing.installBy || "—"}
                    </td>
                    <td className="py-3 capitalize">{r.status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
