// The app in a real browser (Google Chrome through playwright-core): node scripts/test-browser.mjs [words in a test's name]
// Needs `npm install` once (dev tooling only: the app itself has no dependencies) and Google Chrome.
// Adapted from the RV Labs skeleton's test. It tests what the app does today:
// the intro on the hub (plays, covers the hub from the first frame, a tap skips it, no replay, ?intro, reduced motion,
// not on a game page), the language switch, the hub (footer, What's new, install tip), the quiz (start, a question,
// the explanation, a lifeline, cash out, the end screen, the ranking), the music room, Duro's arms and legs in light
// and dark, the service worker (cache name, the old cache deleted, an update reloads once and waits while a game is on,
// also in the first session, offline), and that nothing is cut off or wider than the screen at the sizes of the skeleton's
// docs/CONVENTIONS.md § 10 (the floor 360×640 and 640×360, then 390×844, 412×915 and 844×390) in light and dark, the end screen
// in all three languages, and with the phone's text at 130 % on 360×640 and 160 % on 390×844. Duro's voice (recorded clips, the
// phone's voice for the rest, mute) is tested in scripts/test-speech.mjs. Any page error or console error fails a test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, ROOT } from './serve.mjs';

let chromium;
try { ({ chromium } = await import('playwright-core')); } catch { console.error('playwright-core is missing: run `npm install` first'); process.exit(1); }

