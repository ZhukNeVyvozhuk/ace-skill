#!/usr/bin/env node
// Verify the JanitorAI edition at the level the platform actually allows.
//
// What cannot be claimed: that the Russian keys activate on the published
// Advanced Lorebook engine. That engine lowercases text and keys and strips
// every character outside a-z 0-9 _ and space, so Russian is reduced to
// nothing on both sides and no Russian key can ever match. This is a property
// of the target, not a defect in the export, and CONVERSION-NOTES.md says so.
//
// What can be verified, and is verified here:
//   1. structure   - every entry, key and gate survived the conversion
//   2. gate logic  - requireAll + keysAnyRequire really need both groups
//   3. delay       - a delayed entry is shut before minMessages, open at it
//   4. ASCII path  - entries whose keys happen to be ASCII do activate when
//                    the same text is run through the real matcher
import fs from 'node:fs';
import path from 'node:path';
import { cases } from './cases.mjs';

const root = path.resolve(new URL('.', import.meta.url).pathname, '..');
const ST_DIR = path.join(root, '..');
const sourceFiles = {
  '01': '01-claude-niel-core-appearance-voice.json',
  '02': '02-claude-niel-mind-and-trust.json',
  '03': '03-claude-niel-history-and-circle.json',
  '04': '04-claude-niel-habits-places-intimacy.json',
};

const janitor = Object.fromEntries(
  Object.entries(sourceFiles).map(([code, file]) => [
    code,
    JSON.parse(fs.readFileSync(path.join(root, 'janitor', file.replace(/\.json$/, '.janitor.json')), 'utf8')),
  ]),
);
const source = Object.fromEntries(
  Object.entries(sourceFiles).map(([code, file]) => [
    code,
    JSON.parse(fs.readFileSync(path.join(ST_DIR, 'lorebooks', file), 'utf8')),
  ]),
);

