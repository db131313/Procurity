/**
 * Server-side SVG sanitizer for untrusted logo uploads.
 * Strips scripts, foreignObject, event handlers, and remote refs.
 */

const FORBIDDEN_TAGS =
  /\b(script|foreignObject|foreignobject|iframe|object|embed|link|meta|base|use)\b/i;

export function sanitizeSvg(input: string):
  | { ok: true; svg: string }
  | { ok: false; reason: string } {
  let svg = input.replace(/^\uFEFF/, "").trim();
  if (!svg) return { ok: false, reason: "Empty SVG" };

  // Drop XML/HTML comments (can hide payloads)
  svg = svg.replace(/<!--[\s\S]*?-->/g, "");

  // Reject if forbidden tags remain after comment strip
  if (/<\/?\s*(script|foreignObject|iframe|object|embed)\b/i.test(svg)) {
    return { ok: false, reason: "SVG contains disallowed elements" };
  }

  // Remove <use> entirely (can reference remote resources)
  svg = svg.replace(/<\/?\s*use\b[^>]*>/gi, "");

  // Reject javascript / data:html / remote hrefs before any rewrite
  if (
    /\b(?:xlink:)?href\s*=\s*["']\s*(?:javascript:|data:text\/html|https?:\/\/)/i.test(
      svg,
    )
  ) {
    return { ok: false, reason: "SVG references remote resources" };
  }

  // Remove event-handler attributes
  svg = svg.replace(
    /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    "",
  );

  // Strip style expressions that can run script in older engines
  svg = svg.replace(
    /\s+style\s*=\s*(["'])[^"']*expression\s*\([^"']*\1/gi,
    "",
  );

  if (FORBIDDEN_TAGS.test(svg) && /<\/?\s*script\b/i.test(svg)) {
    return { ok: false, reason: "SVG failed sanitization" };
  }

  if (!/<svg[\s>]/i.test(svg)) {
    return { ok: false, reason: "Not a valid SVG document" };
  }

  return { ok: true, svg };
}

export function sanitizeSvgBuffer(bytes: Buffer):
  | { ok: true; bytes: Buffer }
  | { ok: false; reason: string } {
  const text = bytes.toString("utf8");
  const result = sanitizeSvg(text);
  if (!result.ok) return result;
  return { ok: true, bytes: Buffer.from(result.svg, "utf8") };
}