const ID = 'economics-game';
const STORE = 'eco'; // the app's storage prefix
const VERSION = readFileSync(join(ROOT, 'shared/app.js'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
const NEWS = JSON.parse(readFileSync(join(ROOT, 'data/news.json'), 'utf8'));
// The hub fetches What's new (data/news.json): wait until the entries are in (and the dots drawn), say how many.
const newsIn = (page) => page.evaluate(() => news.ready.then(() => new Promise((r) => setTimeout(r, 0))).then(() => news.items.length));
let bumped = false; // the update test flips this to serve a newer sw.js
const server = await serve({ rewrite: (file, body) => (bumped && file === '/sw.js' ? body.toString().replace(/const CACHE = '([^']+)'/, "const CACHE = '$1-next'") : body) });
const URL_ = server.url, QUIZ = `${URL_}games/quiz/`, MUSIC = `${URL_}music/`;
const browser = await chromium.launch({ channel: 'chrome' });

let passed = 0, failed = 0;
const only = process.argv.slice(2).join(' ');
async function test(name, { width = 390, height = 844, dark = false, motion = 'no-preference', sw = false, text = 100 } = {}, fn) {
  if (only && !name.includes(only)) return;
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', reducedMotion: motion, locale: 'es-ES', hasTouch: true, serviceWorkers: sw ? 'allow' : 'block' });
  const page = await ctx.newPage();
  // The phone's text size: the browser's default font size, as the setting does (it reaches every size in rem and em).
  if (text !== 100) await (await ctx.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: Math.round(16 * text / 100), fixed: Math.round(13 * text / 100) } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // Muted, so the test makes no noise. The share sheet is a stub (a real one would open a system dialog).
  // The first-frame probe records whether the intro layer is there as soon as the hub can be drawn.
  await page.addInitScript((store) => {
    if (!sessionStorage.getItem('test.init')) { sessionStorage.setItem('test.init', '1'); localStorage.setItem(`${store}.muted`, 'true'); }
    navigator.share = async () => {}; navigator.canShare = () => true;
    const probe = () => { // the first frame in which the hub exists: is the intro layer already over it?
      // kit/intro.js decides in <head>: the class kit-intro on <html> (and kit.css) hides the hub until the layer is drawn.
      const wrap = document.querySelector('.wrap');
      if (wrap) window.__firstFrame = { intro: !!document.getElementById('intro') || (document.documentElement.classList.contains('kit-intro') && getComputedStyle(wrap).visibility === 'hidden') };
      else requestAnimationFrame(probe);
    };
    requestAnimationFrame(probe);
  }, STORE);
  try {
    await fn(page, ctx);
    assert.deepEqual(errors, [], 'page errors');
    passed++;
  } catch (e) { failed++; console.error(`✗ ${name} (${width}×${height}${dark ? ' dark' : ''}${text !== 100 ? ` text ${text} %` : ''})\n  ${e.message.split('\n').slice(0, 8).join('\n  ')}\n  ${(e.stack || '').split('\n').find((l) => l.includes('test-browser.mjs:')) || ''}`); }
  await ctx.close();
}

// ---------- helpers ----------
const introOn = (page) => page.evaluate(() => !!document.getElementById('intro'));
const stored = (page, k) => page.evaluate(([s, key]) => JSON.parse(localStorage.getItem(`${s}.${key}`)), [STORE, k]);
async function hub(page, url = URL_) { // open the hub and wait until the intro (if any) is over
  await page.goto(url);
  await page.locator('#grid .card').first().waitFor();
  await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 4000 });
}
// Waits until every animation that ends has ended (the skeleton's settle, kit 1.6.1): what is measured is measured at rest.
// Endless ones (an idle loop) are left alone. A fixed wait is not enough on a slow runner, and reduced motion alone is not either.
async function settle(page) {
  await page.evaluate(async () => {
    const running = () => document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime !== Infinity);
    for (let i = 0; i < 20; i++) {
      const r = running();
      if (!r.length) return;
      await Promise.all(r.map((a) => a.finished.catch(() => {})));
      await new Promise((ok) => requestAnimationFrame(ok));
    }
  });
}
// Nothing wider than the screen, nothing that leaves it sideways, and no text cut by its own box.
async function fits(page, selectors, where) {
  const bad = await page.evaluate((sels) => {
    const out = [], W = innerWidth;
    if (document.documentElement.scrollWidth > W + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide, screen ${W}px`);
    for (const sel of sels) {
      const all = document.querySelectorAll(sel);
      if (!all.length) out.push(`${sel} is missing`);
      for (const e of all) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue; // hidden at this size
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
// The quiz's main actions (the answers and Cash out) are on screen without scrolling.
async function onScreen(page, selectors, where) {
  const below = await page.evaluate((sels) => sels.flatMap((s) => [...document.querySelectorAll(s)]
    .filter((e) => e.getBoundingClientRect().bottom > innerHeight + 1).map((e) => `${s} ends at ${Math.round(e.getBoundingClientRect().bottom)}px of ${innerHeight}px`)), selectors);
  assert.deepEqual(below, [], where);
}
async function startQuiz(page) {
  await page.goto(QUIZ);
  await page.locator('#play-btn').click();
  await page.locator('#s-play .ans').first().waitFor();
}
async function answerRight(page) { // the right option is always data-oi="0" (the order on screen is shuffled)
  await page.locator('.ans[data-oi="0"]').click();
  await page.locator('#reveal').waitFor({ state: 'visible', timeout: 4000 });
}
const HUB = ['.top', '.brand', '.lang-switch', '#news-btn', '.hero', '#mascot', '.bubble', '.section-title', '#grid .card', 'footer .kit-ver', 'footer .kit-ver-name', 'footer .kit-lab', 'footer .kit-link'];
const DATA = 'footer .kit-link-btn'; // Your data, in the kit footer's line
const BAR = ['.lang-switch', '#sound-btn'];

// ---------- every screen at the supported sizes (the floor first), light and dark; then bigger text ----------
// docs/CONVENTIONS.md § 10 in the skeleton: below 360×640 (and 640×360) nothing is tested.
const SIZES = [[360, 640], [390, 844], [412, 915], [640, 360], [844, 390]];
const RUNS = [
  ...SIZES.flatMap(([width, height]) => [false, true].map((dark) => ({ width, height, dark }))),
  { width: 360, height: 640, text: 130 }, { width: 390, height: 844, text: 160 },
];
for (const run of RUNS) {
  const { width, height, text = 100 } = run;
  const portrait = height > width;
  // One screen: in portrait with normal text, Play and then the answers and Cash out show without scrolling.
  // Sideways the question is two columns (quiz.css) and keeps them on screen too; bigger text may scroll down, never sideways.
  const oneScreen = text === 100;
  await test('screens fit: hub, What\'s new, quiz start, question, explanation, end, ranking, music room', run, async (page) => {
    await hub(page);
    await fits(page, HUB, 'hub');
    await page.locator('#news-btn').click();
    await page.locator('.kit-news-sheet .kit-news li').first().waitFor();
    await fits(page, ['.kit-news-sheet', '.kit-news li', '.kit-news p', '.kit-sheet-x', '.kit-clog-link a'], 'What\'s new');
    await page.locator('.kit-sheet-x').click();
    await page.locator(DATA).click();
    await page.locator('.kit-backup .kit-bk-export').waitFor();
    await fits(page, ['.kit-backup', '.kit-bk-hint', '.kit-bk-export', '.kit-bk-import', '.kit-sheet-x'], 'Your data');
    await page.goto(QUIZ);
    await page.locator('#play-btn').waitFor();
    await fits(page, [...BAR, '.start-hero', '.start-lead', '#play-btn', '#rank-btn', '.switch', '#voice-box'], 'quiz start');
    if (oneScreen && portrait) await onScreen(page, ['#play-btn'], 'quiz start: Play is on screen');
    await page.locator('#voice-box summary').click(); // Duro's voice: the note and the phone's voices (none in a headless Chrome)
    await page.locator('#voice-pick .kit-sp-hint').waitFor();
    await fits(page, ['#voice-box', '.voice-note', '#voice-pick .kit-sp-hint'], 'quiz start, Duro\'s voice');
    await page.locator('#play-btn').click();
    await page.locator('#s-play .ans').first().waitFor();
    await fits(page, ['.stake', '.ladder', '#timer', '.qcard', '.qtext', '.ans', '.lifelines', '#cash-btn'], 'question');
    if (oneScreen) await onScreen(page, ['.qtext', '.ans', '#cash-btn'], 'question: the question, the answers and Cash out are on screen');
    await answerRight(page);
    await fits(page, ['.reveal-box', '#reveal-why', '#next-btn'], 'explanation');
    await page.locator('#next-btn').click();
    await page.locator('#cash-btn:not([disabled])').click();
    await page.locator('#s-end:not([hidden]) #end-prize').waitFor({ timeout: 4000 });
    const END = ['.end-hero', '#end-prize', '#name-form', '#name-in', '.name-row button', '.end-actions .btn'];
    for (const l of ['es', 'ca', 'en']) { // the name row is the widest in Spanish ("Guardar y compartir")
      await page.evaluate((x) => window.Eco.setLang(x), l); // the switch is on the start screen; the end screen follows it
      assert.equal((await page.locator('.name-row button').innerText()).trim(), { es: 'Guardar y compartir', ca: 'Desar i compartir', en: 'Save & share' }[l]);
      await fits(page, END, `end (${l})`);
      const row = await page.evaluate(() => { const r = document.querySelector('.name-row').getBoundingClientRect(), f = document.querySelector('#name-form').getBoundingClientRect(); return { row: r.right, form: f.right }; });
      assert.ok(row.row <= row.form + 1, `end (${l}): the name row stays inside the form (${Math.round(row.row)} > ${Math.round(row.form)})`);
    }
    await page.evaluate(() => window.Eco.setLang('es'));
    await page.locator('#name-in').fill('Maximiliano Ruiz');
    await page.locator('#name-form button[type=submit]').click();
    await page.locator('.kit-share .kit-sh-img').waitFor();
    await fits(page, ['.kit-share', '.kit-sh-hint', '.kit-sh-img', '.kit-sh-save', '.kit-sheet-x'], 'share card');
    if (oneScreen && portrait) await onScreen(page, ['.kit-sh-save'], 'share card: Save is on screen'); // sideways the sheet scrolls
    await page.locator('.kit-sheet-x').click();
    await page.locator('#end-rank-btn').click();
    await page.locator('#rank-sheet[open]').waitFor();
    await fits(page, ['#rank-sheet', '.rank li'], 'ranking (over the end screen)');
    await page.goto(MUSIC);
    await page.locator('#play').waitFor();
    await fits(page, ['.top', '.panel', '#play', '#step', '.toggles .btn', '.layers li'], 'music room');
  });
}

// ---------- Duro: arms and legs show on the paper, light and dark ----------
// In light they stay as drawn (#3a2a12); in dark they take the light ink, or they vanish on the night paper.
// The coin has its ink ring, and wears the kit's thin warm rim (--kit-rim) on dark only: nothing on light.
const luminance = (rgb) => { const [r, g, b] = rgb.match(/\d+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
async function limbs(page, host, where, dark) {
  const { strokes, paper, ring, rim, shadow } = await page.evaluate((h) => ({
    ring: [...document.querySelectorAll(`${h} .duro-body > circle`)].map((e) => `${e.getAttribute('stroke')} ${e.getAttribute('stroke-width')} ${e.getAttribute('r')}`)[0],
    rim: getComputedStyle(document.querySelector(`${h} svg.duro`).parentElement).filter,
    shadow: getComputedStyle(document.querySelector(`${h} .duro-shadow`)).display,
    strokes: [...document.querySelectorAll(`${h} .duro-arm, ${h} .duro-leg`)].map((e) => getComputedStyle(e).stroke),
    paper: getComputedStyle(document.body).backgroundColor,
  }), host);
  assert.equal(strokes.length, 4, `${where}: two arms and two legs`);
  assert.equal(ring, '#3a2a12 3.5 78.25', `${where}: the coin has its ink ring, and still ends at radius 80`);
  if (dark) assert.ok(rim.includes('rgba(245, 231, 204, 0.78)') && rim.split('drop-shadow').length === 5, `${where}: on dark Duro wears the kit's rim (${rim})`);
  else assert.equal(rim, 'none', `${where}: no rim on light`);
  assert.equal(shadow, dark ? 'none' : 'inline', `${where}: the floor shadow is drawn on light only (under the rim it would show as a pale plate)`);
  for (const s of strokes) {
    if (dark) assert.ok(contrast(s, paper) >= 4.5, `${where}: Duro's limbs (${s}) stand out on the paper (${paper}), contrast ${contrast(s, paper).toFixed(1)}`);
    else assert.equal(s, 'rgb(58, 42, 18)', `${where}: in light Duro is drawn as always`);
  }
}
for (const dark of [false, true]) {
  await test('Duro: arms and legs visible, the ink ring, the rim on dark only: on the hub, the intro, the quiz and the music room', { dark }, async (page) => {
    await page.goto(`${URL_}?intro`);
    await page.locator('#intro .intro-duro svg').waitFor();
    await limbs(page, '#intro', 'intro', dark);
    await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 4000 });
    await limbs(page, '#mascot', 'hub', dark);
    await page.goto(QUIZ);
    await page.locator('#play-btn').waitFor();
    await limbs(page, '#duro-start', 'quiz start', dark);
    await page.locator('#play-btn').click();
    await page.locator('#s-play .ans').first().waitFor();
    await limbs(page, '#duro-play', 'question', dark);
    await page.goto(MUSIC);
    await page.locator('#play').waitFor();
    await limbs(page, '#duro', 'music room', dark);
  });
}

// ---------- the intro ----------
await test('intro: covers the hub from the first frame, a tap skips it, no replay, ?intro forces it, the hub works after', {}, async (page) => {
  await page.goto(URL_);
  await page.locator('#intro .intro-duro svg').waitFor();
  const first = await page.evaluate(() => window.__firstFrame);
  assert.ok(first.intro, 'the hub is hidden behind the intro from the first frame (it never flashes)');
  const cover = await page.locator('#intro').evaluate((e) => { const r = e.getBoundingClientRect(); return r.width >= innerWidth && r.height >= innerHeight && getComputedStyle(e).position === 'fixed'; });
  assert.ok(cover, 'the intro covers the whole screen');
  await page.mouse.click(8, 600); // a tap anywhere
  await page.locator('#intro').waitFor({ state: 'detached', timeout: 400 });
  await page.reload();
  await page.locator('#grid .card').waitFor();
  assert.ok(!(await introOn(page)), 'a reload in the same session does not replay it');
  await page.goto(`${URL_}?intro`);
  await page.locator('#intro').waitFor();
  await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 3000 }); // it ends by itself, in about 2 s
  await page.locator('#grid .card').first().click(); // nothing left on top of the hub
  await page.locator('#play-btn').waitFor();
});
await test('intro: never on a game page', {}, async (page) => {
  await page.goto(QUIZ);
  await page.locator('#play-btn').waitFor();
  assert.ok(!(await introOn(page)), 'no intro on the quiz');
  await page.goto(`${QUIZ}?intro`);
  await page.locator('#play-btn').waitFor();
  assert.ok(!(await introOn(page)), 'no intro on the quiz, even with ?intro');
});
await test('reduced motion: no intro, even with ?intro', { motion: 'reduce' }, async (page) => {
  await page.goto(`${URL_}?intro`);
  await page.locator('#grid .card').waitFor();
  assert.ok(!(await introOn(page)), 'no intro with reduced motion');
});

