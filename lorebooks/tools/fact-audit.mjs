#!/usr/bin/env node
// Coverage audit against the Russian source dossier.
// Each probe is a fact the dossier states; the English phrase must exist in a book.
// Probes are ASCII so this file stays inside the language policy.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const corpus = fs.readdirSync(ROOT)
  .filter((f) => /^0\d-.*\.json$/.test(f))
  .sort()
  .map((f) => Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')).entries)
    .map((e) => e.content).join('\n'))
  .join('\n');

const PROBES = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/fact-probes.json'), 'utf8'));
const missing = PROBES.filter((p) => !new RegExp(p.match, 'iu').test(corpus));
const bySection = {};
for (const p of PROBES) (bySection[p.section] ??= []).push(p);

console.log(`Fact audit: ${PROBES.length} probes across ${Object.keys(bySection).length} dossier sections`);
for (const [section, list] of Object.entries(bySection)) {
  const bad = list.filter((p) => missing.includes(p));
  console.log(`  ${bad.length ? 'FAIL' : ' ok '} ${section.padEnd(34)} ${list.length - bad.length}/${list.length}`);
  for (const b of bad) console.log(`        MISSING: ${b.fact}`);
}
console.log(`\nCoverage: ${PROBES.length - missing.length}/${PROBES.length} (${(((PROBES.length - missing.length) / PROBES.length) * 100).toFixed(1)}%)`);
process.exit(missing.length ? 1 : 0);
