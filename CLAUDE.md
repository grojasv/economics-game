# Economics Game — project rules

Economics games for an adult audience (working title). Plain HTML/CSS/JS, no build step, served from the root of its own subdomain, https://economia.rvlabs.app/ (GitHub Pages; relative paths only). See `docs/DEVELOPMENT.md` for structure and release steps.

## Conventions
- Languages ES / CA / EN everywhere (`Eco.t({es, ca, en})`, or `Eco.dict()` + `data-i18n`). Spanish is the fallback for a missing string. The first open follows the phone (the first of CA, ES, EN in its languages, else English; kit 1.5), then the saved choice. The language switch is the kit's (`L.switcher`, CA · ES · EN, through `Eco.langSwitch(el)` on an empty `<div id="lang">` on the hub, the quiz and the music room): `shared/styles.css` sets only its `--kit-langs-*` tokens. Duro's bubble on the hub is the kit's (`kit-bubble`, `data-tail="left"`, its tail on his mouth through the hero grid in `index.html`): only `--kit-bubble-*` tokens, never its border, padding or `::before`. The quiz's hint (`.bubble-hint`) is a floating card with no tail, not a speech bubble. Duro's secret lines (`shared/app.js`) are toast text. Duro speaks aloud as the quiz's host: his lines are whole sentences in `games/quiz/lines.js`, said through `EcoAudio.speak` (`shared/audio.js`, `kit/speech.js`; one mute, `eco.muted`, for music, sounds and voice). Spanish is recorded (Piper, `speech/`), Catalan and English use the phone's voice. Change a line, a question or a hint → `npm run speech` (or let `.github/workflows/speech.yml` do it); a Spanish question or hint with figures or symbols needs its spoken form in words (`sayEs`, `hintSayEs`). See the skeleton's `docs/SPEECH.md`.
- Sound (kit 1.3 `kit/sound.js`, `app.json` `sound`): Duro's jingle (an organ quiz-show sting) when he is tapped and at the top prize (`win`), the kit's `success` / `error` on answers, through `EcoAudio.sound` / `EcoAudio.lead` (one AudioContext with the music, the music ducks under them, a line waits for them). The show's own effects (`EcoAudio.play`: lock, lifeline, cash, sting, second, timeout) are its character: keep them. Moments only: ordinary taps stay silent. The music room plays every sound.
- Share card (kit 1.3 `kit/share.js`): *Save & share* on the quiz's end screen opens `Kit.share.open` with the prize, how the run ended, the name and step (`cardSpec` in `quiz.js`); the text carries the challenge link. One share button.
- Kit updates: `.github/workflows/kit-update.yml` (the skeleton's, unchanged) installs a newer kit by itself through `kit/tools/release.mjs`: keep `VERSION` in `shared/app.js`, `CACHE` in `sw.js` and the `## [x.y.z] — date` headings as they are, and `npm test` green on GitHub.
- One mascot for everything: **Duro** the coin (`Eco.mascotSVG()`). Put it in an element with `data-host`; the shared code animates it. Use `Eco.react(host, 'hop' | 'flip' | 'wobble')` for events. Don't re-implement mascot animation per game.
- Look: warm paper & ink, tokens in `shared/styles.css` `:root`, dark mode via `prefers-color-scheme`. Respect `prefers-reduced-motion`.
- The smallest supported screen is 360×640 (640×360 sideways), the skeleton's `docs/CONVENTIONS.md` § 10: no horizontal scroll, the question, the answers and Cash out on one screen. Below it is not supported: no special layouts for it.
- New game: folder `games/<id>/`, entry in `games.js` (`status: 'live'`, `path`), files in `PRECACHE`.

## The RV Labs kit and app.json
- `kit/` is a vendored copy of the RV Labs kit (storage, languages, updates, intro, install, What's new, backup, costumes, secrets). **Never edit `kit/`**: change the kit in the skeleton (github.com/grojasv/rvlabs-skeleton, `docs/KIT.md`), then sync it here from the skeleton with `node scripts/sync.mjs ../economics-game`. `node kit/tools/check.mjs` (in `npm test` and CI) fails on a hand edit.
- `app.json` `accept` lists the audit's accepted differences (the `eco` prefix, Duro inside `shared/app.js`), with a reason each.
- `app.json` is the source for the app's id, names, pitch, description, colours, URL, storage prefix (`eco`, keep it: players' data lives there), birthday, Duro's costume and what the backup leaves out. Edit it, then `node kit/tools/app-json.mjs --write`; never edit between the `<!-- app.json -->` markers in `index.html` and `README.md`.
- Every page that loads `shared/app.js` loads the kit before it (`kit/core.js`, `update.js`, `i18n.js`, `season.js`, `secrets.js`, with the right `../`), and every kit file a page loads is in `PRECACHE`. A game says it is busy with its own holder: `Eco.setBusy(true, '<game id>')` (no update reload, no secrets).
- The hub's footer is the kit's (`Kit.footer.mount` with `links`: changelog, music room, *Your data* → `Kit.backup.open()`; `install: false`, `more: false`); the hub's install box is the app's own markup driven by `Kit.install`.
- Sideways on a phone, `body` keeps out of the safe-area insets (`shared/styles.css`) and the quiz question is two columns (`quiz.css`): keep the question and every answer on one screen.

## Content sources
- Game content (questions, scenarios) comes only from the official syllabus in `docs/curriculum.md` (3 Bachillerato economics subjects, RD 243/2022). Tag each item with its subject code and block (e.g. `ECO-A`).

## Changelogs (update on every change, in the same commit)
- `CHANGELOG.md` — technical, Keep a Changelog + SemVer.
- `data/news.json` — player-facing, short, ES/CA/EN, `id` always increasing, newest first (`id`, `version`, `date`, `emoji`, `text: { es, ca, en }`). The hub fetches it (`Kit.news.create({ url })`, offline from `PRECACHE`) and rvlabs.app reads it from Pages, so it stays plain JSON. Pure technical changes don't go here.
- Every release: bump `VERSION` in `shared/app.js`; `CACHE` in `sw.js` is `economics-game-<version>` (e.g. `economics-game-0.4.3`). Headings: `## [x.y.z] — YYYY-MM-DD`.

## Checks and tooling
- `npm test` must pass before every commit: `scripts/validate.mjs` (version, cache name, languages, question bank, precache list, tags), the kit check and the app.json check, `scripts/test.mjs` (the kit's backup and seasons, no browser), `scripts/test-browser.mjs` and `scripts/test-phone.mjs` (real Chrome through playwright-core, desktop and emulated phones; `npm install` once). CI (`.github/workflows/test.yml`, the skeleton's) runs the same on every push. `scripts/test-speech.mjs` tests Duro's voice; `node kit/tools/speech.mjs --check` that every Spanish line has its clip. A new game or screen gets a browser test at the sizes in `scripts/test-browser.mjs` (`SIZES`: 360×640, 390×844, 412×915, 640×360, 844×390), light and dark, and with text at 130 % and 160 %.
- Every icon (`icons/icon.svg` too) and `docs/mascot.svg` come from `npm run icons`: `scripts/make-icons.mjs` takes Duro from `Eco.mascotSVG()` and hands him to the kit's `makeIcons()` (`kit/tools/icons.mjs`), the recipe all the RV Labs apps share: his face on one flat brown (`app.json` `colors.icon`), and the portrait in the shared 238 × 220 frame. Nothing is drawn by hand; look at them after.
- On the dark theme Duro wears the kit's thin warm rim: `--halo` in `shared/styles.css` (`none` in light, `var(--kit-rim)` in dark), `filter: var(--halo)` on `[data-host]` and the intro's Duro. Every page that shows him loads `kit/kit.css` before `shared/styles.css`.
- Tooling is Node and Google Chrome only: no uv, no Python tools. `npm start` serves the app on port 8000.

## Git
- Commit and push directly to `main` (deploys to Pages); no approval needed for this project.
- Commits use the GitHub noreply email (repo-local git config), never a work address.