// ---------- languages ----------
await test('languages: ES from the phone, EN and CA by tap, remembered, the games follow', {}, async (page) => {
  await hub(page);
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'es', 'Spanish from the phone\'s language');
  assert.equal((await page.locator('.brand b').innerText()).trim(), 'Juego de Economía');
  await page.locator('.lang-switch [data-lang=en]').click();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
  assert.equal((await page.locator('.brand b').innerText()).trim(), 'Economics Game');
  assert.match(await page.locator('#grid .card').innerText(), /Cash Out\?/);
  assert.equal(await page.locator('.lang-switch [data-lang=en]').getAttribute('aria-pressed'), 'true');
  assert.equal(await stored(page, 'lang'), 'en');
  await page.reload();
  await page.locator('#grid .card').waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', 'the choice is remembered');
  await page.locator('.lang-switch [data-lang=ca]').click();
  assert.equal((await page.locator('.brand b').innerText()).trim(), "Joc d'Economia");
  await page.goto(QUIZ);
  assert.equal((await page.locator('#s-start h1').innerText()).trim(), "T'ho emportes?", 'the quiz opens in the chosen language');
  assert.equal(await page.title(), "T'ho emportes? · Joc d'Economia");
});

// ---------- the language switch (kit 1.5): the kit builds it, CA · ES · EN, 44 × 44 to tap, the app sets only its look ----------
// On the hub, the quiz and the music room (every page with a switch), with the top bar of each.
const PAGES = [['hub', () => URL_, ['.brand', '#news-btn', '#lang']], ['quiz', () => QUIZ, ['#s-start .bar > a.icon-btn', '#sound-btn', '#lang']], ['music room', () => MUSIC, ['.top a', '#lang']]];
async function langSwitch(page, where) {
  const s = await page.evaluate(() => {
    const g = document.getElementById('lang'), bs = [...g.querySelectorAll('button')];
    const hits = bs.map((b) => { const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'), px = (v) => parseFloat(v) || 0;
      const l = Math.min(r.left, r.left + px(a.left)), rt = Math.max(r.right, r.right - px(a.right)), t = Math.min(r.top, r.top + px(a.top)), bt = Math.max(r.bottom, r.bottom - px(a.bottom));
      return { lang: b.dataset.lang, l, r: rt, w: rt - l, h: bt - t }; });
    return {
      order: bs.map((b) => b.dataset.lang), labels: bs.map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-pressed')]),
      group: [g.classList.contains('kit-langs'), g.classList.contains('lang-switch'), g.getAttribute('role'), g.getAttribute('aria-label')],
      look: [parseFloat(getComputedStyle(g).borderTopWidth) >= 1, getComputedStyle(bs.find((b) => b.getAttribute('aria-pressed') === 'true')).backgroundColor === getComputedStyle(document.body).color],
      hits,
    };
  });
  const cur = await page.evaluate(() => document.documentElement.lang);
  assert.deepEqual(s.order, ['ca', 'es', 'en'], `${where}: CA, ES, EN`);
  assert.deepEqual(s.labels, [['Català', String(cur === 'ca')], ['Español', String(cur === 'es')], ['English', String(cur === 'en')]], where);
  assert.deepEqual(s.group, [true, true, 'group', cur === 'en' ? 'Language' : 'Idioma'], `${where}: the kit's group`);
  assert.deepEqual(s.look, [true, true], `${where}: the joined pill with the ink outline, the current language in ink`);
  for (const h of s.hits) assert.ok(h.w >= 43.99 && h.h >= 43.99, `${where}: ${h.lang} takes a tap of ${h.w}×${h.h}`);
  for (let i = 1; i < s.hits.length; i++) assert.ok(s.hits[i].l >= s.hits[i - 1].r - 0.5, `${where}: the tap areas of ${s.hits[i - 1].lang} and ${s.hits[i].lang} overlap`);
}
async function barFits(page, sels, where) {
  const bar = await page.evaluate((q) => {
    const W = innerWidth, els = q.map((x) => document.querySelector(x).getBoundingClientRect());
    const cross = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
    return { out: els.some((r) => r.left < -0.5 || r.right > W + 0.5), overlap: els.some((a, i) => els.some((b, j) => j > i && cross(a, b))), page: document.documentElement.scrollWidth - W };
  }, sels);
  assert.deepEqual(bar, { out: false, overlap: false, page: 0 }, `${where}: the top bar fits`);
}
for (const [width, height, text, dark] of [[360, 640, 100, false], [360, 640, 130, true], [390, 844, 100, true], [390, 844, 160, false]]) {
  await test('language switch (kit 1.5): CA · ES · EN on the hub, the quiz and the music room, 44 × 44 to tap, the top bar fits', { width, height, text, dark }, async (page) => {
    for (const [name, url, bar] of PAGES) {
      if (name === 'hub') await hub(page); else { await page.goto(url()); await page.locator('#lang [data-lang]').first().waitFor(); }
      await page.evaluate(() => window.Eco.setLang('es'));
      await langSwitch(page, `${name}, Spanish`);
      await page.locator('#lang [data-lang=en]').click();
      await langSwitch(page, `${name}, English`);
      await barFits(page, bar, `${name}, English`);
      await page.locator('#lang [data-lang=ca]').click();
      await barFits(page, bar, `${name}, Catalan`);
    }
  });
}
// The first open (kit 1.5): the phone's languages in order; the first that is CA, ES or EN wins; none: English (no longer Spanish).
for (const [phone, want, title] of [[['fr-FR'], 'en', 'Economics Game'], [['fr', 'es-MX'], 'es', 'Juego de Economía'], [['de-DE', 'ca-ES', 'es-ES'], 'ca', "Joc d'Economia"], [['en-GB', 'ca'], 'en', 'Economics Game']]) {
  await test(`languages (kit 1.5): a first open on a phone set to ${phone.join(', ')} shows ${want.toUpperCase()}`, { width: 360, height: 640 }, async (page) => {
    await page.addInitScript((l) => { Object.defineProperty(Navigator.prototype, 'languages', { get: () => l }); Object.defineProperty(Navigator.prototype, 'language', { get: () => l[0] }); }, phone);
    await hub(page);
    assert.equal(await page.evaluate(() => document.documentElement.lang), want);
    assert.equal((await page.locator('.brand b').innerText()).trim(), title);
    assert.equal(await page.locator(`#lang [data-lang=${want}]`).getAttribute('aria-pressed'), 'true');
    await page.reload();
    await page.locator('#grid .card').first().waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.lang), want, 'the same after a reload');
  });
}

