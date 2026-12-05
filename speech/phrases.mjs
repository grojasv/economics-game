// Every text Duro may say, for the recording tool (kit/tools/speech.mjs, docs/SPEECH.md in rvlabs-skeleton). A text that is
// not here is read by the phone's voice. Duro hosts the quiz: his lines (games/quiz/lines.js), and he reads each question and,
// for the "Ask Duro" help, its hint (games/quiz/questions-*.js). A question or hint whose written form has figures or symbols
// ("1.000 €", "4 %", "IPC") has a spoken Spanish form beside it (sayEs, hintSayEs), so the voice says it as a person would.
// quiz.js builds what he says from these same texts, whole sentences joined by spaces.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

export default function phrases({ root }) {
  const ctx = vm.createContext({ window: {}, self: {} });
  const run = (f) => vm.runInContext(readFileSync(join(root, f), 'utf8'), ctx, { filename: f });
  const quiz = (f) => `games/quiz/${f}`;
  for (const f of readdirSync(join(root, 'games/quiz')).filter((x) => /^questions-[a-z]\.js$/.test(x)).sort()) run(quiz(f));
  run(quiz('lines.js'));
  const LINES = ctx.self.ECO_LINES, BANK = ctx.window.ECO_QUESTIONS;
  const out = { es: [], ca: [], en: [] };
  for (const pool of Object.values(LINES)) for (const line of pool) for (const l of Object.keys(out)) out[l].push(line[l]);
  for (const q of BANK) {
    out.es.push(q.sayEs || q.q.es, q.hintSayEs || q.hint.es);
    out.ca.push(q.q.ca, q.hint.ca);
    out.en.push(q.q.en, q.hint.en);
  }
  return out;
}
