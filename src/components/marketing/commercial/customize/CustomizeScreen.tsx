"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  emptyDraft,
  type QuoteDraft,
  type QuoteSign,
} from "@/lib/commercial/quote-schema";
import { customizeStateToSign, summarizeCustomize } from "@/lib/commercial/customize-to-sign";
import {
  defaultCustomizeState,
  fieldsForSignType,
  type CustomizeState,
} from "@/lib/commercial/sign-options";
import type { SignTypeMeta } from "@/lib/commercial/sign-types";
import { cn } from "@/lib/cn";
import { SignStyleArt } from "../quote/SignStyleArt";
import styles from "./Customize.module.css";

const DRAFT_KEY = "procurity.commercial.quote.draft.v1";

type Props = {
  meta: SignTypeMeta;
};

type Stored = {
  draft: Omit<QuoteDraft, "consent"> & { consent: boolean };
  step?: 1 | 2 | 3 | 4;
  savedAt?: number;
};

function readStored(): Stored | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored & {
      name?: string;
      signs?: QuoteSign[];
    };
    // Support legacy raw-draft shape
    if (parsed.draft) return parsed;
    if (parsed.signs) {
      return {
        draft: parsed as unknown as Stored["draft"],
        step: 2,
        savedAt: Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStored(stored: Stored) {
  localStorage.setItem(
    DRAFT_KEY,
    JSON.stringify({ ...stored, savedAt: Date.now() }),
  );
}

export function CustomizeScreen({ meta }: Props) {
  const router = useRouter();
  const fields = useMemo(() => fieldsForSignType(meta.slug), [meta.slug]);
  const [state, setState] = useState<CustomizeState>(() =>
    defaultCustomizeState(meta.slug),
  );

  const summary = useMemo(
    () => summarizeCustomize(meta, state),
    [meta, state],
  );

  const set = (key: string, value: string | number | boolean) => {
    setState((prev) => ({ ...prev, [key]: value }));
  };

  const addToQuote = () => {
    const sign: QuoteSign = customizeStateToSign(meta, state);
    const existing = readStored();
    const draft = existing?.draft
      ? { ...existing.draft }
      : emptyDraft(meta.slug);
    draft.signs = existing?.draft?.signs?.length
      ? [sign, ...existing.draft.signs]
      : [sign];
    writeStored({ draft, step: 2 });
    router.push("/get-quote");
  };

  return (
    <div className={styles.page} data-testid="customize-screen">
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <p className={styles.kicker}>Customize</p>
            <h1 className={styles.title}>{meta.title}</h1>
            <p className={styles.free}>Free quote, no payment now</p>
          </div>
          <button
            type="button"
            className={cn(styles.primary, "pc-press")}
            onClick={addToQuote}
          >
            Add to quote
          </button>
        </div>

        <div className={styles.grid}>
          <section className={styles.preview} aria-label="Preview">
            <div className={styles.previewArt}>
              <SignStyleArt style={meta.slug} className={styles.artSvg} />
            </div>
            <dl className={styles.liveDims}>
              <div>
                <dt>Size</dt>
                <dd>
                  {[state.width, state.height, state.depth]
                    .filter((v) => typeof v === "string" && v)
                    .join(" × ") || "—"}
                </dd>
              </div>
              <div>
                <dt>Lighting</dt>
                <dd>{String(state.lighting || "none")}</dd>
              </div>
              <div>
                <dt>Mount</dt>
                <dd>
                  {String(
                    state.letterMount || state.mount || state.bracketStyle || "—",
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section className={styles.options} aria-label="Options">
            {fields.map((field) => {
              if (field.kind === "text") {
                return (
                  <label key={field.key} className={styles.field}>
                    <span>{field.label}</span>
                    <input
                      type="text"
                      value={String(state[field.key] ?? "")}
                      placeholder={field.placeholder}
                      onChange={(e) => set(field.key, e.target.value)}
                    />
                  </label>
                );
              }
              if (field.kind === "number") {
                return (
                  <label key={field.key} className={styles.field}>
                    <span>{field.label}</span>
                    <input
                      type="number"
                      min={field.min ?? 1}
                      max={field.max ?? 99}
                      value={Number(state[field.key] ?? 1)}
                      onChange={(e) =>
                        set(field.key, Number(e.target.value) || 1)
                      }
                    />
                  </label>
                );
              }
              if (field.kind === "size") {
                return (
                  <fieldset key={field.label} className={styles.fieldset}>
                    <legend>{field.label}</legend>
                    <div className={styles.sizeRow}>
                      {field.keys.map((k) => (
                        <label key={k} className={styles.field}>
                          <span>{k}</span>
                          <input
                            type="text"
                            value={String(state[k] ?? "")}
                            onChange={(e) => set(k, e.target.value)}
                          />
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
              }
              if (field.kind === "checkbox") {
                return (
                  <label key={field.key} className={styles.check}>
                    <input
                      type="checkbox"
                      checked={Boolean(state[field.key])}
                      onChange={(e) => set(field.key, e.target.checked)}
                    />
                    <span>{field.label}</span>
                  </label>
                );
              }
              return (
                <fieldset key={field.key} className={styles.fieldset}>
                  <legend>{field.label}</legend>
                  <div className={styles.tiles}>
                    {field.options.map((opt) => {
                      const active = String(state[field.key]) === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className={cn(styles.tile, active && styles.tileOn)}
                          aria-pressed={active}
                          onClick={() => set(field.key, opt.value)}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </section>

          <aside className={styles.summary} aria-label="Your sign">
            <h2>Your sign</h2>
            <ul>
              {summary.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <button
              type="button"
              className={cn(styles.primary, styles.summaryCta, "pc-press")}
              onClick={addToQuote}
            >
              Add to quote
            </button>
            <Link href="/#signs" className={styles.secondary}>
              Customize another sign
            </Link>
          </aside>
        </div>
      </div>

      <div className={styles.mobileCta}>
        <button
          type="button"
          className={cn(styles.primary, "pc-press")}
          onClick={addToQuote}
        >
          Add to quote
        </button>
      </div>
    </div>
  );
}