// ---------- Duro's bubble on the hub (kit 1.5): the kit's .kit-bubble, its tail on his mouth however long the text ----------
const SHORT = '¡Hola!', LONG = 'Una moneda con opiniones. Aquí aprenderemos economía jugando: decisiones, precios, riesgos, inflación, ahorro, mercados y alguna que otra burbuja que estalla.';
const tailAt = (page) => page.evaluate(() => {
  const b = document.querySelector('.hero .bubble'), r = b.getBoundingClientRect(), s = getComputedStyle(b, '::before'), a = getComputedStyle(b, '::after');
  const m = document.querySelector('#mascot .duro-mouth').getBoundingClientRect(), duro = document.querySelector('#mascot svg').getBoundingClientRect();
  return { kit: b.classList.contains('kit-bubble'), side: b.dataset.tail, y: parseFloat(s.top) + parseFloat(getComputedStyle(b).borderTopWidth), x: parseFloat(s.left) + parseFloat(getComputedStyle(b).borderLeftWidth),
    same: s.top === a.top && s.left === a.left, tail: r.top + parseFloat(s.top) + parseFloat(getComputedStyle(b).borderTopWidth), mouth: m.top + m.height / 2, gap: r.left - duro.right, h: r.height };
});
for (const [width, height, season, text, dark] of [[360, 640, 'none', 100, false], [390, 844, 'christmas', 100, true], [360, 640, 'christmas', 130, false], [844, 390, 'none', 100, false], [1024, 768, 'christmas', 100, true]]) {
  await test(`bubble (kit 1.5): Duro's bubble is the kit's, its tail on his mouth for a short line and a long one (${season})`, { width, height, text, dark, motion: 'reduce' }, async (page) => {
    await hub(page, `${URL_}?season=${season}`);
    // With reduced motion the hero's entrance (.rise) is off, delay and all: it held the bubble 14 px low for 170 ms before.
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.rise')].map((e) => getComputedStyle(e).animationName).filter((n) => n !== 'none')), [], 'no entrance with reduced motion');
    await settle(page); // and whatever else animates in: measured at rest
    const seen = [];
    for (const line of [SHORT, LONG]) {
      await page.evaluate((t) => { document.querySelector('.hero .bubble p').textContent = t; }, line);
      const t = await tailAt(page);
      const where = `«${line.slice(0, 12)}»`;
      assert.deepEqual([t.kit, t.side, t.same], [true, 'left', true], `${where}: the kit's bubble, its tail on the left, outline and fill together`);
      assert.ok(Math.abs(t.x) < 0.75, `${where}: the tail sits on the bubble's left edge (${t.x})`);
      assert.ok(Math.abs(t.tail - t.mouth) <= 8, `${where}: the tail is at ${t.tail.toFixed(1)}, Duro's mouth at ${t.mouth.toFixed(1)}`);
      assert.ok(t.gap >= 12, `${where}: the bubble leaves the tail its room beside Duro (${t.gap.toFixed(1)}px)`);
      seen.push(t);
    }
    assert.ok(seen[1].h > seen[0].h + 40, 'the long line makes a taller bubble');
    assert.ok(Math.abs(seen[0].y - seen[1].y) < 0.5, `the tail stays at the same place in the bubble (${seen[0].y} vs ${seen[1].y})`);
    await fits(page, ['.hero', '.bubble'], 'the hub with a long line');
  });
}

// ---------- the hub ----------
await test('hub: footer, What\'s new and its dot, a tap on Duro', {}, async (page) => {
  await hub(page);
  assert.equal((await page.locator('footer .kit-ver-name').innerText()).trim(), `Economics Game v${VERSION}`, 'the footer shows the version');
  const rv = page.locator('footer a.kit-lab');
  assert.equal(await rv.getAttribute('href'), 'https://rvlabs.app/');
  assert.equal((await rv.innerText()).trim(), 'RV Labs');
  assert.match(await page.locator('footer a.kit-link').first().getAttribute('href'), /\/CHANGELOG\.md$/);
  assert.equal(await page.locator('footer a.kit-link[href="music/"]').count(), 1, 'the music room');
  assert.match(await page.locator(DATA).innerText(), /Tus datos/, 'Your data');
  await page.locator('.lang-switch [data-lang=en]').click();
  assert.match(await page.locator('footer .kit-ver').innerText(), /What’s new.*Changelog.*Music room.*Your data.*RV Labs/s, 'the footer follows the language');
  await page.locator('.lang-switch [data-lang=es]').click();
  assert.equal(await newsIn(page), NEWS.length, 'What\'s new comes from data/news.json');
  assert.equal(await page.locator('#news-btn .dot').count(), 0, 'a first visit: nothing is new to a new player, no dot');
  // A returning player (who ran an earlier version) but never opened What's new: the newest entry is news.
  await page.evaluate((s) => { localStorage.removeItem(`${s}.newsSeen`); localStorage.setItem(`${s}.lastVersion`, '"0.4.4"'); }, STORE);
  await page.reload();
  await page.locator('#grid .card').waitFor();
  await newsIn(page);
  assert.equal(await page.locator('#news-btn .dot').count(), 1, 'unseen news: a dot on the button');
  assert.equal(await page.locator('footer .kit-news-link .kit-dot').count(), 1, 'and on the footer\'s link');
  await page.locator('footer .kit-news-link').click();
  assert.ok(await page.locator('dialog.kit-news-sheet').evaluate((d) => d.open), 'What\'s new opens');
  assert.equal(await page.locator('.kit-news li').count(), NEWS.length, 'every entry');
  assert.match(await page.locator('.kit-clog-link a').getAttribute('href'), /github\.com\/grojasv\/economics-game\/blob\/main\/CHANGELOG\.md$/, 'the technical changelog, on GitHub');
  await page.locator('.kit-sheet-x').click();
  assert.equal(await page.locator('#news-btn .dot').count(), 0, 'seen news: no dot');
  assert.equal(await page.locator('footer .kit-dot').count(), 0, 'seen news: no dot in the footer');
  await page.reload();
  await page.locator('#grid .card').waitFor();
  await newsIn(page);
  assert.equal(await page.locator('#news-btn .dot').count(), 0, 'still no dot after a reload');
  assert.ok(await page.locator('#install').isHidden(), 'no install tip where the browser cannot install and it is not an iPhone');
  await page.locator('#mascot').click();
  assert.ok(await page.locator('#mascot').evaluate((e) => e.classList.contains('hop') || e.classList.contains('flip')), 'a tap on Duro makes him hop or flip');
});

