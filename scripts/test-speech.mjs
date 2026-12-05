// Duro's voice (kit/speech.js, shared/audio.js, games/quiz/lines.js): node scripts/test-speech.mjs
// 1. In Node: what the quiz says is all recorded in Spanish (every line, every question and hint, as speech/phrases.mjs lists
//    them), and the spoken forms build whole sentences.
// 2. Real Chrome, on the quiz: a line with clips plays them in a row (the greeting, the step and the question), the phone's voice
//    stays quiet and the music ducks while he speaks; a line without clips (Catalan) is read by the best phone voice; a clip that
//    cannot be fetched falls back to the phone; the reactions to right and wrong answers, the helps, cash out and the end; "read the
//    questions aloud" off; mute silences him, also mid-sentence, and is remembered; the voice picker remembers the choice.
//    The phone's voices are faked (a headless Chrome has none) and the clips are a silent WAV, so the test makes no noise.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { serve, ROOT } from './serve.mjs';

const Speech = createRequire(import.meta.url)(join(ROOT, 'kit/speech.js'));
let passed = 0, failed = 0;
const fail = (name, e) => { failed++; console.error(`✗ ${name}\n  ${String(e.message).split('\n').slice(0, 8).join('\n  ')}`); };
function test(name, fn) { try { fn(); passed++; } catch (e) { fail(name, e); } }

// ---------- 1. Node ----------
const ctx = vm.createContext({ window: {}, self: {} });
for (const f of ['a', 'b', 'c', 'd', 'e'].map((x) => `games/quiz/questions-${x}.js`).concat('games/quiz/lines.js')) vm.runInContext(readFileSync(join(ROOT, f), 'utf8'), ctx);
const LINES = ctx.self.ECO_LINES, BANK = ctx.window.ECO_QUESTIONS;
const manifest = JSON.parse(readFileSync(join(ROOT, 'speech/manifest.json'), 'utf8'));
const recorded = (text) => Speech.sentences(text).every((s) => manifest.clips.es[Speech.key(s)]);
test('the recordings are complete (kit/tools/speech.mjs --check)', () => {
  execFileSync('node', [join(ROOT, 'kit/tools/speech.mjs'), '--check'], { cwd: ROOT, stdio: 'pipe' });
});
test('every Spanish line of the host is recorded', () => {
  for (const [k, pool] of Object.entries(LINES)) for (const l of pool) assert.ok(recorded(l.es), `${k}: ${l.es}`);
});
test('every question and hint is recorded in Spanish, in its spoken form', () => {
  for (const q of BANK) {
    assert.ok(recorded(q.sayEs || q.q.es), `${q.id}: ${q.sayEs || q.q.es}`);
    assert.ok(recorded(q.hintSayEs || q.hint.es), `${q.id} hint`);
  }
});
test('a spoken form is the written one in words: no sentence cut inside a number', () => {
  const q = BANK.find((x) => x.id === 'a-04');
  assert.deepEqual(Speech.sentences(q.q.es).slice(0, 2), ['Guardas 1.', '000 € en un cajón durante un año y la inflación es del 4 %.'], 'why sayEs exists');
  assert.deepEqual(Speech.sentences(q.sayEs), ['Guardas mil euros en un cajón durante un año y la inflación es del cuatro por ciento.', '¿Qué ocurre?']);
});
test('the clips stay small: under 10 MB in all', () => {
  const { statSync } = createRequire(import.meta.url)('node:fs');
  const bytes = Object.values(manifest.clips.es).reduce((s, f) => s + statSync(join(ROOT, 'speech', f)).size, 0);
  assert.ok(bytes < 10e6, `${(bytes / 1e6).toFixed(1)} MB`);
});

// ---------- 2. the browser ----------
let chromium;
try { ({ chromium } = await import('playwright-core')); } catch { console.error('playwright-core is missing: run `npm install` first'); process.exit(1); }
const V = (name, lang, voiceURI = name) => ({ name, lang, voiceURI, localService: true, default: false });
const VOICES = [V('Eddy', 'es-ES', 'com.apple.eloquence.es-ES.Eddy'), V('Mónica', 'es-ES', 'com.apple.voice.compact.es-ES.Monica'),
  V('Paulina', 'es-MX', 'com.apple.voice.compact.es-MX.Paulina'), V('Montse', 'ca-ES', 'com.apple.voice.compact.ca-ES.Montserrat'), V('Daniel', 'en-GB')];
// The real keys, each to a silent WAV (the real clips are AAC: a WAV keeps the test fast and quiet).
const clips = Object.fromEntries(Object.keys(manifest.clips.es).map((k) => [k, `es/${k}-test.wav`]));
function wav(seconds = 0.08) { // silent, 8-bit mono
  const n = Math.round(8000 * seconds), b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}
