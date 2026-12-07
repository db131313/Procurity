"use client";

import { useState, useTransition } from "react";
import { WorkingSpinner } from "@/components/ui/WorkingIndicator";

export function WaitlistForm({ cityLabel }: { cityLabel: string }) {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/waitlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, city: cityLabel }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) throw new Error(data.error || "Could not join waitlist");
        setDone(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      }
    });
  }

  if (done) {
    return (
      <p className="rounded-2xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">
        You&apos;re on the list for {cityLabel}. We&apos;ll email you when we go
        live.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="block text-sm font-semibold text-ink">
        Email
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 w-full rounded-2xl border border-line bg-surface-2 px-4 py-3 text-fg outline-none ring-white/30 focus:ring-2 focus:ring-white"
          placeholder="you@company.com"
        />
      </label>
      {error && (
        <p className="text-sm font-medium text-amber-800">{error}</p>
      )}
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending || undefined}
        className="bg-accent flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-bold text-[#0B0D0E] disabled:opacity-60"
      >
        {pending ? <WorkingSpinner /> : null}
        {pending ? "Joining…" : "Join the waitlist"}
      </button>
    </form>
  );
}
