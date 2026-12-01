import { chromium } from "playwright";
import fs from "fs";

fs.mkdirSync("/opt/cursor/artifacts", { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto("http://127.0.0.1:3000/", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});

// Capture mid-intro (blobs grow for ~4.6s, out at 7s)
await page.waitForSelector('[data-testid="home-intro"]', { timeout: 15000 });
await page.waitForTimeout(1200);
await page.screenshot({
  path: "/opt/cursor/artifacts/intro-blob-desktop-1s.png",
  fullPage: false,
});

const introHtml = await page.locator('[data-testid="home-intro"]').innerHTML();
const hasFourI = (introHtml.match(/<i/g) || []).length >= 4;
const styles = await page.evaluate(() => {
  const el = document.querySelector('[data-testid="home-intro"]');
  const bl = el?.querySelector("div");
  const cs = el ? getComputedStyle(el) : null;
  return {
    bg: cs?.backgroundColor,
    position: cs?.position,
    iCount: el?.querySelectorAll("i").length ?? 0,
    blExists: Boolean(bl),
  };
});
console.log({ hasFourI, styles });

await page.setViewportSize({ width: 390, height: 844 });
await page.goto("http://127.0.0.1:3000/", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForSelector('[data-testid="home-intro"]', { timeout: 15000 });
await page.waitForTimeout(1200);
await page.screenshot({
  path: "/opt/cursor/artifacts/intro-blob-mobile-1s.png",
  fullPage: false,
});

await browser.close();
console.log("done");
