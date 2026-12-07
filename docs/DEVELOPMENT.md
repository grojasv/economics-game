# Development

*Economics Game* is a working title. The app is plain HTML, CSS and JavaScript, with no build step, hosted on GitHub Pages at the root of its own subdomain, https://economia.rvlabs.app/ (relative paths only). The project rules are in [CLAUDE.md](../CLAUDE.md).

## Structure

```
index.html           hub (with Duro's intro, once per app open)
app.json             what the app is: id, names, colours, URL, storage prefix eco, Duro's costume (kit/tools/app-json.mjs)
kit/                 the RV Labs kit, vendored from the skeleton: never edit it here (see below)
games.js             game catalogue shown on the hub (ECO_GAMES)
data/news.json       player-facing "What's new" (the hub fetches it through Kit.news; rvlabs.app reads it too)
CHANGELOG.md         technical changelog (SemVer)
shared/app.js        mascot Duro, animations, toast, and the kit set up for every page: storage, language, updates, costumes, secrets (window.Eco)
shared/audio.js      music, sound effects and Duro's voice, one mute (window.EcoAudio)
shared/styles.css    tokens (paper & ink, dark mode), buttons, mascot animations, sheet, toast
sw.js                service worker (offline cache economics-game-<version>)
manifest.webmanifest PWA manifest
icons/               app icons and the icon.svg favicon (npm run icons draws them from Duro), og.png link preview
games/<id>/          one folder per game
games/quiz/          ¿Te lo llevas? — 15-step quiz ladder (questions-[a-e].js: 150 questions; lines.js: what Duro says)
speech/              Duro's recorded Spanish voice: config.json, phrases.mjs, manifest.json, es/*.m4a (npm run speech)
music/               music room (tension track preview)
docs/curriculum.md   official sources for game content (3 Bachillerato economics subjects)
docs/quiz-spec.md    the quiz's spec
docs/mascot.svg      Duro, standalone, in the frame all the RV Labs apps share (for the README and rvlabs.app)
docs/phones.png      README screenshots (node scripts/shots.mjs)
scripts/             dev tooling (Node + Chrome): validate.mjs, test.mjs, test-speech.mjs, test-browser.mjs, test-phone.mjs, make-icons.mjs, shots.mjs, serve.mjs
docs/PHONE-CHECK.md  what only a real phone can confirm
.github/workflows/   test.yml (the skeleton's): the kit check and npm test on every push; speech.yml: records the voice again
package.json         dev tooling only (playwright-core, sherpa-onnx-node for the recordings); the app itself has no dependencies
```

## The RV Labs kit

`kit/` holds the parts every RV Labs app shares, as plain scripts with one global `Kit` (the guide is `docs/KIT.md` in the skeleton, github.com/grojasv/rvlabs-skeleton). This app uses:

| Module | Where | What it does here |
|---|---|---|
| `core.js` | every page | `Kit.config`, `Kit.store('eco')` (= `Eco.store`), `Kit.sheet` |
| `i18n.js` | every page | the language (`eco.lang`), the ES/CA/EN switch |
| `update.js` | every page | registers `sw.js`, checks on return, reloads once, never while a game is busy |
| `season.js` | every page | Duro's costume of the day (`app.json` `costume`, `svg.duro`) |
| `secrets.js` | every page | five taps on Duro, the Konami code, a long press on the version in the hub's footer |
| `intro.js` | hub `<head>` | decides the intro before the first paint; `Kit.intro.play` draws Duro's toss |
| `install.js`, `news.js`, `backup.js` | hub | the install box, What's new (its data is `data/news.json`, fetched with `Kit.news.create({ url })`; the dots wait for `N.ready`), *Your data* |
| `footer.js` | hub | the footer line: version · What's new · Changelog · Music room · Your data (`links`) · RV Labs; it redraws on a language change |

| `speech.js` | quiz | Duro's voice: the recorded Spanish clips (`speech/`), the phone's voice for Catalan and English, the voice picker in the start screen's "Duro's voice" box |

## Duro's voice

On the quiz Duro is the host, out loud: the greeting, every step and its prize, the question itself (a setting on the start screen), the reactions to right and wrong answers and to the clock, the helps (he gives his hint in person), cash out and the end of the game. His lines are whole sentences in ES/CA/EN in `games/quiz/lines.js`; `games/quiz/quiz.js` joins them with spaces and calls `EcoAudio.speak` (`shared/audio.js`), which checks the mute (`eco.muted`, the same 🔊 button as the music and sounds), ducks the music while he speaks and stops him when muted or when the app goes to the background.

Spanish is recorded with Piper (`speech/config.json`: `es_ES-davefx-medium`, 0.95×), one clip per sentence, keyed by its text: `speech/phrases.mjs` lists every line, question and hint (435 clips, about 7 MB). A Spanish question or hint written with figures or symbols has a spoken form in words beside it (`sayEs`, `hintSayEs`; `scripts/validate.mjs` asks for it), because "1.000 €" would be cut at its dot and read badly. Catalan and English are read by the phone's voice.

```bash
npm run speech                   # record what changed (Mac: afconvert; the model downloads once to ~/.cache/rvlabs-speech)
node kit/tools/speech.mjs --check   # in npm test: every Spanish sentence has its clip, nothing stray
```

