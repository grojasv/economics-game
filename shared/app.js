// Shared runtime for every page: language, mascot, animations, toast, update check, costumes and secrets,
// on the RV Labs kit (kit/core.js, update.js, i18n.js, season.js, secrets.js and sound.js load before this file). Exposed as window.Eco.
(() => {
  const VERSION = '0.8.0'; // bump on every release, with CACHE in sw.js (economics-game-<version>) and a CHANGELOG.md section
  const REPO = 'https://github.com/grojasv/economics-game';
  const LANGS = ['es', 'ca', 'en'];
  const LANG_LABEL = { es: 'ES', ca: 'CA', en: 'EN' };

  // The names below come from app.json (node kit/tools/app-json.mjs checks that they agree).
  const ID = 'economics-game'; // the repo name: intro key, cache name, URL
  const STORE = 'eco'; // the storage prefix this app has always used (never rename it: players' data lives there)
  const NAME = 'Economics Game';
  // The RV Labs kit (kit/, docs/KIT.md in the skeleton) does the shared parts: storage, languages, updates, costumes,
  // secrets (and, on the hub, the intro, install, What's new and backup). This file keeps what is Duro's own.
  Kit.config({ id: ID, name: NAME, version: VERSION, prefix: STORE });

  // ---------- store: every key under eco. ----------
  const store = Kit.store(STORE);

  // ---------- language: the saved choice, else the phone's, else Spanish ----------
  // t({es, ca, en}) or t('key') from the page dictionary registered with Eco.dict()
  const dictionary = {};
  const L = Kit.i18n({ langs: LANGS, store, strings: dictionary });
  const t = (x, vars) => L.t(x, vars);
  function applyI18n(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    if (dictionary.docTitle) document.title = t('docTitle');
    root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.documentElement.lang = L.lang;
  }
  L.onChange(() => applyI18n());
  function setLang(l) { if (LANGS.includes(l) && l !== L.lang) L.set(l); }
  function langSwitch(el) {
    el.classList.add('lang-switch');
    el.setAttribute('role', 'group');
    el.innerHTML = LANGS.map((l) => `<button type="button" data-lang="${l}">${LANG_LABEL[l]}</button>`).join('');
    L.switcher(el); // aria-pressed on the current one; a tap switches
  }

  // ---------- sound: Duro's jingle and the kit's palette (kit/sound.js, app.json "sound") ----------
  // Moments only: the jingle when Duro is tapped and at the top prize, success and error on answers (games/quiz/quiz.js).
  // One mute for everything (eco.muted, the 🔊 button). shared/audio.js, where a page loads it, starts it again with the
  // music's AudioContext, its effects bus and the music's duck; the hub, with no audio of its own, only reads the mute.
  if (Kit.sound) Kit.sound.start({ muted: () => !!store.get('muted', false) });
  const jingle = () => { try { return (Kit.sound && Kit.sound.play('jingle')) || 0; } catch { return 0; } };

  // ---------- motion ----------
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => reduced.matches;

  // ---------- mascot: Duro, the coin ----------
  // Every host element ([data-host]) holds an SVG with <g class="eyes">. The shared
  // code makes it breathe, blink, watch the pointer and hop when tapped.
  // Each drawing has its own gradient ids: with shared ids every Duro painted with the first one's gradients, and when
  // that one was hidden (the quiz's start screen during a run) the others lost their gold.
  let drawn = 0;
  function mascotSVG(mood = 'idle') {
    const n = ++drawn, face = `duroFace${n}`, rim = `duroRim${n}`;
    const mouth = mood === 'happy'
      ? '<path class="duro-mouth" d="M82 128 Q100 146 118 128" fill="none" stroke="#3a2a12" stroke-width="5" stroke-linecap="round"/>'
      : '<path class="duro-mouth" d="M86 130 Q100 138 114 130" fill="none" stroke="#3a2a12" stroke-width="5" stroke-linecap="round"/>';
    return `
<svg class="duro" viewBox="0 0 200 220" role="img" aria-label="Duro">
  <defs>
    <radialGradient id="${face}" cx="40%" cy="35%" r="70%">
      <stop offset="0" stop-color="#ffe9a6"/><stop offset=".55" stop-color="#e9b949"/><stop offset="1" stop-color="#b9822a"/>
    </radialGradient>
    <linearGradient id="${rim}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f6d57a"/><stop offset="1" stop-color="#8f5f17"/>
    </linearGradient>
  </defs>
  <ellipse class="duro-shadow" cx="100" cy="208" rx="46" ry="7" fill="#000" opacity=".14"/>
  <g class="duro-body">
    <path class="duro-leg" d="M80 176 L74 200 h-10" fill="none" stroke="#3a2a12" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="duro-leg" d="M120 176 L126 200 h10" fill="none" stroke="#3a2a12" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="duro-arm duro-arm-l" d="M28 104 Q10 112 14 132" fill="none" stroke="#3a2a12" stroke-width="5" stroke-linecap="round"/>
    <path class="duro-arm duro-arm-r" d="M172 104 Q190 96 188 76" fill="none" stroke="#3a2a12" stroke-width="5" stroke-linecap="round"/>
    <circle cx="100" cy="100" r="78.25" fill="url(#${rim})" stroke="#3a2a12" stroke-width="3.5"/>
    <circle cx="100" cy="100" r="74.5" fill="none" stroke="#7a4f12" stroke-width="5" stroke-dasharray="2 5" opacity=".55"/>
    <circle cx="100" cy="100" r="66" fill="url(#${face})" stroke="#a87322" stroke-width="2"/>
    <path d="M58 70 A50 50 0 0 1 120 46" fill="none" stroke="#fff6d6" stroke-width="6" stroke-linecap="round" opacity=".55"/>
    <path d="M70 80 q10 -8 20 -2" fill="none" stroke="#3a2a12" stroke-width="4" stroke-linecap="round"/>
    <path d="M110 76 q10 -6 20 2" fill="none" stroke="#3a2a12" stroke-width="4" stroke-linecap="round"/>
    <g class="eyes">
      <g class="eye"><ellipse cx="80" cy="98" rx="11" ry="13" fill="#fffaf0"/><circle class="pupil" cx="80" cy="100" r="5.5" fill="#2a1d0c"/></g>
      <g class="eye"><ellipse cx="120" cy="98" rx="11" ry="13" fill="#fffaf0"/><circle class="pupil" cx="120" cy="100" r="5.5" fill="#2a1d0c"/></g>
    </g>
    <circle cx="120" cy="98" r="17" fill="none" stroke="#3a2a12" stroke-width="3"/>
    <path d="M136 104 Q150 124 150 142" fill="none" stroke="#3a2a12" stroke-width="1.6"/>
    ${mouth}
    <text x="100" y="154" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="12" font-weight="700" fill="#8f5f17" letter-spacing="2">1 &#183; DURO</text>
  </g>
</svg>`;
  }

  // Pointer tracking: pupils look toward the last pointer position (throttled).
  let px = innerWidth / 2, py = innerHeight / 3, pending = false;
  function lookAll() {
    pending = false;
    document.querySelectorAll('[data-host]').forEach((host) => {
      const r = host.getBoundingClientRect();
      if (!r.width) return;
      const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height * 0.45);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260) * 4;
      host.querySelectorAll('.pupil').forEach((p) => {
        p.style.transform = `translate(${(dx / d) * k}px, ${(dy / d) * k}px)`;
      });
    });
  }
  addEventListener('pointermove', (e) => {
    px = e.clientX; py = e.clientY;
    if (!pending && !calm()) { pending = true; setTimeout(() => requestAnimationFrame(lookAll), 80); }
  }, { passive: true });

  function blink(host) {
    const eyes = host.querySelector('.eyes');
    if (!eyes) return;
    eyes.classList.add('blink');
    setTimeout(() => eyes.classList.remove('blink'), 140);
  }
  function react(host, kind = 'hop') {
    if (calm()) return;
    host.classList.remove('hop', 'flip', 'wobble');
    void host.offsetWidth; // restart the animation
    host.classList.add(kind);
  }
  function initHosts(root = document) {
    root.querySelectorAll('[data-host]').forEach((host) => {
      if (host.dataset.hostReady) return;
      host.dataset.hostReady = '1';
      host.addEventListener('click', () => { react(host, Math.random() < 0.35 ? 'flip' : 'hop'); jingle(); });
      host.addEventListener('animationend', (e) => {
        if (['hop', 'flip', 'wobble'].includes(e.animationName)) host.classList.remove(e.animationName);
      });
      (function loop() {
        setTimeout(() => { if (!document.hidden && !calm()) blink(host); loop(); }, 2200 + Math.random() * 3200);
      })();
    });
  }

  // ---------- toast ----------
  function toast(html, ms = 3500) {
    let box = document.querySelector('.toast');
    if (!box) { box = document.createElement('div'); box.className = 'toast'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    box.innerHTML = html;
    box.classList.add('show');
    clearTimeout(box._t);
    box._t = setTimeout(() => box.classList.remove('show'), ms);
  }

  // ---------- updates: the kit checks on every return and reloads once when a new version takes over, ----------
  // never in the middle of a game: a game holds Eco.setBusy(true, 'quiz') and lets go on its start screen.
  Kit.update.start();
  const setBusy = (b, who = 'game') => Kit.update.busy(!!b, who);
  // True once after the running version changed (never on a first visit).
  const consumeJustUpdated = () => Kit.update.justUpdated({ version: VERSION, store });

  // ---------- secrets: five quick taps on Duro, the party (Konami code, or a long press on the version in the hub's footer) ----------
  // Never while a game is on (Kit.update.isBusy). These lines show in the toast; Duro speaks aloud only as the quiz's host
  // (shared/audio.js, games/quiz/lines.js).
  const SECRET = [
    { es: '¡Eh, que no soy una máquina tragaperras!', ca: 'Ei, que no sóc una escurabutxaques!', en: 'Hey, I am not a slot machine!' },
    { es: 'Tanto toque me va a devaluar.', ca: 'Tant de toc em devaluarà.', en: 'All this poking will devalue me.' },
    { es: 'Cara o cruz… siempre cara, que es mi lado bueno.', ca: 'Cara o creu… sempre cara, que és el meu costat bo.', en: 'Heads or tails… always heads, it is my good side.' },
    { es: 'Shhh: el secreto del interés compuesto es la paciencia.', ca: 'Xxt: el secret de l’interès compost és la paciència.', en: 'Shhh: the secret of compound interest is patience.' },
  ];
  let lastSecret = -1;
  function secretLine() {
    let i = Math.floor(Math.random() * SECRET.length);
    if (i === lastSecret) i = (i + 1) % SECRET.length;
    lastSecret = i;
    return t(SECRET[i]);
  }

  // Fail-safe for the fade-in: if the browser doesn't run the animation (some phones, power
  // saving, pages opened in the background), content must not stay invisible. After 1.5 s the
  // .rise class is removed whatever happened, so everything is shown.
  function settle(root = document) {
    setTimeout(() => root.querySelectorAll('.rise').forEach((el) => el.classList.remove('rise')), 1500);
  }
  // The kit speaks through Duro's toast (plain text in, escaped here).
  Kit.config({ toast: (text) => toast(Kit.esc(text)), say: (text) => toast(`🪙 ${Kit.esc(text)}`, 4200) });
  document.addEventListener('DOMContentLoaded', () => {
    applyI18n(); initHosts(); settle();
    Kit.season.start(); // seasonal costumes on every Duro (app.json costume), now and whenever one is drawn later
    Kit.secrets.start({ mascot: 'svg.duro', line: secretLine }); // the long press: the kit footer's version (.kit-ver-name)
  });

  window.Eco = {
    VERSION, ID, STORE, NAME, REPO, LANGS,
    get lang() { return L.lang; }, setLang, t, onLang: (fn) => L.onChange(fn),
    dict(d) { Object.assign(dictionary, d); applyI18n(); },
    applyI18n, langSwitch, store, toast,
    mascotSVG, initHosts, react, blink,
    consumeJustUpdated, setBusy, settle,
  };
})();
