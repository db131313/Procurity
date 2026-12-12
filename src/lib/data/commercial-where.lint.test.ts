/**
 * Lint-style guard: every prisma.project.findMany / count / groupBy in product
 * code must include commercialWhere() / withCommercialWhere / isCommercial.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(process.cwd(), "src");

const ALLOWLIST = new Set<string>([
  // Backfill / admin scripts live under scripts/, not src/
  // getProject by id is findUnique — intentionally not gated (pipeline/jobs).
]);

function walk(dir: string, out: string[] = []): string[] {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === "node_modules" || ent.name === ".next") continue;
      walk(p, out);
    } else if (/\.(ts|tsx)$/.test(ent.name) && !ent.name.endsWith(".test.ts")) {
      out.push(p);
    }
  }
  return out;
}

const CALL_RE =
  /(?:prisma|tx|getPrisma\(\))\.project\.(findMany|count|groupBy)\s*\(/g;

describe("commercialWhere lint", () => {
  it("every project findMany/count/groupBy uses commercial gate", () => {
    const files = walk(ROOT);
    const offenders: string[] = [];
    for (const file of files) {
      const rel = path.relative(process.cwd(), file);
      if (ALLOWLIST.has(rel)) continue;
      const src = fs.readFileSync(file, "utf8");
      if (!CALL_RE.test(src)) {
        CALL_RE.lastIndex = 0;
        continue;
      }
      CALL_RE.lastIndex = 0;
      // Window around each call — must mention commercialWhere / withCommercialWhere / isCommercial
      let m: RegExpExecArray | null;
      const re =
        /(?:prisma|tx|getPrisma\(\))\.project\.(findMany|count|groupBy)\s*\(/g;
      while ((m = re.exec(src))) {
        const start = Math.max(0, m.index - 400);
        const end = Math.min(src.length, m.index + 500);
        const window = src.slice(start, end);
        const ok =
          /commercialWhere\s*\(/.test(window) ||
          /withCommercialWhere\s*\(/.test(window) ||
          /isCommercial\s*:\s*true/.test(window);
        if (!ok) {
          const line = src.slice(0, m.index).split("\n").length;
          offenders.push(`${rel}:${line} project.${m[1]}`);
        }
      }
    }
    assert.deepEqual(
      offenders,
      [],
      `Missing commercialWhere on:\n${offenders.join("\n")}`,
    );
  });
});
