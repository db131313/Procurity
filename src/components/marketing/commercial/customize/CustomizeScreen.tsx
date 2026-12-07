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
  FONT_STYLE_LABELS,
  FONT_STYLES,
  type CustomizeState,
} from "@/lib/commercial/sign-options";
import type { SignTypeMeta } from "@/lib/commercial/sign-types";
import { normalizeSignCopy } from "@/lib/commercial/sign-copy";
import {
  makeLogoFileId,
  putLogo,
  deleteLogo,
} from "@/lib/commercial/quote-logo-idb";
import { kindFromExt } from "@/lib/commercial/logo-magic";
import { cn } from "@/lib/cn";
import {
  SignLivePreview,
  useLogoObjectUrl,
} from "../preview/SignLivePreview";
import { LogoUploadField } from "../preview/LogoUploadField";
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

type LogoMeta = {
  id: string;
  file: File;
};

function readStored(): Stored | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored & {
      name?: string;
      signs?: QuoteSign[];
    };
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
  const [logo, setLogo] = useState<LogoMeta | null>(null);
  const logoUrl = useLogoObjectUrl(logo?.file);

  const summary = useMemo(
    () => summarizeCustomize(meta, state),
    [meta, state],
  );

  const set = (key: string, value: string | number | boolean) => {
    setState((prev) => ({ ...prev, [key]: value }));
  };

  const previewSign = useMemo(() => {
    const sign = customizeStateToSign(meta, state);
    if (logo) {
      sign.logoFileId = logo.id;
      sign.logoFileName = logo.file.name;
      sign.logoMime = logo.file.type || "application/octet-stream";
      sign.logoSize = logo.file.size;
    }
    return sign;
  }, [meta, state, logo]);

  const addToQuote = async () => {
    const sign: QuoteSign = customizeStateToSign(meta, state);
    if (logo) {
      await putLogo(logo.id, logo.file, {
        fileName: logo.file.name,
        mimeType: logo.file.type || "application/octet-stream",
      });
      sign.logoFileId = logo.id;
      sign.logoFileName = logo.file.name;
      sign.logoMime = logo.file.type || "application/octet-stream";
      sign.logoSize = logo.file.size;
    }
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

  const hasFontField = fields.some(
    (f) =>
      (f.kind === "tiles" || f.kind === "select") && f.key === "fontStyle",
  );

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
            onClick={() => void addToQuote()}
          >
            Add to quote
          </button>
        </div>

        <div className={styles.grid}>
          <section className={styles.preview} aria-label="Preview">
            <SignLivePreview
              sign={previewSign}
              logoUrl={logoUrl}
              logoKind={
                logo ? kindFromExt(logo.file.name) : null
              }
            />
          </section>

          <section className={styles.options} aria-label="Options">
            {fields.map((field) => {
              if (field.kind === "text" && field.key === "copy") {
                return (
                  <label key={field.key} className={styles.field}>
                    <span>{field.label}</span>
                    <textarea
                      rows={3}
                      maxLength={180}
                      value={String(state[field.key] ?? "")}
                      placeholder={
                        field.placeholder || "Line 1\nLine 2\nLine 3"
                      }
                      onChange={(e) =>
                        set(field.key, normalizeSignCopy(e.target.value))
                      }
                    />
                    <span className={styles.fieldHint}>
                      Up to 3 lines, 60 characters each
                    </span>
                  </label>
                );
              }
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

            {!hasFontField ? (
              <fieldset className={styles.fieldset}>
                <legend>Font style</legend>
                <div className={styles.tiles}>
                  {FONT_STYLES.map((f) => {
                    const active = String(state.fontStyle || "") === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        className={cn(styles.tile, active && styles.tileOn)}
                        aria-pressed={active}
                        onClick={() => set("fontStyle", f)}
                      >
                        {FONT_STYLE_LABELS[f]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}

            <LogoUploadField
              fileName={logo?.file.name}
              fileSize={logo?.file.size}
              onFile={async (file) => {
                const id = makeLogoFileId();
                setLogo({ id, file });
              }}
              onClear={() => {
                if (logo) void deleteLogo(logo.id);
                setLogo(null);
              }}
            />
          </section>

          <aside className={styles.summary} aria-label="Your sign">
            <h2>Your sign</h2>
            <ul>
              {summary.map((line) => (
                <li key={line}>{line}</li>
              ))}
              {logo ? <li>Logo: {logo.file.name}</li> : null}
            </ul>
            <button
              type="button"
              className={cn(styles.primary, styles.summaryCta, "pc-press")}
              onClick={() => void addToQuote()}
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
          onClick={() => void addToQuote()}
        >
          Add to quote
        </button>
      </div>
    </div>
  );
}
