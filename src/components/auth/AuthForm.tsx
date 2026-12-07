"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  establishFirebaseSession,
  signInWithPassword,
} from "@/app/actions/session";
import {
  firebaseSignIn,
  firebaseSignUp,
  isFirebaseConfigured,
  mapFirebaseAuthError,
} from "@/lib/firebase/client";
import { CITY_COOKIE } from "@/lib/cities/picker";
import { safeAppNext } from "@/lib/route/safe-next";
import {
  normalizePromoCodeInput,
  PROMO_CODE_STORAGE_KEY,
} from "@/lib/stripe/promotion-codes";
import { WorkingSpinner } from "@/components/ui/WorkingIndicator";

type PromoHint = {
  status: "idle" | "checking" | "valid" | "invalid";
  description: string;
};

type Props = {
  mode: "login" | "signup";
  /** City from teaser funnel */
  city?: string | null;
  /** When set, skip free map and start Stripe checkout after signup */
  checkout?: boolean;
  tier?: string | null;
  /** Safe /app path to continue after auth (e.g. Plan My Day). */
  next?: string | null;
  /** Prefill from ?code= on signup/login */
  initialPromoCode?: string | null;
};

function persistPromoCode(code: string) {
  const normalized = normalizePromoCodeInput(code);
  try {
    if (normalized) {
      sessionStorage.setItem(PROMO_CODE_STORAGE_KEY, normalized);
    } else {
      sessionStorage.removeItem(PROMO_CODE_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  return normalized;
}

function readStoredPromoCode(): string {
  try {
    return normalizePromoCodeInput(
      sessionStorage.getItem(PROMO_CODE_STORAGE_KEY) || "",
    );
  } catch {
    return "";
  }
}

export function AuthForm({
  mode,
  city = null,
  checkout = false,
  tier = "growth",
  next = null,
  initialPromoCode = null,
}: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [promoCode, setPromoCode] = useState(() =>
    normalizePromoCodeInput(initialPromoCode || ""),
  );
  const [promoHint, setPromoHint] = useState<PromoHint>({
    status: "idle",
    description: "",
  });
  const [agreed, setAgreed] = useState(false);
  const continueTo = safeAppNext(next);
  const busy = pending || checkoutBusy;
  const codeBlocksSubmit =
    mode === "signup" &&
    Boolean(normalizePromoCodeInput(promoCode)) &&
    promoHint.status === "invalid";
  const canSubmit =
    (mode === "login" || agreed) &&
    !codeBlocksSubmit &&
    promoHint.status !== "checking";

  useEffect(() => {
    if (mode !== "signup") return;
    const code = normalizePromoCodeInput(promoCode);
    if (!code) {
      setPromoHint({ status: "idle", description: "" });
      return;
    }
    setPromoHint({ status: "checking", description: "Checking code…" });
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch("/api/promo/validate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code }),
          });
          const data = (await res.json()) as {
            valid?: boolean;
            description?: string;
            percentOff?: number | null;
          };
          if (data.valid) {
            setPromoHint({
              status: "valid",
              description:
                data.percentOff === 100
                  ? "100% off applied"
                  : data.description || "Code applied",
            });
          } else {
            setPromoHint({
              status: "invalid",
              description:
                data.description ||
                "That code isn't valid, expired or used up",
            });
          }
        } catch {
          setPromoHint({
            status: "invalid",
            description: "That code isn't valid, expired or used up",
          });
        }
      })();
    }, 400);
    return () => window.clearTimeout(t);
  }, [promoCode, mode]);

  function persistCity() {
    if (!city) return;
    try {
      document.cookie = `${CITY_COOKIE}=${encodeURIComponent(city)};path=/;max-age=31536000;samesite=lax`;
    } catch {
      // ignore
    }
  }

  async function startCheckoutAndGo(codeOverride?: string) {
    persistCity();
    const code =
      normalizePromoCodeInput(codeOverride ?? promoCode) ||
      readStoredPromoCode();
    if (code) persistPromoCode(code);

    setCheckoutBusy(true);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: tier || "growth",
          city: city || undefined,
          ...(code ? { promotionCode: code } : {}),
        }),
      });
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        demo?: boolean;
      };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Checkout unavailable");
      }
      window.location.href = data.url;
    } catch (err) {
      setCheckoutBusy(false);
      throw err;
    }
  }

  function mapPath() {
    return city
      ? `/app/map?city=${encodeURIComponent(city)}`
      : "/app/map";
  }

  function onSubmit(formData: FormData) {
    setError(null);
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const password = String(formData.get("password") || "");
    const name = String(formData.get("name") || "").trim() || undefined;
    const zip = String(formData.get("zip") || "").trim();
    const codeFromForm = normalizePromoCodeInput(
      String(formData.get("promoCode") || promoCode || ""),
    );
    if (codeFromForm) {
      setPromoCode(codeFromForm);
      persistPromoCode(codeFromForm);
    }

    startTransition(async () => {
      if (mode === "signup" && !checkout) {
        const digits = zip.replace(/\D/g, "");
        if (digits.length !== 5) {
          setError("Enter a valid 5-digit US zip code.");
          return;
        }
      }

      if (isFirebaseConfigured()) {
        try {
          const cred =
            mode === "signup"
              ? await firebaseSignUp(email, password, name)
              : await firebaseSignIn(email, password);
          const idToken = await cred.user.getIdToken();
          const result = await establishFirebaseSession({
            idToken,
            name: name || cred.user.displayName,
            mode,
            skipOnboarding: Boolean(
              mode === "signup" && (checkout || codeFromForm),
            ),
            city: city || undefined,
            zip: mode === "signup" ? zip : undefined,
          });
          if (result.error) {
            setError(result.error);
            return;
          }

          // Valid access code always goes through Checkout (even plain /signup).
          if (mode === "signup" && (checkout || codeFromForm)) {
            if (codeFromForm && promoHint.status === "invalid") {
              setError("That code isn't valid, expired or used up");
              return;
            }
            try {
              await startCheckoutAndGo(codeFromForm);
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Checkout unavailable",
              );
            }
            return;
          }

          persistCity();
          const dest =
            result.redirectTo?.startsWith("/waitlist")
              ? result.redirectTo
              : continueTo || result.redirectTo || mapPath();
          router.push(dest);
          router.refresh();
        } catch (err) {
          setError(mapFirebaseAuthError(err));
        }
        return;
      }

      formData.set("mode", mode);
      if (checkout || codeFromForm) formData.set("checkout", "1");
      if (city) formData.set("city", city);
      if (continueTo) formData.set("next", continueTo);
      const result = await signInWithPassword(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      if (result?.needsCheckout || (mode === "signup" && codeFromForm)) {
        if (codeFromForm && promoHint.status === "invalid") {
          setError("That code isn't valid, expired or used up");
          return;
        }
        try {
          await startCheckoutAndGo(codeFromForm);
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Checkout unavailable",
          );
        }
        return;
      }
    });
  }

  const signupWithCodeHref = (() => {
    const params = new URLSearchParams();
    params.set("checkout", "1");
    params.set("tier", tier || "starter");
    if (city) params.set("city", city);
    if (continueTo) params.set("next", continueTo);
    const code = normalizePromoCodeInput(promoCode);
    if (code) params.set("code", code);
    return `/signup?${params.toString()}`;
  })();

  const pricingWithCodeHref = (() => {
    const code = normalizePromoCodeInput(promoCode);
    return code ? `/pricing?code=${encodeURIComponent(code)}` : "/pricing";
  })();

  return (
    <div className="space-y-4">
      {checkout && mode === "signup" && (
        <p className="rounded-2xl border border-teal/30 bg-teal/10 px-3 py-2 text-sm font-semibold text-ink">
          After signup you&apos;ll continue to checkout
          {city ? ` · then open the ${city.replace(/_/g, " ")} map` : ""}.
          Enter an access code below if you have one — it applies before
          payment.
        </p>
      )}
      {mode === "login" && (
        <div className="space-y-3 rounded-2xl border border-line bg-offwhite px-3 py-3 text-sm text-slate">
          <p>
            Need access or a free trial?{" "}
            <Link href={pricingWithCodeHref} className="font-semibold text-purple">
              Choose a plan
            </Link>{" "}
            and enter your access code on signup — or type it here first.
          </p>
          <label className="block space-y-1.5 text-sm font-semibold text-ink">
            <span>Have a code?</span>
            <input
              name="promoCodeLogin"
              value={promoCode}
              onChange={(e) =>
                setPromoCode(normalizePromoCodeInput(e.target.value))
              }
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-2xl border border-line bg-surface-2 px-4 py-3 text-fg font-mono text-sm uppercase tracking-wide outline-none ring-white/30 focus:ring-2 focus:ring-white"
              placeholder="e.g. PC100"
            />
          </label>
          <Link
            href={signupWithCodeHref}
            className="inline-flex font-semibold text-purple hover:underline"
            onClick={() => {
              const code = normalizePromoCodeInput(promoCode);
              if (code) persistPromoCode(code);
            }}
          >
            Continue with code → create account
          </Link>
        </div>
      )}
      <form action={onSubmit} className="space-y-4">
        {mode === "signup" && !checkout && (
          <label className="block space-y-1.5 text-sm font-semibold text-ink">
            <span>Work zip code</span>
            <input
              name="zip"
              inputMode="numeric"
              pattern="[0-9]{5}"
              maxLength={10}
              required
              autoComplete="postal-code"
              className="w-full rounded-2xl border-2 border-line bg-surface-2-2 px-4 py-3 text-fg.5 text-base outline-none ring-purple/30 focus:border-accent focus:ring-2"
              placeholder="e.g. 10001"
            />
            <span className="block text-xs font-medium text-slate">
              Required — we route you to your covered metro map (or the
              waitlist if we&apos;re not there yet).
            </span>
          </label>
        )}
        {mode === "signup" && (
          <label className="block space-y-1.5 text-sm font-semibold text-ink">
            <span>Name</span>
            <input
              name="name"
              autoComplete="name"
              className="w-full rounded-2xl border border-line bg-surface-2 px-4 py-3 text-fg outline-none ring-white/30 focus:ring-2 focus:ring-white"
              placeholder="Jordan Lee"
            />
          </label>
        )}
        <label className="block space-y-1.5 text-sm font-semibold text-ink">
          <span>Email</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className="w-full rounded-2xl border border-line bg-surface-2 px-4 py-3 text-fg outline-none ring-white/30 focus:ring-2 focus:ring-white"
            placeholder="you@company.com"
          />
        </label>
        <label className="block space-y-1.5 text-sm font-semibold text-ink">
          <span>Password</span>
          <input
            name="password"
            type="password"
            required
            minLength={6}
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            className="w-full rounded-2xl border border-line bg-surface-2 px-4 py-3 text-fg outline-none ring-white/30 focus:ring-2 focus:ring-white"
            placeholder="••••••••"
          />
        </label>

        {mode === "signup" && (
          <label className="block space-y-1.5 text-sm font-semibold text-ink">
            <span>
              Have a code?{" "}
              <span className="font-medium text-slate">(optional)</span>
            </span>
            <input
              name="promoCode"
              value={promoCode}
              onChange={(e) =>
                setPromoCode(normalizePromoCodeInput(e.target.value))
              }
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-2xl border border-line bg-surface-2 px-4 py-3 text-fg font-mono text-sm uppercase tracking-wide outline-none ring-white/30 focus:ring-2 focus:ring-white"
              placeholder="Access / discount code"
            />
            {promoHint.status === "valid" ? (
              <span className="block text-xs font-semibold text-green-700">
                {promoHint.description}
              </span>
            ) : promoHint.status === "invalid" ? (
              <span className="block text-xs font-semibold text-warning">
                {promoHint.description}
              </span>
            ) : promoHint.status === "checking" ? (
              <span className="block text-xs font-medium text-slate">
                {promoHint.description}
              </span>
            ) : (
              <span className="block text-xs font-medium text-slate">
                Applied on Stripe Checkout before you pay. Clear the field to
                continue without a code.
              </span>
            )}
          </label>
        )}

        {mode === "login" && (
          <p className="text-right text-sm">
            <Link
              href="/forgot-password"
              className="font-semibold text-purple hover:underline"
            >
              Forgot password?
            </Link>
          </p>
        )}

        {mode === "signup" && (
          <label className="flex items-start gap-3 text-sm text-ink">
            <input
              type="checkbox"
              required
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 rounded border-line"
              data-testid="signup-terms"
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="font-semibold text-purple underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy"
                className="font-semibold text-purple underline"
              >
                Privacy policy
              </Link>
              .
            </span>
          </label>
        )}

        {error && (
          <p className="rounded-2xl border border-warning/40 bg-warning/15 px-3 py-2 text-sm text-warning">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !canSubmit}
          aria-busy={busy || undefined}
          className="bg-accent flex h-14 w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold text-[#0B0D0E] disabled:opacity-60"
        >
          {busy ? <WorkingSpinner /> : null}
          {busy
            ? checkoutBusy
              ? "Starting checkout…"
              : "Working…"
            : mode === "login"
              ? "Log in"
              : checkout
                ? "Create account & continue to payment"
                : "Create account"}
        </button>
      </form>

      <p className="text-center text-sm text-slate">
        {mode === "login" ? (
          <>
            New here?{" "}
            <Link
              href={
                city
                  ? `/signup?city=${encodeURIComponent(city)}&checkout=1&tier=${tier || "growth"}${continueTo ? `&next=${encodeURIComponent(continueTo)}` : ""}${promoCode ? `&code=${encodeURIComponent(normalizePromoCodeInput(promoCode))}` : ""}`
                  : continueTo
                    ? `/signup?next=${encodeURIComponent(continueTo)}${promoCode ? `&code=${encodeURIComponent(normalizePromoCodeInput(promoCode))}` : ""}`
                    : promoCode
                      ? `/signup?code=${encodeURIComponent(normalizePromoCodeInput(promoCode))}`
                      : "/signup"
              }
              className="font-semibold text-purple"
              onClick={() => {
                const code = normalizePromoCodeInput(promoCode);
                if (code) persistPromoCode(code);
              }}
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have access?{" "}
            <Link
              href={
                continueTo
                  ? `/login?next=${encodeURIComponent(continueTo)}`
                  : "/login"
              }
              className="font-semibold text-purple"
            >
              Log in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
