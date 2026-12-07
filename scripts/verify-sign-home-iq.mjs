/**
 * PR1: Procurity signage at /, Procurity IQ at /iq, shared nav, redirects.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-sign-home-iq.mjs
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

const EXPECTED_NAV = [
  "Signs",
  "How it works",
  "Procurity IQ",
  "Log in",
  "Get quote",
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

async function navLabels(page) {
  return page.evaluate(() => {
    const nav = document.querySelector('[data-testid="site-desktop-nav"]');
    if (!nav) return [];
    return [...nav.querySelectorAll("a")].map((a) =>
      (a.textContent || "").replace(/\s+/g, " ").trim(),
    );
  });
}

async function headerCount(page) {
  return page.locator('[data-testid="site-header"]').count();
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  let exit = 0;
  try {
    for (const [w, h, label] of [
      [1440, 900, "d"],
      [390, 844, "m"],
    ]) {
      const page = await browser.newPage({
        viewport: { width: w, height: h },
        hasTouch: w < 800,
        isMobile: w < 800,
      });

      // Signage home
      await page.goto(BASE + "/", {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      await page.waitForSelector('[data-testid="commercial-page"]', {
        timeout: 20000,
      });
      if ((await headerCount(page)) !== 1) {
        fail(`${label}:/ header`, "expected 1");
      } else {
        ok(`${label}:/ header`);
      }
      const title = await page.title();
      if (!/Procurity \| Signage/i.test(title)) {
        fail(`${label}:/ title`, title);
      } else {
        ok(`${label}:/ title`, title);
      }

      if (w >= 821) {
        const labels = await navLabels(page);
        const match =
          labels.length === EXPECTED_NAV.length &&
          EXPECTED_NAV.every((t, i) => labels[i] === t);
        if (!match) fail(`${label}: nav`, JSON.stringify(labels));
        else ok(`${label}: nav`, labels.join(" | "));
      } else {
        await page.click('[data-testid="site-burger"]');
        await page.waitForSelector('[data-testid="site-menu"] a', {
          timeout: 5000,
        });
        const mobileLabels = await page.evaluate(() => {
          const menu = document.querySelector('[data-testid="site-menu"]');
          const primary = menu?.querySelector('[class*="ml2"]') || menu;
          return [...(primary?.querySelectorAll("a") || [])]
            .slice(0, 5)
            .map((a) => (a.textContent || "").replace(/\s+/g, " ").trim());
        });
        const match =
          mobileLabels.length >= 5 &&
          EXPECTED_NAV.every((t, i) => mobileLabels[i] === t);
        if (!match) fail(`${label}: menu`, JSON.stringify(mobileLabels));
        else ok(`${label}: menu`, mobileLabels.join(" | "));
        await page.keyboard.press("Escape").catch(() => {});
      }

      // IQ page
      await page.goto(BASE + "/iq", {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      const iqTitle = await page.title();
      if (!/Procurity IQ/i.test(iqTitle)) {
        fail(`${label}:/iq title`, iqTitle);
      } else {
        ok(`${label}:/iq title`, iqTitle);
      }
      if ((await headerCount(page)) !== 1) {
        fail(`${label}:/iq header`, "expected 1");
      } else {
        ok(`${label}:/iq header`);
      }
      // Intro blob may or may not be present depending on session; allow either
      const hasIntro = await page
        .locator('[data-testid="home-intro"]')
        .count()
        .catch(() => 0);
      const hasPoster = await page
        .locator('[data-testid="home-lcp-poster"]')
        .count()
        .catch(() => 0);
      if (hasIntro || hasPoster) ok(`${label}:/iq content`, `intro=${hasIntro} poster=${hasPoster}`);
      else fail(`${label}:/iq content`, "missing intro or poster");

      await page.screenshot({
        path: path.join(OUT, `sign-home-iq-${label}-${w}.png`),
        fullPage: false,
      });
      await page.close();
    }

    // Redirects
    const page = await browser.newPage();
    for (const [from, to] of [
      ["/commercial", "/"],
      ["/commercial/quote", "/get-quote"],
      ["/commercial/quote?type=channel-letters", "/get-quote?type=channel-letters"],
    ]) {
      const res = await page.goto(BASE + from, {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      const finalUrl = page.url().replace(BASE, "") || "/";
      const status = res?.request()?.redirectedFrom()
        ? "redirected"
        : res?.status();
      const pathOnly = finalUrl.split("#")[0];
      const expected = to;
      if (pathOnly === expected || pathOnly.startsWith(expected.split("?")[0])) {
        ok(`redirect ${from}`, `→ ${pathOnly} (${status})`);
      } else {
        fail(`redirect ${from}`, `got ${pathOnly}, expected ${expected}`);
      }
    }

    // Get quote page
    await page.goto(BASE + "/get-quote", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    if ((await headerCount(page)) !== 1) fail("/get-quote header");
    else ok("/get-quote header");
    await page.screenshot({
      path: path.join(OUT, "sign-home-get-quote-1440.png"),
    });
    await page.close();
  } catch (err) {
    fail("fatal", String(err));
    exit = 1;
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => !r.pass);
  console.log(
    `\n${results.length - failed.length}/${results.length} passed`,
  );
  if (failed.length) exit = 1;
  process.exit(exit);
}

main();
