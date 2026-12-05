# Development

*Economics Game* is a working title. The app is plain HTML, CSS and JavaScript, with no build step, hosted on GitHub Pages under `/economics-game/` (relative paths only). The project rules are in [CLAUDE.md](../CLAUDE.md).

## Structure

```
index.html           hub (with Duro's intro, once per app open)
games.js             game catalogue shown on the hub (ECO_GAMES)
news.js              player-facing "What's new" (ECO_NEWS)
CHANGELOG.md         technical changelog (SemVer)
shared/app.js        language, mascot Duro, animations, toast, PWA install + update check (window.Eco)
shared/audio.js      music and sound effects (window.EcoAudio)
shared/styles.css    tokens (paper & ink, dark mode), buttons, mascot animations, sheet, toast
sw.js                service worker (offline cache economics-game-<version>)
manifest.webmanifest PWA manifest
icons/               app icons (rendered from the mascot SVG), icon.svg favicon, og.png link preview
games/<id>/          one folder per game
games/quiz/          ¿Te lo llevas? — 15-step quiz ladder (questions-[a-e].js: 150 questions)
music/               music room (tension track preview)
docs/curriculum.md   official sources for game content (3 Bachillerato economics subjects)
docs/quiz-spec.md    the quiz's spec
docs/mascot.svg      Duro, standalone (for the README)
docs/phones.png      README screenshots
scripts/             dev tooling (Node + Chrome): validate.mjs, test-browser.mjs, make-icons.mjs, serve.mjs
package.json         dev tooling only (playwright-core); the app itself has no dependencies
```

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

`scripts/validate.mjs` checks, without a browser: one version in `shared/app.js`, the newest `CHANGELOG.md` entry and the cache name; every file in `PRECACHE` exists and every local file a page loads is in it; every `{ es, ca, en }` string has all three languages; the quiz's questions (ids, categories, tiers, syllabus tags, four options); `games.js` and `news.js`; the tags in `index.html` and the manifest.

`scripts/test-browser.mjs` runs the app in real Chrome: the intro, the language switch, the hub, the quiz, the music room, the service worker (update and offline), and every screen at 320×568 and 390×844 in light and dark. Any page error fails it. Pass words of a test's name to run only that test, e.g. `node scripts/test-browser.mjs service worker`. Known bugs it reports without failing are printed as `known bug`.

## Installable app

`manifest.webmanifest` + `sw.js` + `icons/`. iPhone/iPad: Safari → Share → *Add to Home Screen*. Android/Chrome/desktop: the hub shows an **Install** button.

On every open and whenever the app comes back to the screen it asks the service worker for a new version (`reg.update()`). When one takes over, the page reloads once and Duro says which version is now running. Code is served network-first (cache after 3 s or offline), so a deploy shows on the next open.

## Releasing

Every change, in the same commit:
1. `CHANGELOG.md`: new version section on top.
2. `news.js`: a short ES/CA/EN line, only if a player would notice.
3. Bump `VERSION` in `shared/app.js` and set `CACHE` in `sw.js` to `economics-game-<version>`; add new files to `PRECACHE`.
4. `npm test` passes.

## Mascot files

`npm run icons` (`scripts/make-icons.mjs`) takes Duro from `Eco.mascotSVG('happy')` in `shared/app.js`, running in Chrome, and writes `docs/mascot.svg` and the PNG icons (`favicon-32`, `apple-touch-icon`, `icon-192/512`, `maskable-192/512`). In both, the "1 · DURO" lettering is outlined (Fraunces Bold as paths, kept in the script), so it looks the same on GitHub, where web fonts do not load. If the lettering changes in `shared/app.js`, the script stops and asks for it to be outlined again. `icons/icon.svg` (the favicon: Duro's face only, with thicker lines so it reads at 16 px) is still drawn by hand: if Duro changes, update it too. Look at the images after.
