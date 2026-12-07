"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  ACCESS_OPTIONS,
  BUDGET_OPTIONS,
  COLOR_OPTIONS,
  CONDITION_OPTIONS,
  emptyDraft,
  emptySign,
  FINISH_OPTIONS,
  HOURS_OPTIONS,
  LIGHTING_OPTIONS,
  MATERIAL_OPTIONS,
  MOUNT_OPTIONS,
  PERMIT_OPTIONS,
  PLACE_OPTIONS,
  RENT_OPTIONS,
  ROLES,
  SIGN_STYLE_LABELS,
  SIGN_STYLES,
  VISIT_OPTIONS,
  validateStep,
  type QuoteDraft,
  type QuoteSign,
} from "@/lib/commercial/quote-schema";
import {
  FONT_STYLE_LABELS,
  FONT_STYLES,
} from "@/lib/commercial/sign-options";
import { normalizeSignCopy } from "@/lib/commercial/sign-copy";
import {
  clearAllLogos,
  deleteLogo,
  getLogo,
  logoToFile,
  makeLogoFileId,
  putLogo,
} from "@/lib/commercial/quote-logo-idb";
import { kindFromExt } from "@/lib/commercial/logo-magic";
import { showSiteHeader } from "@/components/site-header/visibility";
import {
  SignLivePreview,
  useLogoObjectUrl,
} from "../preview/SignLivePreview";
import { LogoUploadField } from "../preview/LogoUploadField";
import { SignStyleArt } from "./SignStyleArt";
import {
  COLOR_SWATCHES,
  ConditionArt,
  ExteriorPlaceArt,
  FinishSwatch,
  InteriorPlaceArt,
  LightingExternalArt,
  LightingHaloArt,
  LightingInternalArt,
  LightingNoneArt,
  MaterialSwatch,
  MountTexture,
} from "./QuoteTileArt";
import styles from "./Quote.module.css";

const DRAFT_KEY = "procurity.commercial.quote.draft.v1";

function revealSiteHeader() {
  showSiteHeader();
  document.dispatchEvent(new Event("site-header:show"));
}

function scrollPageTop() {
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
}

const STEP_NAMES = [
  "Project",
  "Signs",
  "Look and site",
  "Timing and send",
] as const;

const ROLE_LABELS: Record<(typeof ROLES)[number], string> = {
  owner: "Owner",
  tenant: "Tenant",
  property_manager: "Property manager",
  contractor: "Contractor",
  designer: "Designer",
};

const RENT_LABELS: Record<(typeof RENT_OPTIONS)[number], string> = {
  landlord_approves: "Yes — landlord approves",
  i_own: "No — I own it",
  not_sure: "Not sure",
};

const PERMIT_LABELS: Record<(typeof PERMIT_OPTIONS)[number], string> = {
  not_started: "Not started",
  submitted: "Submitted",
  approved: "Approved",
  not_sure: "Not sure",
};

const PLACE_LABELS: Record<(typeof PLACE_OPTIONS)[number], string> = {
  exterior: "Exterior",
  interior: "Interior",
};

const LIGHT_LABELS: Record<(typeof LIGHTING_OPTIONS)[number], string> = {
  none: "None",
  internal: "Lit from inside",
  halo: "Halo glow",
  external: "Lit from outside",
};

const MOUNT_LABELS: Record<(typeof MOUNT_OPTIONS)[number], string> = {
  brick: "Brick",
  stucco: "Stucco",
  metal: "Metal",
  glass: "Glass",
  wood: "Wood",
  concrete: "Concrete",
  ground: "Ground",
  not_sure: "Not sure",
};

const MATERIAL_LABELS: Record<(typeof MATERIAL_OPTIONS)[number], string> = {
  aluminum: "Aluminum",
  acrylic: "Acrylic",
  stainless: "Stainless",
  brass: "Brass",
  wood: "Wood",
  pvc: "PVC",
  not_sure: "Not sure",
};

const FINISH_LABELS: Record<(typeof FINISH_OPTIONS)[number], string> = {
  painted: "Painted",
  brushed: "Brushed",
  polished: "Polished",
  matte: "Matte",
  not_sure: "Not sure",
};

const COLOR_LABELS: Record<(typeof COLOR_OPTIONS)[number], string> = {
  black: "Black",
  white: "White",
  silver: "Silver",
  navy: "Navy",
  blue: "Blue",
  red: "Red",
  orange: "Orange",
  gold: "Gold",
  green: "Green",
  brand: "Brand colors",
};

const COND_LABELS: Record<(typeof CONDITION_OPTIONS)[number], string> = {
  salt_air: "Salt air",
  high_wind: "High wind",
  heavy_snow: "Heavy snow",
  full_sun: "Full sun",
  busy_sidewalk: "Busy sidewalk",
  historic: "Historic district",
};