// ---------- the quiz ----------
await test('quiz: a right answer, a lifeline, cash out, the end screen, the ranking, play again', {}, async (page) => {
  await page.goto(QUIZ);
  assert.equal(await page.evaluate(() => window.QuizDebug.bankSize()), 150, 'all 150 questions load');
  assert.equal(await page.locator('#rank-list li').count(), 0);
  await startQuiz(page);
  assert.match(await page.locator('#stake-step').innerText(), /1\/15/i);
  assert.ok(await page.locator('#cash-btn').isDisabled(), 'no cash out on the first step');
  assert.ok(await page.locator('#timer').isVisible(), 'the timer is on by default');
  await answerRight(page);
  assert.match(await page.locator('#reveal-title').innerText(), /Correcto/);
  assert.match(await page.locator('#reveal-tag').innerText(), /(ECO|EEAE|EDMN)-/, 'the syllabus tag');
  await page.locator('#next-btn').click();
  assert.match(await page.locator('#stake-step').innerText(), /2\/15/i);
  await page.locator('#ll-5050').click();
  assert.equal(await page.locator('.ans.gone').count(), 2, '50:50 takes away two answers');
  assert.equal(await page.locator('.ans.gone[data-oi="0"]').count(), 0, '50:50 never takes the right one');
  assert.ok(await page.locator('#ll-5050').isDisabled(), 'each help once');
  await page.locator('#ll-duro').click();
  assert.ok(await page.locator('#hint').isVisible(), 'Duro gives a hint');
  await page.locator('#hint').click();
  assert.match(await page.locator('#cash-btn').innerText(), /100 €/);
  await page.locator('#cash-btn').click();
  await page.locator('#s-end:not([hidden])').waitFor({ timeout: 4000 });
  assert.equal((await page.locator('#end-prize').innerText()).trim(), '100 €');
  await page.locator('#name-in').fill('Ana');
  await page.locator('#name-form button[type=submit]').click();
  await page.locator('.kit-share .kit-sh-img').waitFor(); // the share card's preview
  await page.locator('.kit-sheet-x').click();
  const scores = await stored(page, 'quiz.scores');
  assert.equal(scores.length, 1);
  assert.equal(scores[0].name, 'Ana');
  assert.equal(scores[0].prize, 100);
  assert.equal(await stored(page, 'quiz.name'), 'Ana', 'the name is remembered');
  await page.locator('#end-rank-btn').click();
  assert.match(await page.locator('#rank-list').innerText(), /Ana[\s\S]*100 €/);
  await page.locator('#rank-close').click();
  await page.locator('#again-btn').click();
  assert.match(await page.locator('#stake-step').innerText(), /1\/15/i, 'play again starts at step 1');
});
await test('quiz: a challenge link shows the banner, a wrong answer ends the run with nothing', {}, async (page) => {
  await page.goto(`${QUIZ}?n=Ana&p=51200&s=10`);
  assert.match(await page.locator('#challenge').innerText(), /Ana.*51\.200\u00a0€/, 'the sum keeps its € (no break between)');
  await page.locator('#timer-opt').uncheck();
  assert.ok(await page.locator('#timer-note').isVisible(), 'without the timer the run is not ranked');
  assert.equal(await stored(page, 'quiz.timer'), false);
  await page.locator('#play-btn').click();
  assert.ok(await page.locator('#timer').isHidden(), 'no timer');
  await page.locator('.ans:not([data-oi="0"])').first().click();
  await page.locator('#reveal').waitFor({ state: 'visible', timeout: 4000 });
  assert.match(await page.locator('#reveal-title').innerText(), /Incorrecto/);
  await page.locator('#next-btn').click();
  await page.locator('#s-end:not([hidden])').waitFor();
  assert.equal((await page.locator('#end-prize').innerText()).trim(), '0 €');
  assert.ok(await page.locator('#unranked').isVisible(), 'the end screen says the run is not ranked');
});
// 0.7.2: every Duro used the first one's gradients (fixed ids), so during a run, with the start screen hidden, the Duro on the
// question card and on the end screen had no gold. Each drawing now carries its own.
await test('Duro: every drawing paints with its own gradients, also while the start screen is hidden', {}, async (page) => {
  await startQuiz(page);
  await answerRight(page);
  await page.locator('#next-btn').click();
  await page.locator('#cash-btn:not([disabled])').click();
  await page.locator('#s-end:not([hidden])').waitFor({ timeout: 4000 });
  const bad = await page.evaluate(() => {
    const out = [], svgs = [...document.querySelectorAll('svg.duro')];
    const ids = svgs.flatMap((s) => [...s.querySelectorAll('[id]')].map((e) => e.id));
    if (new Set(ids).size !== ids.length) out.push(`ids repeat: ${ids.join(' ')}`);
    for (const s of svgs) for (const e of s.querySelectorAll('[fill^="url(#"]')) {
      const id = e.getAttribute('fill').slice(5, -1);
      if (!s.querySelector(`#${CSS.escape(id)}`)) out.push(`${s.parentElement.id || s.parentElement.className}: ${id} is not in its own drawing`);
    }
    return { out, n: svgs.length };
  });
  assert.ok(bad.n >= 3, 'the start, question and end Duros are drawn');
  assert.deepEqual(bad.out, []);
});
// 0.7.2: at 360 px "M'ho emporto 1.600 €" lost its € to an ellipsis, and "els 50 €" left the € alone on the next line.
await test('quiz: Cash out shows the whole sum on the floor screen, and a figure keeps its € on its line', { width: 360, height: 640 }, async (page) => {
  await page.goto(QUIZ);
  await page.evaluate(() => window.Eco.setLang('ca'));
  await page.locator('#play-btn').click();
  await page.locator('#s-play .ans').first().waitFor();
  for (const step of [6, 15]) {
    await page.evaluate((s) => window.QuizDebug.render(window.QuizDebug.bank.find((q) => q.id === 'a-26'), s), step);
    const r = await page.evaluate(() => {
      const b = document.getElementById('cash-btn'), sum = b.querySelector('.cash-sum'), br = b.getBoundingClientRect(), sr = sum.getBoundingClientRect();
      return { text: sum.textContent, inside: sr.left >= br.left - 1 && sr.right <= br.right + 1 && sr.top >= br.top - 1 && sr.bottom <= br.bottom + 1, cut: b.scrollWidth > b.clientWidth + 1, h: br.height,
        option: [...document.querySelectorAll('.ans')].map((a) => a.textContent).find((t) => t.includes('malbaratar')) };
    });
    assert.ok(r.inside && !r.cut, `step ${step}: the sum ${r.text} is whole inside Cash out`);
    assert.ok(r.h >= 44, `step ${step}: Cash out is at least 44 px tall (${r.h})`);
    assert.match(r.option, /50 €/, 'the figure and its € do not break apart');
  }
});
// 0.7.2: with the phone's text at 130 % "50:50" ran over its button's edge, and the ranking's date line was cut.
await test('quiz: with bigger text 50:50 stays inside its button and the ranking shows the whole date', { width: 360, height: 640, text: 130 }, async (page) => {
  await page.addInitScript(() => localStorage.setItem('eco.quiz.scores', JSON.stringify([{ name: 'Maximiliano Ruiz', prize: 1600, step: 5, kind: 'cash', date: '2026-12-05', id: 1 }])));
  await startQuiz(page);
  const life = await page.evaluate(() => { const b = document.getElementById('ll-5050'), s = b.querySelector('span'); const br = b.getBoundingClientRect(), sr = s.getBoundingClientRect(); return sr.left >= br.left + 1 && sr.right <= br.right - 1; });
  assert.ok(life, '50:50 inside its button');
  await page.goto(QUIZ);
  await page.locator('#rank-btn').click();
  await page.locator('#rank-sheet[open] .rank li').first().waitFor();
  const cut = await page.evaluate(() => [...document.querySelectorAll('.rank .who small')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  assert.deepEqual(cut, [], 'the step and date line is whole');
});
// 0.7.4: the round icon buttons (What's new, home, sound, quit, close) were 40 px to the finger. The circle stays 40 px; a tap
// 21 px from its centre, in each direction, still lands on it.
await test('tap areas: every round icon button takes a tap 44 px wide, its circle still 40 px', { width: 360, height: 640 }, async (page) => {
  const check = async (where) => {
    const bad = await page.evaluate(() => [...(document.querySelector('dialog[open]') || document).querySelectorAll('.icon-btn, .kit-sheet-x')].filter((b) => b.getClientRects().length && b.getBoundingClientRect().width).flatMap((b) => {
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, name = b.id || b.className;
      const out = Math.round(r.width) === 40 && Math.round(r.height) === 40 ? [] : [`${name} is ${Math.round(r.width)}×${Math.round(r.height)}, not 40×40`];
      for (const [dx, dy] of [[-21, 0], [21, 0], [0, -21], [0, 21]]) if (!b.contains(document.elementFromPoint(x + dx, y + dy))) out.push(`${name}: a tap at ${dx},${dy} misses`);
      return out;
    }));
    assert.deepEqual(bad, [], where);
  };
  await hub(page);
  await check('hub');
  await page.locator('#news-btn').click();
  await page.locator('.kit-sheet-x').waitFor();
  await page.waitForTimeout(400); // the sheet has slid in
  await check('What\'s new');
  await page.goto(QUIZ);
  await check('quiz start');
  await page.locator('#rank-btn').click();
  await page.locator('#rank-close').waitFor();
  await page.waitForTimeout(400);
  await check('ranking');
  await page.locator('#rank-close').click();
  await page.locator('#play-btn').click();
  await page.locator('#s-play .ans').first().waitFor();
  await check('question');
});

// ---------- the kit: costumes, Your data (backup and restore), secrets ----------
await test('costumes: today\'s season on every Duro (?season forces one, ?season=none none), inside his body group', {}, async (page) => {
  await page.goto(`${URL_}?season=christmas`);
  await page.locator('#mascot svg.duro .kit-costume-christmas').waitFor();
  assert.equal(await page.locator('#mascot .duro-body > .kit-costume').count(), 1, 'the hat goes inside .duro-body, so it moves with him');
  await page.goto(`${QUIZ}?season=summer`);
  await page.locator('#duro-start .kit-costume-summer').waitFor();
  await page.locator('#play-btn').click();
  await page.locator('#duro-play .kit-costume-summer').waitFor(); // drawn later, dressed too
  await page.goto(`${MUSIC}?season=none`);
  await page.locator('#play').waitFor();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.kit-costume').count(), 0, 'no costume with ?season=none');
  const today = await page.evaluate(() => Kit.season.pick(new Date(), { birthday: '11-14' }));
  await page.goto(MUSIC);
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#duro .kit-costume').count(), today ? 1 : 0, `today's season (${today}) by the phone's date`);
});

// Realistic data: three ranked runs, a name, Catalan, sound off, no timer, What's new seen.
const PLAYER = {
  'quiz.scores': [{ name: 'Ana', prize: 51200, step: 10, date: '2026-11-20' }, { name: 'Pau', prize: 1600, step: 5, date: '2026-11-21' }, { name: 'Ana', prize: 100, step: 1, date: '2026-12-01' }],
  'quiz.name': 'Ana', 'quiz.timer': false, lang: 'ca', muted: true, newsSeen: 5, lastVersion: '0.4.4',
};
await test('Your data: export to a file, wipe, import it back: everything returns; another app\'s file is refused', {}, async (page) => {
  await page.goto(URL_);
  await page.evaluate(([s, data]) => { for (const [k, v] of Object.entries(data)) localStorage.setItem(`${s}.${k}`, JSON.stringify(v)); navigator.canShare = () => false; }, [STORE, PLAYER]);
  await page.reload();
  await page.locator('#grid .card').waitFor();
  await page.evaluate(() => { navigator.canShare = () => false; }); // a computer: the file downloads
  const before = await page.evaluate((s) => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith(`${s}.`) && !k.endsWith('.backupAt')).map((k) => [k, localStorage.getItem(k)])), STORE);
  await page.locator(DATA).click();
  assert.match(await page.locator('.kit-backup').innerText(), /Encara no has desat cap còpia/, 'in Catalan, no copy yet');
  const dl = page.waitForEvent('download');
  await page.locator('.kit-bk-export').click();
  const file = await dl;
  assert.match(file.suggestedFilename(), /^economics-game-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await file.path();
  const saved = JSON.parse(readFileSync(path, 'utf8'));
  assert.equal(saved.app, ID); assert.equal(saved.prefix, STORE);
  assert.deepEqual(saved.data['quiz.scores'], PLAYER['quiz.scores']);
  assert.ok(!('lastVersion' in saved.data) && !('backupAt' in saved.data), 'lastVersion and the kit\'s own note stay out');
  await page.locator('.kit-backup .kit-bk-last').filter({ hasText: /Última còpia/ }).waitFor();
  // A new phone: nothing saved. Import the file.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('#grid .card').waitFor();
  await page.locator(DATA).click();
  await page.locator('.kit-bk-import input').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...saved, app: 'padel-score' })) });
  await page.locator('.kit-bk-msg:not([hidden])').waitFor();
  assert.match(await page.locator('.kit-bk-msg').innerText(), /padel-score/, 'another app\'s copy is refused, saying whose it is');
  await page.locator('.kit-bk-import input').setInputFiles(path);
  assert.match(await page.locator('.kit-bk-confirm').innerText(), /3 partidas en tu ranking/, 'it says what the copy holds');
  const reloaded = page.waitForEvent('load');
  await page.locator('.kit-bk-yes').click();
  await reloaded;
  await page.locator('#grid .card').waitFor();
  const after = await page.evaluate((s) => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith(`${s}.`) && !k.endsWith('.backupAt')).map((k) => [k, localStorage.getItem(k)])), STORE);
  delete before[`${STORE}.lastVersion`]; delete after[`${STORE}.lastVersion`]; // not in the copy: this phone's own
  assert.deepEqual(after, before, 'every key is back, byte for byte');
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'ca', 'the language came back');
  await page.goto(QUIZ);
  await page.locator('#rank-btn').click();
  assert.equal(await page.locator('#rank-list li').count(), 3, 'the ranking came back');
  assert.equal(await page.locator('#timer-opt').isChecked(), false, 'the timer setting came back');
});

