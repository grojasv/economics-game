# Changelog

All notable changes. Format: [Keep a Changelog](https://keepachangelog.com/), versions: [SemVer](https://semver.org/) — new game or feature = minor, fix = patch.

The player-facing version of this list lives in `data/news.json` (hub → 🗞️ *What's new*).

## [0.8.7] — 2026-12-23
### Changed
- **Kit 1.7.1** (from 1.6.1), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `economics-game-0.8.7`.

## [0.8.6] — 2026-12-23
### Fixed
- Catalan: «Xit», not «Xxt», in the mascot's secret line.
- Service worker cache `economics-game-0.8.6`.

## [0.8.5] — 2026-12-07
### Fixed
- With reduced motion the hub's entrance (`.rise`, `.hub-in .wrap`) is off, `animation: none`, delay and all: before, it was only made short and kept its delay, so Duro and his bubble sat 14 px low for 170 ms (CONVENTIONS § 9).
- The quiz's «Cómo se juega» and «La voz de Duro» take a tap of 42 px (an invisible `::after`, 15 px up and 10 px down; nothing drawn or moved, the page not one pixel longer at 130 % text). The two option checkboxes stay 20 × 20 inside their 26 px tall labels (the whole label toggles them): two 40 px taps do not fit there without moving the start screen.
- Tests: the bubble test checks that the entrance is off with reduced motion and measures after the skeleton's `settle` (it waited for every animation, an endless one included).
- Service worker cache `economics-game-0.8.5`.

## [0.8.4] — 2026-12-07
### Changed
- **Kit 1.6.1** (from 1.5.1), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `economics-game-0.8.4`.

## [0.8.3] — 2026-12-07
### Changed
- New address: https://economia.rvlabs.app/ (app.json `subdomain`, `CNAME`, og:url / og:image, README). The old one redirects; data saved at the old address stays there.
- Kit 1.5.1.
- `scripts/validate.mjs` checks og:url against app.json `url`; CLAUDE.md and docs/DEVELOPMENT.md describe the subdomain.
- `scripts/test-browser.mjs`: the bubble test waits for the hero's entrance (`.rise`) to land before it measures. With reduced motion the animation keeps its delay, so the bubble sat 14 px low for its first 170 ms and the test failed or passed by timing.
- Service worker cache `economics-game-0.8.3`.

## [0.8.2] — 2026-12-07
### Changed
- **Kit 1.5.0** (from 1.4.0): one language rule, one language switch and one speech bubble for every RV Labs app.
- **The language switch is the kit's** on the hub, the quiz and the music room: `Eco.langSwitch(el)` now only adds `lang-switch` and calls `L.switcher(el)` (the buttons and `LANG_LABEL` go). The order is CA · ES · EN (was ES · CA · EN), each button has its language's own name as its label, and every button takes a 44 × 44 tap (was 34 px tall). `shared/styles.css` keeps the look (a joined pill with an ink outline, the current language in ink) with `--kit-langs-*` tokens only; its `.lang-switch` rules and the hub's narrow-screen padding rule go.
- **The first open follows the phone**: the first of Catalan, Spanish and English in its languages, else English (Spanish until now). A saved choice still wins.
- **Duro's bubble on the hub is the kit's** (`kit-bubble`, `data-tail="left"`): its own `::before` tail, border, padding and shadow go, the same look comes back through `--kit-bubble-*` tokens. The hero is now a grid whose middle row starts at Duro's mouth (44 % of his width up from the bottom of his drawing), so the tail points at his mouth whatever the text's length, the language or the costume, instead of at a fixed 34 px from the bubble's top, by his hat; the bubble is no longer centred on him but grows down from there.
- `scripts/validate.mjs` runs the kit's `langProblems` and `bubbleProblems` over the three pages, their scripts and stylesheets, and checks the hub's bubble and the empty switch elements. `scripts/test-browser.mjs`: the switch on every page (order, labels, 44 × 44 taps, the top bar fits) at 360 × 640 and 390 × 844, light and dark, 130 % and 160 % text; the first open on four phone language lists; the bubble's tail on Duro's mouth for a short and a long text, with and without his hat, sideways and on a tablet.
- Service worker cache `economics-game-0.8.2`.

## [0.8.1] — 2026-12-06
### Changed
- **What's new moves from `news.js` to `data/news.json`**, the RV Labs family's file ([the skeleton's conventions](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/CONVENTIONS.md)), so rvlabs.app can read the newest lines from GitHub Pages with a plain `fetch`. The eleven entries move as they were: the same ids, versions, dates, emoji and words.
- The hub loads them with `Kit.news.create({ url: 'data/news.json' })` instead of the `window.ECO_NEWS` script. Whether the player is returning is read before this visit records `lastVersion`, as before; the button's and the footer's red dots are drawn once `news.ready` resolves, and the sheet waits for it too, so a first visit still shows no dot and a returning player still gets the newest entry as news. Offline it comes from the worker's cache.
- `sw.js` `PRECACHE`: `./data/news.json` in, `./news.js` out. `scripts/validate.mjs` checks the JSON (valid, newest first, versions in this file, all three languages, precached) and that no page loads a `news.js`; the browser test waits for the fetched entries and checks What's new offline.
- CLAUDE.md and `docs/DEVELOPMENT.md` name `data/news.json`.
- Service worker cache `economics-game-0.8.1`.

## [0.8.0] — 2026-12-06
### Changed
- **Kit 1.4.0** (from 1.3.2): the RV Labs family rules for mascots, icons and the name under the icon ([the skeleton's conventions, § 8](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/CONVENTIONS.md#8-the-mascot)).
- The icon is drawn by the kit's shared recipe (`kit/tools/icons.mjs`): Duro's real drawing without his arms, legs and shadow, so the coin with his face fills the tile, bigger, on one flat brown (`app.json` `colors.icon`, `#705139`) instead of the paper colour, where the gold coin had almost no edge, with a thicker outline in his ink (`colors.ink`). The maskable set is fitted inside the safe circle. `icons/icon.svg`, drawn by hand until now, is written by the same recipe, and `scripts/make-icons.mjs` keeps only what is this app's: getting Duro from `shared/app.js` in Chrome and outlining his lettering. `scripts/validate.mjs` checks the icons with the kit's `checkIcons()`.
- `docs/mascot.svg` is in the frame all the RV Labs apps share (238 × 220, the same height, the feet on one line).
- Duro's coin has an ink ring (3.5 in `#3a2a12`, inside the same radius of 80; the dashed ring moves in from 76 to 74.5): he was the only mascot whose body had no ink outline, so he read softer than the others. Nothing else in the drawing changes.
- On the dark theme Duro wears the kit's thin warm rim (`--kit-rim`), new for this app: `--halo` in `shared/styles.css`, on every `[data-host]` and on the intro's Duro; nothing on light. His ink ring stays as drawn on dark (the rim runs just outside it), his arms and legs keep the light ink, and his floor shadow, which never showed on the night paper, is not drawn there: under the rim it turned into a pale plate. The browser test checks the ring, the rim and the shadow on the hub, the intro, the quiz and the music room, light and dark.
- The name under the icon stays `Economía`; an iPhone is now told it too (`apple-mobile-web-app-title`).
- Service worker cache `economics-game-0.8.0`.

## [0.7.4] — 2026-12-06
### Fixed
- **Four pairs of questions tested the same thing**, so a run could ask it twice. One of each is now a new question on another idea of block ECO-D, at the same tier, in ES/CA/EN, with the same id:
  - d-04 asked who sets the euro area's monetary policy, like c-02. Now: what the General State Budget is (tier 1).
  - d-16 asked why the state provides street lighting (a public good), like b-14. Now: why basic schooling is compulsory and free though a school can exclude non-payers (a merit good; tier 2).
  - d-01 asked which statement is normative, like a-28. Now: the charge for renewing the DNI is a *tasa* (fee), not a tax (tier 1).
  - d-23 asked the real return of 3 % against 5 % inflation, like a-22. Now: the quantity theory of money, money +10 % with output and velocity unchanged (tier 3).
  Their Spanish clips recorded again (11 new, 9 removed). `scripts/validate.mjs` fails if any of these pairs shares a topic, a right answer or the idea they shared again, if two questions have the same wording, or if two categories share a right answer longer than a few words.
- **The round icon buttons** (What's new, home, sound, quit, the ranking's close) took taps on 40 px only. The circle stays 40 px; an invisible ring takes the tap area to 44 px (as the kit does for its sheets' close button). Test at 360×640: a tap 21 px from the centre lands on each of them, on the hub, What's new, the quiz start, the ranking and a question.
### Changed
- `app.json` has `shelf.blurb`, the website's blurb for the app (it was falling back to `pitch`).
- Service worker cache `economics-game-0.7.4`.

## [0.7.3] — 2026-12-06
### Changed
- **Kit 1.3.2** (from 1.3.1), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `economics-game-0.7.3`.

## [0.7.2] — 2026-12-06
### Fixed
- **Duro had lost his gold on the quiz.** Every drawing used the same gradient ids (`duroFace`, `duroRim`), so each Duro painted with the first one's gradients; during a run the first one (the start screen's) is hidden, and the Duro on the question card and on the end screen came out hollow (paper-coloured in light, dark in dark). `Eco.mascotSVG()` now numbers its ids per drawing. Test: every drawing paints with its own gradients while the start screen is hidden.
- **Cash out showed the whole sum only when it fitted.** At 360 px in Catalan "M'ho emporto 1.600 €" lost its € to an ellipsis (and every language lost more on the higher steps). The label and the sum are now two unbreakable pieces and the sum takes a second line when needed (the button stays at least 44 px tall); a narrow button (the floor, sideways) leaves out the 💰 (a container query), and only with the biggest text sizes may the label end in an ellipsis, never the sum. Test at 360×640: the sum is whole on steps 6 and 15.
- A figure keeps its € or % on its line in questions, answers, hints and explanations ("els 50 / €" no longer happened), and the challenge banner's sum keeps its € ("51.200 / €." at 130 % text). Display only: the texts and their recordings are unchanged.
- Sideways, Duro's hint covered the question it helps with and half of Cash out: it now sits over the ladder and the timer.
- With the phone's text at 130 %, "50:50" ran over its button (the helps now grow with the text) and the ranking's step-and-date line was cut (it wraps now). Test.
- Questions: the English options of b-22 said "They fall" about revenue (now "It falls"…); e-24's English question read "what pays for a firm" (now "what is best for a firm"); b-14's Spanish hint said "la aprovecha" about *el alumbrado* (now "lo"); d-10's hint is clearer in all three languages ("How must it change to push demand up?"); a-27 writes «ceteris paribus» in guillemets, b-28 ends on an ellipsis character, the English quotes are double quotes everywhere, and a Catalan line of Duro's has a straight apostrophe like the rest. b-22 and d-10's hints get a spoken form (`hintSayEs`): "=" and "×" were read as symbols. Six Spanish clips recorded again.
- The challenge banner in Spanish: "¿Lo superas?" (was "¿Le superas?", leísmo with any name).
### Changed
- The share card's prize no longer carries the trailing hair space that worked around kit 1.3.0's fit (kit 1.3.1 fits the value by itself; the test that the prize is on one line, light and dark, in ES/CA/EN with the longest names, still passes).
- `scripts/validate.mjs` also asks for a spoken form when a Spanish question or hint has "=" or "×".
- `scripts/shots.mjs` makes the README's `docs/phones.png` (three phones, English, light, no seasonal costume), now redone; the README describes the sounds, *Your data*, the automatic kit updates and the 360×640 floor, and runs locally with `npm start`.
- Service worker cache `economics-game-0.7.2`.

## [0.7.1] — 2026-12-05
### Changed
- **Kit 1.3.1** (from 1.3.0), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `economics-game-0.7.1`.

## [0.7.0] — 2026-12-05
### Added
- **Duro's jingle** (kit 1.3.0 `kit/sound.js`, `app.json` `sound`): a quiz-show sting in an organ, in the show's key: a quick run up D minor (D5 F5 A5 D6), the music's restless half-step (Bb5 to A5), then the D major chord the show's music never reaches (D5+F#5+A5+D6), 1.2 s at 200 bpm; the palette is in the same organ, two semitones up. It plays when Duro is tapped (hub, quiz, music room) and at the top prize (`win`, a fanfare that ends on it). Right and wrong answers are now the kit's `success` and `error` (they replace the app's `right` and `wrong`, which did the same job), and a fall to the safety net ends on `error`. Vibration on Android at the same moments. The show's own effects stay: final answer (`lock`), helps, cash register, the high-stakes sting at step 11, the clock's last seconds and time up. Play no longer makes a tap sound (`tap` and the app's `win` are deleted).
- One AudioContext: the kit's sounds use the music's context and join its effects bus (`EcoAudio` hands it over at the first tap), so the mute (`eco.muted`) and the master volume reach them; muting also cuts a kit sound mid-way. The music ducks under a kit sound for as long as it lasts (`EcoAudio.duck(on, 'kit')`), as it does under Duro's voice. Duro's line after a fanfare waits for it (`EcoAudio.speak` waits `Kit.sound.left()`, `EcoAudio.lead`), and a kit sound asked for while he talks is skipped; locking an answer in stops him reading (`EcoAudio.hush()`), so the verdict is heard. The hub, with no audio of its own, plays the jingle in its own context and reads the same mute.
- **The share card** (kit 1.3.0 `kit/share.js`) replaces the hand-drawn one: *Save & share* on the end screen opens the preview ("this is what you send") with Duro in today's costume, the game's name, the prize in gold, how the run ended (won it all, cashed out, fell to the safety net, fell before it), the player's name and step, "Can you beat me?", and the footer with the app's name and address, in light or dark like the phone. Its Share button sends the PNG with the challenge link (`?n=&p=&s=`); Save image downloads it and copies the text where the phone cannot share. `cardFile`, `prepareCard` and the old fallback are deleted.
- Music room: a *The show's sounds* panel plays every sound, the kit's and the show's own, to hear (and tune) the jingle.
- **Kit 1.3.0** (from 1.2.1), synced from the skeleton, and `.github/workflows/kit-update.yml` (the skeleton's): a newer kit is installed, tested and published by itself. `kit/sound.js` loads on every page, `kit/share.js` on the quiz; both precached.
- Tests: the jingle on a tap on Duro and not before a first tap, vibration, silent ordinary taps, one AudioContext and the duck, success/error/win at their moments, Duro's line after the fanfare, muted means silent and still, every sound in the music room, no Web Audio; the card (PNG 1080×1350, not blank, Duro drawn, the prize on one line, the longest names and prizes in ES/CA/EN, light and dark), Save without `navigator.share`, Share with one PNG, and the share sheet at every size and text size.
- Works around a kit 1.3.0 fit bug: a prize that has to shrink to one line could come out a fraction of a pixel too wide and wrap its last word; the card's value carries a trailing hair space, which the kit measures but does not draw.
- Service worker cache `economics-game-0.7.0`.

## [0.6.0] — 2026-12-05
### Added
- **Duro speaks, as the quiz show's host.** He greets you when a run starts, announces every step and its prize, reacts to right answers (another line when a safety net is reached and at the top), wrong answers and time running out, says each help aloud (50:50, his own hint in person, the market's vote), sees you off when you cash out, and closes the game (the top, the safety net, empty-handed). His lines are whole sentences in ES/CA/EN in `games/quiz/lines.js` (`window.ECO_LINES`).
- **He reads each question aloud**, a setting on the quiz's start screen ("Duro lee las preguntas en voz alta", on by default, `eco.quiz.read`). The 150 Spanish questions and their hints are recorded: 435 clips, 7.1 MB, under the 10 MB budget.
- **The recorded voice** (kit 1.2.1 `kit/speech.js`): Spanish is recorded with Piper, `es_ES-davefx-medium` at 0.95× (a measured, clear host; Bolo uses the same voice quicker at 1.1×); Catalan and English are read by the phone's best voice, with the kit's voice picker in a new "Duro's voice" box on the start screen. A question or hint whose Spanish has figures or symbols (`1.000 €`, `4 %`, `PIB`, `CO₂`) has a spoken form in words beside it (`sayEs`, `hintSayEs`): the recording is cut by sentence, and "1.000" would have been cut at its dot. `speech/config.json`, `speech/phrases.mjs` (every line, question and hint), `speech/manifest.json` and `speech/es/*.m4a`; `npm run speech` records, `node kit/tools/speech.mjs --check` (in `npm test`) fails on a line without its clip; `.github/workflows/speech.yml` records again on GitHub when the lines or the questions change. Dev dependency `sherpa-onnx-node` 1.13.8.
- **One mute for everything:** the 🔊 button (`eco.muted`, remembered) silences music, sounds and voice, and stops Duro mid-sentence. Nothing is said before the first tap or while muted; clips download for offline use only while the sound is on. The music ducks to a quarter while he speaks (`EcoAudio.duck(on, who)` now keeps the reveal's dip and the voice's apart) and his mouth moves (`body.talking`).
- Tests: `scripts/test-speech.mjs` (every Spanish line, question and hint recorded; Chrome: clips in a row with the phone quiet, the duck, Catalan through the phone's voice, every reaction, the setting, a clip that cannot load, mute and its memory, nothing before a tap, the picker).
### Changed
- **Kit 1.2.1** (from 1.2.0), synced from the skeleton. The footer's news dot is now only `.kit-dot`, so the hub's reset of its own `.dot` inside the footer (`footer .kit-dot { position: static; … }`, written only because the kit's dot also carried the class `dot`) is deleted; one line colours the kit's dot in the app's red.
- **The smallest supported screen** is 360×640 (640×360 sideways), the RV Labs floor. The browser test checks every screen at 360×640, 390×844, 412×915, 640×360 and 844×390, light and dark, plus the phone's text at 130 % on 360×640 and 160 % on 390×844 (the browser's text-size setting, `Page.setFontSizes`); at the floor the question, the answers and Cash out are on one screen. The phone test drops the 375×667 iPhone SE for a 360×640 Android, and its text-size runs use the same setting. The 320×568 runs are gone.
- `app.json` `accept`: `storage-prefix` (players' data stays under `eco.`) and `mascot-file` (Duro lives in `shared/app.js`, shared by every page), as the owner decided.
- Service worker cache `economics-game-0.6.0`; `kit/speech.js`, `games/quiz/lines.js` and `speech/manifest.json` are precached; the clips are left to the kit's own cache (`economics-game-speech`), which the worker keeps across releases. `scripts/serve.mjs` serves `.m4a` as `audio/mp4`.

## [0.5.1] — 2026-12-05
### Changed
- **Kit 1.2.0** (from 1.0.0), synced from the skeleton. `kit/speech.js` (1.1.0) comes with it but no page loads it: Duro does not speak aloud.
- **The footer is the kit's** (`Kit.footer`, `kit/footer.js`, now precached): version · What's new · Changelog · 🎵 Music room · 💾 Your data · RV Labs, on one line. It stayed the app's own because the kit's line had no place for the extra links; 1.2 has `links` and redraws itself on a language change. The long press for the party is now on the kit's version (`.kit-ver-name`), the secrets' default. What's new also has its red dot in the footer while unseen.
- The intro's hide rule (`.intro body > :not(.eco-intro)`) is gone: kit 1.2 puts `kit-intro` on `<html>` and kit.css hides the hub by itself.
- What's new: the rules that undid the hub's `.card` look on the entries are gone (entries are `li.kit-news-item` now); `.news li` keeps the plain ledger list.
- The mascot holders (hub, quiz start and end, music room) leave room above Duro for a seasonal hat (`--kit-hat-room-px`).
- Service worker cache `economics-game-0.5.1`.
### Fixed
- **Sideways on a phone with a notch**, the side margin (42 px) sat inside the notch's inset (47 px), so text could go under the notch. The page now keeps out of `env(safe-area-inset-left/right)` and the 16 px margin comes on top; the toast and the explanation sheet too. Known issue of 0.5.0.
- **Sideways on a phone**, some answers of a question were below the fold. The question screen is now two columns there (the ladder, the timer, the question, the lifelines and Cash out on the left, the four answers on the right), so the question and every answer are on one screen.
### Tested
- `scripts/test-phone.mjs`: in landscape the hub and the question clear the notch inset by 16 px, and the question, every answer and Cash out are on screen (both were printed as findings before; now they fail).
- `scripts/test-browser.mjs`: the kit footer (version, changelog, music room, Your data, RV Labs, the dot, the redraw in English); the intro's first-frame check reads `kit-intro`.

## [0.5.0] — 2026-12-05
### Added
- **The RV Labs kit** (`kit/`, kit 1.0.0): the parts every RV Labs app shares, vendored from the skeleton with `scripts/sync.mjs` there and never edited here. `node kit/tools/check.mjs` (in `npm test` and CI) proves the copy matches its manifest. Every page that loads `shared/app.js` (the hub, the quiz, the music room) loads the kit before it.
- **`app.json`**: what the app is (id, names, pitch, colours, URL, the storage prefix `eco`, Duro's costume). `node kit/tools/app-json.mjs` checks it and every place that repeats it; the head tags of `index.html` and the README header are now generated between markers.
- **Seasonal costumes** on every Duro (hub, intro, quiz, music room): Santa hat from 1 December to 6 January, a party hat on his birthday (14 November) and on 1 January, a rose for Sant Jordi, a witch hat for Halloween, sunglasses in July and August. Fitted to the coin on the kit's contact sheet, light and dark. `?season=<name>` forces one, `?season=none` none.
- **Your data** (hub footer, 💾): export the ranking, the last name and the settings (language, sound, timer, What's new seen) to a file (the share sheet on a phone, a download elsewhere) and import it back, with a check that the file is this app's and a confirmation. `lastVersion` stays out of the copy (`app.json` `backup.skip`).
- **Secrets:** five quick taps on Duro (a spin, a jump or confetti, and one of four lines of his in the toast); the Konami code, or a long press on the version in the hub's footer, makes Duros rain. Never while a quiz run is on; a tap still makes him hop as before.
- Tests: `scripts/test.mjs` (the kit's backup on a real player's data, the season calendar), new browser tests (costumes, export → wipe → import, the secrets and their quiet during a run), and `scripts/test-phone.mjs`: an emulated iPhone (390×844 and 375×667) and Android (412×915), touch only, with the install help, safe-area insets, the installed app, the update flow, offline, landscape and 130 % text; `--live` checks the published app. `docs/PHONE-CHECK.md`: what only a real phone can confirm.
### Changed
- Moved to the kit, with the old code deleted: storage (`Kit.store('eco')`, the same keys), languages (`Kit.i18n`: the same `eco.lang` key and rule; the switch's buttons are `data-lang`), the update flow (`Kit.update`; the quiz holds the busy flag `quiz` during a run, as before), the intro decision (`kit/intro.js` in `<head>`, the same key `economics-game.intro`, the same look and timing), install (`Kit.install` drives the hub's own install box, unchanged) and What's new (`Kit.news` in a kit sheet styled like the app's; the same `eco.newsSeen` key; the technical changelog link still goes to GitHub).
- What's new: a first-time player no longer sees the "new" dot (nothing is new to them); a returning player who never opened What's new sees it for the newest entry.
- The manifest `name` is now the page title, "Economics Game · Duro" (it was "Economics Game"), as `app.json` makes it in every RV Labs app; the home-screen name (`short_name`) is still "Economía".
- The footer stays the app's own (the kit's footer line has no place for the changelog and music room links); it gains the 💾 *Your data* button.
- `scripts/make-icons.mjs` loads the kit before `shared/app.js`; the icons and `docs/mascot.svg` come out unchanged.
- Service worker cache `economics-game-0.5.0`; the kit files and `app.json` are precached.
### Known issues
- In landscape on a notched iPhone, the side margins do not add the notch's inset (seen in the phone emulation; not changed in this release).

## [0.4.4] — 2026-12-05
### Fixed
- **Updates during the first session.** Whether the page had a service worker was decided once, when it opened. After a first install, every later version was ignored until the app was closed and opened again. Now only the first takeover (the install itself, same code) is skipped, so a release that comes out while the app is open reloads it once, as on any later visit. A quiz run in progress still counts as busy: the reload waits until the player is back on the start screen.
- **Duro in dark mode.** His arms and legs were dark brown (`#3a2a12`) on the dark paper (`#1c1711`) and almost disappeared. In dark mode they are now drawn in the light ink (`--ink-soft`) on the hub, in the intro, in the quiz and in the music room. In light mode Duro is exactly as before, and so are the icons, `docs/mascot.svg`, the link preview and the share card. Both were listed as known issues in 0.4.3 and are now fixed.
- **End screen at 320 px.** In Spanish the row with the name field and **Guardar y compartir** was about 19 px wider than the screen and the button was cut on the right (in English it also ran past the margin). The form's column can no longer grow past the screen, so the name field gives way and the button fits, in all three languages.
- Service worker cache `economics-game-0.4.4`.
### Tested
- `scripts/test-browser.mjs`: a real service worker test for an update released during the first session, on the quiz with a run in progress (no reload during the run, one reload after it); Duro's arms and legs in light (unchanged colour) and dark (contrast with the paper of at least 4.5:1) on the intro, the hub, the quiz start, a question and the music room; the end screen in ES, CA and EN at 320×568 and 390×844, light and dark, with the known-bug allowance removed. Each new check fails on 0.4.3. Also looked at 375×667.

## [0.4.3] — 2026-12-05
Tooling release: nothing a player sees changes.
### Changed
- The service worker cache is now named after the version, `economics-game-0.4.3` (it was a counter, `eco-v11`), so every release changes `sw.js` and a script can check it. Old caches are still deleted when the new worker takes over.
### Added
- `npm test`: `scripts/validate.mjs` (one version in `shared/app.js`, `CHANGELOG.md` and the cache name; every precached file exists and every file a page loads is precached; all three languages in every string; the quiz's 150 questions are well formed; `games.js` and `news.js`; the tags in `index.html`; the manifest) and `scripts/test-browser.mjs` (real Chrome: the intro, the language switch, the hub, the quiz, the music room, the service worker and offline, and every screen at 320×568 and 390×844, light and dark).
- `scripts/make-icons.mjs` (`npm run icons`) draws the PNG icons from Duro in `shared/app.js` with Chrome and writes `docs/mascot.svg`. The icons were redrawn with it and look the same; `docs/mascot.svg` comes out unchanged. `icons/icon.svg` (Duro's face for the favicon) stays drawn by hand.
- `scripts/serve.mjs` (`npm start`) serves the app with Node. Tooling is Node and Google Chrome only (`playwright-core`, a dev dependency; the app has none).
### Docs
- `CLAUDE.md` and `docs/DEVELOPMENT.md`: the new cache name in the release steps, `npm test` before every commit, the tests and the icon script. `docs/quiz-spec.md`: the question format as the files have it (one file per category, a `topic`, the first option is the right one).
## [0.4.2] — 2026-12-05
### Changed
- The **RV Labs** link in the footer and the README now goes straight to https://rvlabs.app/, the site's new address.
- Service worker cache `eco-v11`.

## [0.4.1] — 2026-12-04
### Changed
- **Link preview in English:** the card (`icons/og.png`) and its `og:description` now say "Economics games for adults, hosted by Duro, a coin with opinions." The image URL carries `?v=2` so chat apps fetch the new card.
- Service worker cache `eco-v10`.

## [0.4.0] — 2026-12-04
### Added
- SVG favicon `icons/icon.svg`: Duro's face, without arms, legs or lettering so it reads at 16 px. Linked first on every page (the PNG favicon stays as a fallback), listed in the manifest and precached.
- Link preview: `icons/og.png` (1200×630, made with the shared RV Labs card script) and the `og:*` and `twitter:card` tags on the hub.
- Hub footer: a small "RV Labs" link next to the version.
- **Intro on the hub**, once per app open (`sessionStorage` key `economics-game.intro`), about 2 s: Duro is tossed in spinning and lands with a bounce and a gold ring, the app name is stamped in below him, then the layer fades and the hub comes in. A tap anywhere skips it, and the layer ignores taps as soon as it starts to leave and is then removed. Not shown with `prefers-reduced-motion: reduce` (the app has no calm setting of its own). `?intro` in the URL forces it. The decision is made in a tiny script at the top of `<body>`, so the hub never flashes before it. The "updated to version" toast waits until the intro is over.
### Changed
- Page title is `Economics Game · Duro` in every language (it used to follow the language: *Juego de Economía*, *Joc d'Economia*). The visible brand on the hub still follows the language.
- The meta and manifest description is one Spanish sentence: "Juegos de economía para adultos con Duro, una moneda con opiniones."
- Service worker cache `eco-v9`.
### Docs
- New README: Duro, a one-line pitch, phone screenshots (`docs/phones.png`), what the app does, how to run it. The structure, installable-app and releasing sections moved, unchanged, to `docs/DEVELOPMENT.md`.
- `docs/mascot.svg`: Duro as a standalone SVG, with the "1 · DURO" lettering outlined so it looks right on GitHub, where web fonts do not load.
### Tested
- Intro in Chrome (Playwright): it plays on first open, a tap removes it within 250 ms, it does not replay on reload in the same session, `?intro` forces it, it does not play with reduced motion (even with `?intro`), the language switch and the game card work after it, light and dark. No page errors.

## [0.3.3] — 2026-11-14
### Fixed
- **The hub could show no game.** The greeting and the game cards fade in (`.rise`). Where the browser does not run that animation, they stayed invisible: the hub showed only the install tip and the footer. Seen on the live hub in a preview browser; this is the likely reason the game didn't show up on a phone. Now `Eco.settle()` removes the fade-in after 1.5 s whatever happened, so content always appears. Re-renders after a language change no longer fade in. Service worker cache `eco-v8`.

## [0.3.2] — 2026-11-14
### Changed
- Hub: the *Coming soon* card is gone; *¿Te lo llevas?* is the only game on the hub. Service worker cache `eco-v7`.

## [0.3.1] — 2026-11-14
### Fixed
- **Sharing on phones:** *Save & share* drew the card image (fonts, Duro, canvas) before calling `navigator.share`. Browsers, and Safari above all, only allow sharing and the clipboard right after a tap, so on an iPhone the share could be refused. The card is now drawn before the tap (when the end screen opens, with the remembered name, and again as the name is typed), and the tap calls `share()` immediately. Checked that the share call happens synchronously inside the submit and carries the PNG. Not yet tried on a real iPhone.
### Tested
- The explanation sheet, in its worst case (a wrong answer adds "The answer was …"), fits a 320×568 screen for all 150 questions in all 3 languages: the tallest is 388 px (e-23), and its top edge is 164 px from the top of the screen. The end screen fits too.
- Service worker cache `eco-v6`.

## [0.3.0] — 2026-11-14
### Added
- **¿Te lo llevas?** (`games/quiz/`, CA *T'ho emportes?*, EN *Cash Out?*), the first game, built to `docs/quiz-spec.md`:
  - 15 steps from easy to hard (tiers 1–3 at steps 1–5, 6–10, 11–15). The prize is 100 € × 2^(n−1), up to 1,638,400 €, with safety nets at steps 5 (1,600 €) and 10 (51,200 €). You see each question, then answer or cash out. A wrong answer or a time-out drops you to the last safety net.
  - Questions are random each run, mixed across all 5 categories (never the same category twice in a row, balanced across the run).
  - Three helps, once each: **50:50**, **Ask Duro** (a hint in a speech bubble, tap to close) and **Ask the market** (a crowd vote shown as a fill behind each answer; the crowd is right 85% / 65% / 45% of the time by tier).
  - Timer: 30 s on steps 1–10 and 45 s on 11–15. It turns red and switches the music to "danger" at 10 s, with a beep each second. It can be turned off, and then the run is not ranked.
  - After every answer, an explanation with its syllabus tag (e.g. `ECO-A · Coste de oportunidad`). The answer is revealed after a pause of suspense, and the music dips under it.
  - End screen: the prize, a line from Duro (reaching the top explains compound growth), the player's name, *Save & share*, *Again* and *Ranking*.
  - **Ranking** on the device: the top 10 (`eco.quiz.scores`). Names are always shown as text.
  - **Share**: a 1080×1350 PNG card (Duro, name, prize, step, *¿Me superas?*) through the phone's share sheet, plus a "beat me" link (`?n=&p=&s=`). On desktop, the card downloads and the link is copied. Opening the link shows the challenge on the start screen; the score in it is capped at the real maximum.
  - Music: the tension track follows the step. Sound effects (`EcoAudio.play`): lock-in, right, wrong, time-out, last seconds, help, cash register, a high-stakes sting at step 11, and a win fanfare.
- **Question bank** (`games/quiz/questions-[a-e].js`): 150 questions, 30 per category and 10 per tier, in ES/CA/EN, each with an explanation, a hint, a topic and its source in the official syllabus (`docs/curriculum.md`). Written by one writer per category, then checked by an independent reviewer for correctness, single right answer, outdated facts, translation, neutrality and hints that gave the answer away.
- Hub: the quiz card is live; a *Coming soon* card stays for the next game.
- `Eco.setBusy()`: a new version no longer reloads a page in the middle of a game. The quiz is busy outside its start screen, and the update applies when the player is back there or opens the hub.
- `EcoAudio.play(name)` and `EcoAudio.duck(on)`.
### Fixed
- A version update could reload the page in the middle of a run, which lost it. Found while play-testing.
- The money format is consistent: the browser's Spanish format writes "1600 €" but "12.800 €"; it is now always "1.600 €" (and "€1,600" in English).
- The toast is as wide as its text (it used to shrink to a narrow column).
### Tested
- Played full runs in the browser with scripted clicks (not by hand): winning all 15 steps, falling at steps 3, 7 and 12 (0 € / 1,600 € / 51,200 €), cashing out at step 4 (400 €), all three helps, timer expiry, saving, ranking, the share card, and challenge links (including injected HTML and an inflated score). No script errors.
- Layout: every question in every language (450 renders) fits a 320×568 screen with all answers and the cash-out button visible, with the market vote shown (worst case 556 px).
- Service worker cache `eco-v5`; the quiz files are precached.

## [0.2.2] — 2026-11-14
### Fixed
- Entrance animation (`.rise`): content is visible by default and the animation only fades it in (`animation-fill-mode: backwards`). Before, it started at `opacity: 0` and needed the animation to run to appear, so where animations are switched off (`animation: none`) the hub stayed empty. Service worker cache `eco-v4`.
### Note
- In a hidden preview pane, the page's animation clock does not advance, so screenshots there show the hub's top section blank. Real browsers are not affected; every `.rise` animation finishes at full opacity.

## [0.2.1] — 2026-11-14
### Fixed
Found by a review pass that measured the music on the final mix (an analyser tap, `EcoAudio._tap()`):
- **The tension barely grew:** step 1 → 15 was only +2 dB, and step 7 was quieter than step 4. Bass, pad and arpeggio now get louder with the stakes; on a phone-speaker estimate (energy above 200 Hz) the level now rises steadily, about 8 dB from step 1 to the last seconds (−31 → −28 → −27 → −25 → −25 → −23 dB at steps 1, 4, 7, 11, 15 and the last seconds). Peaks stay below 0.65, so there is no clipping.
- **The heartbeat would vanish on phones:** it lived below 110 Hz. It now has a short knock around 110–240 Hz that small speakers can play. The sub-octave of the bass is a sine instead of a square.
- **The clock tick was almost inaudible** (a very narrow filter). It is wider, louder and lower (4.2 / 6.2 kHz), and it grows with the stakes.
- **Leaving the app** now pauses all sound, and coming back resumes it. After a stalled timer the music skips the missed steps instead of firing them all at once.
- Music room: the ▶ button no longer wraps onto two lines at 320 px.
- Hub footer: the "·" separators are gone (one was left hanging when the row wrapped at 320 px).
- Page titles follow the language (`docTitle` key in `Eco.dict()`).
- Music bus level 0.55 → 0.7. Service worker cache `eco-v3`.

## [0.2.0] — 2026-11-14
### Added
- **Tension music** for *¿Te lo llevas?* (`shared/audio.js`, `window.EcoAudio`), generated with Web Audio, no audio files:
  - D minor, 8-bar loop Dm – Bb – Gm – A: every phrase ends on the dominant and never resolves.
  - Layers: a pad that swells and closes, a bass ostinato with a Phrygian half-step (D–Eb), a clock tick, a heartbeat kick, and a pluck arpeggio with a dotted delay, all through a generated reverb and a compressor.
  - `music.setIntensity(0…1)` (step 1 → 15): tempo 92 → 114 BPM, filters open, the tick goes from quarters to eighths, the heartbeat enters from step 4, the arpeggio from step 7 and an octave higher from step 14.
  - `music.setDanger(true)` (last seconds of the timer): +10 BPM, sixteenth ticks, a double heartbeat, high stabs and a beating high drone.
  - Mute is remembered (`eco.muted`); music starts only after a tap (autoplay rules).
- **Music room** (`music/`, linked from the hub footer): play/stop, a step slider 1–15 with its prize, *Last seconds* and mute, and the list of layers playing.
- `docs/quiz-spec.md`: draft spec of the first game, *¿Te lo llevas?* (a 15-step quiz ladder with cash-out, lifelines, timer, a ranking on the device and a share card).
- `docs/curriculum.md`: the official sources for game content — the three economics subjects of Bachillerato (Real Decreto 243/2022, Annex II): Economía (1º), Economía, Emprendimiento y Actividad Empresarial (1º) and Empresa y Diseño de Modelos de Negocio (2º), with subject codes for tagging and a draft map to game ideas.
- `PRECACHE` adds `shared/audio.js` and `music/index.html`; service worker cache `eco-v2`.

## [0.1.0] — 2026-11-14
### Added
- Foundation, modelled on Laboratorio Mellis: plain HTML/CSS/JS, no build step, GitHub Pages, relative paths only.
- **Hub** (`index.html`): header with the language switch and the 🗞️ news button (red dot when there is unread news), Duro's greeting, a games grid driven by `games.js` with one *Coming soon* card, and a footer with the running version, *What's new* and a link to this changelog.
- **Mascot Duro**, a coin with a monocle (`Eco.mascotSVG()` in `shared/app.js`). Any element with `data-host` breathes, blinks, waves, follows the pointer with its eyes and hops or flips when tapped; `Eco.react(host, 'hop' | 'flip' | 'wobble')` for game events.
- **Three languages** ES / CA / EN (`Eco.t({es, ca, en})`, `data-i18n` keys via `Eco.dict()`); first visit follows the browser language, the choice is remembered.
- **Installable PWA**: `manifest.webmanifest`, `sw.js` (network-first for code, cache-first for images and fonts, offline fallback), icons in `icons/`. Install button on Chrome/Android, *Add to Home Screen* hint on iOS.
- **Update check**: the app asks the service worker for a new version on every open and every time it comes back to the screen; a new version reloads the page once and Duro announces it with a toast.
- Warm paper & ink look (Fraunces + Inter), with a dark "ledger at night" theme and `prefers-reduced-motion` support.
