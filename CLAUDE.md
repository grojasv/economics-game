# Economics Game — project rules

Economics games for an adult audience (working title). Plain HTML/CSS/JS, no build step, GitHub Pages under `/economics-game/` (relative paths only). See `docs/DEVELOPMENT.md` for structure and release steps.

## Conventions
- Languages ES / CA / EN everywhere (`Eco.t({es, ca, en})`, or `Eco.dict()` + `data-i18n`). Spanish is the fallback. Duro's lines (the secret lines in `shared/app.js`) are short toast text in his voice: Duro does not speak aloud.
- One mascot for everything: **Duro** the coin (`Eco.mascotSVG()`). Put it in an element with `data-host`; the shared code animates it. Use `Eco.react(host, 'hop' | 'flip' | 'wobble')` for events. Don't re-implement mascot animation per game.
- Look: warm paper & ink, tokens in `shared/styles.css` `:root`, dark mode via `prefers-color-scheme`. Respect `prefers-reduced-motion`.
- Works at 320 px wide with no horizontal scroll; main action always on screen.
- New game: folder `games/<id>/`, entry in `games.js` (`status: 'live'`, `path`), files in `PRECACHE`.

## The RV Labs kit and app.json
- `kit/` is a vendored copy of the RV Labs kit (storage, languages, updates, intro, install, What's new, backup, costumes, secrets). **Never edit `kit/`**: change the kit in the skeleton (github.com/grojasv/rvlabs-skeleton, `docs/KIT.md`), then sync it here from the skeleton with `node scripts/sync.mjs ../economics-game`. `node kit/tools/check.mjs` (in `npm test` and CI) fails on a hand edit.
- `app.json` is the source for the app's id, names, pitch, description, colours, URL, storage prefix (`eco`, keep it: players' data lives there), birthday, Duro's costume and what the backup leaves out. Edit it, then `node kit/tools/app-json.mjs --write`; never edit between the `<!-- app.json -->` markers in `index.html` and `README.md`.
- Every page that loads `shared/app.js` loads the kit before it (`kit/core.js`, `update.js`, `i18n.js`, `season.js`, `secrets.js`, with the right `../`), and every kit file a page loads is in `PRECACHE`. A game says it is busy with its own holder: `Eco.setBusy(true, '<game id>')` (no update reload, no secrets).
- The hub's footer is the kit's (`Kit.footer.mount` with `links`: changelog, music room, *Your data* → `Kit.backup.open()`; `install: false`, `more: false`); the hub's install box is the app's own markup driven by `Kit.install`.
- Sideways on a phone, `body` keeps out of the safe-area insets (`shared/styles.css`) and the quiz question is two columns (`quiz.css`): keep the question and every answer on one screen.

## Content sources
- Game content (questions, scenarios) comes only from the official syllabus in `docs/curriculum.md` (3 Bachillerato economics subjects, RD 243/2022). Tag each item with its subject code and block (e.g. `ECO-A`).

## Changelogs (update on every change, in the same commit)
- `CHANGELOG.md` — technical, Keep a Changelog + SemVer.
- `news.js` — player-facing, short, ES/CA/EN, `id` always increasing. Pure technical changes don't go here.
- Every release: bump `VERSION` in `shared/app.js`; `CACHE` in `sw.js` is `economics-game-<version>` (e.g. `economics-game-0.4.3`). Headings: `## [x.y.z] — YYYY-MM-DD`.

## Checks and tooling
- `npm test` must pass before every commit: `scripts/validate.mjs` (version, cache name, languages, question bank, precache list, tags), the kit check and the app.json check, `scripts/test.mjs` (the kit's backup and seasons, no browser), `scripts/test-browser.mjs` and `scripts/test-phone.mjs` (real Chrome through playwright-core, desktop and emulated phones; `npm install` once). CI (`.github/workflows/test.yml`, the skeleton's) runs the same on every push. A new game or screen gets a browser test, at 320×568 and 390×844, light and dark.
- The PNG icons and `docs/mascot.svg` come from `npm run icons` (`scripts/make-icons.mjs`, from `Eco.mascotSVG()`); look at them after. `icons/icon.svg` is still drawn by hand.
- Tooling is Node and Google Chrome only: no uv, no Python tools. `npm start` serves the app on port 8000.

## Git
- Commit and push directly to `main` (deploys to Pages); no approval needed for this project.
- Commits use the GitHub noreply email (repo-local git config), never a work address.
