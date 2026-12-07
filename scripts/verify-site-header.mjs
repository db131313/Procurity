/**
 * Smoke: exactly one site-header on every public route (desktop + mobile).
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-site-header.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT =
  process.env.ARTIFACT_DIR ||
  (fs.existsSync("/opt/cursor/artifacts")
    ? "/opt/cursor/artifacts"
    : path.join(process.cwd(), "artifacts"));
fs.mkdirSync(OUT, { recursive: true });

const ROUTES = [
  "/",
  "/iq",
  "/get-quote",
  "/commercial", // 301 → /
  "/commercial/quote", // 301 → /get-quote
  "/pricing",
  "/how-it-works",
  "/waitlist",
  "/contact",
  "/terms",
  "/privacy",
  "/refunds",
  "/login",
  "/signup",
  "/forgot-password",
  "/signin", // redirects to /login — still must show one header
  "/this-route-does-not-exist-404", // not-found + SiteHeader
];

const results = [];
function ok(name, detail = "") {
  results.push({ name, pass: true, detail });
  console.log("PASS", name, detail);
}
function fail(name, detail = "") {
  results.push({ name, pass: false, detail });
  console.error("FAIL", name, detail);
}

async function checkRoute(page, route, label) {
  await page.goto(BASE + route, {
    waitUntil: "domcontentloaded",
    timeout: 90000,
  });
  await page.waitForSelector('[data-testid="site-header"]', { timeout: 15000 });
  const info = await page.evaluate(() => {
    const headers = document.querySelectorAll('[data-testid="site-header"]');
    const logo = headers[0]?.querySelector("a");
    const burger = document.querySelector('[data-testid="site-burger"]');
    const desktopNav = document.querySelector('[data-testid="site-desktop-nav"]');
    const htmlBg = getComputedStyle(document.documentElement).backgroundColor;
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    return {
      count: headers.length,
      hasLogo: !!logo,
      logoText: logo?.textContent?.replace(/\s+/g, " ").trim() || "",
      hasBurger: !!burger,
      hasDesktopNav: !!desktopNav,
      htmlBg,
      bodyBg,
    };
  });
  const name = `${label}${route || "/"}`;
  if (info.count !== 1) {
    fail(name, `expected 1 header, got ${info.count}`);
    return;
  }
  if (!info.hasLogo) {
    fail(name, "missing logo link");
    return;
  }
  const hasNav = info.hasBurger || info.hasDesktopNav;
  if (!hasNav) {
    fail(name, "missing nav or hamburger");
    return;
  }
  // html/body should be near-black (rgb 11,13,14)
  const dark =
    info.htmlBg.includes("11, 13, 14") ||
    info.htmlBg.includes("11,13,14") ||
    info.bodyBg.includes("11, 13, 14") ||
    info.bodyBg.includes("11,13,14");
  if (!dark) {
    fail(name, `html/body not black: ${info.htmlBg} / ${info.bodyBg}`);
    return;
  }
  ok(name, info.logoText);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  let exit = 0;
  try {
    const desktop = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    for (const route of ROUTES) {
      await checkRoute(desktop, route, "d:");
    }
    await desktop.screenshot({
      path: path.join(OUT, "site-header-home-1440.png"),
    });
    await desktop.goto(BASE + "/iq", {
      waitUntil: "domcontentloaded",
    });
    await desktop.screenshot({
      path: path.join(OUT, "site-header-iq-1440.png"),
    });
    await desktop.close();

    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    for (const route of ROUTES) {
      await checkRoute(mobile, route, "m:");
    }
    await mobile.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await mobile.screenshot({
      path: path.join(OUT, "site-header-home-390.png"),
    });
    await mobile.goto(BASE + "/login", { waitUntil: "domcontentloaded" });
    await mobile.screenshot({
      path: path.join(OUT, "site-header-login-390.png"),
    });
    await mobile.goto(BASE + "/get-quote", {
      waitUntil: "domcontentloaded",
    });
    await mobile.screenshot({
      path: path.join(OUT, "site-header-quote-390.png"),
    });
    await mobile.goto(BASE + "/pricing", { waitUntil: "domcontentloaded" });
    await mobile.screenshot({
      path: path.join(OUT, "site-header-pricing-390.png"),
    });
    await mobile.close();
  } catch (e) {
    fail("script-error", e instanceof Error ? e.message : String(e));
    exit = 1;
  }

  await browser.close();
  const summary = path.join(OUT, "site-header-verify.json");
  fs.writeFileSync(summary, JSON.stringify(results, null, 2));
  console.log("summary", summary);
  if (results.some((r) => !r.pass)) exit = 1;
  process.exit(exit);
}

main();
