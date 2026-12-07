import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: OUT, size: { width: 1440, height: 900 } },
});
const page = await context.newPage();
await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForSelector('[data-testid="car-header"]');
await page.waitForFunction(
  () =>
    document.querySelector("[data-testid=home-shell]")?.className.includes("ready") ||
    !document.querySelector("[data-testid=home-intro]"),
  null,
  { timeout: 4000 },
);
await page.waitForTimeout(400);
// Full carousel loop via keyboard (clock-driven; give each slide time)
const car = page.locator('[data-testid="feature-carousel"]');
await car.focus();
for (let i = 0; i < 5; i++) {
  if (i > 0) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(2800);
}
await page.locator('[data-testid="home-swarm-section"]').scrollIntoViewIfNeeded();
await page.waitForTimeout(800);
await page.mouse.wheel(0, 400);
await page.waitForTimeout(500);
await context.close();
await browser.close();

const files = fs.readdirSync(OUT).filter((f) => f.endsWith(".webm"));
files.sort((a, b) => fs.statSync(path.join(OUT, b)).mtimeMs - fs.statSync(path.join(OUT, a)).mtimeMs);
const src = path.join(OUT, files[0]);
const destWebm = path.join(OUT, "home-carousel-hero-demo.webm");
const destMp4 = path.join(OUT, "home-carousel-hero-demo.mp4");
fs.copyFileSync(src, destWebm);
try {
  execSync(`ffmpeg -y -i "${destWebm}" -c:v libx264 -pix_fmt yuv420p "${destMp4}"`, {
    stdio: "inherit",
  });
} catch {
  console.warn("mp4 encode skipped");
}
console.log("wrote", destWebm, fs.existsSync(destMp4) ? destMp4 : "");
