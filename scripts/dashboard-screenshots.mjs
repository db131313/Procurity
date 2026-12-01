import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

const cookie = Buffer.from(
  JSON.stringify({
    uid: "demo-uid",
    email: "demo@procurity.pro",
    name: "Demo Rep",
    demo: true,
  }),
  "utf8",
).toString("base64url");

async function shot(page, name, width, height) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(800);
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: true });
  console.log("wrote", file);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
await context.addCookies([
  {
    name: "pc_session",
    value: cookie,
    domain: "127.0.0.1",
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
  },
]);
const page = await context.newPage();

async function open(url, needle) {
  const res = await page.goto(url, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  console.log(url, res?.status());
  await page.waitForTimeout(1500);
  const body = await page.locator("body").innerText();
  if (!body.includes(needle)) {
    console.log("PAGE TEXT:\n", body.slice(0, 800));
    throw new Error(`Missing needle: ${needle}`);
  }
}

await open("http://127.0.0.1:3000/app/home", "Today's opportunities");
await shot(page, "dashboard-1440-data.png", 1440, 1100);
await shot(page, "dashboard-390-data.png", 390, 900);

await open(
  "http://127.0.0.1:3000/app/home?shot=empty-pipeline",
  "Add a project to start your pipeline",
);
await shot(page, "dashboard-1440-empty-pipeline.png", 1440, 1100);
await shot(page, "dashboard-390-empty-pipeline.png", 390, 900);

await open(
  "http://127.0.0.1:3000/app/home?shot=empty-areas",
  "No projects in your areas yet",
);
await shot(page, "dashboard-1440-empty-areas.png", 1440, 900);
await shot(page, "dashboard-390-empty-areas.png", 390, 800);

await browser.close();
console.log("done");
