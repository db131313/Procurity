/**
 * Sign photos loaded in carousel + 6px radius.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-sign-photos.mjs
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

const SLUGS = [
  "channel-letters",
  "halo-lit",
  "monument",
  "pylon",
  "blade",
  "cabinet",
  "dimensional",
  "window-graphics",
  "wayfinding",
];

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
      await page.waitForSelector('[data-testid="signs-scroller"]');
      await page.locator("#signs").scrollIntoViewIfNeeded();

      // Next/Image wraps paths as /_next/image?url=%2Fcommercial%2Fsigns%2F...
      await page.waitForSelector(
        '[data-testid="signs-scroller"] img[src*="commercial"]',
        { timeout: 15000 },
      );
      await page.waitForTimeout(600);

      const info = await page.evaluate((slugs) => {
        const scroller = document.querySelector(
          '[data-testid="signs-scroller"]',
        );
        const cards = [
          ...scroller.querySelectorAll("[data-sign-card]"),
        ];
        const media = cards[0]?.querySelector("[class*='media']");
        const btn = cards[0]?.querySelector("a");
        const mediaRadius = media
          ? getComputedStyle(media).borderRadius
          : "";
        const btnRadius = btn ? getComputedStyle(btn).borderRadius : "";
        const imgs = [...scroller.querySelectorAll("img")];
        const found = new Set();
        for (const img of imgs) {
          const raw = decodeURIComponent(img.currentSrc || img.src || "");
          const m = raw.match(/\/commercial\/signs\/([^/.]+)/);
          if (m) found.add(m[1]);
        }
        const naturalOk = imgs
          .filter((img) => {
            const raw = decodeURIComponent(img.currentSrc || img.src || "");
            return (
              /\/commercial\/signs\//.test(raw) &&
              !img.closest("[aria-hidden='true']")
            );
          })
          .slice(0, 9)
          .map((img) => ({
            src: img.currentSrc || img.src,
            w: img.naturalWidth,
            h: img.naturalHeight,
            complete: img.complete,
          }));
        return {
          mediaRadius,
          btnRadius,
          found: [...found],
          missing: slugs.filter((s) => !found.has(s)),
          naturalOk,
        };
      }, SLUGS);

      if (info.missing.length === 0) ok(`all photos ${vp.tag}`, info.found.join(","));
      else fail(`all photos ${vp.tag}`, `missing ${info.missing.join(",")}`);

      const loaded = info.naturalOk.filter((i) => i.complete && i.w > 0);
      if (loaded.length >= 3) ok(`images decoded ${vp.tag}`, `${loaded.length} loaded`);
      else fail(`images decoded ${vp.tag}`, JSON.stringify(info.naturalOk.slice(0, 3)));

      if (info.mediaRadius.startsWith("6px") && info.btnRadius.startsWith("6px")) {
        ok(`6px radius ${vp.tag}`, `media=${info.mediaRadius} btn=${info.btnRadius}`);
      } else {
        fail(`6px radius ${vp.tag}`, JSON.stringify(info));
      }

      await page.screenshot({
        path: path.join(OUT, `sign-photos-carousel-${vp.tag}.png`),
      });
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
