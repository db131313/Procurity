/**
 * Playwright smoke for the floating IQ side rail.
 *
 * Starts nothing itself — expects a Next server (or uses BASE_URL).
 * Creates a demo session cookie and asserts:
 *  - collapsed by default
 *  - tooltips on hover for each section
 *  - toggle persists across reload
 *  - no horizontal overflow at 768 and 1440
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/test-iq-side-nav.mjs
 */
import { chromium } from "playwright";
import assert from "node:assert/strict";

// Prefer localhost over 127.0.0.1 — Next 16 blocks cross-origin /_next in dev.
const BASE = process.env.BASE_URL || "http://localhost:3000";

function demoCookie(url) {
  const payload = Buffer.from(
    JSON.stringify({
      uid: "demo",
      email: "demo@procurity.pro",
      name: "Demo",
      demo: true,
    }),
    "utf8",
  )
    .toString("base64url")
    .replace(/=+$/, "");
  const u = new URL(url);
  return {
    name: "pc_session",
    value: payload,
    domain: u.hostname,
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
  };
}

async function assertNoHOverflow(page) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
    };
  });
  assert.ok(
    overflow.scrollWidth <= overflow.clientWidth + 1,
    `horizontal overflow: scroll=${overflow.scrollWidth} client=${overflow.clientWidth}`,
  );
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  await context.addCookies([demoCookie(BASE)]);
  const page = await context.newPage();

  await page.setViewportSize({ width: 1440, height: 900 });
  // Seed origin so we can clear storage once (not on every reload).
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.evaluate(() => {
    try {
      localStorage.removeItem("pc_app_nav_expanded");
    } catch {
      /* ignore */
    }
  });

  await page.goto(`${BASE}/app/home`, { waitUntil: "domcontentloaded", timeout: 60_000 });

  const rail = page.getByTestId("app-side-nav");
  await rail.waitFor({ state: "visible", timeout: 30_000 });
  assert.equal(await rail.getAttribute("data-expanded"), "false");

  const labels = ["Home", "Map", "Route", "Jobs", "Pipeline", "Alerts", "Settings"];
  for (const label of labels) {
    const btn = page.getByTestId(`app-nav-${label.toLowerCase()}`);
    await btn.hover();
    const tip = page.locator(`[role="tooltip"]`, { hasText: label });
    await tip.waitFor({ state: "visible", timeout: 5_000 });
    assert.equal((await tip.innerText()).trim(), label);
  }

  await page.getByTestId("app-side-nav-toggle").click();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="app-side-nav"]')?.getAttribute(
        "data-expanded",
      ) === "true",
  );

  await page.reload({ waitUntil: "networkidle" });
  await rail.waitFor({ state: "visible" });
  // After hydrate, expanded should restore from localStorage
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="app-side-nav"]')?.getAttribute(
        "data-expanded",
      ) === "true",
  );

  await assertNoHOverflow(page);

  await page.setViewportSize({ width: 768, height: 900 });
  await page.waitForTimeout(200);
  // At md breakpoint the floating rail is still shown (md:block)
  await assertNoHOverflow(page);

  // Collapse again for cleanliness
  await page.getByTestId("app-side-nav-toggle").click();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="app-side-nav"]')?.getAttribute(
        "data-expanded",
      ) === "false",
  );

  console.log("iq-side-nav ok");
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
