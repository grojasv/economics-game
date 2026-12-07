// Checks the data, the strings, the version and the offline list: node scripts/validate.mjs
// In the style of the RV Labs skeleton's validate.mjs, adapted to this hub (shared/app.js, games/, games.js, data/news.json).
// - every { es, ca, en } string in the scripts and the pages' inline scripts has all three languages, in that order
// - the quiz's question bank (games/quiz/questions-*.js): ids, categories, tiers, syllabus tags, four options, all three languages
// - what Duro says aloud: games/quiz/lines.js has every pool in three languages, the 15 steps; a Spanish question or hint written
//   with figures or symbols the recorded voice would misread ("1.000 €", "4 %", "PIB") has a spoken form (sayEs, hintSayEs)
// - games.js and data/news.json are well formed (the hub fetches What's new from data/news.json; nothing loads a news.js)
// - one version in shared/app.js, the newest CHANGELOG.md entry and the service worker's cache name economics-game-<version>
// - every file in the service worker's PRECACHE exists, and every local file a page loads is in PRECACHE
// - index.html has the tags in the skeleton's docs/CONVENTIONS.md, icons/og.png is 1200 × 630, and the icons are the ones kit/tools/icons.mjs makes
// The recordings themselves are checked by node kit/tools/speech.mjs --check (in npm test).
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { checkIcons } from '../kit/tools/icons.mjs';
import { langProblems } from '../kit/tools/langs.mjs';
import { bubbleProblems } from '../kit/tools/bubble.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const json = (f) => JSON.parse(read(f));
const LANGS = ['es', 'ca', 'en'];
const ID = 'economics-game'; // the repo: the cache name, the intro key and package.json
const STORE = 'eco';         // the older storage prefix the app keeps (moving players' data needs a migration)
const errors = [];
const err = (m) => errors.push(m);
const tri = (o, where) => { for (const l of LANGS) if (!o || typeof o[l] !== 'string' || !o[l].trim()) err(`${where}: missing ${l}`); };
// Runs a data file (window.X = …) in a sandbox and returns its window.
function load(...files) {
  const ctx = vm.createContext({ window: {} });
  for (const f of files) vm.runInContext(read(f), ctx, { filename: f });
  return ctx.window;
}

// ---------- every { es: …, ca: …, en: … } in the scripts is complete ----------
const pages = ['index.html', 'games/quiz/index.html', 'music/index.html'];
const scriptFiles = ['games.js', 'shared/app.js', 'shared/audio.js',
  ...readdirSync(join(root, 'games/quiz')).filter((f) => f.endsWith('.js')).map((f) => `games/quiz/${f}`)];
