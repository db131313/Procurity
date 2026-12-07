/** Sign copy rules: up to 3 lines, 60 characters each. */

export const SIGN_COPY_MAX_LINES = 3;
export const SIGN_COPY_MAX_CHARS_PER_LINE = 60;

export function normalizeSignCopy(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .slice(0, SIGN_COPY_MAX_LINES)
    .map((line) => line.slice(0, SIGN_COPY_MAX_CHARS_PER_LINE))
    .join("\n");
}

export function validateSignCopy(raw: string): string | null {
  const lines = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  if (lines.length > SIGN_COPY_MAX_LINES) {
    return `Use at most ${SIGN_COPY_MAX_LINES} lines`;
  }
  for (const line of lines) {
    if (line.length > SIGN_COPY_MAX_CHARS_PER_LINE) {
      return `Each line can be at most ${SIGN_COPY_MAX_CHARS_PER_LINE} characters`;
    }
  }
  return null;
}

export function copyLines(raw: string): string[] {
  const trimmed = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trimEnd();
  if (!trimmed) return [];
  return trimmed.split("\n").slice(0, SIGN_COPY_MAX_LINES);
}
