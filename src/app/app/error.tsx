"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app-error]", {
      digest: error.digest ?? null,
      message: error.message,
      name: error.name,
    });
  }, [error]);

  return (
    <main className="flex min-h-[60dvh] flex-col items-center justify-center bg-[#0B0D0E] px-6 py-16 text-center text-white">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">
        Procurity IQ
      </p>
      <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
        Something went wrong
      </h1>
      <p className="mt-3 max-w-md text-sm text-white/70">
        A server error interrupted this page. Reload to try again, or go back
        home.
      </p>
      {error.digest ? (
        <p className="mt-4 font-mono text-xs text-white/45">
          Digest {error.digest}
        </p>
      ) : null}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-[2px] border-2 border-white bg-white px-4 py-2 text-sm font-semibold text-[#0B0D0E]"
        >
          Reload
        </button>
        <Link
          href="/app/home"
          className="rounded-[2px] border-2 border-white/40 px-4 py-2 text-sm font-semibold text-white"
        >
          Go to home
        </Link>
      </div>
    </main>
  );
}