const inline = (page) => [...read(page).matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
const STR = String.raw`('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\x60(?:[^\x60\\]|\\.)*\x60)`;
const full = new RegExp(String.raw`\{\s*es:\s*${STR},\s*ca:\s*${STR},\s*en:\s*${STR},?\s*\}`, 'g');
for (const [f, src] of [...scriptFiles.map((f) => [f, read(f)]), ...pages.map((p) => [`${p} (inline script)`, inline(p)])]) {
  const opened = (src.match(/\{\s*es:/g) || []).length, complete = [...src.matchAll(full)];
  if (opened !== complete.length) err(`${f}: ${opened - complete.length} string(s) without all of es, ca, en (in that order)`);
  for (const m of complete) if (m.slice(1).some((s) => s.length <= 2)) err(`${f}: empty translation near ${m[0].slice(0, 40)}`);
}

// ---------- the quiz's question bank ----------
const qFiles = readdirSync(join(root, 'games/quiz')).filter((f) => /^questions-[a-z]\.js$/.test(f)).sort().map((f) => `games/quiz/${f}`);
const BANK = load(...qFiles).ECO_QUESTIONS || [];
const CATS = ['A', 'B', 'C', 'D', 'E'], TIERS = [1, 2, 3];
const ids = new Set(), count = {};
for (const q of BANK) {
  const w = `question ${q.id}`;
  if (!/^[a-e]-\d{2,3}$/.test(q.id || '') || ids.has(q.id)) err(`${w}: id missing, not like a-01 or repeated`);
  ids.add(q.id);
  if (!CATS.includes(q.cat)) err(`${w}: cat must be one of ${CATS.join(', ')}`);
  else if (q.id[0] !== q.cat.toLowerCase()) err(`${w}: the id does not start with its category ${q.cat}`);
  if (!TIERS.includes(q.tier)) err(`${w}: tier must be 1, 2 or 3`);
  if (!/^(ECO|EEAE|EDMN)-[A-E]\d?$/.test(q.src || '')) err(`${w}: src must be a syllabus tag from docs/curriculum.md (ECO-A, EEAE-A1…)`);
  for (const k of ['topic', 'q', 'why', 'hint']) tri(q[k], `${w} ${k}`);
  if (!Array.isArray(q.options) || q.options.length !== 4) err(`${w}: needs exactly 4 options (the first is the right one)`);
  else {
    q.options.forEach((o, i) => tri(o, `${w} option ${i + 1}`));
    for (const l of LANGS) if (new Set(q.options.map((o) => o?.[l])).size !== 4) err(`${w}: two options are the same in ${l}`);
  }
  count[`${q.cat}${q.tier}`] = (count[`${q.cat}${q.tier}`] || 0) + 1;
}
// What Duro reads aloud. In Spanish it is recorded sentence by sentence: "1.000" would be cut at its dot into two sentences,
// and "€", "%", "=", "×" or capital letters are read badly, so those texts carry a spoken form written out in words.
const unspeakable = (t) => /\d\.\d|[€%$\/₂=×]|\b[A-ZÁÉÍÓÚ]{2,}\b|«[A-Z]»|\+/.test(t);
for (const q of BANK) {
  for (const [k, say] of [['q', 'sayEs'], ['hint', 'hintSayEs']]) {
    if (q[say] != null && (typeof q[say] !== 'string' || /\d|[€%$\/₂]/.test(q[say]))) err(`question ${q.id} ${say}: write the spoken form in words, with no figures or symbols`);
    if (q[say] == null && q[k] && unspeakable(q[k].es || '')) err(`question ${q.id} ${k}: the Spanish has figures or symbols the voice misreads; add ${say} (the same text in words)`);
  }
}
const LINES = (() => { const c = vm.createContext({ window: {}, self: {} }); vm.runInContext(read('games/quiz/lines.js'), c); return c.self.ECO_LINES; })() || {};
for (const k of ['greet', 'step', 'risk', 'right', 'safe', 'top', 'wrong', 'timeUp', 'fifty', 'hint', 'market', 'cash', 'win', 'fall', 'zero']) {
  if (!Array.isArray(LINES[k]) || !LINES[k].length) err(`games/quiz/lines.js: no ${k} lines`);
  else LINES[k].forEach((l, i) => { tri(l, `lines ${k} ${i + 1}`); if (/\d/.test(l.es || '')) err(`lines ${k} ${i + 1}: numbers in words, so the voice says them right`); });
}
if ((LINES.step || []).length !== 15) err('games/quiz/lines.js: step needs one line per step (15)');

// No two questions test the same thing. These pairs once did (0.7.4 rewrote one of each): they must not share a topic or a
// right answer again, nor both ask about the idea they shared (in the English question and right answer). And across the bank,
// no two questions share their wording or a right answer longer than a few words.
const byId = Object.fromEntries(BANK.map((q) => [q.id, q]));
for (const [x, y, idea] of [['c-02', 'd-04', 'central bank'], ['b-14', 'd-16', 'public good'], ['a-28', 'd-01', 'normative'], ['a-22', 'd-23', 'inflation']]) {
  const a = byId[x], b = byId[y];
  if (!a || !b) { err(`question bank: ${x} or ${y} is missing`); continue; }
  const about = (q) => `${q.q.en} ${q.options[0].en}`.toLowerCase().includes(idea);
  if (about(a) && about(b)) err(`questions ${x} and ${y}: both ask about «${idea}» again; they once tested the same thing`);
  for (const l of LANGS) {
    if (a.topic[l] === b.topic[l]) err(`questions ${x} and ${y}: the same topic again (${l}); they once tested the same thing`);
    if (a.options[0][l] === b.options[0][l]) err(`questions ${x} and ${y}: the same right answer again (${l}); they once tested the same thing`);
  }
}
for (const l of LANGS) {
  const seenQ = new Map(), seenA = new Map();
  for (const q of BANK) {
    const wq = q.q?.[l], wa = q.options?.[0]?.[l];
    if (wq && seenQ.has(wq)) err(`questions ${seenQ.get(wq)} and ${q.id}: the same question (${l})`);
    if (wq) seenQ.set(wq, q.id);
    if (wa && wa.length > 12 && seenA.has(wa) && seenA.get(wa).cat !== q.cat) err(`questions ${seenA.get(wa).id} and ${q.id}: the same right answer in two categories (${l})`);
    if (wa && wa.length > 12) seenA.set(wa, q);
  }
}

// A run takes 5 questions of each tier and mixes all five categories.
for (const t of TIERS) {
  if (BANK.filter((q) => q.tier === t).length < 5) err(`question bank: fewer than 5 questions of tier ${t}`);
  for (const c of CATS) if (!count[`${c}${t}`]) err(`question bank: no tier ${t} question in category ${c}`);
}

// ---------- the version, the id and the changelog ----------
const app = read('shared/app.js'), sw = read('sw.js'), html = read('index.html'), changelog = read('CHANGELOG.md');
const VERSION = app.match(/const VERSION = '([^']+)'/)?.[1];
// This app's headings use an em dash: ## [x.y.z] — YYYY-MM-DD (the skeleton's form, with a hyphen, works too).
const releases = [...changelog.matchAll(/^## \[(\d+\.\d+\.\d+)\] [-—] (\d{4}-\d{2}-\d{2})$/gm)].map((m) => m[1]);
const CACHE = sw.match(/const CACHE = '([^']+)'/)?.[1];
if (!/^\d+\.\d+\.\d+$/.test(VERSION || '')) err(`shared/app.js: VERSION ${VERSION} is not x.y.z`);
if (releases[0] !== VERSION) err(`shared/app.js VERSION ${VERSION} != newest CHANGELOG.md entry ${releases[0]} (heading: ## [x.y.z] — YYYY-MM-DD)`);
if (CACHE !== `${ID}-${VERSION}`) err(`sw.js CACHE ${CACHE} != ${ID}-${VERSION}`);
if (json('package.json').name !== ID) err(`package.json name != ${ID}`);
if (!html.includes(`kit/intro.js" data-id="${ID}"`)) err(`index.html: the intro (kit/intro.js) must have data-id="${ID}"`);
const appJson = json('app.json');
if (appJson.id !== ID || appJson.prefix !== STORE) err(`app.json: id must be ${ID} and prefix ${STORE}`);
if (!app.includes(`const STORE = '${STORE}'`) || !app.includes('Kit.store(STORE)')) err(`shared/app.js: the store must keep the '${STORE}.' prefix (Kit.store(STORE))`);
if (!read('shared/audio.js').includes(`'${STORE}.muted'`)) err(`shared/audio.js: the mute key must be '${STORE}.muted'`);

// ---------- the language switch and the speech bubble (kit 1.5): the kit's, the app sets only tokens ----------
// Every page of the hub, the quiz and the music room, their scripts and their stylesheets (never kit/).
const ownCss = ['shared/styles.css', ...readdirSync(join(root, 'games/quiz')).filter((f) => f.endsWith('.css')).map((f) => `games/quiz/${f}`)]
  .map(read).join('\n') + pages.map((p) => [...read(p).matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')).join('\n');
const own = { html: pages.map(read).join('\n'), js: scriptFiles.map(read).join('\n'), css: ownCss };
for (const m of langProblems(own)) err(`language switch: ${m}`);
for (const m of bubbleProblems(own)) err(`speech bubble: ${m}`);
if (!/class="bubble kit-bubble[^"]*" data-tail="left"/.test(html)) err('index.html: Duro\'s bubble on the hub must be the kit\'s: <div class="bubble kit-bubble …" data-tail="left">');
for (const p of pages) if (!/<div id="lang"><\/div>/.test(read(p))) err(`${p}: the language switch is an empty <div id="lang"></div> (L.switcher builds it)`);

// ---------- games.js and data/news.json ----------
const games = load('games.js').ECO_GAMES || [];
if (!games.length) err('games.js: no games');
const gameIds = new Set();
for (const g of games) {
  const w = `game ${g.id}`;
  if (!/^[a-z0-9-]+$/.test(g.id || '') || gameIds.has(g.id)) err(`${w}: id missing, not kebab-case or repeated`);
  gameIds.add(g.id);
  if (!['live', 'soon'].includes(g.status)) err(`${w}: status must be 'live' or 'soon'`);
  if (g.status === 'live' && !existsSync(join(root, g.path || '-', 'index.html'))) err(`${w}: path ${g.path} has no index.html`);
  if (!g.icon) err(`${w}: no icon`);
  tri(g.name, `${w} name`); tri(g.tagline, `${w} tagline`);
}
let news = [];
try { news = json('data/news.json'); } catch (e) { err(`data/news.json: not valid JSON (${e.message})`); }
if (!Array.isArray(news) || !news.length) { err('data/news.json: must be a non-empty array, newest first'); news = []; }
news.forEach((n, i) => {
  const w = `news ${n.id}`;
  if (!Number.isInteger(n.id) || (i && n.id >= news[i - 1].id)) err(`${w}: ids must be whole numbers, newest (highest) first`);
  if (!releases.includes(n.version)) err(`${w}: version ${n.version} is not in CHANGELOG.md`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(n.date || '')) err(`${w}: date must be YYYY-MM-DD`);
  if (!n.emoji) err(`${w}: no emoji`);
  tri(n.text, `${w} text`);
});

// ---------- the service worker's file list ----------
const precache = JSON.parse(`[${sw.match(/const PRECACHE = \[([\s\S]*?)\];/)?.[1].replace(/'/g, '"').replace(/,\s*$/, '') || ''}]`)
  .map((f) => f.replace(/^\.\//, ''));
for (const f of precache) if (f && !existsSync(join(root, f.endsWith('/') ? `${f}index.html` : f))) err(`sw.js PRECACHE: ./${f} does not exist`);
for (const page of pages) {
  if (!precache.includes(page)) err(`sw.js PRECACHE: ${page} is missing`);
  const dir = posix.dirname(page);
  const loaded = [...read(page).matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^https?:/.test(u));
  for (const u of loaded) {
    const f = posix.normalize(posix.join(dir, u));
    if (!precache.includes(f) && !f.endsWith('og.png') && !f.endsWith('-512.png')) err(`${page} loads ${u}, which is not in sw.js PRECACHE`);
  }
}
for (const f of [...scriptFiles, ...qFiles, 'data/news.json']) if (!precache.includes(f)) err(`${f} is not in sw.js PRECACHE`);
if (existsSync(join(root, 'news.js')) || precache.includes('news.js')) err('news.js is gone: What\'s new lives in data/news.json');
for (const page of pages) if (/news\.js"/.test(read(page).replace(/kit\/news\.js"/g, ''))) err(`${page}: loads news.js; What's new is data/news.json (Kit.news with url)`);

// ---------- index.html: browser-facing conventions ----------
const tag = (re, what) => { const m = html.match(re); if (!m) err(`index.html: no ${what}`); return m?.[1]; };
if (/(?:src|href)="\//.test(html)) err('index.html: an absolute path (/…): use relative paths, the app lives under /economics-game/');
tag(/<html lang="(es|ca|en)"/, '<html lang> set to the default language');
tag(/name="viewport" content="[^"]*viewport-fit=cover/, 'viewport with viewport-fit=cover (safe areas)');
const title = tag(/<title>([^<]+)<\/title>/, '<title>');
if (title && !/^.+ · .+$/.test(title)) err(`index.html: <title> must be "Name · Mascot", is "${title}"`);
const description = tag(/<meta name="description" content="([^"]{20,})">/, 'meta description (one sentence)');
tag(/<meta name="theme-color" content="(#\w+)" media="\(prefers-color-scheme: light\)">/, 'light theme-color');
tag(/<meta name="theme-color" content="(#\w+)" media="\(prefers-color-scheme: dark\)">/, 'dark theme-color');
tag(/<link rel="icon" href="(icons\/icon\.svg)" type="image\/svg\+xml">/, 'SVG favicon icons/icon.svg');
tag(/<link rel="icon" href="(icons\/favicon-32\.png)"/, 'PNG favicon fallback icons/favicon-32.png');
tag(/<link rel="apple-touch-icon" href="([^"]+)">/, 'apple-touch-icon');
tag(/<link rel="manifest" href="(manifest\.webmanifest)">/, 'manifest link');
const ogUrl = tag(/<meta property="og:url" content="(https:\/\/[^"]+\/)">/, 'og:url');
if (ogUrl && ogUrl !== `https://grojasv.github.io/${ID}/`) err(`index.html: og:url ${ogUrl} != https://grojasv.github.io/${ID}/`);
tag(/<meta property="og:type" content="(website)">/, 'og:type website');
if (tag(/<meta property="og:title" content="([^"]+)">/, 'og:title') !== title) err('index.html: og:title must match <title>');
tag(/<meta property="og:description" content="([^"]+)">/, 'og:description');
const ogImage = tag(/<meta property="og:image" content="([^"]+)">/, 'og:image');
if (ogImage && !ogImage.startsWith(`${ogUrl}icons/og.png`)) err(`index.html: og:image must be ${ogUrl}icons/og.png (absolute)`);
tag(/<meta property="og:image:width" content="(1200)">/, 'og:image:width 1200');
tag(/<meta property="og:image:height" content="(630)">/, 'og:image:height 630');
tag(/<meta name="twitter:card" content="(summary_large_image)">/, 'twitter:card summary_large_image');
const png = (f) => { const b = readFileSync(join(root, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
if (!existsSync(join(root, 'icons/og.png'))) err('icons/og.png is missing');
else if (png('icons/og.png').join('x') !== '1200x630') err(`icons/og.png is ${png('icons/og.png').join('x')}, not 1200x630`);

// ---------- manifest ----------
const manifest = json('manifest.webmanifest');
for (const k of ['name', 'short_name', 'description', 'start_url', 'scope', 'display', 'background_color', 'theme_color']) if (!manifest[k]) err(`manifest: no ${k}`);
if (manifest.start_url !== './' || manifest.scope !== './') err('manifest: start_url and scope must be "./"');
if (description && manifest.description !== description) err('manifest: description must match the meta description in index.html');
for (const i of manifest.icons || []) {
  if (!existsSync(join(root, i.src))) err(`manifest: ${i.src} does not exist`);
  else if (i.src.endsWith('.png') && png(i.src).join('x') !== i.sizes) err(`manifest: ${i.src} is ${png(i.src).join('x')}, not ${i.sizes}`);
}
if (!(manifest.icons || []).some((i) => i.purpose === 'maskable')) err('manifest: no maskable icon');
for (const m of checkIcons(root)) err(m);

if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} problem(s)`); process.exit(1); }
console.log(`validate: ok (version ${VERSION}, ${BANK.length} questions, ${games.length} game(s), ${news.length} news, ${precache.length} precached files)`);