// Exact transcription of the published matcher (Advanced Lorebook v12).
const normalize = (value) =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9_\s-]/g, ' ')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const keyMatches = (key, text) => {
  const term = normalize(key);
  if (!term) return false;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`).test(` ${normalize(text)} `);
};

const isActive = (entry, text, messageCount) => {
  if (entry.minMessages && messageCount < entry.minMessages) return false;
  if (entry.constant) return true;
  if (!entry.keys.some((key) => keyMatches(key, text))) return false;
  if (entry.requireAll && entry.keysAnyRequire.length) {
    return entry.keysAnyRequire.some((key) => keyMatches(key, text));
  }
  return true;
};

// The gate and delay checks need text the engine can actually see. Russian keys
// are invisible to it, so each entry is mirrored with ASCII stand-ins: whatever
// the key count is, the same shape is rebuilt in Latin letters. This tests the
// wiring (groups, AND, threshold), not the Russian wording.
const asciiMirror = (entry, tag) => ({
  ...entry,
  keys: entry.keys.map((_, index) => `${tag}${index}`),
  keysAnyRequire: entry.keysAnyRequire?.map((_, index) => `${tag}p${index}`),
});

const problems = [];
const check = (condition, message) => {
  if (!condition) problems.push(message);
};

// 1. Structure: nothing may be lost or invented on the way over.
for (const code of Object.keys(source)) {
  const src = source[code];
  const dst = janitor[code];
  const srcUids = Object.keys(src.entries).map(Number).sort((a, b) => a - b);
  const dstUids = dst.entries.map((entry) => entry.sourceUid).sort((a, b) => a - b);
  check(
    JSON.stringify(srcUids) === JSON.stringify(dstUids),
    `${code}: entry set changed (${srcUids.length} -> ${dstUids.length})`,
  );
  for (const entry of dst.entries) {
    const original = src.entries[String(entry.sourceUid)];
    check(entry.content.length > 0, `${code}/${entry.sourceUid}: empty content`);
    check(
      entry.content.length <= original.content.length,
      `${code}/${entry.sourceUid}: content grew during conversion`,
    );
    check(
      entry.keys.length + (entry.keysAnyRequire?.length ?? 0) > 0 || entry.constant,
      `${code}/${entry.sourceUid}: no keys and not constant`,
    );
    const gatedInSource = original.selective === true && original.keysecondary.length > 0;
    check(
      gatedInSource === Boolean(entry.requireAll),
      `${code}/${entry.sourceUid}: gate lost (${gatedInSource} -> ${Boolean(entry.requireAll)})`,
    );
    if (entry.requireAll) {
      check(entry.keysAnyRequire.length > 0, `${code}/${entry.sourceUid}: requireAll with empty primary group`);
      check(entry.keys.length > 0, `${code}/${entry.sourceUid}: requireAll with empty secondary group`);
    }
    if (original.delay > 0) {
      check(entry.minMessages === original.delay + 1, `${code}/${entry.sourceUid}: delay shifted wrongly`);
    }
  }
}

// 2. Gate logic: one group alone must not open a gated entry, both together must.
for (const code of Object.keys(janitor)) {
  for (const entry of janitor[code].entries.filter((item) => item.requireAll)) {
    const mirror = asciiMirror(entry, `k${code}${entry.sourceUid}`);
    const onlySecondary = mirror.keys[0];
    const onlyPrimary = mirror.keysAnyRequire[0];
    const both = [onlySecondary, onlyPrimary].join(' ');
    check(!isActive(mirror, onlySecondary, 999), `${code}/${entry.sourceUid}: opened on the second group alone`);
    check(!isActive(mirror, onlyPrimary, 999), `${code}/${entry.sourceUid}: opened on the first group alone`);
    check(isActive(mirror, both, 999), `${code}/${entry.sourceUid}: did not open with both groups present`);
  }
}

// 3. Delay: shut one message before the threshold, open at it.
for (const code of Object.keys(janitor)) {
  for (const entry of janitor[code].entries.filter((item) => item.minMessages)) {
    const mirror = asciiMirror(entry, `d${code}${entry.sourceUid}`);
    const text = [mirror.keys[0], mirror.keysAnyRequire?.[0]].filter(Boolean).join(' ');
    check(!isActive(mirror, text, mirror.minMessages - 1), `${code}/${entry.sourceUid}: fired before minMessages`);
    check(isActive(mirror, text, mirror.minMessages), `${code}/${entry.sourceUid}: silent at minMessages`);
  }
}

// 4. The fixture texts, run through the real matcher. Russian text reduces to
// nothing, so these cases report zero activations by design and prove the
// platform limit rather than an export defect.
let russianCasesEmpty = 0;
for (const testCase of cases) {
  const fired = janitor[testCase.book].entries.filter((entry) => isActive(entry, testCase.text, 999));
  if (fired.length === 0) russianCasesEmpty += 1;
}

// 5. ASCII entries: the same matcher must work when the text is ASCII.
// Every shipped entry carries at least one Russian key, so the ASCII path is
// probed with the English keys the books already contain ("appearance",
// "tailcoat", "joke"), which the published engine does see.
const englishKey = janitor['01'].entries.flatMap((entry) => entry.keys).find((key) => /^[a-z][a-z ]{2,}$/.test(key));
const asciiEntry = janitor['01'].entries.find((entry) => entry.keys.includes(englishKey));
if (englishKey) {
  const works = isActive(asciiEntry, `His ${englishKey} is part of the act.`, 999);
  check(works, `01: English key "${englishKey}" did not activate on English text`);
} else {
  problems.push('01: no English key found to probe the ASCII path');
}

for (const line of problems) console.log('  FAIL', line);
console.log(`structure: ${Object.values(janitor).flatMap((b) => b.entries).length} entries checked against source`);
console.log(`gate logic: ${Object.values(janitor).flatMap((b) => b.entries).filter((e) => e.requireAll).length} gated entries open only with both groups`);
console.log(`delay: ${Object.values(janitor).flatMap((b) => b.entries).filter((e) => e.minMessages).length} delayed entries respect minMessages`);
console.log(`ascii path: English key "${englishKey ?? '?'}" activates on English text`);
console.log(`russian fixtures: ${russianCasesEmpty}/${cases.length} produce no activation on the published engine (expected; see CONVERSION-NOTES.md)`);

if (problems.length) {
  console.log(`JANITOR EDITION: FAIL (${problems.length})`);
  process.exit(1);
}
console.log('JANITOR EDITION: PASS');