const ACCESS_LABELS: Record<(typeof ACCESS_OPTIONS)[number], string> = {
  ground: "Ground",
  ladder: "Ladder",
  lift: "Lift",
  crane: "Crane or scaffold",
  not_sure: "Not sure",
};

const HOURS_LABELS: Record<(typeof HOURS_OPTIONS)[number], string> = {
  business_hours: "Business hours",
  nights_weekends: "Nights or weekends",
  empty_site: "When the site is empty",
};

const BUDGET_LABELS: Record<(typeof BUDGET_OPTIONS)[number], string> = {
  under_5k: "Under $5K",
  "5k_15k": "$5K to $15K",
  "15k_40k": "$15K to $40K",
  "40k_100k": "$40K to $100K",
  over_100k: "Over $100K",
  not_sure: "Not sure",
};

const VISIT_LABELS: Record<(typeof VISIT_OPTIONS)[number], string> = {
  yes: "Yes",
  no: "No",
  not_sure: "Not sure",
};

type Props = { initialStyle?: (typeof SIGN_STYLES)[number] };

function toggleIn<T extends string>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((x) => x !== value)
    : [...list, value];
}

export function QuoteWizard({ initialStyle }: Props) {
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(() => {
    if (typeof window === "undefined") return 1;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return 1;
      const parsed = JSON.parse(raw) as { step?: 1 | 2 | 3 | 4; draft?: { signs?: unknown[] } };
      // Customized signs land on the Signs step.
      if (parsed.draft?.signs?.length && parsed.step) return parsed.step;
      return 1;
    } catch {
      return 1;
    }
  });
  const [draft, setDraft] = useState(() => {
    const base = emptyDraft(initialStyle);
    if (typeof window === "undefined") return base;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw) as {
        draft?: ReturnType<typeof emptyDraft>;
      };
      if (parsed.draft?.signs?.length) {
        return { ...base, ...parsed.draft };
      }
    } catch {
      /* ignore */
    }
    return base;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [showResume, setShowResume] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as {
        draft?: { signs?: unknown[]; name?: string };
        step?: number;
      };
      // Don't prompt resume when we already hydrated a customize handoff.
      if (parsed.draft?.signs?.length && !parsed.draft.name) return false;
      return Boolean(parsed.draft);
    } catch {
      return false;
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ reference: string } | null>(null);
  const [announce, setAnnounce] = useState(
    () => `Step 1 of 4: ${STEP_NAMES[0]}`,
  );
  const fileInputId = useId();
  const stepMountRef = useRef(true);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [logoBlobs, setLogoBlobs] = useState<Record<string, Blob>>({});

  useEffect(() => {
    revealSiteHeader();
    scrollPageTop();
  }, []);

  useEffect(() => {
    if (done) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ draft, step, savedAt: Date.now() }),
      );
    } catch {
      /* ignore */
    }
  }, [draft, step, done]);

  // Rehydrate logo blobs from IndexedDB after customize handoff / resume.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, Blob> = {};
      for (const sign of draft.signs) {
        if (!sign.logoFileId) continue;
        try {
          const stored = await getLogo(sign.logoFileId);
          if (stored) next[sign.logoFileId] = stored.blob;
        } catch {
          /* ignore */
        }
      }
      if (!cancelled) setLogoBlobs((prev) => ({ ...prev, ...next }));
    })();
    return () => {
      cancelled = true;
    };
    // Only when logo ids change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.signs.map((s) => s.logoFileId).join("|")]);

  useEffect(() => {
    if (stepMountRef.current) {
      stepMountRef.current = false;
      cardRef.current?.focus({ preventScroll: true });
      return;
    }
    revealSiteHeader();
    scrollPageTop();
    cardRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    if (previewIdx >= draft.signs.length) {
      setPreviewIdx(Math.max(0, draft.signs.length - 1));
    }
  }, [draft.signs.length, previewIdx]);

  function goToStep(next: 1 | 2 | 3 | 4) {
    setStep(next);
    setAnnounce(`Step ${next} of 4: ${STEP_NAMES[next - 1]}`);
  }

  function resume() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        draft?: ReturnType<typeof emptyDraft>;
        step?: 1 | 2 | 3 | 4;
      };
      if (parsed.draft) setDraft({ ...emptyDraft(), ...parsed.draft });
      if (parsed.step) goToStep(parsed.step);
      setShowResume(false);
    } catch {
      setShowResume(false);
    }
  }

  function discardResume() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
    void clearAllLogos();
    setLogoBlobs({});
    setShowResume(false);
  }

  async function onSignLogo(idx: number, file: File) {
    const id = draft.signs[idx]?.logoFileId || makeLogoFileId();
    await putLogo(id, file, {
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
    });
    setLogoBlobs((prev) => ({ ...prev, [id]: file }));
    patchSign(idx, {
      logoFileId: id,
      logoFileName: file.name,
      logoMime: file.type || "application/octet-stream",
      logoSize: file.size,
    });
  }

  async function clearSignLogo(idx: number) {
    const id = draft.signs[idx]?.logoFileId;
    if (id) {
      try {
        await deleteLogo(id);
      } catch {
        /* ignore */
      }
      setLogoBlobs((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
    patchSign(idx, {
      logoFileId: "",
      logoFileName: "",
      logoMime: "",
      logoSize: 0,
    });
  }

  function patch(partial: Partial<typeof draft>) {
    setDraft((d) => ({ ...d, ...partial }));
    setErrors({});
  }

  function patchSign(idx: number, partial: Partial<QuoteSign>) {
    setDraft((d) => {
      const signs = d.signs.map((s, i) =>
        i === idx ? { ...s, ...partial } : s,
      );
      return { ...d, signs };
    });
    setErrors({});
  }

  function focusFirstError(errs: Record<string, string>) {
    const first = Object.keys(errs)[0];
    if (!first) return;
    const el = document.querySelector<HTMLElement>(
      `[name="${first}"], [data-field="${first}"]`,
    );
    el?.focus();
  }

  function onContinue() {
    const result = validateStep(step, draft as Partial<QuoteDraft>);
    if (!result.ok) {
      setErrors(result.errors);
      focusFirstError(result.errors);
      return;
    }
    setErrors({});
    if (step < 4) {
      goToStep((step + 1) as 1 | 2 | 3 | 4);
      return;
    }
    void submit();
  }

  async function submit() {
    setSubmitting(true);
    try {
      const form = new FormData();
      form.set(
        "payload",
        JSON.stringify({
          ...draft,
          consent: draft.consent === true,
        }),
      );
      for (const f of files) form.append("files", f);
      for (let i = 0; i < draft.signs.length; i++) {
        const sign = draft.signs[i]!;
        if (!sign.logoFileId) continue;
        try {
          const stored = await getLogo(sign.logoFileId);
          if (!stored) continue;
          const file = await logoToFile(stored);
          form.append(`logo_${i}`, file, file.name);
        } catch {
          /* ignore missing logo */
        }
      }
      const res = await fetch("/api/commercial/quote", {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        reference?: string;
        error?: string;
        errors?: Record<string, string>;
      };
      if (!res.ok || !json.ok) {
        if (json.errors) {
          setErrors(json.errors);
          focusFirstError(json.errors);
        } else if (json.error === "rate_limited") {
          setErrors({
            form: "Too many requests. Try again in an hour.",
          });
        } else if (json.error === "logo_rejected") {
          setErrors({
            form: "A logo file was rejected. Use a clean SVG, AI, EPS, PDF, PNG or JPG.",
          });
        } else {
          setErrors({ form: "Could not send. Check the form and try again." });
        }
        return;
      }
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }
      void clearAllLogos();
      setLogoBlobs({});
      setDone({ reference: json.reference || "PQ-0000" });
      setAnnounce("Request received");
    } catch {
      setErrors({ form: "Network error. Try again." });
    } finally {
      setSubmitting(false);
    }
  }

  function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...list].slice(0, 10));
    e.target.value = "";
  }

  if (done) {
    return (
      <div className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.card} tabIndex={-1} ref={cardRef}>
            <div className={styles.success}>
              <div className={styles.tick} aria-hidden>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 12.5 L10 17.5 L19 7" strokeLinecap="square" />
                </svg>
              </div>
              <h2>Request received</h2>
              <p>
                We emailed you a copy. Expect a reply within one business day.
              </p>
              <p className={styles.ref}>{done.reference}</p>
              <Link href="/" className={styles.backLink}>
                Back to Procurity
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activePreviewSign = draft.signs[previewIdx] ?? draft.signs[0];
  const activeLogoBlob =
    activePreviewSign?.logoFileId
      ? logoBlobs[activePreviewSign.logoFileId]
      : undefined;

  return (
    <div className={styles.page} data-testid="quote-wizard">
      <div className={styles.shell}>
        <div className={styles.sticky}>
          <div className={styles.progress} aria-hidden>
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className={`${styles.seg} ${n <= step ? styles.segDone : ""}`}
              />
            ))}
          </div>
          <div className={styles.navRow}>
            <div className={styles.navLeft}>
              {step > 1 ? (
                <button
                  type="button"
                  className={styles.btnBack}
                  onClick={() => goToStep((step - 1) as 1 | 2 | 3 | 4)}
                >
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.btnBack}
                  onClick={() => router.push("/")}
                >
                  Back
                </button>
              )}
            </div>
            <div className={styles.navCenter}>
              <div className={styles.stepLabel}>{STEP_NAMES[step - 1]}</div>
              <div className={styles.stepMeta}>Step {step} of 4</div>
            </div>
            <div className={styles.navRight}>
              <button
                type="button"
                className={styles.btnContinue}
                disabled={submitting}
                onClick={onContinue}
              >
                {step === 4
                  ? submitting
                    ? "Sending…"
                    : "Send request"
                  : "Continue"}
              </button>
            </div>
          </div>
          {step === 2 && activePreviewSign ? (
            <div className={styles.miniPreviewMobile}>
              <QuoteMiniPreview
                signs={draft.signs}
                previewIdx={previewIdx}
                onSelect={setPreviewIdx}
                logoBlob={activeLogoBlob}
                expanded={previewExpanded}
                onToggleExpand={() => setPreviewExpanded((v) => !v)}
                mobile
              />
            </div>
          ) : null}
        </div>

        <div className={styles.layout}>
        <div
          className={styles.card}
          tabIndex={-1}
          ref={cardRef}
          data-testid="quote-card"
        >
          <div className={styles.live} aria-live="polite">
            {announce}
          </div>

          {showResume ? (
            <div className={styles.resume}>
              <span>Continue where you left off?</span>
              <button type="button" onClick={resume}>
                Resume draft
              </button>
              <button
                type="button"
                className={styles.resumeGhost}
                onClick={discardResume}
              >
                Start fresh
              </button>
            </div>
          ) : null}

          {errors.form ? <p className={styles.err}>{errors.form}</p> : null}

          {step === 1 ? (
            <section>
              <h2 className={styles.h2}>Project</h2>
              <p className={styles.lead}>
                Who we should reach, and where the sign goes.
              </p>
              <div className={styles.grid2}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Full name</span>
                  <input
                    className={styles.input}
                    name="name"
                    value={draft.name}
                    onChange={(e) => patch({ name: e.target.value })}
                    autoComplete="name"
                  />
                  {errors.name ? (
                    <span className={styles.err}>{errors.name}</span>
                  ) : null}
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Company (optional)</span>
                  <input
                    className={styles.input}
                    name="company"
                    value={draft.company}
                    onChange={(e) => patch({ company: e.target.value })}
                    autoComplete="organization"
                  />
                </label>
              </div>
              <div className={styles.grid2}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Email</span>
                  <input
                    className={styles.input}
                    name="email"
                    type="email"
                    value={draft.email}
                    onChange={(e) => patch({ email: e.target.value })}
                    autoComplete="email"
                  />
                  {errors.email ? (
                    <span className={styles.err}>{errors.email}</span>
                  ) : null}
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Phone</span>
                  <input
                    className={styles.input}
                    name="phone"
                    type="tel"
                    value={draft.phone}
                    onChange={(e) => patch({ phone: e.target.value })}
                    autoComplete="tel"
                  />
                  {errors.phone ? (
                    <span className={styles.err}>{errors.phone}</span>
                  ) : null}
                </label>
              </div>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Building street address</span>
                <input
                  className={styles.input}
                  name="address"
                  value={draft.address}
                  onChange={(e) => patch({ address: e.target.value })}
                  autoComplete="street-address"
                />
                {errors.address ? (
                  <span className={styles.err}>{errors.address}</span>
                ) : null}
              </label>

              <p className={styles.sectionLabel}>Your role</p>
              <div className={styles.chips} data-field="role">
                {ROLES.map((r) => (
                  <label key={r} className={styles.chip}>
                    <input
                      type="radio"
                      name="role"
                      checked={draft.role === r}
                      onChange={() => patch({ role: r })}
                    />
                    {ROLE_LABELS[r]}
                  </label>
                ))}
              </div>

              <p className={styles.sectionLabel}>Do you rent?</p>
              <div className={styles.chips}>
                {RENT_OPTIONS.map((r) => (
                  <label key={r} className={styles.chip}>
                    <input
                      type="radio"
                      name="rent"
                      checked={draft.rent === r}
                      onChange={() => patch({ rent: r })}
                    />
                    {RENT_LABELS[r]}
                  </label>
                ))}
              </div>

              <p className={styles.sectionLabel}>Permit status</p>
              <div className={styles.chips}>
                {PERMIT_OPTIONS.map((r) => (
                  <label key={r} className={styles.chip}>
                    <input
                      type="radio"
                      name="permit"
                      checked={draft.permit === r}
                      onChange={() => patch({ permit: r })}
                    />
                    {PERMIT_LABELS[r]}
                  </label>
                ))}
              </div>
            </section>
          ) : null}

          {step === 2 ? (
            <section>
              <h2 className={styles.h2}>Signs</h2>
              <p className={styles.lead}>
                Style, size and how each sign mounts.
              </p>
              {errors.signs ? (
                <p className={styles.err}>{errors.signs}</p>
              ) : null}
              {draft.signs.map((sign, idx) => (
                <div key={idx} className={styles.signCard}>
                  <div className={styles.signHead}>
                    <span>Sign {idx + 1}</span>
                    {draft.signs.length > 1 ? (
                      <button
                        type="button"
                        className={styles.linkBtn}
                        onClick={() =>
                          patch({
                            signs: draft.signs.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>

                  <p className={styles.sectionLabel}>Style</p>
                  <div className={styles.tiles} data-field={`signs.${idx}.style`}>
                    {SIGN_STYLES.map((st) => (
                      <label key={st} className={styles.tile}>
                        <input
                          type="radio"
                          name={`signs.${idx}.style`}
                          checked={sign.style === st}
                          onChange={() => patchSign(idx, { style: st })}
                        />
                        <span className={styles.tileArt}>
                          <SignStyleArt style={st} />
                        </span>
                        <span className={styles.tileCap}>
                          {SIGN_STYLE_LABELS[st]}
                        </span>
                      </label>
                    ))}
                  </div>
                  {errors[`signs.${idx}.style`] ? (
                    <p className={styles.err}>
                      {errors[`signs.${idx}.style`]}
                    </p>
                  ) : null}

                  <p className={styles.sectionLabel}>Where</p>
                  <div className={styles.tiles}>
                    {PLACE_OPTIONS.map((p) => (
                      <label key={p} className={styles.tile}>
                        <input
                          type="radio"
                          name={`signs.${idx}.place`}
                          checked={sign.place === p}
                          onChange={() => patchSign(idx, { place: p })}
                        />
                        <span className={styles.tileArt}>
                          {p === "exterior" ? (
                            <ExteriorPlaceArt />
                          ) : (
                            <InteriorPlaceArt />
                          )}
                        </span>
                        <span className={styles.tileCap}>{PLACE_LABELS[p]}</span>
                      </label>
                    ))}
                  </div>

                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Sign copy</span>
                    <textarea
                      className={styles.textarea}
                      rows={3}
                      maxLength={180}
                      value={sign.copy}
                      placeholder={"Line 1\nLine 2\nLine 3"}
                      onChange={(e) =>
                        patchSign(idx, {
                          copy: normalizeSignCopy(e.target.value),
                        })
                      }
                      onFocus={() => setPreviewIdx(idx)}
                    />
                    <span className={styles.hint}>
                      Up to 3 lines, 60 characters each
                    </span>
                  </label>

                  <p className={styles.sectionLabel}>Font style</p>
                  <div className={styles.chips}>
                    {FONT_STYLES.map((f) => (
                      <label key={f} className={styles.chip}>
                        <input
                          type="radio"
                          name={`signs.${idx}.fontStyle`}
                          checked={sign.fontStyle === f}
                          onChange={() => {
                            patchSign(idx, { fontStyle: f });
                            setPreviewIdx(idx);
                          }}
                        />
                        {FONT_STYLE_LABELS[f]}
                      </label>
                    ))}
                  </div>

                  <LogoUploadField
                    fileName={sign.logoFileName || undefined}
                    fileSize={sign.logoSize || undefined}
                    onFile={async (file) => {
                      await onSignLogo(idx, file);
                      setPreviewIdx(idx);
                    }}
                    onClear={() => {
                      void clearSignLogo(idx);
                    }}
                  />

                  <div className={styles.grid2}>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Width</span>
                      <input
                        className={styles.input}
                        value={sign.width}
                        onChange={(e) =>
                          patchSign(idx, { width: e.target.value })
                        }
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Height</span>
                      <input
                        className={styles.input}
                        value={sign.height}
                        onChange={(e) =>
                          patchSign(idx, { height: e.target.value })
                        }
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Depth</span>
                      <input
                        className={styles.input}
                        value={sign.depth}
                        onChange={(e) =>
                          patchSign(idx, { depth: e.target.value })
                        }
                      />
                    </label>
                    <div className={styles.field}>
                      <span className={styles.fieldLabel}>Unit</span>
                      <div className={styles.unitToggle}>
                        {(["ft", "in"] as const).map((u) => (
                          <label key={u}>
                            <input
                              type="radio"
                              name={`signs.${idx}.unit`}
                              checked={sign.unit === u}
                              onChange={() => patchSign(idx, { unit: u })}
                            />
                            {u}
                          </label>
                        ))}
                      </div>
                      <span className={styles.hint}>
                        Letter height and number of lines help too
                      </span>
                    </div>
                  </div>

                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Quantity</span>
                    <input
                      className={styles.input}
                      type="number"
                      min={1}
                      max={99}
                      value={sign.quantity}
                      onChange={(e) =>
                        patchSign(idx, {
                          quantity: Number(e.target.value) || 1,
                        })
                      }
                    />
                  </label>

                  <p className={styles.sectionLabel}>Lighting</p>
                  <div className={styles.tiles}>
                    {LIGHTING_OPTIONS.map((l) => (
                      <label key={l} className={styles.tile}>
                        <input
                          type="radio"
                          name={`signs.${idx}.lighting`}
                          checked={sign.lighting === l}
                          onChange={() => patchSign(idx, { lighting: l })}
                        />
                        <span className={styles.tileArt}>
                          {l === "none" ? (
                            <LightingNoneArt />
                          ) : l === "internal" ? (
                            <LightingInternalArt />
                          ) : l === "halo" ? (
                            <LightingHaloArt />
                          ) : (
                            <LightingExternalArt />
                          )}
                        </span>
                        <span className={styles.tileCap}>{LIGHT_LABELS[l]}</span>
                      </label>
                    ))}
                  </div>

                  <p className={styles.sectionLabel}>Mounted on</p>
                  <div className={styles.tilesDense}>
                    {MOUNT_OPTIONS.map((m) => (
                      <label key={m} className={styles.tile}>
                        <input
                          type="radio"
                          name={`signs.${idx}.mount`}
                          checked={sign.mount === m}
                          onChange={() => patchSign(idx, { mount: m })}
                        />
                        <span className={styles.tileArt}>
                          <MountTexture kind={m} />
                        </span>
                        <span className={styles.tileCap}>{MOUNT_LABELS[m]}</span>
                      </label>
                    ))}
                  </div>

                  <div className={styles.grid2}>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>
                        Height above ground (ft)
                      </span>
                      <input
                        className={styles.input}
                        value={sign.heightAboveGround}
                        onChange={(e) =>
                          patchSign(idx, {
                            heightAboveGround: e.target.value,
                          })
                        }
                      />
                    </label>
                    <div className={styles.field}>
                      <span className={styles.fieldLabel}>Power nearby</span>
                      <div className={styles.chips}>
                        {(["yes", "no", "not_sure"] as const).map((p) => (
                          <label key={p} className={styles.chip}>
                            <input
                              type="radio"
                              name={`signs.${idx}.powerNearby`}
                              checked={sign.powerNearby === p}
                              onChange={() =>
                                patchSign(idx, { powerNearby: p })
                              }
                            />
                            {p === "not_sure"
                              ? "Not sure"
                              : p === "yes"
                                ? "Yes"
                                : "No"}
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  <label className={styles.chip}>
                    <input
                      type="checkbox"
                      checked={sign.removeExisting}
                      onChange={(e) =>
                        patchSign(idx, { removeExisting: e.target.checked })
                      }
                    />
                    Remove an existing sign
                  </label>
                </div>
              ))}
              <button
                type="button"
                className={styles.addSign}
                onClick={() =>
                  patch({ signs: [...draft.signs, emptySign()] })
                }
              >
                Add another sign
              </button>
            </section>
          ) : null}

          {step === 3 ? (
            <section>
              <h2 className={styles.h2}>Look and site</h2>
              <p className={styles.lead}>
                Materials, colors and what the site is like.
              </p>

              <p className={styles.sectionLabel}>Materials</p>
              <div className={styles.tilesDense}>
                {MATERIAL_OPTIONS.map((m) => (
                  <label key={m} className={styles.tile}>
                    <input
                      type="checkbox"
                      checked={draft.materials.includes(m)}
                      onChange={() =>
                        patch({ materials: toggleIn(draft.materials, m) })
                      }
                    />
                    <span className={styles.tileArt}>
                      <MaterialSwatch kind={m} />
                    </span>
                    <span className={styles.tileCap}>
                      {MATERIAL_LABELS[m]}
                    </span>
                  </label>
                ))}
              </div>

              <p className={styles.sectionLabel}>Finish</p>
              <div className={styles.tilesDense}>
                {FINISH_OPTIONS.map((f) => (
                  <label key={f} className={styles.tile}>
                    <input
                      type="checkbox"
                      checked={draft.finishes.includes(f)}
                      onChange={() =>
                        patch({ finishes: toggleIn(draft.finishes, f) })
                      }
                    />
                    <span className={styles.tileArt}>
                      <FinishSwatch kind={f} />
                    </span>
                    <span className={styles.tileCap}>{FINISH_LABELS[f]}</span>
                  </label>
                ))}
              </div>

              <p className={styles.sectionLabel}>Colors</p>
              <div className={styles.tilesDense}>
                <svg width="0" height="0" aria-hidden>
                  <defs>
                    <linearGradient id="brand-diag" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#22d3ee" />
                      <stop offset="35%" stopColor="#8b5cf6" />
                      <stop offset="70%" stopColor="#ec4899" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>
                  </defs>
                </svg>
                {COLOR_OPTIONS.map((c) => (
                  <label key={c} className={styles.swatchTile}>
                    <input
                      type="checkbox"
                      checked={draft.colors.includes(c)}
                      onChange={() =>
                        patch({ colors: toggleIn(draft.colors, c) })
                      }
                    />
                    <span
                      className={styles.swatch}
                      style={{
                        background:
                          c === "brand"
                            ? "linear-gradient(110deg,#22d3ee,#8b5cf6,#ec4899,#f59e0b)"
                            : COLOR_SWATCHES[c],
                        border:
                          c === "white" ? "1px solid #e5e7eb" : undefined,
                      }}
                    />
                    <span className={styles.tileCap}>{COLOR_LABELS[c]}</span>
                  </label>
                ))}
              </div>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>
                  Exact colors, hex codes, or font notes
                </span>
                <textarea
                  className={styles.textarea}
                  value={draft.colorNotes}
                  onChange={(e) => patch({ colorNotes: e.target.value })}
                  placeholder='e.g. #0B0D0E and #FFFFFF, same as our logo'
                />
              </label>

              <p className={styles.sectionLabel}>Site conditions</p>
              <div className={styles.tiles}>
                {CONDITION_OPTIONS.map((c) => (
                  <label key={c} className={styles.tile}>
                    <input
                      type="checkbox"
                      checked={draft.conditions.includes(c)}
                      onChange={() =>
                        patch({ conditions: toggleIn(draft.conditions, c) })
                      }
                    />
                    <span className={styles.tileArt}>
                      <ConditionArt kind={c} />
                    </span>
                    <span className={styles.tileCap}>{COND_LABELS[c]}</span>
                  </label>
                ))}
              </div>

              <p className={styles.sectionLabel}>Access to the sign spot</p>
              <div className={styles.chips}>
                {ACCESS_OPTIONS.map((a) => (
                  <label key={a} className={styles.chip}>
                    <input
                      type="radio"
                      name="access"
                      checked={draft.access === a}
                      onChange={() => patch({ access: a })}
                    />
                    {ACCESS_LABELS[a]}
                  </label>
                ))}
              </div>

              <p className={styles.sectionLabel}>Install hours</p>
              <div className={styles.chips}>
                {HOURS_OPTIONS.map((h) => (
                  <label key={h} className={styles.chip}>
                    <input
                      type="radio"
                      name="installHours"
                      checked={draft.installHours === h}
                      onChange={() => patch({ installHours: h })}
                    />
                    {HOURS_LABELS[h]}
                  </label>
                ))}
              </div>

              <p className={styles.sectionLabel}>Uploads</p>
              <label className={styles.drop} htmlFor={fileInputId}>
                <strong>Add photos, drawings or logo files</strong>
                PDF, AI, SVG, PNG, JPG, HEIC · up to 10 files · 10 MB each
                <input
                  id={fileInputId}
                  type="file"
                  multiple
                  accept=".pdf,.ai,.svg,.png,.jpg,.jpeg,.heic,.heif,application/pdf,image/*"
                  onChange={onFiles}
                  hidden
                />
              </label>
              {files.length ? (
                <ul className={styles.fileList}>
                  {files.map((f, i) => (
                    <li key={`${f.name}-${i}`}>
                      <span>
                        {f.name} ({Math.round(f.size / 1024)} KB)
                      </span>
                      <button
                        type="button"
                        className={styles.linkBtn}
                        onClick={() =>
                          setFiles((prev) => prev.filter((_, j) => j !== i))
                        }
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          {step === 4 ? (
            <section>
              <h2 className={styles.h2}>Timing and send</h2>
              <p className={styles.lead}>
                When you need it, then review and send.
              </p>

              <div className={styles.grid2}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Need installed by</span>
                  <input
                    className={styles.input}
                    type="date"
                    name="installBy"
                    value={draft.installBy}
                    disabled={draft.installFlexible}
                    onChange={(e) => patch({ installBy: e.target.value })}
                  />
                  {errors.installBy ? (
                    <span className={styles.err}>{errors.installBy}</span>
                  ) : null}
                </label>
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>Date firm?</span>
                  <label className={styles.chip}>
                    <input
                      type="checkbox"
                      checked={draft.installFlexible}
                      onChange={(e) =>
                        patch({
                          installFlexible: e.target.checked,
                          installBy: e.target.checked ? "" : draft.installBy,
                        })
                      }
                    />
                    Flexible — no firm date
                  </label>
                </div>
              </div>

              <p className={styles.sectionLabel}>Budget</p>
              <div className={styles.chips}>
                {BUDGET_OPTIONS.map((b) => (
                  <label key={b} className={styles.chip}>
                    <input
                      type="radio"
                      name="budget"
                      checked={draft.budget === b}
                      onChange={() => patch({ budget: b })}
                    />
                    {BUDGET_LABELS[b]}
                  </label>
                ))}
              </div>

              <p className={styles.sectionLabel}>Site visit needed?</p>
              <div className={styles.chips}>
                {VISIT_OPTIONS.map((v) => (
                  <label key={v} className={styles.chip}>
                    <input
                      type="radio"
                      name="siteVisit"
                      checked={draft.siteVisit === v}
                      onChange={() => patch({ siteVisit: v })}
                    />
                    {VISIT_LABELS[v]}
                  </label>
                ))}
              </div>

              <dl className={styles.summary}>
                <dt>Contact</dt>
                <dd>
                  {draft.name || "—"}
                  {draft.company ? ` · ${draft.company}` : ""}
                  <br />
                  {draft.email || "—"} · {draft.phone || "—"}
                  <br />
                  {draft.address || "—"}
                </dd>
                <dt>Signs</dt>
                <dd>
                  {draft.signs.map((s, i) => (
                    <div key={i}>
                      {SIGN_STYLE_LABELS[s.style]} · {s.place}
                      {s.width || s.height
                        ? ` · ${s.width || "?"}×${s.height || "?"} ${s.unit}`
                        : ""}
                      {` · qty ${s.quantity}`}
                    </div>
                  ))}
                </dd>
                <dt>Materials</dt>
                <dd>
                  {draft.materials.map((m) => MATERIAL_LABELS[m]).join(", ") ||
                    "—"}
                </dd>
                <dt>Colors</dt>
                <dd>
                  {draft.colors.map((c) => COLOR_LABELS[c]).join(", ") || "—"}
                  {draft.colorNotes ? ` · ${draft.colorNotes}` : ""}
                </dd>
                <dt>Site</dt>
                <dd>
                  {draft.conditions.map((c) => COND_LABELS[c]).join(", ") ||
                    "—"}
                </dd>
                <dt>Install by</dt>
                <dd>
                  {draft.installFlexible
                    ? "Flexible"
                    : draft.installBy || "—"}
                </dd>
              </dl>

              <label className={styles.consent}>
                <input
                  type="checkbox"
                  name="consent"
                  checked={draft.consent === true}
                  onChange={(e) => patch({ consent: e.target.checked })}
                />
                <span>
                  I agree to the{" "}
                  <Link href="/terms#commercial-projects">
                    commercial project terms
                  </Link>{" "}
                  and{" "}
                  <Link href="/refunds#commercial">refund policy</Link>.
                </span>
              </label>
              {errors.consent ? (
                <p className={styles.err}>{errors.consent}</p>
              ) : null}

              {/* Honeypot */}
              <label className={styles.hp} aria-hidden>
                Website
                <input
                  tabIndex={-1}
                  autoComplete="off"
                  name="website"
                  value={draft.website}
                  onChange={(e) => patch({ website: e.target.value })}
                />
              </label>

              <p className={styles.hint} style={{ marginTop: 12 }}>
                Draft saved on this device.
              </p>
            </section>
          ) : null}

          {/* Keep form semantics for enter key on inputs */}
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              onContinue();
            }}
            style={{ display: "none" }}
          />
        </div>
        {step === 2 && activePreviewSign ? (
          <aside className={styles.desktopPreview} aria-label="Live preview">
            <QuoteMiniPreview
              signs={draft.signs}
              previewIdx={previewIdx}
              onSelect={setPreviewIdx}
              logoBlob={activeLogoBlob}
              expanded
              onToggleExpand={() => undefined}
              mobile={false}
            />
          </aside>
        ) : null}
        </div>
      </div>
    </div>
  );
}

function QuoteMiniPreview({
  signs,
  previewIdx,
  onSelect,
  logoBlob,
  expanded,
  onToggleExpand,
  mobile,
}: {
  signs: QuoteSign[];
  previewIdx: number;
  onSelect: (idx: number) => void;
  logoBlob?: Blob;
  expanded: boolean;
  onToggleExpand: () => void;
  mobile: boolean;
}) {
  const sign = signs[previewIdx] ?? signs[0];
  const logoUrl = useLogoObjectUrl(logoBlob);
  if (!sign) return null;
  return (
    <div
      className={styles.miniPreview}
      data-testid={mobile ? "quote-mini-preview" : "quote-desktop-preview"}
    >
      {signs.length > 1 ? (
        <div className={styles.miniTabs} role="tablist" aria-label="Sign preview">
          {signs.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === previewIdx}
              className={
                i === previewIdx ? styles.miniTabOn : styles.miniTab
              }
              onClick={() => onSelect(i)}
            >
              Sign {i + 1}
            </button>
          ))}
        </div>
      ) : null}
      <SignLivePreview
        sign={sign}
        logoUrl={logoUrl}
        logoKind={
          sign.logoFileName ? kindFromExt(sign.logoFileName) : null
        }
        compact={mobile}
        expandable={mobile}
        expanded={expanded}
        onToggleExpand={onToggleExpand}
      />
    </div>
  );
}
