// The app on emulated phones (Google Chrome through playwright-core, touch only): node scripts/test-phone.mjs [words in a test's name]
//   node scripts/test-phone.mjs --live [url]   a smoke check of the published app (default: app.json url) on the same phones
// What a real phone adds is in docs/PHONE-CHECK.md: this is as close as Chrome gets without one. The phones:
//   iPhone       Safari iOS user agent, 390×844, touch, DPR 3
//   Android      Chrome Android user agent, 412×915 and the floor 360×640 (the skeleton's docs/CONVENTIONS.md § 10), touch
// Sideways they are 844×390, 915×412 and 640×360. Below the floor nothing is tested.
// Each test runs with touch only (taps, no mouse, no keyboard; the page reports hover: none and pointer: coarse):
// the main journeys on every screen, the install help each platform gets, safe areas (simulated notch and home bar insets,
// viewport-fit=cover), the installed app (display-mode: standalone, emulated in script: Chrome cannot emulate it for a
// page), the update flow and offline (a real service worker), landscape, and the phone's text size at 130 % on 360×640 and
// 160 % on 390×844 (the browser's default font size, as the setting does).
// Findings that are not failures (things to know, not bugs this release fixes) are printed as `finding`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, ROOT } from './serve.mjs';

let chromium;
try { ({ chromium } = await import('playwright-core')); } catch { console.error('playwright-core is missing: run `npm install` first'); process.exit(1); }

const ID = 'economics-game', STORE = 'eco';
const VERSION = readFileSync(join(ROOT, 'shared/app.js'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
const APP = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8'));
const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const PHONES = {
  iphone: { name: 'iPhone 390×844', userAgent: IOS_UA, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, ios: true, insets: { top: 47, bottom: 34, left: 0, right: 0 } },
  android: { name: 'Android 412×915', userAgent: ANDROID_UA, viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, ios: false, insets: { top: 24, bottom: 16, left: 0, right: 0 } },
  small: { name: 'Android 360×640', userAgent: ANDROID_UA, viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, ios: false, insets: { top: 24, bottom: 0, left: 0, right: 0 } },
};
const live = process.argv.includes('--live');
const browser = await chromium.launch({ channel: 'chrome' });
let passed = 0, failed = 0;
const findings = [];
const finding = (text) => { findings.push(text); console.log(`finding: ${text}`); };

async function phoneContext(phone, { dark = false, sw = false, landscape = false, standalone = false } = {}) {
  const viewport = landscape ? { width: phone.viewport.height, height: phone.viewport.width } : phone.viewport;
  const ctx = await browser.newContext({
    viewport, deviceScaleFactor: phone.deviceScaleFactor, isMobile: true, hasTouch: true, userAgent: phone.userAgent,
    colorScheme: dark ? 'dark' : 'light', locale: 'es-ES', reducedMotion: 'no-preference', serviceWorkers: sw ? 'allow' : 'block',
  });
  await ctx.addInitScript(({ store, ios, standalone }) => {
    if (!sessionStorage.getItem('test.init')) { sessionStorage.setItem('test.init', '1'); localStorage.setItem(`${store}.muted`, 'true'); }
    sessionStorage.setItem('economics-game.intro', '1'); // the intro has its own tests; here it would only delay every tap
    window.__shared = [];
    navigator.share = async (d) => { window.__shared.push(d.files ? await d.files[0].text() : d); };
    navigator.canShare = (d) => !!d;
    if (standalone) { // an installed app: Chrome cannot emulate display-mode for a page, so the query answers as a phone would
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q));
      if (ios) Object.defineProperty(navigator, 'standalone', { value: true });
    }
  }, { store: STORE, ios: phone.ios, standalone });
  return ctx;
}