await test('secrets: five taps on Duro, the party; never during a run; a tap still makes him hop', {}, async (page) => {
  await hub(page);
  for (let i = 0; i < 5; i++) await page.locator('#mascot svg').click({ delay: 10, force: true }); // quick taps: he is still hopping from the last one
  assert.ok(await page.locator('#mascot').evaluate((e) => e.classList.contains('hop') || e.classList.contains('flip')), 'his own hop still happens');
  await page.locator('.toast.show').waitFor({ timeout: 2000 });
  assert.match(await page.locator('.toast').innerText(), /🪙/, 'Duro says a secret line');
  for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(k);
  await page.locator('.kit-party img').first().waitFor({ timeout: 2000 });
  assert.equal(await page.locator('.kit-party').evaluate((e) => getComputedStyle(e).pointerEvents), 'none', 'the party takes no taps');
  await page.locator('.kit-party').waitFor({ state: 'detached', timeout: 8000 });
  // A long press on the version, for phones.
  const box = await page.locator('footer .kit-ver-name').boundingBox();
  await page.mouse.move(box.x + 5, box.y + 5); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up();
  await page.locator('.kit-party').waitFor({ timeout: 2000 });
  await page.locator('.kit-party').waitFor({ state: 'detached', timeout: 8000 });
  // During a run: nothing.
  await startQuiz(page);
  await page.evaluate(() => { document.querySelector('.toast')?.classList.remove('show'); });
  for (let i = 0; i < 5; i++) await page.locator('#duro-play svg').click({ delay: 10, force: true });
  for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(k);
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.kit-party').count(), 0, 'no party during a run');
  assert.equal(await page.locator('.toast.show').count(), 0, 'no secret line during a run');
  assert.equal(await page.locator('.kit-spin, .kit-jump, .kit-confetti').count(), 0, 'no secret move during a run');
});

// ---------- the music room ----------
await test('music room: opens, the step slider and the toggles answer', {}, async (page) => {
  await page.goto(MUSIC);
  await page.locator('#play').waitFor();
  await page.locator('#step').fill('15');
  assert.equal((await page.locator('#step-n').innerText()).trim(), '15');
  await page.locator('#danger').click();
  assert.equal(await page.locator('#danger').getAttribute('aria-pressed'), 'true');
});

// ---------- kit 1.3: Duro's jingle and the kit's sounds (kit/sound.js, shared/audio.js) ----------
// Counts the oscillators Web Audio is asked for and the vibrations (a stub: Linux Chrome has none), and records every kit sound
// asked for with what it returned (ms > 0: it played) and every line Duro is asked to say, with the time.
const audioProbe = () => {
  localStorage.setItem('eco.muted', 'false');
  window.__osc = 0; window.__vib = [];
  const A = window.AudioContext;
  if (A) { const make = A.prototype.createOscillator; A.prototype.createOscillator = function () { window.__osc++; return make.call(this); }; }
  Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value(p) { window.__vib.push(p); return true; } });
  window.__plays = []; window.__says = [];
  addEventListener('DOMContentLoaded', () => {
    const K = window.Kit;
    if (K && K.sound) { const play = K.sound.play; K.sound.play = (n, o) => { const ms = play(n, o); window.__plays.push({ n, ms, t: performance.now() }); return ms; }; }
    if (K && K.speech) { const say = K.speech.say; K.speech.say = (text, o) => { window.__says.push({ text, t: performance.now() }); return say(text, o); }; }
  });
};
const probe = (page) => page.evaluate(() => ({ osc: window.__osc, vib: window.__vib.length, last: window.__vib[window.__vib.length - 1] || null }));
const played = (page) => page.evaluate(() => window.__plays.filter((p) => p.ms > 0).map((p) => p.n));

