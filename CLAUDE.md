# Economics Game — project rules

Economics games for an adult audience (working title). Plain HTML/CSS/JS, no build step, GitHub Pages under `/economics-game/` (relative paths only). See `docs/DEVELOPMENT.md` for structure and release steps.

## Conventions
- Languages ES / CA / EN everywhere (`Eco.t({es, ca, en})`, or `Eco.dict()` + `data-i18n`). Spanish is the fallback.
- One mascot for everything: **Duro** the coin (`Eco.mascotSVG()`). Put it in an element with `data-host`; the shared code animates it. Use `Eco.react(host, 'hop' | 'flip' | 'wobble')` for events. Don't re-implement mascot animation per game.
- Look: warm paper & ink, tokens in `shared/styles.css` `:root`, dark mode via `prefers-color-scheme`. Respect `prefers-reduced-motion`.
- Works at 320 px wide with no horizontal scroll; main action always on screen.
- New game: folder `games/<id>/`, entry in `games.js` (`status: 'live'`, `path`), files in `PRECACHE`.

## Content sources
- Game content (questions, scenarios) comes only from the official syllabus in `docs/curriculum.md` (3 Bachillerato economics subjects, RD 243/2022). Tag each item with its subject code and block (e.g. `ECO-A`).

## Changelogs (update on every change, in the same commit)
- `CHANGELOG.md` — technical, Keep a Changelog + SemVer.
- `news.js` — player-facing, short, ES/CA/EN, `id` always increasing. Pure technical changes don't go here.
- Every release: bump `VERSION` in `shared/app.js`; `CACHE` in `sw.js` is `economics-game-<version>` (e.g. `economics-game-0.4.3`). Headings: `## [x.y.z] — YYYY-MM-DD`.

## Checks and tooling
- `npm test` must pass before every commit: `scripts/validate.mjs` (version, cache name, languages, question bank, precache list, tags) and `scripts/test-browser.mjs` (real Chrome through playwright-core; `npm install` once). A new game or screen gets a browser test, at 320×568 and 390×844, light and dark.
- The PNG icons and `docs/mascot.svg` come from `npm run icons` (`scripts/make-icons.mjs`, from `Eco.mascotSVG()`); look at them after. `icons/icon.svg` is still drawn by hand.
- Tooling is Node and Google Chrome only: no uv, no Python tools. `npm start` serves the app on port 8000.

## Git
- Commit and push directly to `main` (deploys to Pages); no approval needed for this project.
- Commits use the GitHub noreply email (repo-local git config), never a work address.
