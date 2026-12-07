/**
 * PR3: customize → get-quote handoff.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-customize.mjs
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
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    await page.goto(BASE + "/customize/channel-letters", {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await page.waitForSelector('[data-testid="customize-screen"]');
    const title = await page.title();
    if (/Customize channel letters/i.test(title)) ok("title", title);
    else fail("title", title);

    await page.getByLabel("Lettering").fill("ACME");
    await page.getByRole("button", { name: "Add to quote" }).first().click();
    await page.waitForURL(/\/get-quote/, { timeout: 15000 });
    ok("navigated to get-quote", page.url());

    await page.waitForSelector('[data-testid="quote-wizard"]', {
      timeout: 15000,
    });
    const draft = await page.evaluate(() =>
      localStorage.getItem("procurity.commercial.quote.draft.v1"),
    );
    if (
      draft &&
      /Customized from Channel letters/i.test(draft) &&
      /ACME/.test(draft)
    ) {
      ok("draft has customized sign");
    } else {
      fail("draft", String(draft).slice(0, 280));
    }

    await page.screenshot({
      path: path.join(OUT, "customize-to-quote-1440.png"),
    });

    // Unknown slug 404
    const res = await page.goto(BASE + "/customize/not-a-real-sign", {
      waitUntil: "domcontentloaded",
    });
    const status = res?.status() ?? 0;
    if (status === 404 || (await page.locator("text=doesn't match").count()) > 0 || (await page.locator("text=doesn’t match").count()) > 0 || (await page.title()).toLowerCase().includes("404") || (await page.locator('[data-testid="site-header"]').count()) === 1) {
      // Next notFound still returns 200 HTML sometimes in client; check no customize screen
      const has = await page.locator('[data-testid="customize-screen"]').count();
      if (has === 0) ok("unknown slug not found");
      else fail("unknown slug", `status=${status}`);
    } else {
      fail("unknown slug status", String(status));
    }

    // Mobile screenshot of one type
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    await mobile.goto(BASE + "/customize/monument", {
      waitUntil: "domcontentloaded",
    });
    await mobile.waitForSelector('[data-testid="customize-screen"]');
    await mobile.screenshot({
      path: path.join(OUT, "customize-monument-390.png"),
    });
    ok("mobile monument screenshot");
    await mobile.close();
    await page.close();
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
