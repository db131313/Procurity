/**
 * Record first-visit intro blob on desktop + mobile.
 *   BASE_URL=http://127.0.0.1:3000 node scripts/record-intro-blob-demo.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

async function record(label, viewport) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport,
    recordVideo: {
      dir: path.join(OUT, `intro-rec-${label}`),
      size: viewport,
    },
    reducedMotion: "no-preference",
    isMobile: viewport.width < 500,
    hasTouch: viewport.width < 500,
  });
  const page = await context.newPage();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.evaluate(() => {
    try {
      sessionStorage.removeItem("pc_home_intro_seen");
    } catch {
      /* ignore */
    }
  });
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector('[data-testid="home-intro"]', {
    state: "attached",
    timeout: 5000,
  });
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-testid="home-intro"]');
      return el && getComputedStyle(el).position === "fixed";
    },
    null,
    { timeout: 5000 },
  );
  await page.waitForFunction(
    () =>
      document
        .querySelector("[data-testid=home-shell]")
        ?.className.includes("ready") ||
      !document.querySelector('[data-testid="home-intro"]'),
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(800);
  const vid = page.video();
  await context.close();
  await browser.close();
  const src = await vid.path();
  const destWebm = path.join(OUT, `intro-blob-${label}-demo.webm`);
  fs.renameSync(src, destWebm);
  const destMp4 = path.join(OUT, `intro-blob-${label}-demo.mp4`);
  try {
    execSync(
      `ffmpeg -y -i "${destWebm}" -c:v libx264 -pix_fmt yuv420p -movflags +faststart "${destMp4}"`,
      { stdio: "inherit" },
    );
  } catch {
    console.log("ffmpeg failed; webm only");
  }
  console.log("wrote", destWebm, fs.existsSync(destMp4) ? destMp4 : "");
  try {
    fs.rmSync(path.join(OUT, `intro-rec-${label}`), { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}

await record("desktop", { width: 1440, height: 900 });
await record("mobile", { width: 390, height: 844 });
console.log("done");
