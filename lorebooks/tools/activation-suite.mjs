import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(new URL('.', import.meta.url).pathname, '..');
import { cases, books } from './cases.mjs';

const ace = path.join(root, '..', 'scripts/ace.mjs');

// Each case gives the chat text a player would type, the entries that must
// fire and the entries that must stay silent. Explicit entries are listed as
// expected-inactive because `lorebook-keys` cannot model `delay`: a key match
// alone must never be enough to open the gate, which is exactly what these
// cases pin down.


let failures = 0;
for (const testCase of cases) {
  const file = path.join(root, books[testCase.book]);
  const args = ['lorebook-keys', file, '--text', testCase.text, '--json'];
  // `--expect-inactive` for every entry the case does not list as active turns
  // the suite into an exact-set assertion: a stray activation fails the case.
  const listed = new Set([...testCase.active, ...testCase.inactive]);
  for (const id of testCase.active) args.push('--expect-active', String(id));
  for (const id of testCase.inactive) args.push('--expect-inactive', String(id));
  const book = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const id of Object.keys(book.entries)) {
    if (!listed.has(Number(id))) args.push('--expect-inactive', id);
  }
  // Exact-set assertion: any entry outside `active` firing is a failure too.
  // Without this, a test only proves "these fired", never "only these fired".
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
