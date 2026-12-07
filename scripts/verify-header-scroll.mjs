/**
 * Header scroll behavior: top transparent → hide on scroll down → shown 40% on scroll up.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-header-scroll.mjs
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

const ROUTES = ["/", "/commercial", "/commercial/quote", "/pricing", "/login"];

const results = [];
function ok(name, detail = "") {
  results.push({ name, pass: true, detail });
  console.log("PASS", name, detail);
}
function fail(name, detail = "") {
  results.push({ name, pass: false, detail });
  console.error("FAIL", name, detail);
}

function parseBg(bg) {
  // rgb(a, b, c) or rgba(a, b, c, d)
  const m = String(bg).match(
    /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/,
  );
  if (!m) return null;
  return {
    r: Number(m[1]),
    g: Number(m[2]),
    b: Number(m[3]),
    a: m[4] == null ? 1 : Number(m[4]),
  };
}

function isTransparent(bg) {
  if (!bg || bg === "transparent") return true;
  const p = parseBg(bg);
  if (!p) return false;
  return p.a < 0.05;
}

function isFortyBlack(bg) {
  const p = parseBg(bg);
  if (!p) return false;
  return (
    p.r <= 8 &&
    p.g <= 8 &&
    p.b <= 8 &&
    Math.abs(p.a - 0.4) < 0.08
  );
}

async function readHeader(page) {
  return page.evaluate(() => {
    const h = document.querySelector('[data-testid="site-header"]');
    if (!h) return null;
    const cs = getComputedStyle(h);
    return {
      state: h.getAttribute("data-state"),
      bg: cs.backgroundColor,
      transform: cs.transform,
    };
  });
}

async function checkRoute(page, route, label) {
  await page.goto(BASE + route, {
    waitUntil: "domcontentloaded",
    timeout: 90000,
  });
  await page.waitForSelector('[data-testid="site-header"]', { timeout: 15000 });
  await page.waitForTimeout(200);

  // Ensure page can scroll
  await page.evaluate(() => {
    document.documentElement.style.minHeight = "2000px";
    document.body.style.minHeight = "2000px";
  });

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  let info = await readHeader(page);
  const topName = `${label}${route}:top`;
  if (
    info?.state === "top" &&
    isTransparent(info.bg)
  ) {
    ok(topName, info.bg);
  } else {
    fail(topName, JSON.stringify(info));
  }

  await page.evaluate(() => window.scrollTo(0, 200));
  await page.waitForTimeout(400);
  // Extra nudge down to accumulate DOWN_RUN
  await page.evaluate(() => window.scrollBy(0, 80));
  await page.waitForTimeout(400);
  info = await readHeader(page);
  const hideName = `${label}${route}:hidden`;
  if (info?.state === "hidden") ok(hideName, info.transform);
  else fail(hideName, JSON.stringify(info));

  await page.evaluate(() => window.scrollBy(0, -20));
  await page.waitForTimeout(400);
  info = await readHeader(page);
  const shownName = `${label}${route}:shown`;
  if (info?.state === "shown" && isFortyBlack(info.bg)) {
    ok(shownName, info.bg);
  } else {
    fail(shownName, JSON.stringify(info));
  }

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  info = await readHeader(page);
  const backName = `${label}${route}:back-top`;
  if (info?.state === "top" && isTransparent(info.bg)) ok(backName, info.bg);
  else fail(backName, JSON.stringify(info));
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  let exit = 0;
  try {
    for (const vp of [
      { w: 1440, h: 900, label: "d:" },
      { w: 390, h: 844, label: "m:" },
    ]) {
      const page = await browser.newPage({
        viewport: { width: vp.w, height: vp.h },
        hasTouch: vp.w < 500,
        isMobile: vp.w < 500,
      });
      for (const route of ROUTES) {
        await checkRoute(page, route, vp.label);
      }
      if (vp.w >= 1000) {
        await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
        await page.evaluate(() => {
          document.documentElement.style.minHeight = "2000px";
          document.body.style.minHeight = "2000px";
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(200);
        await page.screenshot({
          path: path.join(OUT, "header-scroll-top-1440.png"),
        });
        await page.evaluate(() => window.scrollTo(0, 280));
        await page.waitForTimeout(400);
        await page.screenshot({
          path: path.join(OUT, "header-scroll-hidden-1440.png"),
        });
        await page.evaluate(() => window.scrollBy(0, -30));
        await page.waitForTimeout(400);
        await page.screenshot({
          path: path.join(OUT, "header-scroll-shown-1440.png"),
        });
      } else {
        await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
        await page.evaluate(() => {
          document.documentElement.style.minHeight = "2000px";
          document.body.style.minHeight = "2000px";
        });
        await page.evaluate(() => window.scrollTo(0, 280));
        await page.waitForTimeout(400);
        await page.evaluate(() => window.scrollBy(0, -30));
        await page.waitForTimeout(400);
        await page.screenshot({
          path: path.join(OUT, "header-scroll-shown-390.png"),
        });
      }
      await page.close();
    }
  } catch (e) {
    fail("script-error", e instanceof Error ? e.message : String(e));
    exit = 1;
  }

  await browser.close();
  const summary = path.join(OUT, "header-scroll-verify.json");
  fs.writeFileSync(summary, JSON.stringify(results, null, 2));
  console.log("summary", summary);
  if (results.some((r) => !r.pass)) exit = 1;
  process.exit(exit);
}

main();
