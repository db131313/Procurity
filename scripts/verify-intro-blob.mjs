/**
 * Playwright: first-visit blob lasts ~2s; second visit skips.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-intro-blob.mjs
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

const results = [];
function ok(name, detail = "") {
  results.push({ name, pass: true, detail });
  console.log("PASS", name, detail);
}
function fail(name, detail = "") {
  results.push({ name, pass: false, detail });
  console.error("FAIL", name, detail);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  let exit = 0;
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "no-preference",
    });
    const page = await context.newPage();
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.evaluate(() => {
      try {
        sessionStorage.removeItem("pc_home_intro_seen");
      } catch {
        /* ignore */
      }
    });
    // Fresh first visit
    const t0 = Date.now();
    await page.goto(BASE + "/", {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });

    await page.waitForSelector('[data-testid="home-intro"]', {
      state: "attached",
      timeout: 5000,
    });
    await page.waitForSelector('[data-testid="home-lcp-poster"]', {
      timeout: 5000,
    });
    // Wait until HomeShell CSS module applies (fixed full-bleed intro).
    await page.waitForFunction(
      () => {
        const el = document.querySelector('[data-testid="home-intro"]');
        if (!el) return false;
        const s = getComputedStyle(el);
        return s.position === "fixed" && el.getBoundingClientRect().height > 100;
      },
      null,
      { timeout: 5000 },
    );
    const firstPaint = await page.evaluate(() => {
      const intro = document.querySelector('[data-testid="home-intro"]');
      const hh = document.querySelector('[data-testid="car-header"]');
      const header = document.querySelector('[data-testid="site-header"]');
      const s = intro ? getComputedStyle(intro) : null;
      return {
        intro: !!intro,
        introH: intro?.getBoundingClientRect().height ?? 0,
        introPos: s?.position,
        headlineOpacity: hh ? getComputedStyle(hh).opacity : null,
        headerPresent: !!header,
        bodyBg: getComputedStyle(document.body).backgroundColor,
      };
    });
    await page.screenshot({ path: path.join(OUT, "intro-blob-mid-1440.png") });
    if (
      firstPaint.intro &&
      firstPaint.introPos === "fixed" &&
      firstPaint.introH > 100 &&
      Number(firstPaint.headlineOpacity || 0) > 0.5 &&
      firstPaint.headerPresent
    ) {
      ok("intro-with-headline-and-header", JSON.stringify(firstPaint));
    } else {
      fail("intro-with-headline-and-header", JSON.stringify(firstPaint));
    }

    await page.waitForFunction(
      () =>
        document
          .querySelector("[data-testid=home-shell]")
          ?.className.includes("ready") ||
        document
          .querySelector('[data-testid="home-intro"]')
          ?.className.includes("introDone") ||
        !document.querySelector('[data-testid="home-intro"]'),
      null,
      { timeout: 5000 },
    );
    const duration = Date.now() - t0;
    if (duration >= 1900 && duration <= 2700) {
      ok("intro-duration-2s", `${duration}ms`);
    } else {
      fail("intro-duration-2s", `${duration}ms (want 1900–2700)`);
    }
    // Wait for fade unmount
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="home-intro"]'),
      null,
      { timeout: 2000 },
    ).catch(() => {});
    await page.screenshot({
      path: path.join(OUT, "intro-blob-reveal-1440.png"),
    });

    // Second visit same session — intro skipped (may flash then fade ≤450ms)
    await page.goto(BASE + "/", {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await page.waitForFunction(
      () => {
        const flag = sessionStorage.getItem("pc_home_intro_seen");
        const intro = document.querySelector('[data-testid="home-intro"]');
        if (flag !== "1") return false;
        if (!intro) return true;
        const s = getComputedStyle(intro);
        return s.opacity === "0" || s.visibility === "hidden";
      },
      null,
      { timeout: 2000 },
    );
    const second = await page.evaluate(() => {
      const intro = document.querySelector('[data-testid="home-intro"]');
      const s = intro ? getComputedStyle(intro) : null;
      return {
        introAttached: !!intro,
        introVisible:
          !!intro &&
          s?.opacity !== "0" &&
          s?.visibility !== "hidden" &&
          intro.getBoundingClientRect().height > 100,
        flag: sessionStorage.getItem("pc_home_intro_seen"),
      };
    });
    if (!second.introVisible && second.flag === "1") {
      ok("second-visit-skips-intro", JSON.stringify(second));
    } else {
      fail("second-visit-skips-intro", JSON.stringify(second));
    }
    await page.screenshot({
      path: path.join(OUT, "intro-blob-second-visit-1440.png"),
    });
    await context.close();

    // Mobile first visit
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "no-preference",
    });
    const mpage = await mobile.newPage();
    await mpage.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 90000 });
    await mpage.evaluate(() => {
      try {
        sessionStorage.removeItem("pc_home_intro_seen");
      } catch {
        /* ignore */
      }
    });
    const mt0 = Date.now();
    await mpage.goto(BASE + "/", {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await mpage.waitForSelector('[data-testid="home-intro"]', {
      state: "attached",
      timeout: 5000,
    });
    await mpage.waitForFunction(
      () => {
        const el = document.querySelector('[data-testid="home-intro"]');
        if (!el) return false;
        return (
          getComputedStyle(el).position === "fixed" &&
          el.getBoundingClientRect().height > 100
        );
      },
      null,
      { timeout: 5000 },
    );
    await mpage.screenshot({ path: path.join(OUT, "intro-blob-mid-390.png") });
    await mpage.waitForFunction(
      () =>
        document
          .querySelector("[data-testid=home-shell]")
          ?.className.includes("ready") ||
        !document.querySelector('[data-testid="home-intro"]'),
      null,
      { timeout: 5000 },
    );
    const md = Date.now() - mt0;
    if (md >= 1900 && md <= 2700) ok("intro-duration-mobile-2s", `${md}ms`);
    else fail("intro-duration-mobile-2s", `${md}ms`);
    await mpage.screenshot({
      path: path.join(OUT, "intro-blob-reveal-390.png"),
    });
    await mobile.close();
  } catch (err) {
    fail("suite", String(err?.message || err));
    exit = 1;
  } finally {
    await browser.close();
  }

  const summary = path.join(OUT, "intro-blob-verify.json");
  fs.writeFileSync(
    summary,
    JSON.stringify({ results, failed: results.filter((r) => !r.pass).length }, null, 2),
  );
  console.log("wrote", summary);
  if (results.some((r) => !r.pass)) exit = 1;
  process.exit(exit);
}

main();
