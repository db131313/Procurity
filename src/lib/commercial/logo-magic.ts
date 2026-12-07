/** Magic-byte / sniff checks for per-sign logo uploads. */

export type LogoKind =
  | "svg"
  | "png"
  | "jpeg"
  | "pdf"
  | "eps"
  | "ai"
  | "unknown";

const EXT_KIND: Record<string, LogoKind> = {
  ".svg": "svg",
  ".png": "png",
  ".jpg": "jpeg",
  ".jpeg": "jpeg",
  ".pdf": "pdf",
  ".eps": "eps",
  ".ai": "ai",
};

export function extOf(fileName: string): string {
  const m = /\.[a-z0-9]+$/i.exec(fileName.trim());
  return m ? m[0]!.toLowerCase() : "";
}

export function kindFromExt(fileName: string): LogoKind {
  return EXT_KIND[extOf(fileName)] ?? "unknown";
}

export function sniffLogoKind(bytes: Buffer | Uint8Array): LogoKind {
  const b = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  if (b.length >= 2 && b[0] === 0x4d && b[1] === 0x5a) {
    return "unknown"; // PE/EXE
  }
  if (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47
  ) {
    return "png";
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return "jpeg";
  }
  if (
    b.length >= 5 &&
    b[0] === 0x25 &&
    b[1] === 0x50 &&
    b[2] === 0x44 &&
    b[3] === 0x46
  ) {
    // PDF; Illustrator .ai is often PDF-based
    return "pdf";
  }
  const head = b.subarray(0, Math.min(b.length, 512)).toString("utf8");
  const trimmed = head.replace(/^\uFEFF/, "").trimStart();
  if (
    trimmed.startsWith("%!PS") ||
    /EPSF/i.test(trimmed.slice(0, 120)) ||
    trimmed.startsWith("%!Adobe")
  ) {
    return "eps";
  }
  if (
    /^<\?xml/i.test(trimmed) ||
    /^<svg[\s>]/i.test(trimmed) ||
    /<svg[\s>]/i.test(trimmed.slice(0, 400))
  ) {
    return "svg";
  }
  return "unknown";
}

export function mimeForKind(kind: LogoKind): string {
  switch (kind) {
    case "svg":
      return "image/svg+xml";
    case "png":
      return "image/png";
    case "jpeg":
      return "image/jpeg";
    case "pdf":
      return "application/pdf";
    case "eps":
      return "application/postscript";
    case "ai":
      return "application/illustrator";
    default:
      return "application/octet-stream";
  }
}

/** Extension claims must match sniffed bytes (AI may sniff as PDF). */
export function logoExtMatchesBytes(
  fileName: string,
  bytes: Buffer | Uint8Array,
): { ok: true; kind: LogoKind } | { ok: false; reason: string } {
  const claimed = kindFromExt(fileName);
  if (claimed === "unknown") {
    return {
      ok: false,
      reason: "Use SVG, AI, EPS, PDF, PNG or JPG",
    };
  }
  const sniffed = sniffLogoKind(bytes);
  if (sniffed === "unknown") {
    return { ok: false, reason: "File type could not be verified" };
  }
  if (claimed === sniffed) return { ok: true, kind: sniffed };
  // .ai files are often PDF containers
  if (claimed === "ai" && (sniffed === "pdf" || sniffed === "eps")) {
    return { ok: true, kind: "ai" };
  }
  if (claimed === "eps" && sniffed === "eps") {
    return { ok: true, kind: "eps" };
  }
  return {
    ok: false,
    reason: `File contents do not match the .${extOf(fileName).slice(1)} extension`,
  };
}

export const LOGO_ACCEPT =
  ".svg,.ai,.eps,.pdf,.png,.jpg,.jpeg,image/svg+xml,image/png,image/jpeg,application/pdf,application/postscript";

export const LOGO_MAX_BYTES = 10 * 1024 * 1024;

export function clientLogoCheck(file: File): string | null {
  if (file.size > LOGO_MAX_BYTES) return "Logo must be 10 MB or smaller";
  if (kindFromExt(file.name) === "unknown") {
    return "Use SVG, AI, EPS, PDF, PNG or JPG";
  }
  return null;
}

export function isPreviewableLogo(kind: LogoKind): boolean {
  return kind === "svg" || kind === "png" || kind === "jpeg";
}
