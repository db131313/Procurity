/**
 * Visual regression: dark theme contact sheet.
 * Captures key public + logged-in routes at 1440 and 390.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-dark-theme.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = "/opt/cursor/artifacts/dark-theme";
fs.mkdirSync(OUT, { recursive: true });

const cookie = Buffer.from(
  JSON.stringify({
    uid: "demo-uid",
    email: "demo@procurity.pro",
    name: "Demo Rep",
    demo: true,
  }),
  "utf8",
).toString("base64url");

const PUBLIC = [
  ["/", "home"],
  ["/pricing", "pricing"],
  ["/how-it-works", "how-it-works"],
  ["/waitlist", "waitlist"],
  ["/contact", "contact"],
  ["/login", "login"],
  ["/signup", "signup"],
  ["/forgot-password", "forgot-password"],
  ["/commercial", "commercial"],
  ["/commercial/quote", "quote-wizard"],
  ["/terms", "terms"],
  ["/privacy", "privacy"],
];

const APP = [
  ["/app/home", "app-home"],
  ["/app/map", "app-map"],
  ["/app/pipeline", "app-pipeline"],
  ["/app/jobs", "app-jobs"],
  ["/app/alerts", "app-alerts"],
  ["/app/settings", "app-settings"],
  ["/app/route", "app-route"],
  ["/app/billing", "app-billing"],
  ["/app/onboarding", "app-onboarding"],
  ["/admin/promos", "admin-promos"],
  ["/admin/dev-plan", "admin-dev-plan"],
];

const VIEWPORTS = [
  { w: 1440, h: 900, tag: "1440" },
  { w: 390, h: 844, tag: "390" },
];

function luminance(hex) {
  const h = hex.replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lin = [r, g, b].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
  );
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

async function sampleBg(page) {
  return page.evaluate(() => {
    const body = getComputedStyle(document.body).backgroundColor;
    const html = getComputedStyle(document.documentElement).backgroundColor;
    const toHex = (rgb) => {
      const m = rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return rgb;
      return (
        "#" +
        [m[1], m[2], m[3]]
          .map((x) => Number(x).toString(16).padStart(2, "0"))
          .join("")
      );
    };
    return { body: toHex(body), html: toHex(html) };
  });
}

const report = [];
let failures = 0;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
await context.addCookies([
  {
    name: "pc_session",
    value: cookie,
    domain: "127.0.0.1",
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
  },
]);

const page = await context.newPage();
page.setDefaultTimeout(45000);

for (const [route, name] of [...PUBLIC, ...APP]) {
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    const url = `${BASE}${route}`;
    let status = 0;
    try {
      const res = await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      status = res?.status() ?? 0;
      await page.waitForTimeout(name.includes("map") ? 2500 : 900);
      const { body, html } = await sampleBg(page);
      const bodyLum = luminance(body.startsWith("#") ? body : "#ffffff");
      const htmlLum = luminance(html.startsWith("#") ? html : "#ffffff");
      const darkOk = bodyLum < 0.2 && htmlLum < 0.2;
      if (!darkOk) failures += 1;
      const file = path.join(OUT, `${name}-${vp.tag}.png`);
      await page.screenshot({ path: file, type: "png" });
      report.push({
        route,
        name,
        viewport: vp.tag,
        status,
        body,
        html,
        bodyLum: Number(bodyLum.toFixed(3)),
        darkOk,
        file,
      });
      console.log(
        darkOk ? "PASS" : "FAIL",
        `${name}@${vp.tag}`,
        body,
        `L=${bodyLum.toFixed(3)}`,
        status,
      );
    } catch (err) {
      failures += 1;
      report.push({
        route,
        name,
        viewport: vp.tag,
        error: String(err?.message || err),
        darkOk: false,
      });
      console.log("FAIL", `${name}@${vp.tag}`, err?.message || err);
    }
  }
}

await browser.close();

const jsonPath = path.join(OUT, "dark-theme-verify.json");
fs.writeFileSync(jsonPath, JSON.stringify({ failures, report }, null, 2));
console.log("wrote", jsonPath);

// Contact sheet from a sample of desktop shots
const sheetInputs = report
  .filter((r) => r.viewport === "1440" && r.file && fs.existsSync(r.file))
  .slice(0, 12)
  .map((r) => r.file);

if (sheetInputs.length) {
  const sheet = path.join(OUT, "dark-theme-contact-sheet.png");
  try {
    execSync(
      `montage ${sheetInputs.map((f) => `"${f}"`).join(" ")} -geometry 360x220+8+8 -tile 4x -background '#0B0D0E' "${sheet}"`,
      { stdio: "inherit" },
    );
    console.log("wrote", sheet);
  } catch {
    console.log("montage unavailable — individual screenshots still saved");
  }
}

if (failures) {
  console.error(`\n${failures} dark-theme check(s) failed`);
  process.exit(1);
}
console.log("\nall dark-theme checks passed");
