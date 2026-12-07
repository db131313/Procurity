/**
 * PR3: hero layout + signs auto-scroll.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-home-hero-signs.mjs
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
    for (const vp of [
      { width: 1440, height: 900, tag: "1440" },
      { width: 390, height: 844, tag: "390" },
    ]) {
      const page = await browser.newPage({
        viewport: { width: vp.width, height: vp.height },
        hasTouch: vp.width < 800,
        isMobile: vp.width < 800,
      });
      await page.goto(BASE + "/", {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      await page.waitForSelector('[data-testid="commercial-page"]');
      await page.waitForSelector('[data-testid="signs-scroller"]');

      const layout = await page.evaluate(() => {
        const hero = document.querySelector("section.hero, [class*='hero']");
        // Commercial hero is the first section in main
        const first = document.querySelector("main > section");
        const brandInHero = first
          ? Array.from(first.querySelectorAll("p,h1,h2")).some(
              (el) => el.textContent?.trim() === "Procurity",
            )
          : false;
        const h1 = first?.querySelector("h1");
        const h1Rect = h1?.getBoundingClientRect();
        const signs = document.getElementById("signs");
        const card = signs?.querySelector("[data-sign-card]");
        const cardRect = card?.getBoundingClientRect();
        const heroH = first?.getBoundingClientRect().height || 0;
        return {
          brandInHero,
          h1Top: h1Rect?.top ?? -1,
          heroH,
          cardTop: cardRect?.top ?? -1,
          cardVisiblePx: cardRect
            ? Math.min(window.innerHeight, cardRect.bottom) -
              Math.max(0, cardRect.top)
            : 0,
          vh: window.innerHeight,
        };
      });

      if (!layout.brandInHero) ok(`no brand mark ${vp.tag}`);
      else fail(`no brand mark ${vp.tag}`, "Procurity still in hero");

      const mid = layout.vh * 0.38;
      if (layout.h1Top > 40 && layout.h1Top < mid + 120) {
        ok(`hero title upper-middle ${vp.tag}`, `top=${layout.h1Top}`);
      } else {
        fail(`hero title upper-middle ${vp.tag}`, JSON.stringify(layout));
      }

      if (layout.cardVisiblePx >= 120) {
        ok(`signs peek ${vp.tag}`, `visible=${layout.cardVisiblePx}`);
      } else {
        fail(`signs peek ${vp.tag}`, JSON.stringify(layout));
      }

      await page.screenshot({
        path: path.join(OUT, `home-hero-signs-${vp.tag}.png`),
      });
      await page.close();
    }

    // Auto-scroll increases without input, then stops after click
    {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
      });
      await page.goto(BASE + "/", {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      await page.waitForSelector('[data-testid="signs-scroller"]');
      // Ensure section in view
      await page.locator("#signs").scrollIntoViewIfNeeded();
      await page.waitForTimeout(200);
      const left1 = await page.evaluate(
        () =>
          document.querySelector('[data-testid="signs-scroller"] ul')
            ?.scrollLeft ?? 0,
      );
      await page.waitForTimeout(1200);
      const left2 = await page.evaluate(
        () =>
          document.querySelector('[data-testid="signs-scroller"] ul')
            ?.scrollLeft ?? 0,
      );
      if (left2 > left1 + 5) ok("auto-scroll increases", `${left1}->${left2}`);
      else fail("auto-scroll increases", `${left1}->${left2}`);

      await page.locator("#signs").click({ position: { x: 20, y: 20 } });
      await page.waitForTimeout(100);
      const left3 = await page.evaluate(
        () =>
          document.querySelector('[data-testid="signs-scroller"] ul')
            ?.scrollLeft ?? 0,
      );
      await page.waitForTimeout(900);
      const left4 = await page.evaluate(
        () =>
          document.querySelector('[data-testid="signs-scroller"] ul')
            ?.scrollLeft ?? 0,
      );
      const stopped = await page
        .locator('[data-testid="signs-scroller"]')
        .getAttribute("data-auto-stopped");
      if (stopped === "1" && Math.abs(left4 - left3) < 3) {
        ok("auto-scroll stopped after click", `${left3}->${left4}`);
      } else {
        fail(
          "auto-scroll stopped after click",
          `stopped=${stopped} ${left3}->${left4}`,
        );
      }
      await page.close();
    }

    // Reduced motion: never moves
    {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      await page.goto(BASE + "/", {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      await page.waitForSelector('[data-testid="signs-scroller"]');
      await page.locator("#signs").scrollIntoViewIfNeeded();
      const a = await page.evaluate(
        () =>
          document.querySelector('[data-testid="signs-scroller"] ul')
            ?.scrollLeft ?? 0,
      );
      await page.waitForTimeout(1100);
      const b = await page.evaluate(
        () =>
          document.querySelector('[data-testid="signs-scroller"] ul')
            ?.scrollLeft ?? 0,
      );
      if (Math.abs(b - a) < 2) ok("reduced-motion still", `${a}->${b}`);
      else fail("reduced-motion still", `${a}->${b}`);
      await page.close();
    }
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