async function test(name, phone, opts, fn) {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('--')).join(' ');
  if (only && !`${name} ${phone.name}`.includes(only)) return;
  const ctx = await phoneContext(phone, opts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const cdp = await ctx.newCDPSession(page);
  // The phone's text size: the browser's default font size, as the setting does (it reaches every size in rem and em).
  if (opts.fontScale) await cdp.send('Page.setFontSizes', { fontSizes: { standard: Math.round(16 * opts.fontScale), fixed: Math.round(13 * opts.fontScale) } });
  const insets = opts.landscape ? { top: 0, bottom: 21, left: phone.insets.top, right: phone.insets.top } : phone.insets;
  let simulated = { top: 0, bottom: 0, left: 0, right: 0 }; // an older Chrome cannot simulate them: the checks then run with no insets
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets }).then(() => { simulated = insets; }).catch(() => { if (!findings.some((f) => f.includes('safe-area'))) finding('this Chrome cannot simulate safe-area insets: the inset checks ran without them'); });
  try {
    await fn(page, ctx, simulated);
    assert.deepEqual(errors, [], 'page errors');
    passed++;
  } catch (e) {
    failed++;
    console.error(`✗ ${name} · ${phone.name}${opts.dark ? ' dark' : ''}${opts.landscape ? ' landscape' : ''}${opts.fontScale ? ` text ${opts.fontScale * 100} %` : ''}\n  ${e.message.split('\n').slice(0, 8).join('\n  ')}\n  ${(e.stack || '').split('\n').find((l) => l.includes('test-phone.mjs:')) || ''}`);
  }
  await ctx.close();
}