await test('sound: nothing before the first tap; a tap on Duro plays his jingle and vibrates; ordinary taps stay silent', {}, async (page) => {
  await page.addInitScript(audioProbe);
  await hub(page);
  assert.equal(await page.evaluate(() => Kit.sound.play('success')), 0, 'no sound before a gesture');
  assert.deepEqual(await probe(page), { osc: 0, vib: 0, last: null });
  await page.locator('#mascot').click();
  await page.waitForFunction(() => window.__osc > 0, null, { timeout: 2000 });
  const after = await probe(page);
  assert.ok(after.osc >= 7, `the jingle scheduled its notes (${after.osc} oscillators)`);
  assert.ok(Array.isArray(after.last) && after.last.length >= 3, `vibrated with a pattern (${JSON.stringify(after.last)})`);
  assert.deepEqual(await played(page), ['jingle']);
  assert.ok(await page.evaluate(() => Kit.sound.unlocked && Kit.sound.left() > 0), 'the tap started the sound; a line would wait for the jingle');
  const before = await probe(page);
  await page.locator('.lang-switch [data-lang=en]').click();
  await page.locator('#news-btn').click();
  await page.locator('.kit-sheet-x').click();
  assert.equal((await probe(page)).osc, before.osc, 'the language and What\'s new make no sound');
});

await test('sound: in the quiz the kit shares the music\'s AudioContext and ducks it; success, error and the top prize; Duro waits for the fanfare', {}, async (page) => {
  await page.addInitScript(audioProbe);
  await startQuiz(page);
  assert.deepEqual(await played(page), [], 'Play is an ordinary tap: no kit sound');
  await page.locator('#duro-play').click();
  await page.waitForFunction(() => window.__plays.length > 0);
  const shared = await page.evaluate(() => ({ same: Kit.sound.context === window.EcoAudio._ctx(), music: window.EcoAudio.music.playing }));
  assert.ok(shared.same, 'one AudioContext: the kit uses the music\'s');
  if ((await played(page)).includes('jingle')) { // (skipped when Duro was still greeting: never over his voice)
    assert.ok(await page.evaluate(() => window.EcoAudio._musicTarget() < window.EcoAudio._musicTarget(true)), 'the music ducks under the jingle');
  }
  await page.locator('.ans[data-oi="0"]').click();
  await page.locator('#reveal').waitFor({ state: 'visible', timeout: 4000 });
  assert.ok((await played(page)).includes('success'), 'a right answer: success');
  await page.locator('#next-btn').click();
  await page.locator('.ans:not([data-oi="0"])').first().click();
  await page.locator('#reveal').waitFor({ state: 'visible', timeout: 4000 });
  assert.ok((await played(page)).includes('error'), 'a wrong answer: error');
  // The top prize: on the last step a right answer ends the run with the fanfare, then Duro's line.
  await page.goto(QUIZ);
  await page.locator('#play-btn').click();
  await page.locator('#s-play .ans').first().waitFor();
  await page.evaluate(() => { window.QuizDebug.run.step = 15; });
  await answerRight(page);
  await page.evaluate(() => { window.__says = []; });
  await page.locator('#next-btn').click();
  await page.locator('#s-end:not([hidden])').waitFor();
  await page.waitForFunction(() => window.__plays.some((p) => p.n === 'win'), null, { timeout: 3000 });
  const win = await page.evaluate(() => window.__plays.find((p) => p.n === 'win'));
  assert.ok(win.ms > 1000, `the top prize: the win fanfare, ending on the jingle (${win.ms} ms)`);
  await page.waitForFunction(() => window.__says.length > 0, null, { timeout: win.ms + 3000 });
  const said = await page.evaluate(() => window.__says[0].t);
  assert.ok(said >= win.t + win.ms - 60, `Duro speaks after the fanfare, not over it (${Math.round(said - win.t)} ms after it began, it lasts ${win.ms})`);
});

await test('sound: muted means silent and still, the music room plays every sound, no Web Audio is a silent no-op', {}, async (page) => {
  await page.addInitScript(audioProbe);
  await page.goto(MUSIC);
  await page.locator('#play').waitFor();
  const kinds = await page.locator('#sounds [data-sound]').evaluateAll((els) => els.map((e) => e.dataset.sound));
  assert.deepEqual(kinds, ['jingle', 'win', 'success', 'error', 'lock', 'lifeline', 'cash', 'sting', 'timeout']);
  for (const n of kinds) {
    const before = (await probe(page)).osc;
    await page.locator(`#sounds [data-sound=${n}]`).click();
    assert.ok((await probe(page)).osc > before, `${n} plays`);
  }
  await fits(page, ['.sounds-panel', '#sounds .btn'], 'music room: the sounds');
  await page.locator('#mute').click(); // muted
  const m = await probe(page);
  await page.locator('#duro').click();
  assert.equal(await page.evaluate(() => Kit.sound.play('win', { again: true })), 0);
  assert.deepEqual(await probe(page), m, 'muted: no sound, no vibration');
  assert.deepEqual((await page.evaluate(() => window.__plays)).slice(-2).map((p) => p.ms), [0, 0]);
});
await test('sound: no Web Audio at all is a silent no-op, never an error', {}, async (page) => {
  await page.addInitScript(() => { localStorage.setItem('eco.muted', 'false'); delete window.AudioContext; delete window.webkitAudioContext; });
  await hub(page);
  await page.locator('#mascot').click();
  assert.equal(await page.evaluate(() => Kit.sound.play('win')), 0);
});

// ---------- kit 1.3: the share card at the end of a run (kit/share.js) ----------
// The card of a finished run, read back from its PNG: size, colours, Duro drawn, every line inside the margins.
const readCard = (page, name, runPatch, lang = 'es', dark = false) => page.evaluate(async ([name, patch, lang]) => {
  Eco.setLang(lang);
  Object.assign(window.QuizDebug.run, patch);
  const c = await Kit.share.card(Object.assign(window.QuizDebug.cardSpec(name), { mascot: (p) => Eco.mascotSVG(p) }));
  const bmp = await createImageBitmap(c.blob);
  const cv = Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const g = cv.getContext('2d'); g.drawImage(bmp, 0, 0);
  const px = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data.slice(0, 3)).join();
  const colours = new Set();
  for (let y = 5; y < bmp.height; y += 37) for (let x = 5; x < bmp.width; x += 37) colours.add(px(x, y));
  let inked = 0, total = 0;
  const m = c.layout.mascot;
  if (m) { const bg = px(3, Math.round(m.y + m.h / 2)); for (let y = m.y; y < m.y + m.h; y += 9) for (let x = m.x; x < m.x + m.w; x += 9) { total++; if (px(x, y) !== bg) inked++; } }
  const gm = c.canvas.getContext('2d'), cut = [];
  for (const b of c.layout.blocks) for (const l of b.lines) {
    gm.font = `${b.weight} ${b.size.toFixed(1)}px ${getComputedStyle(document.body).fontFamily}`;
    const w = gm.measureText(l.text).width;
    if (w > c.layout.inner + 1 || l.y + b.size / 2 > c.layout.band.y) cut.push(`${b.kind} «${l.text}» ${Math.round(w)} > ${c.layout.inner}`);
  }
  return { type: c.blob.type, w: bmp.width, h: bmp.height, colours: colours.size, mascot: m ? inked / total : 0, cut, fits: c.layout.fits,
    value: c.layout.blocks.find((b) => b.kind === 'value').lines.map((l) => l.text), words: c.layout.blocks.flatMap((b) => b.lines.map((l) => l.text)).join(' '), text: c.text, name: c.name };
}, [name, runPatch, lang]);

