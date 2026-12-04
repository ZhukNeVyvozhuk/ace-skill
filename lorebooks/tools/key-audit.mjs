#!/usr/bin/env node
// Static key audit implementing the guide's keyword rules:
//  - no bot or persona name may be a key (they are repeated every reply)
//  - no duplicate key inside one entry
//  - broad keys only on short, always-relevant entries
//  - report collisions: one identical key used by more than one entry
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CY = (list) => list.map((c) => String.fromCharCode(...c.split(' ').map(Number)));
const BOT = ['claude', 'niel', ...CY(['1085 1080 1101 1083 1100', '1082 1083 1086 1076'])];
const BROAD = new Set([
  'scene', 'example', 'friend', 'money', 'day', 'home', 'room', 'work', 'life', 'man', 'people',
  ...CY([
    '1089 1094 1077 1085 1072', '1089 1094 1077 1085 1099', '1087 1088 1080 1084 1077 1088',
    '1076 1088 1091 1075', '1076 1077 1085 1100 1075 1080', '1076 1077 1085 1100',
    '1076 1086 1084', '1082 1086 1084 1085 1072 1090 1072', '1088 1072 1073 1086 1090 1072',
    '1078 1080 1079 1085 1100', '1084 1091 1078 1095 1080 1085 1072', '1083 1102 1076 1080',
  ]),
]);
const MAX_BROAD_CHARS = 900; // guide: a broad key needs a short entry

const files = fs.readdirSync(ROOT).filter((f) => /^0\d-.*\.json$/.test(f)).sort();
const problems = [];
const keyUse = new Map();
let keyCount = 0;
const stats = { entries: 0, gated: 0, delayed: 0, recursionOn: 0 };

for (const file of files) {
  const book = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  for (const entry of Object.values(book.entries)) {
    stats.entries += 1;
    if (entry.keysecondary?.length) stats.gated += 1;
    if (Number(entry.delay) > 0) stats.delayed += 1;
    if (entry.excludeRecursion === false) stats.recursionOn += 1;

    const keys = entry.key ?? [];
    keyCount += keys.length;
    if (new Set(keys).size !== keys.length) {
      const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
      problems.push(`${file} [${entry.uid}] duplicate key(s): ${[...new Set(dupes)].join(', ')}`);
    }
    for (const k of [...keys, ...(entry.keysecondary ?? [])]) {
      const text = k.replace(/^\/|\/iu?$/g, '');
      for (const name of BOT) {
        if (new RegExp(`(?<![\\p{L}\\p{N}_])${name}(?![\\p{L}\\p{N}_])`, 'iu').test(text)) {
          problems.push(`${file} [${entry.uid}] bot/persona name used as key: ${k}`);
        }
      }
    }
    for (const k of keys) {
      const plain = k.toLowerCase().trim();
      if (entry.keysecondary?.length) continue; // gated entries may use context words
      if (BROAD.has(plain) && entry.content.length > MAX_BROAD_CHARS) {
        problems.push(`${file} [${entry.uid}] broad key "${plain}" on a ${entry.content.length}-char entry (limit ${MAX_BROAD_CHARS})`);
      }
    }
    for (const k of keys) {
      const list = keyUse.get(k) ?? [];
      list.push(`${file}#${entry.uid}`);
      keyUse.set(k, list);
    }
  }
}

// A collision is only a defect when both entries are eligible in the same
// five-message window. Explicit entries wait out `delay`, and clue entries are
// deliberately paired with their answer, so those are reviewed separately.
const explicitIds = new Set();
for (const file of files) {
  const book = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  for (const entry of Object.values(book.entries)) {
    if (Number(entry.delay) > 0) explicitIds.add(`${file}#${entry.uid}`);
  }
}
const collisions = [...keyUse.entries()]
  .filter(([, users]) => users.length > 1)
  .map(([k, users]) => ({ key: k, users, gated: users.some((u) => explicitIds.has(u)) }));
const competing = collisions.filter((c) => !c.gated);

console.log(`Key audit: ${stats.entries} entries, ${keyCount} keys`);
console.log(`  gated entries (selective + keysecondary): ${stats.gated}`);
console.log(`  entries with delay > 0: ${stats.delayed}`);
console.log(`  entries with recursion left open: ${stats.recursionOn}`);
console.log(`  duplicate/adversarial key problems: ${problems.length}`);
for (const p of problems) console.log(`    ERROR ${p}`);
console.log(`  shared keys needing review: ${competing.length} (delayed/gated overlaps excluded: ${collisions.length - competing.length})`);
for (const c of competing) console.log(`    COLLISION ${c.key} -> ${c.users.join(', ')}`);
process.exit(problems.length ? 1 : 0);
