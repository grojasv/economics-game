// The README's screenshots: node scripts/shots.mjs  →  docs/phones.png (the hub, a question with the market's vote, the
// explanation after a right answer), three phones side by side, in English, light, without a seasonal costume.
// Needs `npm install` once and Google Chrome (playwright-core). Look at the image after.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, ROOT } from './serve.mjs';

const { chromium } = await import('playwright-core');
const server = await serve();
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, locale: 'en-GB', colorScheme: 'light', hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem('eco.lang', '"en"'); localStorage.setItem('eco.muted', 'true'); localStorage.setItem('eco.newsSeen', '99');
  // Desktop Chrome has no safe areas: stand in for an iPhone's, so the frame's camera cutout hides nothing.
  addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', `<style>
    .top { padding-top: 61px !important; } .bar { padding-top: 57px !important; } .screen { padding-bottom: 44px !important; }
    footer { padding-bottom: 56px !important; } .reveal { padding-bottom: 50px !important; }</style>`));
});
const shots = [];
const shot = async () => { await page.waitForTimeout(400); shots.push(await page.screenshot()); };

await page.goto(`${server.url}?season=none`);
await page.locator('#grid .card').first().waitFor();
await shot();
await page.goto(`${server.url}games/quiz/?season=none`);
await page.locator('#timer-opt').uncheck();
await page.locator('#play-btn').click();
let reveal;
for (let i = 0; i < 5; i++) { // five right answers, then the market's vote on step 6
  await page.locator('#answers [data-oi="0"]').click();
  await page.locator('#next-btn').waitFor({ state: 'visible' });
  await page.waitForTimeout(500);
  if (i === 4) reveal = await page.screenshot();
  await page.locator('#next-btn').click();
  await page.waitForTimeout(500);
}
await page.locator('#ll-market').click();
await page.waitForTimeout(4600);
await shot();
shots.push(reveal);

const img = (b) => `data:image/png;base64,${b.toString('base64')}`;
const frame = await (await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1200, height: 800 } })).newPage();
await frame.setContent(`<!doctype html><style>
  html, body { margin: 0; background: transparent }
  #s { display: inline-flex; align-items: flex-end; gap: 36px; padding: 24px 24px 34px }
  .ph { background: #12141c; border-radius: 46px; padding: 11px; box-shadow: 0 0 0 2px #3a3f50 inset, 0 18px 28px rgba(0,0,0,.28); position: relative }
  .ph img { display: block; border-radius: 36px; width: 292px; height: 632px }
  .ph:after { content: ""; position: absolute; background: #12141c; border-radius: 20px; width: 84px; height: 22px; top: 20px; left: 50%; margin-left: -42px }
</style><div id="s">${shots.map((b) => `<div class="ph"><img src="${img(b)}"></div>`).join('')}</div>`);
await frame.waitForTimeout(300);
writeFileSync(join(ROOT, 'docs/phones.png'), await frame.locator('#s').screenshot({ omitBackground: true }));
await browser.close(); await server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('docs/phones.png');