for (const dark of [false, true]) await test('share: the card of a run is a PNG with Duro, the prize on one line, how it ended, in ES/CA/EN; the longest still fits', { dark }, async (page) => {
  await startQuiz(page);
  const cases = [
    ['es', 'Ana', { kind: 'win', banked: 1638400, reached: 15 }, /¡Me lo he llevado todo![\s\S]*Ana · Escalón 15\/15[\s\S]*¿Me superas\?/],
    ['ca', 'WWWWWWWWWWWWWWWW', { kind: 'fall', banked: 51200, reached: 13 }, /He caigut a la xarxa de seguretat[\s\S]*Esglaó 13\/15/],
    ['es', 'Maximiliano Ruiz', { kind: 'fall', banked: 0, reached: 4 }, /He caído antes del primer seguro/],
    ['en', 'Jo', { kind: 'cash', banked: 819200, reached: 14 }, /I cashed out[\s\S]*Jo · Step 14\/15[\s\S]*Can you beat me\?/],
    ['en', 'WWWWWWWWWWWWWWWW', { kind: 'win', banked: 1638400, reached: 15 }, /I won it all!/],
  ];
  for (const [lang, name, r, words] of cases) {
    const c = await readCard(page, name, r, lang);
    const where = `${lang} ${r.kind} ${name}`;
    assert.equal(c.type, 'image/png');
    assert.deepEqual([c.w, c.h], [1080, 1350], `${where}: portrait`);
    assert.ok(c.colours >= 6, `${where}: not blank (${c.colours} colours)`);
    assert.ok(c.mascot > 0.15, `${where}: Duro is drawn (${Math.round(c.mascot * 100)} %)`);
    assert.ok(c.fits, `${where}: it fits`);
    assert.deepEqual(c.cut, [], `${where}: nothing cut`);
    assert.equal(c.value.length, 1, `${where}: the prize on one line (${JSON.stringify(c.value)})`);
    assert.match(c.words, words, where);
    assert.equal(c.name, 'economics-game-share.png');
    assert.match(c.text, new RegExp(`\\?n=${encodeURIComponent(name).replace(/%20/g, '\\+')}&p=${r.banked}&s=${r.reached}$`), `${where}: the text carries the challenge link`);
  }
});

await test('share: at the end, Save & share opens the card; with no navigator.share (GitHub\'s Linux Chrome) Save downloads it and copies the text', {}, async (page) => {
  await page.addInitScript(() => {
    delete navigator.share; delete navigator.canShare; delete Navigator.prototype.share; delete Navigator.prototype.canShare;
    window.__copied = [];
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s) => { window.__copied.push(s); } } });
  });
  await startQuiz(page);
  await page.locator('.ans:not([data-oi="0"])').first().click();
  await page.locator('#reveal').waitFor({ state: 'visible', timeout: 4000 });
  await page.locator('#next-btn').click();
  await page.locator('#s-end:not([hidden])').waitFor();
  await page.locator('#name-in').fill('Ana');
  await page.locator('#name-form button[type=submit]').click();
  await page.locator('.kit-share .kit-sh-img').waitFor();
  assert.equal(await page.locator('.kit-sh-share').count(), 0, 'no Share button where the browser cannot share');
  assert.equal(await page.locator('.kit-sh-img').evaluate((i) => [i.naturalWidth, i.naturalHeight].join('×')), '1080×1350');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.kit-sh-save').click()]);
  assert.equal(dl.suggestedFilename(), 'economics-game-share.png');
  const buf = readFileSync(await dl.path());
  assert.deepEqual([buf.readUInt32BE(16), buf.readUInt32BE(20)], [1080, 1350], 'the downloaded PNG');
  await page.locator('.kit-sh-msg:not([hidden])').waitFor();
  const copied = await page.evaluate(() => window.__copied);
  assert.equal(copied.length, 1);
  assert.match(copied[0], /^🪙 Ana: 0 € en «¿Te lo llevas\?» \(escalón 1\/15\)\. ¿Me superas\? http:\/\/[^ ]+\/games\/quiz\/\?n=Ana&p=0&s=1$/);
  await page.locator('.kit-sheet-x').click();
  assert.equal((await stored(page, 'quiz.scores')).length, 1, 'and the run went into the ranking');
});

await test('share: where the phone can share files, Share sends the card as one PNG with the challenge link', {}, async (page) => {
  await page.addInitScript(() => {
    window.__shared = [];
    navigator.canShare = (d) => !!(d && d.files && d.files.length);
    navigator.share = async (d) => { window.__shared.push({ files: (d.files || []).map((f) => [f.name, f.type, f.size]), text: d.text }); };
  });
  await startQuiz(page);
  await answerRight(page);
  await page.locator('#next-btn').click();
  await page.locator('#cash-btn:not([disabled])').click();
  await page.locator('#s-end:not([hidden])').waitFor({ timeout: 4000 });
  await page.locator('#name-in').fill('Ana');
  await page.locator('#name-form button[type=submit]').click();
  await page.locator('.kit-sh-share:not([disabled])').click();
  await page.waitForFunction(() => window.__shared.length === 1, null, { timeout: 3000 });
  const [sh] = await page.evaluate(() => window.__shared);
  assert.deepEqual(sh.files.map((f) => f.slice(0, 2)), [['economics-game-share.png', 'image/png']]);
  assert.ok(sh.files[0][2] > 20000, 'a real image');
  assert.match(sh.text, /Ana: 100 €.*\?n=Ana&p=100&s=1$/);
});

// ---------- updates and offline (a real service worker) ----------
await test('service worker: cache named after the version, old cache deleted, an update waits for the game and reloads once, offline', { sw: true }, async (page, ctx) => {
  bumped = false;
  await hub(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
  await page.evaluate(() => { window.__same = 1; });
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.__same), 1, 'the first install does not reload the page');
  assert.deepEqual(await page.evaluate(() => caches.keys().then((k) => k.filter((x) => !x.endsWith('-speech')))), [`${ID}-${VERSION}`], 'one cache, named after the version (besides the voice clips\' own)');
  // A page opened with the worker already in charge (the first session is tested below).
  await page.evaluate(() => caches.open('eco-v11')); // a cache left by an older release
  await startQuiz(page);
  await page.evaluate(() => { window.__same = 1; });
  bumped = true; // a new release is out
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // the app comes back to the screen
  await page.waitForFunction((v) => navigator.serviceWorker.controller && caches.keys().then((k) => k.includes(v)), `${ID}-${VERSION}-next`, { timeout: 8000, polling: 200 });
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__same), 1, 'no reload in the middle of a run');
  const reloaded = page.waitForEvent('load', { timeout: 5000 });
  await page.locator('#quit-btn').click();
  await page.locator('#quit-yes').click(); // back on the start screen: the game is free
  await reloaded;
  await page.locator('#play-btn').waitFor();
  assert.equal(await page.evaluate(() => window.__same), undefined, 'reloaded once the game was over');
  assert.deepEqual(await page.evaluate(() => caches.keys().then((k) => k.filter((x) => !x.endsWith('-speech')))), [`${ID}-${VERSION}-next`], 'the old caches are gone');
  // The newer sw.js stays on the server: going back to the old one now would be one more release, and another reload.
  await ctx.setOffline(true);
  await page.goto(URL_);
  await page.locator('#grid .card').waitFor();
  assert.equal(await newsIn(page), NEWS.length, 'offline, What\'s new (data/news.json) loads from the cache');
  await page.goto(QUIZ);
  assert.equal(await page.evaluate(() => window.QuizDebug.bankSize()), 150, 'offline, the quiz and its questions load from the cache');
  await ctx.setOffline(false);
  bumped = false;
});

await test('service worker: an update released during the first session still applies, after the run', { sw: true }, async (page) => {
  // The player opens the quiz for the first time (no worker yet), plays, and a release comes out meanwhile.
  bumped = false;
  await page.goto(QUIZ);
  await page.locator('#play-btn').waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
  await page.evaluate(() => { window.__same = 1; });
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.__same), 1, 'the first install does not reload the page');
  await page.locator('#play-btn').click(); // same page, no navigation: a run in progress
  await page.locator('#s-play .ans').first().waitFor();
  bumped = true; // a new release is out
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // the app comes back to the screen
  await page.waitForFunction((v) => caches.keys().then((k) => k.includes(v)), `${ID}-${VERSION}-next`, { timeout: 8000, polling: 200 });
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__same), 1, 'no reload in the middle of a run');
  const reloaded = page.waitForEvent('load', { timeout: 5000 });
  await page.locator('#quit-btn').click();
  await page.locator('#quit-yes').click(); // back on the start screen: the game is free
  await reloaded;
  await page.locator('#play-btn').waitFor();
  assert.equal(await page.evaluate(() => window.__same), undefined, 'reloaded once the run was over, in the same session');
  await page.evaluate(() => { window.__same = 2; });
  await page.waitForTimeout(600);
  assert.equal(await page.evaluate(() => window.__same), 2, 'and only once');
  bumped = false;
});

await browser.close();
await server.close();
console.log(`test-browser: ${passed} passed${failed ? `, ${failed} FAILED` : ''}`);
if (failed) process.exit(1);