const server = await serve();
const QUIZ = `${server.url}games/quiz/`;
const browser = await chromium.launch({ channel: 'chrome' });
async function quiz(c, { clipsFail = false, store = {} } = {}) {
  const page = await c.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) page.errors.push(m.text()); });
  await page.route('**/speech/manifest.json', (r) => r.fulfill({ json: { clips: { es: clips } } }));
  await page.route('**/speech/es/*', (r) => (clipsFail ? r.abort() : r.fulfill({ body: wav(), contentType: 'audio/wav' })));
  // The phone's voices, and what was said and played: window.__said, window.__played.
  await page.addInitScript(({ voices, store }) => {
    if (!sessionStorage.getItem('test.init')) {
      sessionStorage.setItem('test.init', '1');
      localStorage.setItem('eco.quiz.timer', 'false'); // no clock: the test takes its time
      for (const [k, v] of Object.entries(store)) localStorage.setItem(`eco.${k}`, JSON.stringify(v));
    }
    window.__said = []; window.__played = [];
    const fake = {
      speaking: false, getVoices: () => voices, cancel() {}, addEventListener() {},
      speak(u) { if (u.text.trim()) window.__said.push({ text: u.text, voice: u.voice && u.voice.name, lang: u.lang }); setTimeout(() => u.onend && u.onend(), 60); },
    };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
    window.SpeechSynthesisUtterance = function (text) { this.text = text; this.rate = 1; this.pitch = 1; this.volume = 1; }; // the real one refuses a fake voice
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (this.src.startsWith('blob:')) window.__played.push(this.src); return play.call(this); };
  }, { voices: VOICES, store });
  await page.goto(QUIZ);
  await page.locator('#play-btn').waitFor();
  return page;
}
async function browserTest(name, fn) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'es-ES', hasTouch: true, serviceWorkers: 'block' });
  try { await fn(c); passed++; } catch (e) { fail(name, e); }
  await c.close();
}
const sentences = (t) => Speech.sentences(t).length;
// Wait until Duro has started a line (more clips than n, or a phone line) and finished it.
async function spoke(page, n = 0) {
  await page.waitForFunction((k) => window.__played.length > k || window.__said.length, n, { timeout: 8000 });
  await quiet(page);
  return page.evaluate(() => window.__played.length);
}
const quiet = (page) => page.waitForFunction(() => !Kit.speech.talking && !document.body.classList.contains('talking'), null, { timeout: 8000 });
const played = (page) => page.evaluate(() => window.__played.length);
const said = (page) => page.evaluate(() => window.__said.map((s) => s.text));
const question = (page) => page.evaluate(() => window.QuizDebug.run.q);
const stepLine = (n, l = 'es') => LINES.step[n - 1][l];

