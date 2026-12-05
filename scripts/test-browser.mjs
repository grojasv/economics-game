// The app in a real browser (Google Chrome through playwright-core): node scripts/test-browser.mjs [words in a test's name]
// Needs `npm install` once (dev tooling only: the app itself has no dependencies) and Google Chrome.
// Adapted from the RV Labs skeleton's test. It tests what the app does today:
// the intro on the hub (plays, covers the hub from the first frame, a tap skips it, no replay, ?intro, reduced motion,
// not on a game page), the language switch, the hub (footer, What's new, install tip), the quiz (start, a question,
// the explanation, a lifeline, cash out, the end screen, the ranking), the music room, Duro's arms and legs in light
// and dark, the service worker (cache name, the old cache deleted, an update reloads once and waits while a game is on,
// also in the first session, offline), and that nothing is cut off or wider than the screen at 320×568 and 390×844
// in light and dark, the end screen in all three languages. Any page error or console error fails a test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, ROOT } from './serve.mjs';

let chromium;
try { ({ chromium } = await import('playwright-core')); } catch { console.error('playwright-core is missing: run `npm install` first'); process.exit(1); }

const ID = 'economics-game';
const STORE = 'eco'; // the app's storage prefix
const VERSION = readFileSync(join(ROOT, 'shared/app.js'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
let bumped = false; // the update test flips this to serve a newer sw.js
const server = await serve({ rewrite: (file, body) => (bumped && file === '/sw.js' ? body.toString().replace(/const CACHE = '([^']+)'/, "const CACHE = '$1-next'") : body) });
const URL_ = server.url, QUIZ = `${URL_}games/quiz/`, MUSIC = `${URL_}music/`;
const browser = await chromium.launch({ channel: 'chrome' });

let passed = 0, failed = 0;
const only = process.argv.slice(2).join(' ');
async function test(name, { width = 390, height = 844, dark = false, motion = 'no-preference', sw = false } = {}, fn) {
  if (only && !name.includes(only)) return;
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', reducedMotion: motion, locale: 'es-ES', hasTouch: true, serviceWorkers: sw ? 'allow' : 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // Muted, so the test makes no noise. The share sheet is a stub (a real one would open a system dialog).
  // The first-frame probe records whether the intro layer is there as soon as the hub can be drawn.
  await page.addInitScript((store) => {
    if (!sessionStorage.getItem('test.init')) { sessionStorage.setItem('test.init', '1'); localStorage.setItem(`${store}.muted`, 'true'); }
    navigator.share = async () => {}; navigator.canShare = () => true;
    const probe = () => { // the first frame in which the hub exists: is the intro layer already over it?
      // kit/intro.js decides in <head>: the class intro on <html> hides the hub until the layer is drawn.
      const wrap = document.querySelector('.wrap');
      if (wrap) window.__firstFrame = { intro: !!document.getElementById('intro') || (document.documentElement.classList.contains('intro') && getComputedStyle(wrap).visibility === 'hidden') };
      else requestAnimationFrame(probe);
    };
    requestAnimationFrame(probe);
  }, STORE);
  try {
    await fn(page, ctx);
    assert.deepEqual(errors, [], 'page errors');
    passed++;
  } catch (e) { failed++; console.error(`✗ ${name} (${width}×${height}${dark ? ' dark' : ''})\n  ${e.message.split('\n').slice(0, 8).join('\n  ')}\n  ${(e.stack || '').split('\n').find((l) => l.includes('test-browser.mjs:')) || ''}`); }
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
const HUB = ['.top', '.brand', '.lang-switch', '#news-btn', '.hero', '#mascot', '.bubble', '.section-title', '#grid .card', 'footer .row', 'footer .version', 'footer .rv', '#backup-link'];
const BAR = ['.lang-switch', '#sound-btn'];

// ---------- every screen at both phone sizes, light and dark ----------
for (const [width, height] of [[320, 568], [390, 844]]) for (const dark of [false, true]) {
  await test('screens fit: hub, What\'s new, quiz start, question, explanation, end, ranking, music room', { width, height, dark }, async (page) => {
    await hub(page);
    await fits(page, HUB, 'hub');
    await page.locator('#news-btn').click();
    await page.locator('.kit-news-sheet .kit-news li').first().waitFor();
    await fits(page, ['.kit-news-sheet', '.kit-news li', '.kit-news p', '.kit-sheet-x', '.kit-clog-link a'], 'What\'s new');
    await page.locator('.kit-sheet-x').click();
    await page.locator('#backup-link').click();
    await page.locator('.kit-backup .kit-bk-export').waitFor();
    await fits(page, ['.kit-backup', '.kit-bk-hint', '.kit-bk-export', '.kit-bk-import', '.kit-sheet-x'], 'Your data');
    await page.goto(QUIZ);
    await page.locator('#play-btn').waitFor();
    await fits(page, [...BAR, '.start-hero', '.start-lead', '#play-btn', '#rank-btn', '.switch'], 'quiz start');
    await onScreen(page, ['#play-btn'], 'quiz start: Play is on screen');
    await page.locator('#play-btn').click();
    await page.locator('#s-play .ans').first().waitFor();
    await fits(page, ['.stake', '.ladder', '#timer', '.qcard', '.qtext', '.ans', '.lifelines', '#cash-btn'], 'question');
    await onScreen(page, ['.ans', '#cash-btn'], 'question: the answers and Cash out are on screen');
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
const luminance = (rgb) => { const [r, g, b] = rgb.match(/\d+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
async function limbs(page, host, where, dark) {
  const { strokes, paper } = await page.evaluate((h) => ({
    strokes: [...document.querySelectorAll(`${h} .duro-arm, ${h} .duro-leg`)].map((e) => getComputedStyle(e).stroke),
    paper: getComputedStyle(document.body).backgroundColor,
  }), host);
  assert.equal(strokes.length, 4, `${where}: two arms and two legs`);
  for (const s of strokes) {
    if (dark) assert.ok(contrast(s, paper) >= 4.5, `${where}: Duro's limbs (${s}) stand out on the paper (${paper}), contrast ${contrast(s, paper).toFixed(1)}`);
    else assert.equal(s, 'rgb(58, 42, 18)', `${where}: in light Duro is drawn as always`);
  }
}
for (const dark of [false, true]) {
  await test('Duro: arms and legs visible on the hub, the intro, the quiz and the music room', { dark }, async (page) => {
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

// ---------- the hub ----------
await test('hub: footer, What\'s new and its dot, a tap on Duro', {}, async (page) => {
  await hub(page);
  assert.equal((await page.locator('footer .version').innerText()).trim(), `v${VERSION}`, 'the footer shows the version');
  const rv = page.locator('footer a.rv');
  assert.equal(await rv.getAttribute('href'), 'https://rvlabs.app/');
  assert.equal((await rv.innerText()).trim(), 'RV Labs');
  assert.match(await page.locator('#changelog-link').getAttribute('href'), /\/CHANGELOG\.md$/);
  assert.equal(await page.locator('#news-btn .dot').count(), 0, 'a first visit: nothing is new to a new player, no dot');
  // A returning player (who ran an earlier version) but never opened What's new: the newest entry is news.
  await page.evaluate((s) => { localStorage.removeItem(`${s}.newsSeen`); localStorage.setItem(`${s}.lastVersion`, '"0.4.4"'); }, STORE);
  await page.reload();
  await page.locator('#grid .card').waitFor();
  assert.equal(await page.locator('#news-btn .dot').count(), 1, 'unseen news: a dot on the button');
  await page.locator('#news-link').click();
  assert.ok(await page.locator('dialog.kit-news-sheet').evaluate((d) => d.open), 'What\'s new opens');
  assert.equal(await page.locator('.kit-news li').count(), (await page.evaluate(() => window.ECO_NEWS.length)), 'every entry');
  assert.match(await page.locator('.kit-clog-link a').getAttribute('href'), /github\.com\/grojasv\/economics-game\/blob\/main\/CHANGELOG\.md$/, 'the technical changelog, on GitHub');
  await page.locator('.kit-sheet-x').click();
  assert.equal(await page.locator('#news-btn .dot').count(), 0, 'seen news: no dot');
  await page.reload();
  await page.locator('#grid .card').waitFor();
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
  assert.match(await page.locator('#challenge').innerText(), /Ana.*51\.200 €/);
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

// ---------- the music room ----------
await test('music room: opens, the step slider and the toggles answer', {}, async (page) => {
  await page.goto(MUSIC);
  await page.locator('#play').waitFor();
  await page.locator('#step').fill('15');
  assert.equal((await page.locator('#step-n').innerText()).trim(), '15');
  await page.locator('#danger').click();
  assert.equal(await page.locator('#danger').getAttribute('aria-pressed'), 'true');
});

// ---------- updates and offline (a real service worker) ----------
await test('service worker: cache named after the version, old cache deleted, an update waits for the game and reloads once, offline', { sw: true }, async (page, ctx) => {
  bumped = false;
  await hub(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
  await page.evaluate(() => { window.__same = 1; });
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.__same), 1, 'the first install does not reload the page');
  assert.deepEqual(await page.evaluate(() => caches.keys()), [`${ID}-${VERSION}`], 'one cache, named after the version');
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
  assert.deepEqual(await page.evaluate(() => caches.keys()), [`${ID}-${VERSION}-next`], 'the old caches are gone');
  // The newer sw.js stays on the server: going back to the old one now would be one more release, and another reload.
  await ctx.setOffline(true);
  await page.goto(URL_);
  await page.locator('#grid .card').waitFor();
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
