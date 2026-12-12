/**
 * Playwright: logo-row controls, one-at-a-time panels, Areas redesign, view memory.
 *
 *   BASE_URL=http://localhost:3000 node scripts/test-map-dropdowns-memory.mjs
 */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = path.resolve("artifacts/map-dropdowns-memory");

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

async function assertPanelInViewport(page, testId) {
  const box = await page.getByTestId(testId).boundingBox();
  assert.ok(box, `missing ${testId}`);
  const vp = page.viewportSize();
  assert.ok(vp);
  assert.ok(box.x >= -1, `${testId} x=${box.x}`);
  assert.ok(box.y >= -1, `${testId} y=${box.y}`);
  assert.ok(box.x + box.width <= vp.width + 1, `${testId} right overflow`);
  assert.ok(box.y + box.height <= vp.height + 1, `${testId} bottom overflow`);
}

async function assertLogoAligned(page) {
  const delta = await page.evaluate(() => {
    const logo = document.querySelector('[data-testid="site-header"] a');
    const pill = document.querySelector('[data-testid="map-filters-trigger"]');
    if (!logo || !pill) return null;
    const lr = logo.getBoundingClientRect();
    const pr = pill.getBoundingClientRect();
    return Math.abs(lr.top + lr.height / 2 - (pr.top + pr.height / 2));
  });
  assert.ok(delta != null, "logo/pill missing");
  assert.ok(delta <= 1, `logo/pill center delta ${delta}px`);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  await context.addCookies([demoCookie(BASE)]);
  const page = await context.newPage();

  // --- Desktop placement + one-at-a-time ---
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/app/map`, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await page.getByTestId("map-controls").waitFor({ state: "visible", timeout: 60_000 });
  await page.waitForTimeout(800);
  await assertLogoAligned(page);

  await page.getByTestId("location-picker-trigger").click();
  await page.getByTestId("location-picker-panel").waitFor({ state: "visible" });
  await assertPanelInViewport(page, "location-picker-panel");
  await page.screenshot({
    path: path.join(OUT, "desktop-areas-open.png"),
    fullPage: false,
  });

  await page.getByTestId("map-filters-trigger").click();
  await page.getByTestId("map-filters-panel").waitFor({ state: "visible" });
  assert.equal(await page.getByTestId("location-picker-panel").count(), 0);
  await assertPanelInViewport(page, "map-filters-panel");

  await page.getByTestId("map-route-trigger").click();
  await page.getByTestId("map-route-panel").waitFor({ state: "visible" });
  assert.equal(await page.getByTestId("map-filters-panel").count(), 0);
  await assertPanelInViewport(page, "map-route-panel");
  await page.screenshot({
    path: path.join(OUT, "desktop-one-at-a-time-route.png"),
    fullPage: false,
  });
  await page.keyboard.press("Escape");

  // Logo + controls row shot
  await page.screenshot({
    path: path.join(OUT, "desktop-logo-controls-row.png"),
    fullPage: false,
    clip: { x: 0, y: 0, width: 1440, height: 120 },
  });

  // Also check 1024
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.waitForTimeout(300);
  await assertLogoAligned(page);

  // --- Areas apply + view memory ---
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByTestId("location-picker-trigger").click();
  const panel = page.getByTestId("location-picker-panel");
  await panel.waitFor({ state: "visible" });
  await panel.getByRole("button", { name: /Clear all/i }).click();
  // Select a few live options explicitly
  for (const name of ["NYC", "Bergen", "Hudson", "Essex NJ"]) {
    const opt = panel.getByRole("option", { name: new RegExp(name, "i") });
    if (await opt.count()) await opt.first().click();
  }
  const applyBtn = panel.getByRole("button", { name: /^Apply \(/i });
  await page.waitForFunction(
    () => {
      const btn = document.querySelector(
        '[data-testid="location-picker-panel"] button',
      );
      // Find Apply among buttons
      const buttons = [
        ...document.querySelectorAll(
          '[data-testid="location-picker-panel"] button',
        ),
      ];
      const apply = buttons.find((b) => /^Apply \(/.test(b.textContent || ""));
      return apply && !apply.disabled;
    },
    null,
    { timeout: 5_000 },
  );
  await applyBtn.click();
  await panel.waitFor({ state: "hidden", timeout: 10_000 });

  // Pan a bit then reload
  await page.mouse.move(700, 450);
  await page.mouse.down();
  await page.mouse.move(650, 420);
  await page.mouse.up();
  await page.waitForTimeout(700);

  const before = await page.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem("pc_map_view_v1") || "null");
    } catch {
      return null;
    }
  });
  assert.ok(before?.areas?.length, "expected saved areas in localStorage");

  await page.reload({ waitUntil: "domcontentloaded", timeout: 90_000 });
  await page.getByTestId("map-controls").waitFor({ state: "visible", timeout: 60_000 });
  await page.waitForTimeout(1000);

  const after = await page.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem("pc_map_view_v1") || "null");
    } catch {
      return null;
    }
  });
  assert.ok(after?.areas?.length);
  assert.deepEqual(after.areas.slice().sort(), before.areas.slice().sort());
  // Camera roughly restored
  assert.ok(Math.abs(after.center[0] - before.center[0]) < 0.05);
  assert.ok(Math.abs(after.zoom - before.zoom) < 0.5);

  const trigger = await page.getByTestId("location-picker-trigger").innerText();
  assert.ok(/(\+|areas|NYC|Bergen|Hudson)/i.test(trigger), trigger);

  await page.screenshot({
    path: path.join(OUT, "desktop-after-reload.png"),
    fullPage: false,
  });

  // --- Mobile ---
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/app/map`, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await page.getByTestId("map-controls").waitFor({ state: "visible", timeout: 60_000 });
  const mobileTop = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="map-controls"]');
    const header = document.querySelector('[data-testid="site-header"]');
    return {
      controlsTop: el?.getBoundingClientRect().top ?? null,
      headerBottom: header?.getBoundingClientRect().bottom ?? null,
    };
  });
  assert.ok(mobileTop.controlsTop >= (mobileTop.headerBottom ?? 0) - 1);

  await page.getByTestId("location-picker-trigger").click();
  await page.getByTestId("location-picker-sheet").waitFor({ state: "visible" });
  await page.screenshot({
    path: path.join(OUT, "mobile-areas-sheet.png"),
    fullPage: false,
  });
  await page.keyboard.press("Escape");

  await page.getByTestId("map-filters-trigger").click();
  await page.getByTestId("map-filters-panel").waitFor({ state: "visible" });
  await assertPanelInViewport(page, "map-filters-panel");
  await page.keyboard.press("Escape");

  console.log("map-dropdowns-memory ok");
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
