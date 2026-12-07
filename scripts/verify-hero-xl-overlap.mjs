/**
 * Hero XL + overlapping signs + dark-button contrast audit.
 *
 *   BASE_URL=http://127.0.0.1:3000 node scripts/verify-hero-xl-overlap.mjs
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

function parseRgb(c) {
  if (!c || c === "transparent" || c === "rgba(0, 0, 0, 0)") return null;
  const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) return null;
  const a = m[4] == null ? 1 : Number(m[4]);
  if (a < 0.4) return null;
  return { r: +m[1], g: +m[2], b: +m[3], a };
}

function luminance({ r, g, b }) {
  const lin = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

async function contrastAudit(page, label) {
  const bad = await page.evaluate(() => {
    function parseRgb(c) {
      if (!c || c === "transparent" || c === "rgba(0, 0, 0, 0)") return null;
      const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) return null;
      const a = m[4] == null ? 1 : Number(m[4]);
      if (a < 0.45) return null;
      return { r: +m[1], g: +m[2], b: +m[3] };
    }
    function lum({ r, g, b }) {
      const lin = [r, g, b].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    }
    function solidBg(el) {
      const own = getComputedStyle(el);
      // Gradient / image fills: treat as non-solid (skip) rather than
      // walking up to a dark page and false-flagging light-on-gradient CTAs.
      if (own.backgroundImage && own.backgroundImage !== "none") return null;
      let cur = el;
      for (let i = 0; i < 6 && cur; i++) {
        const st = getComputedStyle(cur);
        if (i > 0 && st.backgroundImage && st.backgroundImage !== "none") {
          return null;
        }
        const bg = parseRgb(st.backgroundColor);
        if (bg) return bg;
        cur = cur.parentElement;
      }
      return null;
    }
    const sels =
      'button, a[role="button"], [role="button"], a.btn, a.b, .pc-press, .bw-btn-primary, .mkt-btn-primary, .btn';
    const hits = [];
    for (const el of document.querySelectorAll(sels)) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const bg = solidBg(el);
      const fg = parseRgb(style.color);
      if (!bg || !fg) continue;
      const bgL = lum(bg);
      const fgL = lum(fg);
      if (bgL < 0.2 && fgL < 0.7) {
        const ratio =
          (Math.max(bgL, fgL) + 0.05) / (Math.min(bgL, fgL) + 0.05);
        if (ratio < 4.5) {
          hits.push({
            tag: el.tagName,
            text: (el.textContent || "").trim().slice(0, 40),
            bgL: Number(bgL.toFixed(3)),
            fgL: Number(fgL.toFixed(3)),
            ratio: Number(ratio.toFixed(2)),
          });
        }
      }
    }
    return hits;
  });
  if (bad.length === 0) ok(`contrast ${label}`);
  else fail(`contrast ${label}`, JSON.stringify(bad.slice(0, 8)));
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  let exit = 0;
  try {
    for (const vp of [
      { width: 1440, height: 900, tag: "1440" },
      { width: 768, height: 1024, tag: "768" },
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
      await page.waitForSelector('[data-testid="commercial-page"]');
      await page.waitForSelector('[data-testid="signs-scroller"]');

      const layout = await page.evaluate(() => {
        const main = document.querySelector("main");
        const hero = main?.querySelector("section");
        const h1 = hero?.querySelector("h1");
        const cta = hero?.querySelector('a[href="/get-quote"]');
        const signs = document.getElementById("signs");
        const card = signs?.querySelector("[data-sign-card]");
        const h1Style = h1 ? getComputedStyle(h1) : null;
        const heroRect = hero?.getBoundingClientRect();
        const h1Rect = h1?.getBoundingClientRect();
        const ctaRect = cta?.getBoundingClientRect();
        const cardRect = card?.getBoundingClientRect();
        const signsBg = signs ? getComputedStyle(signs).backgroundColor : "";
        return {
          textAlign: h1Style?.textAlign,
          fontWeight: h1Style?.fontWeight,
          fontSize: h1Style ? Number.parseFloat(h1Style.fontSize) : 0,
          maxWidthCh: h1Style?.maxWidth,
          heroJustify: hero ? getComputedStyle(hero).justifyContent : "",
          h1Top: h1Rect?.top ?? -1,
          heroMid: heroRect ? heroRect.top + heroRect.height / 2 : -1,
          ctaBottom: ctaRect?.bottom ?? -1,
          cardTop: cardRect?.top ?? -1,
          cardVisible: cardRect
            ? Math.min(window.innerHeight, cardRect.bottom) -
              Math.max(0, cardRect.top)
            : 0,
          gapCtaCard:
            ctaRect && cardRect ? cardRect.top - ctaRect.bottom : -999,
          signsBg,
          vh: window.innerHeight,
        };
      });

      if (layout.textAlign === "left" && layout.fontSize >= 40) {
        ok(`xl left headline ${vp.tag}`, `size=${layout.fontSize}`);
      } else {
        fail(`xl left headline ${vp.tag}`, JSON.stringify(layout));
      }

      // Vertically centered: h1 near hero mid (allow slack for multi-line block)
      const midDelta = Math.abs(
        layout.h1Top + 60 - layout.heroMid,
      );
      if (layout.heroJustify === "center" && midDelta < layout.vh * 0.28) {
        ok(`hero centered ${vp.tag}`, `delta=${midDelta.toFixed(0)}`);
      } else {
        fail(`hero centered ${vp.tag}`, JSON.stringify(layout));
      }

      if (
        layout.cardVisible >= 120 &&
        layout.gapCtaCard >= 24 &&
        /transparent|rgba\(0,\s*0,\s*0,\s*0\)/.test(layout.signsBg)
      ) {
        ok(
          `overlap ${vp.tag}`,
          `vis=${layout.cardVisible.toFixed(0)} gap=${layout.gapCtaCard.toFixed(0)}`,
        );
      } else {
        fail(`overlap ${vp.tag}`, JSON.stringify(layout));
      }

      await page.screenshot({
        path: path.join(OUT, `hero-xl-overlap-${vp.tag}.png`),
      });
      await page.close();
    }

    // Contrast audit across key routes
    const routes = [
      "/",
      "/iq",
      "/get-quote",
      "/customize/channel-letters",
      "/login",
      "/signup",
      "/pricing",
    ];
    for (const route of routes) {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 800 },
      });
      await page.goto(BASE + route, {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      await page.waitForTimeout(400);
      await contrastAudit(page, route);
      await page.close();
    }

    // /app/map may redirect to login without a session — still audit whatever loads
    {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 800 },
      });
      await page.goto(BASE + "/app/map", {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      await page.waitForTimeout(500);
      await contrastAudit(page, "/app/map");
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