await browserTest('Play: the greeting, the step and the question play as clips in a row; the music ducks; the phone stays quiet', async (c) => {
  const page = await quiz(c);
  await page.locator('#play-btn').click();
  await page.waitForFunction(() => Kit.speech.talking);
  assert.equal(await page.evaluate(() => document.body.classList.contains('talking')), true, 'Duro\'s mouth moves');
  const q = await question(page);
  await quiet(page);
  const greet = LINES.greet.map((l) => sentences(l.es));
  const n = await played(page), rest = sentences(stepLine(1)) + sentences(q.sayEs || q.q.es);
  assert.ok(greet.some((g) => g + rest === n), `one clip per sentence: ${n} clips for a greeting, the step and the question`);
  assert.deepEqual(await said(page), [], 'the phone\'s voice stays quiet');
  assert.deepEqual(page.errors, []);
});
await browserTest('the music ducks under the voice and comes back after', async (c) => {
  const page = await quiz(c);
  await page.locator('#play-btn').click();
  await page.waitForFunction(() => Kit.speech.talking);
  const full = await page.evaluate(() => window.EcoAudio._musicTarget(true));
  assert.equal(await page.evaluate(() => window.EcoAudio._musicTarget()), full * 0.25, 'while he speaks, the music is a quarter as loud');
  await quiet(page);
  assert.equal(await page.evaluate(() => window.EcoAudio._musicTarget()), full, 'and back to full after');
});
await browserTest('Catalan: the phone\'s best voice reads the whole line, never a Spanish clip', async (c) => {
  const page = await quiz(c, { store: { lang: 'ca' } });
  await page.locator('#play-btn').click();
  await page.waitForFunction(() => window.__said.length === 1);
  const q = await question(page);
  const s = await page.evaluate(() => window.__said[0]);
  assert.ok(s.text.endsWith(`${stepLine(1, 'ca')} ${q.q.ca}`), `the step and the question: ${s.text}`);
  assert.equal(s.voice, 'Montse');
  assert.equal(s.lang, 'ca-ES');
  assert.equal(await played(page), 0);
});
await browserTest('a right answer, a wrong one, the helps, cash out and the end: each has its line, recorded', async (c) => {
  const page = await quiz(c);
  await page.locator('#play-btn').click();
  await spoke(page);
  let n = await played(page);
  const at = () => spoke(page, n);
  await page.locator('.ans[data-oi="0"]').click();
  await page.locator('#reveal').waitFor({ state: 'visible' });
  assert.ok(await at() > n, 'a right answer: Duro reacts');
  n = await played(page);
  await page.locator('#next-btn').click();
  assert.ok(await at() > n, 'the next step is announced');
  n = await played(page);
  await page.locator('#ll-5050').click();
  assert.ok(await at() > n, '50:50');
  n = await played(page);
  await page.locator('#ll-duro').click();
  const q = await question(page);
  assert.equal(await at(), n + sentences(LINES.hint[0].es) + sentences(q.hintSayEs || q.hint.es), 'Ask Duro: he gives the hint aloud');
  n = await played(page);
  await page.locator('#ll-market').click();
  assert.equal(await at(), n + sentences(LINES.market[0].es), 'Ask the market');
  n = await played(page);
  await page.locator('#cash-btn').click();
  await page.locator('#s-end:not([hidden])').waitFor();
  await page.waitForTimeout(400);
  assert.ok(await at() > n, 'cash out: walking away with the money');
  assert.deepEqual(await said(page), [], 'all of it recorded');
  // A wrong answer and the end of the game.
  n = await played(page);
  await page.locator('#again-btn').click();
  await spoke(page, n);
  const wrongStart = await played(page);
  await page.locator('.ans:not([data-oi="0"])').first().click();
  await page.locator('#reveal').waitFor({ state: 'visible' });
  assert.ok(await spoke(page, wrongStart) > wrongStart, 'a wrong answer: Duro reacts');
  n = await played(page);
  await page.locator('#next-btn').click();
  await page.locator('#s-end:not([hidden])').waitFor();
  await page.waitForTimeout(400);
  assert.equal(await at(), n + sentences(LINES.zero[0].es), 'the end of the game: nothing banked');
  assert.deepEqual(await said(page), []);
  assert.deepEqual(page.errors, []);
});
await browserTest('"read the questions aloud" off: only the step is said; the setting is remembered', async (c) => {
  const page = await quiz(c);
  await page.locator('#read-opt').uncheck();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('eco.quiz.read'))), false);
  await page.locator('#play-btn').click();
  await spoke(page);
  const greet = LINES.greet.map((l) => sentences(l.es));
  const n = await played(page);
  assert.ok(greet.some((g) => g + sentences(stepLine(1)) === n), `the greeting and the step, no question (${n} clips)`);
  await page.reload();
  assert.equal(await page.locator('#read-opt').isChecked(), false);
});
await browserTest('a clip that cannot be fetched: the phone reads the line', async (c) => {
  const page = await quiz(c, { clipsFail: true });
  await page.locator('#play-btn').click();
  await page.waitForFunction(() => window.__said.length === 1);
  assert.equal(await page.evaluate(() => window.__said[0].voice), 'Mónica', 'the best Spanish voice, not the first by name');
});
await browserTest('mute: silent from the start, stops him mid-sentence, remembered; the app works muted', async (c) => {
  const page = await quiz(c, { store: { muted: true } });
  await page.locator('#play-btn').click();
  await page.locator('.ans[data-oi="0"]').click();
  await page.locator('#reveal').waitFor({ state: 'visible' });
  await page.waitForTimeout(300);
  assert.deepEqual(await page.evaluate(() => [window.__played.length, window.__said.length]), [0, 0], 'muted: nothing said');
  await page.locator('#next-btn').click();
  await page.locator('#sound-btn-2').click(); // sound on
  await page.locator('#ll-duro').click();
  await page.waitForFunction(() => Kit.speech.talking);
  await page.locator('#sound-btn-2').click(); // and off, mid-sentence
  assert.equal(await page.evaluate(() => Kit.speech.talking), false, 'muting stops him at once');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('eco.muted'))), true, 'remembered');
  const n = await played(page);
  await page.locator('#ll-5050').click();
  await page.waitForTimeout(300);
  assert.equal(await played(page), n, 'muted again: nothing more');
});
await browserTest('nothing is said before the first tap', async (c) => {
  const page = await quiz(c);
  await page.waitForTimeout(600);
  assert.deepEqual(await page.evaluate(() => [window.__played.length, window.__said.length, Kit.speech.talking]), [0, 0, false]);
});
await browserTest('the voice picker lists the phone\'s voices best first and remembers the choice', async (c) => {
  const page = await quiz(c);
  await page.locator('#voice-box summary').click();
  await page.locator('#voice-pick select').waitFor();
  assert.deepEqual(await page.locator('#voice-pick option').allTextContents().then((o) => o.slice(0, 3).map((s) => s.trim())), ['Automática: Mónica', 'Mónica', 'Paulina (es-MX)']);
  await page.locator('#voice-pick select').selectOption({ label: 'Paulina (es-MX)' });
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('eco.voice.es'))), 'com.apple.voice.compact.es-MX.Paulina');
  await page.locator('#voice-pick .kit-sp-try').click();
  await page.waitForFunction(() => window.__said.length === 1);
  assert.equal(await page.evaluate(() => window.__said[0].voice), 'Paulina');
  assert.deepEqual(page.errors, []);
});

await browser.close();
await server.close();
console.log(`test-speech: ${passed} passed${failed ? `, ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
