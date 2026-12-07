/**
 * PR2: signage homepage hero + signs scroller.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-sign-home-hero.mjs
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
    for (const [w, h, label] of [
      [1440, 900, "d"],
      [390, 844, "m"],
    ]) {
      const page = await browser.newPage({
        viewport: { width: w, height: h },
        hasTouch: w < 800,
        isMobile: w < 800,
      });
      await page.goto(BASE + "/", {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      await page.waitForSelector('[data-testid="commercial-page"]');
      await page.waitForSelector('[data-testid="signage-hero-media"]');
      await page.waitForSelector('[data-testid="signs-scroller"]');

      const copy = await page.evaluate(() => {
        const brand = document.querySelector('[data-testid="commercial-page"] .brandMark, [data-testid="commercial-page"] p');
        const h1 = document.querySelector("h1");
        const cards = document.querySelectorAll("[data-sign-card]").length;
        const customize = document.querySelectorAll(
          '[data-testid="signs-scroller"] a[href^="/customize/"]',
        ).length;
        const intro = document.querySelector('[data-testid="home-intro"]');
        return {
          h1: h1?.textContent?.trim() || "",
          brand: brand?.textContent?.trim() || "",
          cards,
          customize,
          hasIntro: !!intro,
        };
      });

      if (/Signage done right/i.test(copy.h1)) ok(`${label}: headline`, copy.h1);
      else fail(`${label}: headline`, copy.h1);

      if (copy.cards === 9) ok(`${label}: 9 cards`);
      else fail(`${label}: cards`, String(copy.cards));

      if (copy.customize === 9) ok(`${label}: customize links`);
      else fail(`${label}: customize`, String(copy.customize));

      if (!copy.hasIntro) ok(`${label}: no IQ intro blob`);
      else fail(`${label}: intro blob leaked onto /`);

      // Scroll scroller a bit
      await page.locator('[data-testid="signs-scroller"] ul').evaluate((el) => {
        el.scrollBy({ left: 240 });
      });

      await page.screenshot({
        path: path.join(OUT, `sign-hero-${label}-${w}.png`),
        fullPage: false,
      });
      await page.locator("#signs").scrollIntoViewIfNeeded();
      await page.screenshot({
        path: path.join(OUT, `sign-scroller-${label}-${w}.png`),
        fullPage: false,
      });
      await page.close();
    }
  } catch (err) {
    fail("fatal", String(err));
    exit = 1;
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  if (failed.length) exit = 1;
  process.exit(exit);
}

main();
