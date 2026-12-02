// Renders logo PNGs to assets/brand/. Run: node tools/logo.mjs (needs playwright-core, see README).
import { chromium } from "playwright-core";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ring = (color) => `<svg width="100%" height="100%" viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="none" stroke="${color}" stroke-width="5"/></svg>`;
const variants = {
  "oncer-mark-dark": { bg: "transparent", body: ring("#0a0a0a"), pad: 0.08 },
  "oncer-mark-light": { bg: "transparent", body: ring("#fafafa"), pad: 0.08 },
  "oncer-mark-square": { bg: "#0a0a0a", body: ring("#fafafa"), pad: 0.2, radius: 0.22 },
};
const browser = await chromium.launch({ channel: "chrome" });
for (const size of [200, 400]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  for (const [name, v] of Object.entries(variants)) {
    const pad = Math.round(size * v.pad);
    await page.setContent(`<html><body style="margin:0;background:transparent">
      <div style="width:${size}px;height:${size}px;box-sizing:border-box;padding:${pad}px;background:${v.bg};border-radius:${(v.radius || 0) * size}px">${v.body}</div></body></html>`);
    const suffix = size === 200 ? "" : "@2x";
    await page.screenshot({ path: path.join(root, `assets/brand/${name}${suffix}.png`), omitBackground: true });
  }
  await page.close();
}
await browser.close();
