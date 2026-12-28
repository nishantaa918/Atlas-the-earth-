// Browser smoke test (Playwright + headless Chromium). Run against a running server:
//   BASE_URL=http://localhost:3200 node tests/e2e/smoke.mjs
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3200";
const results = [];
const check = async (name, fn) => {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log("PASS", name);
  } catch (e) {
    results.push({ name, ok: false, err: String(e).split("\n")[0] });
    console.log("FAIL", name, "-", String(e).split("\n")[0]);
  }
};

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

await check("Explore loads and the 3D globe canvas initialises", async () => {
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[aria-label^='Interactive 3D globe'] canvas", { timeout: 40000 });
});
await check("Primary navigation lists five destinations", async () => {
  const n = await page.locator("nav[aria-label='Primary'] a[href]").count();
  if (n < 5) throw new Error(`found ${n}`);
});
await check("Geographic search suggests Guwahati with region/country label", async () => {
  await page.fill("input[role='combobox']", "Guwahati");
  await page.waitForSelector("[role='option']:has-text('Guwahati')", { timeout: 20000 });
  const txt = await page.locator("[role='option']").first().innerText();
  if (!/Assam/.test(txt)) throw new Error(`label missing region: ${txt}`);
});
await check("Selecting a result opens a city profile with coordinates, local time and weather", async () => {
  await page.locator("[role='option']:has-text('Guwahati')").first().click();
  await page.waitForSelector("aside[aria-label='Location profile'] h2:has-text('Guwahati')", { timeout: 20000 });
  await page.waitForSelector("text=Weather now & forecast");
  await page.waitForSelector("text=/Temperature/", { timeout: 30000 });
});
await check("City profile shows sourced introduction and population with reference year", async () => {
  await page.waitForSelector("text=/Wikipedia/", { timeout: 30000 });
  await page.waitForSelector("text=/reference year/", { timeout: 30000 });
});
await check("Country profile opens via search (India) with World Bank figures", async () => {
  await page.fill("input[role='combobox']", "India");
  await page.waitForSelector("[role='option']:has-text('Country')", { timeout: 20000 });
  await page.locator("[role='option']:has-text('Country')").first().click();
  await page.waitForSelector("aside[aria-label='Location profile'] >> text=World Bank", { timeout: 40000 });
});
await check("Compare dialog opens", async () => {
  await page.getByRole("button", { name: /Compare/ }).first().click();
  await page.waitForSelector("[role='dialog'][aria-label='Compare locations']");
  await page.keyboard.press("Escape");
});
await check("Save to My Atlas persists across reload", async () => {
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.fill("input[role='combobox']", "Mount Everest");
  await page.locator("[role='option']:has-text('Everest')").first().click();
  await page.waitForSelector("aside[aria-label='Location profile'] h2");
  await page.getByRole("button", { name: /Save/ }).first().click();
  await page.waitForTimeout(800);
  await page.goto(`${BASE}/my-atlas`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("text=Mount Everest", { timeout: 10000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("text=Mount Everest", { timeout: 10000 });
});
await check("Earth page renders the satellite map and layer controls", async () => {
  await page.goto(`${BASE}/earth`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".leaflet-container", { timeout: 30000 });
  await page.waitForSelector("text=Imagery layer", { timeout: 30000 });
  await page.waitForSelector(".leaflet-tile-loaded", { timeout: 40000 });
});
await check("Earth climate section renders charts from NASA/NOAA data", async () => {
  await page.getByRole("tab", { name: "Climate" }).click();
  await page.waitForSelector("text=Global surface temperature anomaly", { timeout: 30000 });
  await page.waitForSelector(".recharts-surface", { timeout: 30000 });
});
await check("Space page shows the Solar System canvas and planet profile", async () => {
  await page.goto(`${BASE}/space`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("canvas[aria-label^='Diagram of the Solar System']");
  await page.getByRole("button", { name: "Mars", exact: true }).click();
  await page.waitForSelector("h2:has-text('Mars')");
  await page.waitForSelector("text=Physical characteristics");
});
await check("Discover lists sourced items with original links", async () => {
  await page.goto(`${BASE}/discover`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("article a[href^='http']", { timeout: 40000 });
});
await check("No uncaught page errors", async () => {
  if (errors.length) throw new Error(errors.slice(0, 2).join(" | "));
});
await page.setViewportSize({ width: 390, height: 800 });
await check("Mobile layout: bottom navigation visible", async () => {
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  const box = await page.locator("nav[aria-label='Primary']").boundingBox();
  if (!box || box.y < 600) throw new Error("nav not at bottom");
});
await page.screenshot({ path: "/tmp/atlas-mobile.png" });
await browser.close();

const pass = results.filter((r) => r.ok).length;
console.log(`\nE2E: ${results.length} run, ${pass} passed, ${results.length - pass} failed`);
process.exit(pass === results.length ? 0 : 1);
