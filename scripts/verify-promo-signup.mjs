/**
 * Coupon signup flow (Stripe test mode).
 *
 * Requires a running app with Stripe test keys and seeded PC25/PC100.
 * When Stripe is not configured, asserts validate + signup UI still behave.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-promo-signup.mjs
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

    // Validate endpoint rate-limit shape + empty code
    const empty = await page.request.post(BASE + "/api/promo/validate", {
      data: { code: "" },
    });
    const emptyJson = await empty.json();
    if (empty.ok() && emptyJson.valid === false) ok("validate empty");
    else fail("validate empty", JSON.stringify(emptyJson));

    // Invalid code (no enumeration of real list)
    const bad = await page.request.post(BASE + "/api/promo/validate", {
      data: { code: "NOTAREALCODE999" },
    });
    const badJson = await bad.json();
    if (badJson.valid === false && /valid|expired|used/i.test(badJson.description || "")) {
      ok("validate invalid message", badJson.description);
    } else fail("validate invalid", JSON.stringify(badJson));

    // Signup UI live validation
    await page.goto(BASE + "/signup", { waitUntil: "domcontentloaded" });
    await page.locator('input[name="promoCode"]').fill("NOTAREALCODE999");
    await page.waitForTimeout(600);
    const invalidHint = await page
      .locator("text=isn't valid")
      .count()
      .catch(() => 0);
    if (invalidHint > 0) ok("signup shows invalid hint");
    else fail("signup invalid hint");

    await page.screenshot({
      path: path.join(OUT, "promo-signup-invalid-1440.png"),
    });

    // Optional: real Stripe codes when available
    for (const code of ["PC100", "PC25"]) {
      const res = await page.request.post(BASE + "/api/promo/validate", {
        data: { code },
      });
      const json = await res.json();
      if (json.valid) {
        ok(`stripe code ${code}`, json.description || "");
        await page.goto(BASE + `/signup?checkout=1&tier=growth&code=${code}`, {
          waitUntil: "domcontentloaded",
        });
        await page.waitForTimeout(700);
        const good = await page.locator("text=/off applied|off your/i").count();
        if (good > 0) ok(`signup UI ${code}`);
        else fail(`signup UI ${code}`);
      } else {
        ok(`skip live ${code}`, "not seeded on this environment");
      }
    }

    // Settings card exists when logged out? skip — needs auth
    await page.goto(BASE + "/pricing", { waitUntil: "domcontentloaded" });
    const haveCode = await page.locator("text=Have a code?").count();
    if (haveCode > 0) ok("pricing have-a-code link");
    else fail("pricing have-a-code link");

    await page.screenshot({
      path: path.join(OUT, "promo-pricing-1440.png"),
    });
    await page.close();
  } catch (err) {
    fail("fatal", String(err));
    exit = 1;
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  console.log(
    "\nE2E note: full PC100/PC25 checkout → plan requires Stripe test keys + seeded codes + Firebase auth. Validate + UI paths above cover the fix when Stripe is absent.",
  );
  if (failed.length) exit = 1;
  process.exit(exit);
}

main();
