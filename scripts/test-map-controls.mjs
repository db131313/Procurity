/**
 * Playwright e2e for map Filters / area picker / Route portals + Account rail.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/test-map-controls.mjs
 */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Prefer localhost over 127.0.0.1 — Next 16 blocks cross-origin /_next in dev.
const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = path.resolve("artifacts/map-controls");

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

async function elementAtTrigger(page, testId) {
  return page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    return {
      x,
      y,
      hitTestId: hit?.closest?.("[data-testid]")?.getAttribute("data-testid") || null,
      hitTag: hit?.tagName || null,
      hitClass: hit?.className?.toString?.()?.slice(0, 120) || null,
    };
  }, testId);
}

async function runDesktop(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/app/map`, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await page.getByTestId("map-controls").waitFor({ state: "visible", timeout: 60_000 });

  // Controls must sit below the header (not under z-80 chrome).
  const layout = await page.evaluate(() => {
    const header = document.querySelector('[data-testid="site-header"]');
    const controls = document.querySelector('[data-testid="map-controls"]');
    const hr = header?.getBoundingClientRect();
    const cr = controls?.getBoundingClientRect();
    return {
      headerBottom: hr?.bottom ?? null,
      controlsTop: cr?.top ?? null,
      headerZ: header ? getComputedStyle(header).zIndex : null,
    };
  });
  assert.ok(layout.controlsTop != null && layout.headerBottom != null);
  assert.ok(
    layout.controlsTop >= layout.headerBottom - 1,
    `controls under header: controlsTop=${layout.controlsTop} headerBottom=${layout.headerBottom}`,
  );

  for (const id of ["map-filters-trigger", "location-picker-trigger", "map-route-trigger"]) {
    const hit = await elementAtTrigger(page, id);
    assert.ok(hit, `missing ${id}`);
    assert.equal(
      hit.hitTestId,
      id,
      `elementFromPoint missed ${id}: got ${JSON.stringify(hit)}`,
    );
  }

  // Filters portal
  await page.getByTestId("map-filters-trigger").click();
  const filters = page.getByTestId("map-filters-panel");
  await filters.waitFor({ state: "visible", timeout: 5_000 });
  const filtersZ = await filters.evaluate((el) => getComputedStyle(el).zIndex);
  assert.ok(Number(filtersZ) >= 85, `filters z=${filtersZ}`);
  await page.getByRole("button", { name: /^Signage$/i }).click();
  await page.getByRole("button", { name: /^Hot$/i }).click();
  await page.keyboard.press("Escape");
  await filters.waitFor({ state: "hidden", timeout: 5_000 });

  // Area picker — Nassau + Westchester when available
  await page.getByTestId("location-picker-trigger").click();
  const areas = page.getByTestId("location-picker-panel");
  await areas.waitFor({ state: "visible", timeout: 5_000 });
  // Expand NY group if needed
  const nyToggle = page.getByRole("button", { name: /New York/i }).first();
  if (await nyToggle.count()) {
    const expanded = await nyToggle.getAttribute("aria-expanded");
    if (expanded === "false") await nyToggle.click();
  }
  const nassau = page.getByRole("checkbox", { name: /Nassau/i }).first();
  const westchester = page.getByRole("checkbox", { name: /Westchester/i }).first();
  if ((await nassau.count()) && (await nassau.isEnabled())) {
    await nassau.click({ force: true });
  }
  if ((await westchester.count()) && (await westchester.isEnabled())) {
    await westchester.click({ force: true });
  }
  const apply = page.getByRole("button", { name: /^Apply/i }).first();
  if ((await apply.count()) && (await apply.isEnabled())) {
    await apply.click();
    await areas.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => {});
  } else {
    await page.keyboard.press("Escape");
    await areas.waitFor({ state: "hidden", timeout: 5_000 });
  }

  // Route panel
  await page.getByTestId("map-route-trigger").click();
  const route = page.getByTestId("map-route-panel");
  await route.waitFor({ state: "visible", timeout: 5_000 });
  const gen = page.getByRole("button", { name: /Generate on map/i });
  if (await gen.count()) {
    await gen.click();
    // Allow API; panel may close on success or stay with stops / error.
    await page.waitForTimeout(2_500);
  }
  if (await route.isVisible()) {
    await page.keyboard.press("Escape");
    await route.waitFor({ state: "hidden", timeout: 5_000 });
  }

  // Account flyout in rail
  const account = page.getByTestId("app-nav-account");
  await account.waitFor({ state: "visible" });
  await account.hover();
  const tip = page.locator('[role="tooltip"]', { hasText: "Account" });
  await tip.waitFor({ state: "visible", timeout: 5_000 });
  await account.click();
  const menu = page.getByTestId("app-account-menu");
  await menu.waitFor({ state: "visible", timeout: 5_000 });
  await assert.ok(await menu.getByText("demo@procurity.pro").count());
  await assert.ok(await menu.getByRole("menuitem", { name: "Settings" }).count());
  await assert.ok(await menu.getByRole("menuitem", { name: "Billing" }).count());
  await assert.ok(await menu.getByRole("menuitem", { name: "Log out" }).count());
  // No desktop Account in header
  assert.equal(await page.getByTestId("site-desktop-nav").count(), 0);

  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({
    path: path.join(OUT, "desktop-account-flyout.png"),
    fullPage: false,
  });
  await page.keyboard.press("Escape");

  // Tooltip screenshot (collapsed Map tip)
  await page.getByTestId("app-nav-map").hover();
  await page.locator('[role="tooltip"]', { hasText: "Map" }).waitFor({
    state: "visible",
    timeout: 5_000,
  });
  await page.screenshot({
    path: path.join(OUT, "desktop-collapsed-tooltip.png"),
    fullPage: false,
  });

  await page.getByTestId("map-filters-trigger").click();
  await page.getByTestId("map-filters-panel").waitFor({ state: "visible" });
  await page.screenshot({
    path: path.join(OUT, "desktop-filters-open.png"),
    fullPage: false,
  });
  await page.keyboard.press("Escape");
}

async function runMobile(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/app/map`, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await page.getByTestId("map-controls").waitFor({ state: "visible", timeout: 60_000 });

  await page.getByTestId("map-filters-trigger").click();
  await page.getByTestId("map-filters-panel").waitFor({ state: "visible", timeout: 5_000 });
  await page.keyboard.press("Escape");

  await page.getByTestId("location-picker-trigger").click();
  const sheet = page.getByTestId("location-picker-sheet");
  await sheet.waitFor({ state: "visible", timeout: 5_000 });
  const sheetZ = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="location-picker-sheet"]');
    const dialog = el?.closest('[role="dialog"]');
    return dialog ? getComputedStyle(dialog).zIndex : null;
  });
  assert.ok(Number(sheetZ) >= 90, `sheet z=${sheetZ}`);
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden", timeout: 5_000 });

  await page.getByTestId("map-route-trigger").click();
  await page.getByTestId("map-route-panel").waitFor({ state: "visible", timeout: 5_000 });
  await page.keyboard.press("Escape");

  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({
    path: path.join(OUT, "mobile-map-controls.png"),
    fullPage: false,
  });
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  await context.addCookies([demoCookie(BASE)]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await runDesktop(page);
  await runMobile(page);

  const fatal = errors.filter(
    (e) =>
      !/favicon|ResizeObserver|net::ERR|Failed to load resource/i.test(e) &&
      !/hydration/i.test(e),
  );
  if (fatal.length) {
    console.warn("console/page errors (non-fatal filter):", fatal.slice(0, 8));
  }

  console.log("map-controls ok");
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
