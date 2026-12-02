// Renders assets/og.png and assets/apple-touch-icon.png with a local Chrome.
// Usage: node tools/render.mjs   (run `npm i playwright-core` in tools/ first)
import { chromium } from "playwright-core";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto("file://" + path.join(root, "tools/og.html"));
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(root, "assets/og.png") });

await page.setViewportSize({ width: 180, height: 180 });
await page.setContent(`<body style="margin:0;background:#0c0c0d;display:grid;place-items:center;height:180px">
  <svg width="100" height="100" viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="none" stroke="#fafaf9" stroke-width="5"/></svg></body>`);
await page.screenshot({ path: path.join(root, "assets/apple-touch-icon.png") });
await browser.close();