// Nothing wider than the screen and no text cut by its own box.
async function fits(page, selectors, where) {
  const bad = await page.evaluate((sels) => {
    const out = [], W = innerWidth;
    if (document.documentElement.scrollWidth > W + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide, screen ${W}px`);
    for (const sel of sels) {
      const all = document.querySelectorAll(sel);
      if (!all.length) out.push(`${sel} is missing`);
      for (const e of all) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const text = `${sel} «${e.textContent.trim().slice(0, 24)}»`;
        if (r.left < -1 || r.right > W + 1) out.push(`${text} leaves the screen (${Math.round(r.left)} to ${Math.round(r.right)})`);
        const cs = getComputedStyle(e);
        if (e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis') out.push(`${text} is cut (${e.scrollWidth}px in ${e.clientWidth}px)`);
      }
    }
    return out;
  }, selectors);
  assert.deepEqual(bad, [], where);
}
const below = (page, sels) => page.evaluate((s) => s.flatMap((x) => [...document.querySelectorAll(x)]).filter((e) => e.getBoundingClientRect().bottom > innerHeight + 1).length, sels);
const HUB = ['.top', '.lang-switch', '#news-btn', '#mascot', '.bubble', '#grid .card', 'footer .kit-ver', 'footer .kit-ver-name', 'footer .kit-link-btn'];

if (live) {
  // ---------- the published app ----------
  const url = process.argv.find((a) => /^https?:/.test(a)) || APP.url;
  for (const phone of [PHONES.iphone, PHONES.android]) {
    await test(`live smoke ${url}`, phone, { sw: true }, async (page) => {
      await page.goto(url);
      await page.locator('#grid .card').first().waitFor({ timeout: 15000 });
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
      const info = await page.evaluate(async () => ({ kit: window.Kit?.VERSION, eco: window.Eco?.VERSION, caches: (await caches.keys()).filter((k) => !k.endsWith('-speech')), modules: ['update', 'i18n', 'install', 'news', 'backup', 'season', 'secrets', 'intro'].filter((m) => window.Kit?.[m]) }));
      assert.equal(info.eco, VERSION, `the live app runs ${VERSION}`);
      assert.ok(info.kit, 'the kit is loaded');
      assert.deepEqual(info.caches, [`${ID}-${VERSION}`], 'the service worker controls the page with the new cache');
      assert.equal(info.modules.length, 8, `kit modules on the hub: ${info.modules.join(', ')}`);
      await page.locator('#grid .card').first().tap();
      await page.waitForFunction(() => !!window.QuizDebug, null, { timeout: 15000 }); // every script of the quiz page has run
      assert.ok(await page.evaluate(() => !!window.Kit?.season && !!window.Kit?.secrets), 'the kit on the quiz page');
      await page.waitForFunction((b) => Kit.season.current === Kit.season.pick(new Date(), { birthday: b }), APP.birthday, { timeout: 10000 }); // today's costume, once app.json is in
      console.log(`live ${phone.name}: v${info.eco}, kit ${info.kit}, cache ${info.caches[0]}, season ${await page.evaluate(() => window.Kit.season.current)}`);
    });
  }
} else {
  let bumped = false;
  const server = await serve({ rewrite: (file, body) => (bumped && file === '/sw.js' ? body.toString().replace(/const CACHE = '([^']+)'/, "const CACHE = '$1-next'") : body) });
  const U = server.url, QUIZ = `${U}games/quiz/`, MUSIC = `${U}music/`;

  for (const phone of Object.values(PHONES)) for (const dark of [false, true]) {
    await test('touch only: hub, What\'s new, Your data, the quiz from start to ranking, the music room', phone, { dark }, async (page, ctx, insets) => {
      assert.deepEqual(await page.evaluate(() => [matchMedia('(hover: none)').matches, matchMedia('(pointer: coarse)').matches]), [true, true], 'a phone: no hover, a coarse pointer');
      await page.goto(U);
      await page.locator('#grid .card').first().waitFor();
      await fits(page, HUB, 'hub');
      // Safe areas: the top bar clears the notch, the footer the home bar.
      const pad = await page.evaluate(() => ({ top: parseFloat(getComputedStyle(document.querySelector('.top')).paddingTop), foot: parseFloat(getComputedStyle(document.querySelector('footer')).paddingBottom) }));
      assert.ok(pad.top >= insets.top + 14, `the top bar clears the notch (${pad.top}px for an inset of ${insets.top}px)`);
      assert.ok(pad.foot >= insets.bottom + 22, `the footer clears the home bar (${pad.foot}px for ${insets.bottom}px)`);
      await page.locator('.lang-switch [data-lang=en]').tap();
      assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
      await page.locator('.lang-switch [data-lang=es]').tap();
      await page.locator('#news-btn').tap();
      await page.locator('.kit-news-sheet .kit-news li').first().waitFor();
      await fits(page, ['.kit-news-sheet', '.kit-news p', '.kit-sheet-x'], 'What\'s new');
      await page.locator('.kit-sheet-x').tap();
      await page.locator('footer .kit-link-btn').tap();
      await page.locator('.kit-bk-export').tap();
      await page.waitForFunction(() => window.__shared.length === 1);
      const shared = JSON.parse(await page.evaluate(() => window.__shared[0]));
      assert.equal(shared.app, ID, 'on a phone the copy goes to the share sheet, as a file');
      await page.locator('.kit-bk-last').filter({ hasText: /Última copia/ }).waitFor();
      await fits(page, ['.kit-backup', '.kit-bk-export', '.kit-bk-import'], 'Your data');
      await page.locator('.kit-sheet-x').tap();
      await page.locator('#mascot svg').tap();
      await page.locator('#grid .card').first().tap();
      // The quiz
      await page.locator('#play-btn').waitFor();
      await fits(page, ['.bar', '.start-hero', '#play-btn', '#rank-btn', '.switch'], 'quiz start');
      assert.equal(await below(page, ['#play-btn']), 0, 'Play is on screen');
      await page.locator('#play-btn').tap();
      await page.locator('.ans').first().waitFor();
      await fits(page, ['.stake', '.qcard', '.ans', '.lifelines', '#cash-btn'], 'question');
      assert.equal(await below(page, ['.ans', '#cash-btn']), 0, 'the answers and Cash out are on screen');
      await page.locator('.ans[data-oi="0"]').tap();
      await page.locator('#next-btn').waitFor({ state: 'visible' });
      await page.locator('#next-btn').tap();
      await page.locator('#cash-btn:not([disabled])').tap();
      await page.locator('#s-end:not([hidden]) #name-in').waitFor();
      await page.locator('#name-in').tap();
      await page.locator('#name-in').fill('Ana'); // the on-screen keyboard
      await page.locator('#name-form button[type=submit]').tap();
      await page.locator('.kit-share .kit-sh-img').waitFor(); // the share card, Share and Save
      await fits(page, ['.kit-share', '.kit-sh-img', '.kit-sh-share', '.kit-sh-save'], 'share card');
      await page.locator('.kit-sh-share').tap();
      await page.waitForFunction(() => window.__shared.length === 1); // (a new page since the backup: the list starts again)
      assert.match(await page.evaluate(() => window.__shared[0].slice(1, 4)), /PNG/, 'the card goes to the share sheet as a PNG');
      await page.locator('.kit-share').waitFor({ state: 'detached' }); // shared: the sheet closes by itself
      await fits(page, ['#end-prize', '#name-form', '.name-row button', '.end-actions .btn'], 'end');
      await page.locator('#end-rank-btn').tap();
      await page.locator('#rank-sheet[open] .rank li').first().waitFor();
      await page.locator('#rank-close').tap();
      // The music room
      await page.goto(MUSIC);
      await page.locator('#play').tap();
      await page.locator('#danger').tap();
      assert.equal(await page.locator('#danger').getAttribute('aria-pressed'), 'true');
      await page.locator('#play').tap();
      await fits(page, ['.top', '.panel', '#play', '.toggles .btn'], 'music room');
    });
  }

  await test('install help: the iPhone gets the Share steps, no button', PHONES.iphone, {}, async (page) => {
    await page.goto(U);
    await page.locator('#install.show').waitFor();
    assert.match(await page.locator('#install-text').innerText(), /Compartir/);
    assert.ok(await page.locator('#install-btn').isHidden(), 'Safari cannot prompt: no button');
    await fits(page, ['#install', '#install-text'], 'install help');
  });
  await test('install help: Android shows nothing until Chrome offers to install, then a button that prompts', PHONES.android, {}, async (page) => {
    await page.goto(U);
    await page.locator('#grid .card').first().waitFor();
    assert.ok(await page.locator('#install').isHidden(), 'no offer yet: no box');
    await page.evaluate(() => {
      const e = new Event('beforeinstallprompt', { cancelable: true });
      e.prompt = () => { window.__prompted = true; };
      e.userChoice = Promise.resolve({ outcome: 'accepted' });
      dispatchEvent(e);
    });
    await page.locator('#install.show #install-btn').tap();
    await page.waitForFunction(() => window.__prompted === true);
    await page.locator('#install').waitFor({ state: 'hidden' });
  });
  for (const phone of [PHONES.iphone, PHONES.android]) {
    await test('installed (display-mode: standalone): no install box, the app works', phone, { standalone: true }, async (page) => {
      await page.goto(U);
      await page.locator('#grid .card').first().waitFor();
      assert.ok(await page.evaluate(() => Kit.install.standalone()), 'the kit sees an installed app');
      assert.ok(await page.locator('#install').isHidden(), 'no install box in the installed app');
      await page.locator('#grid .card').first().tap();
      await page.locator('#play-btn').tap();
      await page.locator('.ans').first().waitFor();
    });
  }

  for (const phone of [PHONES.small, PHONES.iphone, PHONES.android]) {
    await test('landscape: nothing wider than the screen, nothing cut', phone, { landscape: true }, async (page, ctx, insets) => {
      await page.goto(U);
      await page.locator('#grid .card').first().waitFor();
      await fits(page, HUB, 'hub');
      const wrap = await page.evaluate(() => document.querySelector('.wrap').getBoundingClientRect().left);
      assert.ok(wrap >= insets.left + 16, `the hub's side margin (${Math.round(wrap)}px) clears the notch inset (${insets.left}px)`);
      await page.goto(QUIZ);
      await page.locator('#play-btn').waitFor();
      await fits(page, ['.bar', '.start-hero', '#play-btn'], 'quiz start');
      await page.locator('#play-btn').tap();
      await page.locator('.ans').first().waitFor();
      await fits(page, ['.stake', '.qcard', '.ans', '#cash-btn'], 'question');
      assert.equal(await below(page, ['.qtext', '.ans', '#cash-btn']), 0, 'the question, every answer and Cash out are on one screen');
      const q = await page.evaluate(() => document.querySelector('#s-play .qcard').getBoundingClientRect().left);
      assert.ok(q >= insets.left + 16, `the question clears the notch (${Math.round(q)}px for ${insets.left}px)`);
    });
  }

  for (const [phone, fontScale] of [[PHONES.small, 1.3], [PHONES.iphone, 1.6]]) {
    await test(`text ${fontScale * 100} %: nothing wider than the screen, no text cut`, phone, { fontScale }, async (page) => {
      await page.goto(U);
      await page.locator('#grid .card').first().waitFor();
      await fits(page, HUB, 'hub');
      await page.locator('footer .kit-link-btn').tap();
      await fits(page, ['.kit-backup', '.kit-bk-export', '.kit-bk-import'], 'Your data');
      await page.locator('.kit-sheet-x').tap();
      await page.goto(QUIZ);
      await page.locator('#play-btn').waitFor();
      await fits(page, ['.bar', '.start-hero', '#play-btn', '#rank-btn', '.switch'], 'quiz start');
      await page.locator('#play-btn').tap();
      await page.locator('.ans').first().waitFor();
      await fits(page, ['.stake', '.qcard', '.qtext', '.ans', '.lifelines', '#cash-btn'], 'question');
      const off = await below(page, ['.ans', '#cash-btn']);
      if (off) finding(`${phone.name} text ${Math.round(fontScale * 100)} %: ${off} of the answers and Cash out are below the fold (bigger text may scroll down)`);
      await page.goto(MUSIC);
      await fits(page, ['.top', '.panel', '#play', '.toggles .btn', '.layers li'], 'music room');
    });
  }

  for (const phone of [PHONES.iphone, PHONES.android]) {
    await test('update and offline: a release during a quiz run waits, reloads once after it; offline from the cache', phone, { sw: true }, async (page, ctx) => {
      bumped = false;
      await page.goto(QUIZ);
      await page.locator('#play-btn').waitFor();
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
      await page.locator('#play-btn').tap();
      await page.locator('.ans').first().waitFor();
      await page.evaluate(() => { window.__same = 1; });
      bumped = true;
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // back from the background
      await page.waitForFunction((v) => caches.keys().then((k) => k.includes(v)), `${ID}-${VERSION}-next`, { timeout: 8000, polling: 200 });
      await page.waitForTimeout(500);
      assert.equal(await page.evaluate(() => window.__same), 1, 'no reload in the middle of a run');
      const reloaded = page.waitForEvent('load', { timeout: 5000 });
      await page.locator('#quit-btn').tap();
      await page.locator('#quit-yes').tap();
      await reloaded;
      await page.locator('#play-btn').waitFor();
      assert.equal(await page.evaluate(() => window.__same), undefined, 'reloaded once the run was over');
      await ctx.setOffline(true);
      await page.goto(U);
      await page.locator('#grid .card').first().waitFor();
      assert.ok(await page.evaluate(() => !!window.Kit && !!document.querySelector('#mascot svg')), 'offline: the hub and the kit from the cache');
      await page.goto(QUIZ);
      assert.equal(await page.evaluate(() => window.QuizDebug.bankSize()), 150, 'offline: the quiz and its questions');
      await ctx.setOffline(false);
      bumped = false;
    });
  }
  await server.close();
}

await browser.close();
console.log(`test-phone: ${passed} passed${failed ? `, ${failed} FAILED` : ''}${findings.length ? `, ${findings.length} finding(s)` : ''}`);
if (failed) process.exit(1);
