import Link from "next/link";

export default function NotFound() {
  return (
    <main className="light-canvas with-site-header flex min-h-[100dvh] flex-col items-center justify-center px-5 py-16 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate">
        404
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink md:text-4xl">
        Page not found
      </h1>
      <p className="mt-3 max-w-md text-sm text-slate">
        That link doesn&apos;t match anything on Procurity.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex h-11 items-center justify-center rounded-full bg-[#0B0D0E] px-5 text-sm font-semibold text-white"
        >
          Home
        </Link>
        <Link
          href="/login"
          className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-surface px-5 text-sm font-semibold text-ink"
        >
          Log in
        </Link>
      </div>
    </main>
  );
}
