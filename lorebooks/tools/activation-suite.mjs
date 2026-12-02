import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(new URL('.', import.meta.url).pathname, '..');
const T = JSON.parse(fs.readFileSync(path.join(root, '..', 'tests/fixtures/lorebooks/claude-niel-activation-texts.json'), 'utf8'));
const ace = path.join(root, '..', 'scripts/ace.mjs');

// Each case gives the chat text a player would type, the entries that must
// fire and the entries that must stay silent. Explicit entries are listed as
// expected-inactive because `lorebook-keys` cannot model `delay`: a key match
// alone must never be enough to open the gate, which is exactly what these
// cases pin down.
const cases = [
  { book: '01', name: 'appearance + wardrobe in one beat', text: T.case1, active: [0, 1, 2], inactive: [3, 4, 5, 6] },
  { book: '01', name: 'voice and courtesy, no appearance words', text: T.case2, active: [0, 3], inactive: [1, 2, 4, 5, 6] },
  { book: '01', name: 'near miss: no key present', text: T.case3, active: [0], inactive: [1, 2, 3, 4, 5, 6] },
  { book: '02', name: 'control and manipulation surface', text: T.case4, active: [0], inactive: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] },
  { book: '02', name: 'fear and desire, no trust talk', text: T.case5, active: [8], inactive: [0, 2, 4, 5, 6, 7, 9, 10, 12, 13, 14] },
  { book: '02', name: 'near miss: ordinary stage business', text: T.case6, active: [], inactive: [0, 2, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14] },
  { book: '03', name: 'Hugo and Roger named', text: T.case7, active: [10, 11], inactive: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15] },
  { book: '03', name: 'Lyon and the mother ledger', text: T.case8, active: [1, 2], inactive: [0, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15] },
  { book: '04', name: 'pipe, yard, keys', text: T.case9, active: [2, 4, 6], inactive: [0, 1, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] },
  { book: '04', name: 'aftercare: primary plus concrete after-sex object', text: T.case10, active: [14], inactive: [12, 13] },
  { book: '04', name: 'near miss: stage business only', text: T.case11, active: [], inactive: [0, 12, 13, 14] },
  { book: '03', name: 'russian morphology probe 12', text: T.case12, active: [1, 2], inactive: [] },
  { book: '03', name: 'russian morphology probe 13', text: T.case13, active: [1], inactive: [] },
  { book: '03', name: 'russian morphology probe 14', text: T.case14, active: [7], inactive: [] },
  { book: '04', name: 'russian morphology probe 15', text: T.case15, active: [2], inactive: [] },
  { book: '04', name: 'russian morphology probe 16', text: T.case16, active: [4], inactive: [] },
  { book: '01', name: 'russian morphology probe 17', text: T.case17, active: [0, 1], inactive: [] },
  { book: '02', name: 'russian morphology probe 18', text: T.case18, active: [9], inactive: [] },
  { book: '04', name: 'GATE must fire: primary + explicit action', text: T.case19, active: [13], inactive: [] },
  { book: '04', name: 'GATE must stay off: affection without explicit action', text: T.case20, active: [], inactive: [12, 13, 14] },
  { book: '04', name: 'aftercare needs its second key group', text: T.case21, active: [14], inactive: [] },
  { book: '04', name: 'Tuesday notary: gate opens only with a discovery key', text: T.case22, active: [7, 19], inactive: [] },
];

const files = {
  '01': '01-claude-niel-core-appearance-voice.json',
  '02': '02-claude-niel-mind-and-trust.json',
  '03': '03-claude-niel-history-and-circle.json',
  '04': '04-claude-niel-habits-places-intimacy.json',
};

let failures = 0;
for (const testCase of cases) {
  const file = path.join(root, files[testCase.book]);
  const args = ['lorebook-keys', file, '--text', testCase.text, '--json'];
  for (const id of testCase.active) args.push('--expect-active', String(id));
  for (const id of testCase.inactive) args.push('--expect-inactive', String(id));
  const run = spawnSync(process.execPath, [ace, ...args], { encoding: 'utf8', cwd: root });
  let parsed = null;
  try { parsed = JSON.parse(run.stdout); } catch { /* reported below */ }
  const ok = run.status === 0 && parsed?.status === 'PASS';
  if (!ok) failures += 1;
  const activated = parsed?.evidence?.find((item) => item.kind === 'activation-cases')?.activatedIds ?? [];
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${testCase.book} | ${testCase.name} | activated=${JSON.stringify(activated)}`);
  if (!ok) {
    for (const error of parsed?.errors ?? []) console.log(`        ${error.code}: ${error.message}`);
    if (!parsed) console.log(`        raw: ${run.stdout.slice(0, 300)} ${run.stderr.slice(0, 300)}`);
  }
}
console.log(failures === 0 ? 'ACTIVATION SUITE: PASS' : `ACTIVATION SUITE: FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
