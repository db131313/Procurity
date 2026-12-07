/**
 * PR2: get-quote header visibility + customize logo/copy → preview handoff.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-quote-preview.mjs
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

async function assertHeaderVisible(page, label) {
  await page.waitForTimeout(400);
  const y = await page.evaluate(() => window.scrollY);
  const header = page.locator('[data-testid="site-header"]');
  const count = await header.count();
  if (count < 1) {
    fail(`${label} header present`, "missing");
    return;
  }
  const box = await header.boundingBox();
  const state = await header.getAttribute("data-state");
  const visible =
    box &&
    box.y >= -2 &&
    box.y < 80 &&
    state !== "hidden" &&
    (await header.isVisible());
  if (y === 0 && visible) ok(`${label} header`, `scrollY=${y} state=${state}`);
  else fail(`${label} header`, `scrollY=${y} state=${state} box=${JSON.stringify(box)}`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  let exit = 0;
  const svgPath = path.join(OUT, "verify-logo.svg");
  fs.writeFileSync(
    svgPath,
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><text x="8" y="28" font-size="18" fill="#111">CAFE</text></svg>',
  );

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

      // Direct open
      await page.goto(BASE + "/get-quote", {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      await page.waitForSelector('[data-testid="quote-wizard"]');
      await assertHeaderVisible(page, `direct ${vp.tag}`);

      // From home Get quote
      await page.goto(BASE + "/", {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      await page.getByRole("link", { name: "Get quote" }).first().click();
      await page.waitForURL(/\/get-quote/, { timeout: 15000 });
      await page.waitForSelector('[data-testid="quote-wizard"]');
      await assertHeaderVisible(page, `from-home ${vp.tag}`);
      await page.close();
    }

    // Customize → copy + SVG → get-quote preview
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    await page.goto(BASE + "/customize/channel-letters", {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await page.waitForSelector('[data-testid="customize-screen"]');
    await page.getByLabel(/Lettering|Sign copy/i).fill("CAFE");
    await page.setInputFiles('input[type="file"]', svgPath);
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(OUT, "customize-preview-copy-logo-1440.png"),
      fullPage: false,
    });
    const preview = page.locator('[data-testid="sign-live-preview"]');
    if ((await preview.count()) > 0) ok("customize live preview");
    else fail("customize live preview");

    await page.getByRole("button", { name: "Add to quote" }).first().click();
    await page.waitForURL(/\/get-quote/, { timeout: 15000 });
    await assertHeaderVisible(page, "from-customize 1440");

    await page.waitForSelector('[data-testid="quote-wizard"]');
    const draft = await page.evaluate(() =>
      localStorage.getItem("procurity.commercial.quote.draft.v1"),
    );
    if (draft && /CAFE/.test(draft) && /logoFileName/.test(draft)) {
      ok("draft has copy + logo meta");
    } else {
      fail("draft logo/copy", String(draft).slice(0, 400));
    }

    const mini = page.locator(
      '[data-testid="quote-desktop-preview"], [data-testid="quote-mini-preview"]',
    );
    if ((await mini.count()) > 0) ok("get-quote mini preview");
    else fail("get-quote mini preview");

    await page.screenshot({
      path: path.join(OUT, "get-quote-preview-1440.png"),
      fullPage: false,
    });

    // From customize Add to quote already covered; explicit channel-letters path
    await page.goto(BASE + "/customize/channel-letters", {
      waitUntil: "domcontentloaded",
    });
    await page.getByRole("button", { name: "Add to quote" }).first().click();
    await page.waitForURL(/\/get-quote/);
    await assertHeaderVisible(page, "add-to-quote again");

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
