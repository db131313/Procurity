"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { normalizePromoCodeInput } from "@/lib/stripe/promotion-codes";
import { WorkingSpinner } from "@/components/ui/WorkingIndicator";

type Props = {
  currentCode: string | null;
  defaultTier?: string;
};

export function AccessCodeCard({
  currentCode,
  defaultTier = "growth",
}: Props) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [hint, setHint] = useState<{
    status: "idle" | "checking" | "valid" | "invalid";
    text: string;
  }>({ status: "idle", text: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(currentCode);

  useEffect(() => {
    const normalized = normalizePromoCodeInput(code);
    if (!normalized || applied) {
      setHint({ status: "idle", text: "" });
      return;
    }
    setHint({ status: "checking", text: "Checking code…" });
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch("/api/promo/validate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: normalized }),
          });
          const data = (await res.json()) as {
            valid?: boolean;
            description?: string;
          };
          setHint(
            data.valid
              ? {
                  status: "valid",
                  text: data.description || "Code looks good",
                }
              : {
                  status: "invalid",
                  text:
                    data.description ||
                    "That code isn't valid, expired or used up",
                },
          );
        } catch {
          setHint({
            status: "invalid",
            text: "That code isn't valid, expired or used up",
          });
        }
      })();
    }, 400);
    return () => window.clearTimeout(t);
  }, [code, applied]);

  async function onApply() {
    setError(null);
    const normalized = normalizePromoCodeInput(code);
    if (!normalized) {
      setError("Enter an access code.");
      return;
    }
    if (hint.status === "invalid") {
      setError(hint.text);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/promo/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: normalized }),
      });
      const data = (await res.json()) as {
        error?: string;
        applied?: string;
        description?: string;
        needsCheckout?: boolean;
        demo?: boolean;
      };
      if (!res.ok) {
        throw new Error(data.error || "Could not apply that code");
      }
      setApplied(data.applied || normalized);
      setCode("");
      if (data.needsCheckout) {
        const checkout = await fetch("/api/stripe/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tier: defaultTier,
            promotionCode: data.applied || normalized,
          }),
        });
        const out = (await checkout.json()) as {
          url?: string;
          error?: string;
        };
        if (!checkout.ok || !out.url) {
          throw new Error(out.error || "Checkout unavailable");
        }
        window.location.href = out.url;
        return;
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not apply code");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="access-code"
      className="pc-card mt-4 p-5"
      data-testid="access-code-card"
    >
      <p className="text-xs font-bold uppercase tracking-wide text-slate">
        Access code
      </p>
      {applied ? (
        <p className="mt-2 text-sm font-semibold text-ink">
          Applied: {applied}
          {hint.text ? ` · ${hint.text}` : ""}
        </p>
      ) : (
        <p className="mt-2 text-sm text-slate">No code applied.</p>
      )}

      {!applied ? (
        <div className="mt-3 space-y-2">
          <label className="block text-sm font-semibold text-ink">
            <span className="sr-only">Access code</span>
            <input
              value={code}
              onChange={(e) =>
                setCode(normalizePromoCodeInput(e.target.value))
              }
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-2xl border border-line bg-offwhite px-3 py-2 font-mono text-sm uppercase outline-none ring-purple/30 focus:ring-2"
              placeholder="e.g. PC50"
              data-testid="access-code-input"
            />
          </label>
          {hint.status === "valid" ? (
            <p className="text-xs font-semibold text-green-700">{hint.text}</p>
          ) : hint.status === "invalid" ? (
            <p className="text-xs font-semibold text-warning">{hint.text}</p>
          ) : hint.status === "checking" ? (
            <p className="text-xs text-slate">{hint.text}</p>
          ) : null}
          {error ? (
            <p className="text-xs font-semibold text-warning">{error}</p>
          ) : null}
          <button
            type="button"
            disabled={busy || !code || hint.status === "invalid"}
            onClick={() => void onApply()}
            className="bg-accent inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-bold text-[#0B0D0E] disabled:opacity-50"
            data-testid="access-code-apply"
          >
            {busy ? <WorkingSpinner /> : null}
            {busy ? "Applying…" : "Apply"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
