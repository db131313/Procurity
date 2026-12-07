"use client";

import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { WorkingSpinner } from "@/components/ui/WorkingIndicator";

type Variant = "primary" | "secondary" | "ghost" | "dark";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  href?: string;
  children: ReactNode;
  /** When true: disabled + spinner + aria-busy. */
  pending?: boolean;
};

const variants: Record<Variant, string> = {
  /* Light fill → dark text */
  primary:
    "bg-accent text-[var(--btn-fg-on-light)] shadow-[0_12px_28px_rgba(0,0,0,0.35)] hover:bg-white hover:shadow-[0_16px_36px_rgba(0,0,0,0.45)]",
  /* Dark fill → white text */
  secondary:
    "bg-[var(--btn-bg-dark)] text-[var(--btn-fg-on-dark)] border border-line hover:bg-surface-2 hover:shadow-md disabled:text-[var(--btn-fg-on-dark-disabled)]",
  ghost: "bg-transparent text-fg hover:bg-white/5",
  dark: "bg-[var(--btn-bg-dark)] text-[var(--btn-fg-on-dark)] border border-line hover:bg-surface-2 disabled:text-[var(--btn-fg-on-dark-disabled)]",
};

export function Button({
  variant = "primary",
  className,
  children,
  pending = false,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "pc-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition duration-200 disabled:opacity-50",
        variants[variant],
        className,
      )}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...props}
    >
      {pending ? <WorkingSpinner /> : null}
      {children}
    </button>
  );
}
