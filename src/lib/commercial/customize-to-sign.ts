import { emptySign, type QuoteSign } from "./quote-schema";
import type { CustomizeState } from "./sign-options";
import type { SignTypeMeta } from "./sign-types";

function str(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

function num(v: unknown, fallback = 1): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.max(1, Math.min(99, Math.trunc(n))) : fallback;
}

/** Map customize UI state into one quote-wizard sign entry. */
export function customizeStateToSign(
  meta: SignTypeMeta,
  state: CustomizeState,
): QuoteSign {
  const sign = emptySign(meta.slug);
  sign.copy = str(state.copy);
  sign.width = str(state.width);
  sign.height = str(state.height);
  sign.depth = str(state.depth);
  sign.quantity = num(state.quantity, 1);
  const lighting = str(state.lighting);
  if (
    lighting === "none" ||
    lighting === "internal" ||
    lighting === "halo" ||
    lighting === "external"
  ) {
    sign.lighting = lighting;
  }
  const place = str(state.place);
  if (place === "exterior" || place === "interior") sign.place = place;
  const mount = str(state.mount);
  if (
    mount === "brick" ||
    mount === "stucco" ||
    mount === "metal" ||
    mount === "glass" ||
    mount === "wood" ||
    mount === "concrete" ||
    mount === "not_sure"
  ) {
    sign.mount = mount;
  }

  sign.fontStyle = str(state.fontStyle);
  sign.faceMaterial = str(state.faceMaterial);
  sign.letterMount = str(state.letterMount);
  sign.haloTemp = str(state.haloTemp);
  sign.baseMaterial = str(state.baseMaterial);
  sign.faces = str(state.faces);
  sign.foundation = Boolean(state.foundation);
  sign.shape = str(state.shape);
  sign.bracketStyle = str(state.bracketStyle);
  sign.retainerColor = str(state.retainerColor);
  sign.vinylType = str(state.vinylType);
  sign.ada = Boolean(state.ada);

  const noteBits = [
    `Customized from ${meta.title}`,
    str(state.notes),
    str(state.installByNote)
      ? `Install-by: ${str(state.installByNote)}`
      : "",
  ].filter(Boolean);
  sign.notes = noteBits.join(" · ");
  sign.customizedFrom = meta.title;
  return sign;
}

export function summarizeCustomize(
  meta: SignTypeMeta,
  state: CustomizeState,
): string[] {
  const lines: string[] = [meta.title];
  if (str(state.copy)) lines.push(`Text: ${str(state.copy)}`);
  if (str(state.height) || str(state.width)) {
    lines.push(
      `Size: ${[str(state.width), str(state.height), str(state.depth)]
        .filter(Boolean)
        .join(" × ")}`,
    );
  }
  if (str(state.lighting) && state.lighting !== "none") {
    lines.push(`Lighting: ${str(state.lighting)}`);
  }
  if (str(state.faceMaterial)) lines.push(`Material: ${str(state.faceMaterial)}`);
  if (str(state.letterMount)) lines.push(`Mount: ${str(state.letterMount)}`);
  if (state.ada) lines.push("ADA / Braille");
  if (num(state.quantity, 1) > 1) lines.push(`Qty ${num(state.quantity, 1)}`);
  return lines;
}
