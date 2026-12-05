// Tests without a browser, on the kit's pure parts as this app uses them: node scripts/test.mjs
// - backup: a copy of a real player's data (ranking, name, settings) packs, checks and restores exactly, under the eco. prefix,
//   leaves lastVersion out (app.json backup.skip), never takes another app's copy, and an older { app, data } file imports too
// - seasons: which costume Duro wears on which day (app.json birthday), and that every season puts something on him
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const backup = require(join(root, 'kit/backup.js'));
const season = require(join(root, 'kit/season.js'));
const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
const ID = app.id, PREFIX = app.prefix, SKIP = [...app.backup.skip, 'backupAt'];

// A localStorage stand-in.
function storage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    dump: () => Object.fromEntries([...m].sort()),
  };
}
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error(`✗ ${name}\n  ${e.message}`); process.exitCode = 1; } };

const PLAYER = {
  'eco.quiz.scores': JSON.stringify([{ name: 'Ana', prize: 51200, step: 10, date: '2026-11-20' }, { name: 'Pau', prize: 1600, step: 5, date: '2026-11-21' }]),
  'eco.quiz.name': JSON.stringify('Ana'), 'eco.quiz.timer': 'false', 'eco.lang': JSON.stringify('ca'), 'eco.muted': 'true',
  'eco.newsSeen': '6', 'eco.lastVersion': JSON.stringify('0.5.0'), 'eco.backupAt': JSON.stringify('2026-12-01T10:00:00.000Z'),
  'padel-score.matches': '[]', // another app on the same origin (grojasv.github.io): never touched
};

test('backup: a player\'s data packs under eco., without lastVersion and the kit\'s note', () => {
  const file = backup.pack(storage(PLAYER), { id: ID, prefix: PREFIX, skip: SKIP, version: '0.5.0' });
  assert.equal(file.rvlabs, 'backup'); assert.equal(file.app, ID); assert.equal(file.prefix, 'eco');
  assert.deepEqual(Object.keys(file.data).sort(), ['lang', 'muted', 'newsSeen', 'quiz.name', 'quiz.scores', 'quiz.timer']);
  assert.equal(file.data['quiz.scores'][0].prize, 51200);
  assert.equal(file.raw, undefined, 'every value is JSON');
});
test('backup: export, wipe, import: everything is back byte for byte; other apps untouched', () => {
  const file = JSON.parse(JSON.stringify(backup.pack(storage(PLAYER), { id: ID, prefix: PREFIX, skip: SKIP })));
  assert.deepEqual(backup.check(file, { id: ID }), { ok: true, app: ID, count: 6 });
  const fresh = storage({ 'padel-score.matches': '[]', 'eco.lastVersion': JSON.stringify('0.5.0'), 'eco.lang': JSON.stringify('es'), 'eco.quiz.scores': '[]' });
  const plan = backup.restore(fresh, file, { prefix: PREFIX, skip: SKIP });
  assert.equal(plan.incoming, 6); assert.equal(plan.current, 2);
  const want = { ...PLAYER }; delete want['eco.backupAt'];
  assert.deepEqual(fresh.dump(), Object.fromEntries(Object.entries(want).sort()));
});
test('backup: a key the copy does not have is removed; lastVersion stays this phone\'s', () => {
  const file = backup.pack(storage({ 'eco.lang': '"en"' }), { id: ID, prefix: PREFIX, skip: SKIP });
  const s = storage(PLAYER);
  backup.restore(s, file, { prefix: PREFIX, skip: SKIP });
  assert.deepEqual(Object.keys(s.dump()).filter((k) => k.startsWith('eco.')).sort(), ['eco.backupAt', 'eco.lang', 'eco.lastVersion']);
});
test('backup: another app\'s copy and broken files are refused; an older { app, data } file is accepted', () => {
  assert.deepEqual(backup.check({ app: 'padel-score', data: {} }, { id: ID }), { ok: false, error: 'app', app: 'padel-score' });
  assert.equal(backup.check('nope', { id: ID }).error, 'shape');
  assert.equal(backup.check({ app: ID, data: { '../x': 1 } }, { id: ID }).error, 'shape');
  assert.ok(backup.check({ app: ID, version: '0.4.4', at: '2026-11-30', data: { 'quiz.name': 'Ana' } }, { id: ID }).ok);
});

test('seasons: the right costume on the right day (the phone\'s date)', () => {
  const on = (iso) => season.pick(new Date(`${iso}T12:00`), { birthday: app.birthday });
  assert.equal(on('2026-12-05'), 'christmas'); assert.equal(on('2027-01-06'), 'christmas'); assert.equal(on('2027-01-07'), null);
  assert.equal(on('2027-01-01'), 'newyear'); assert.equal(on('2026-11-14'), 'birthday'); assert.equal(on('2027-04-23'), 'santjordi');
  assert.equal(on('2026-10-31'), 'halloween'); assert.equal(on('2027-07-15'), 'summer'); assert.equal(on('2027-03-10'), null);
});
test('seasons: every season dresses Duro, inside his body group', () => {
  for (const s of season.NAMES) {
    const { parts } = season.place(s, app.costume, 'idle');
    assert.equal(parts.length, 1, `${s}: one accessory`);
    assert.equal(parts[0].into, '.duro-body', `${s}: inside .duro-body`);
  }
});

console.log(`test: ${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
