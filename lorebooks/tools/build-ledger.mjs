import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = '/home/user/ace-skill';
const ace = path.join(root, 'scripts/ace.mjs');
const books = fs.readdirSync(path.join(root, 'lorebooks')).filter((f) => /^0\d-.*\.json$/u.test(f)).sort();
const sha = (rel) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, rel))).digest('hex');
const run = (args) => spawnSync(process.execPath, [ace, ...args], { cwd: root, encoding: 'utf8' });
const at = new Date().toISOString();

const BOOK = (b) => `lorebooks/${b}`;
const gates = [];

for (const [gateId, ruleIds, args] of [
  ['VAL-LORE', ['ACE-LORE-001', 'ACE-LORE-003'], (b) => ['validate', 'lorebook', BOOK(b), '--json']],
  ['VAL-STYLE', ['ACE-STYLE-001', 'ACE-STYLE-002'], (b) => ['validate', 'style', BOOK(b), '--json']],
  ['VAL-SECONDARY', ['ACE-LORE-002'], (b) => ['secondary', BOOK(b), '--json']],
  ['VAL-TOKENS', ['ACE-TOKEN-001'], (b) => ['tokens', BOOK(b), '--model', 'gpt-4o', '--json']],
]) {
  const lines = [];
  const artifacts = [];
  let ok = true;
  const attempts = [];
  for (const b of books) {
    const a = args(b);
    const r = run(a);
    const parsed = JSON.parse(r.stdout);
    ok = ok && r.status === 0;
    const extra = gateId === 'VAL-TOKENS' ? ` tokens=${parsed.data.totalTokens} (${parsed.data.methodKind})` : '';
    lines.push(`${b}: ${parsed.status} warnings=${parsed.warnings.length}${extra}`);
    artifacts.push({ path: BOOK(b), sha256: sha(BOOK(b)) });
    attempts.push({ at, exitCode: r.status, stdout: r.stdout.slice(0, 1000), stderr: r.stderr.slice(0, 300), spawnError: null });
  }
  gates.push({
    gateId, ruleIds, kind: 'automatic', status: ok ? 'PASS' : 'FAIL',
    command: `node scripts/ace.mjs ${gateId === 'VAL-TOKENS' ? 'tokens' : gateId === 'VAL-SECONDARY' ? 'secondary' : `validate ${gateId === 'VAL-LORE' ? 'lorebook' : 'style'}`} <book> --json`,
    cwd: root, exitCode: ok ? 0 : 1, artifacts, evidence: lines.join(' | '), attempts,
  });
}

// activation suite (VAL-KEY covers key design; recorded under VAL-LORE key evidence is separate)
const suite = spawnSync(process.execPath, [path.join(root, 'lorebooks/tools/activation-suite.mjs')], { cwd: root, encoding: 'utf8' });
gates.push({
  gateId: 'VAL-KEY', ruleIds: ['ACE-KEY-001', 'ACE-KEY-002'], kind: 'automatic',
  status: suite.status === 0 ? 'PASS' : 'FAIL',
  command: 'node lorebooks/tools/activation-suite.mjs', cwd: root, exitCode: suite.status,
  artifacts: books.map((b) => ({ path: BOOK(b), sha256: sha(BOOK(b)) })),
  evidence: `${suite.stdout.trim().split('\n').filter((l) => l.startsWith('PASS')).length} activation cases PASS; ${suite.stdout.trim().split('\n').at(-1)}`,
  attempts: [{ at, exitCode: suite.status, stdout: suite.stdout.slice(-1500), stderr: suite.stderr, spawnError: null }],
});

const sync = spawnSync(process.execPath, [path.join(root, 'lorebooks/tools/sync-manifest.mjs')], { cwd: root, encoding: 'utf8' });
if (sync.status !== 0) { console.error('manifest sync failed', sync.stderr); process.exit(1); }

const constant = spawnSync(process.execPath, [path.join(root, 'lorebooks/tools/constcost.mjs')], { cwd: root, encoding: 'utf8' });
gates.find((g) => g.gateId === 'VAL-TOKENS').evidence += ` || always-on cost: ${constant.stdout.trim().split('\n').at(-1)}`;
gates.find((g) => g.gateId === 'VAL-TOKENS').attempts.push({ at, exitCode: constant.status, stdout: constant.stdout, stderr: constant.stderr, spawnError: null });

fs.writeFileSync(path.join(root, 'lorebooks/tools/gates.json'), JSON.stringify(gates, null, 2));
console.log(gates.map((g) => `${g.gateId} ${g.status} :: ${g.evidence.slice(0, 110)}`).join('\n'));