`.github/workflows/speech.yml` records again on GitHub when `games/quiz/lines.js` or a question file changes, and commits the clips. The service worker leaves the clips to the kit's own cache (`economics-game-speech`).

To update the kit: in the skeleton, `node scripts/sync.mjs ../economics-game`, then bump the version, run `npm test` and look at the app. Never edit `kit/` here. `app.json`: edit it, then `node kit/tools/app-json.mjs --write`. Costumes: `node kit/tools/costumes.mjs --out costumes.png` draws Duro in every season, light and dark (look at it; do not commit it).

## Run locally

```bash
npm start            # or: python3 -m http.server 8000
```

Then open http://localhost:8000/. Add `?intro` to the hub's URL to see the intro again in the same tab.

## Tests

```bash
npm install          # once: playwright-core, which drives your Google Chrome
npm test
```

`scripts/validate.mjs` checks, without a browser: one version in `shared/app.js`, the newest `CHANGELOG.md` entry and the cache name; every file in `PRECACHE` exists and every local file a page loads is in it; every `{ es, ca, en }` string has all three languages; the quiz's questions (ids, categories, tiers, syllabus tags, four options); `games.js` and `data/news.json` (valid JSON, ids newest first, versions in `CHANGELOG.md`, all three languages; no page loads a `news.js`); the tags in `index.html` and the manifest.

`node kit/tools/check.mjs` checks that `kit/` is an untouched copy, `node kit/tools/app-json.mjs` that `app.json` and the places that repeat it agree. `scripts/test.mjs` tests the kit's backup on a real player's data and the season calendar, without a browser.

`scripts/test-browser.mjs` runs the app in real Chrome: the costumes, *Your data* (export, wipe, import), the secrets, the intro, the language switch, the hub, the quiz, the music room, the service worker (update and offline), and every screen at 360×640, 390×844, 412×915, 640×360 and 844×390 in light and dark, and with the phone's text at 130 % (360×640) and 160 % (390×844). `scripts/test-speech.mjs` tests Duro's voice (clips in a row, the phone's voice for the rest, every reaction, the duck, mute, the picker). Any page error fails it. Pass words of a test's name to run only that test, e.g. `node scripts/test-browser.mjs service worker`. Known bugs it reports without failing are printed as `known bug`.

`scripts/test-phone.mjs` runs the main journeys touch-only on an emulated iPhone (Safari UA, 390×844, DPR 3) and Android (Chrome UA, 412×915 and the floor 360×640): the install help per platform, safe-area insets (simulated through Chrome's DevTools protocol), the installed app (`display-mode: standalone`, answered in script), the update flow and offline, landscape (640×360 too) and the phone's text at 130 % (360×640) and 160 % (390×844). Things worth knowing that are not failures print as `finding`. `node scripts/test-phone.mjs --live` checks the published app after a release. What only a real phone can confirm is in [PHONE-CHECK.md](PHONE-CHECK.md).

## Installable app

`manifest.webmanifest` + `sw.js` + `icons/`. iPhone/iPad: Safari → Share → *Add to Home Screen*. Android/Chrome/desktop: the hub shows an **Install** button.

Updates are the kit's (`kit/update.js`): whenever the app comes back to the screen it asks for a new version; when one takes over, the page reloads once (never during a quiz run, which holds `Eco.setBusy(true, 'quiz')`) and Duro says which version is now running. Code is served network-first (cache after 3 s or offline), so a deploy shows on the next open.

## Releasing

Every change, in the same commit:
1. `CHANGELOG.md`: new version section on top.
2. `data/news.json`: a short ES/CA/EN entry (`id` one higher than the newest, `version`, `date`, `emoji`, `text`) on top, only if a player would notice.
3. Bump `VERSION` in `shared/app.js` and set `CACHE` in `sw.js` to `economics-game-<version>`; add new files to `PRECACHE`.
4. `npm test` passes.
5. After the push, once Pages serves the new `sw.js`: `node scripts/test-phone.mjs --live`.

## Your data (backup)

The hub footer's 💾 *Your data* opens the kit's backup: every key under `eco.` (ranking, name, language, sound, timer, What's new seen) except `lastVersion` (`app.json` `backup.skip`). The file is `economics-game-YYYY-MM-DD.json` (`{ rvlabs: 'backup', app, kit, version, date, prefix, data }`); import refuses another app's file, says what the copy holds, asks, replaces the data and reloads.

## Mascot files

`npm run icons` (`scripts/make-icons.mjs`) takes Duro from `Eco.mascotSVG('happy')` in `shared/app.js`, running in Chrome, and hands him to the kit's `makeIcons()` (`kit/tools/icons.mjs`, the recipe every RV Labs app shares), which writes `docs/mascot.svg` (the whole of Duro in the shared 238 × 220 frame), `icons/icon.svg`, the PNG icons (`favicon-32`, `apple-touch-icon`, `icon-192/512`, `maskable-192/512`) and the manifest's icon list. The icons show Duro's real drawing without his arms, legs and shadow, so the coin with his face fills the tile, on one flat brown (`app.json` `colors.icon`) with a thicker outline in his ink (`colors.ink`). In all of them, the "1 · DURO" lettering is outlined (Fraunces Bold as paths, kept in the script), so it looks the same on GitHub, where web fonts do not load. If the lettering changes in `shared/app.js`, the script stops and asks for it to be outlined again. Nothing is drawn by hand any more: if Duro changes, run it again. Look at the images after, at 48 px.
