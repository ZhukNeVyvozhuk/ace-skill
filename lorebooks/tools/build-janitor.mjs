#!/usr/bin/env node
// Build the JanitorAI Lorebook edition from the SillyTavern books.
//
// This is not a field rename. The published JanitorAI lorebook engine behaves
// differently in ways that change the keys themselves, so the conversion reads
// the source and rebuilds each entry for the target:
//
//   SillyTavern                         JanitorAI Lorebook script
//   ----------------------------------  ---------------------------------------
//   /regex/iu key with \p{L} boundaries whole-word matching is built in, and the
//                                       normaliser strips every non-ASCII
//                                       character, so regex keys cannot work.
//                                       Each inflection in a regex alternation
//                                       becomes its own literal key.
//   key + keysecondary + selective      requireAll + keysAnyRequire (AND between
//                                       the two groups, OR inside each)
//   delay                               minMessages, +1 because Janitor counts
//                                       the greeting as a message
//   excludeRecursion/preventRecursion   no equivalent, reported per entry
//   position/depth/order                one insertion order
//   [BRACKET LABELS] in prose           removed; they cost tokens without
//                                       changing behaviour on this platform
//
// Regex keys are parsed rather than pasted: a pasted lookaround would be read
// literally and would never match.
import fs from 'node:fs';
import path from 'node:path';

const root = '/home/user/ace-skill';
const outDir = path.join(root, 'lorebooks/janitor');
const books = fs
  .readdirSync(path.join(root, 'lorebooks'))
  .filter((f) => /^0\d-.*\.json$/.test(f))
  .sort();

const load = (file) => JSON.parse(fs.readFileSync(path.join(root, 'lorebooks', file), 'utf8'));

// Cyrillic and Latin letters are both "word" characters for the source regexes.
// The source keys are wrapped as (?<![\p{L}\p{N}_])BODY(?![\p{L}\p{N}_]).
const BOUNDARY = /^\(\?<!\[\\p\{L\}\\p\{N\}_\]\)(.*)\(\?!\[\\p\{L\}\\p\{N\}_\]\)$/su;

// Split an alternation on top-level pipes only: "a|b(?:c|d)" -> ["a","b(?:c|d)"].
const splitAlternation = (body) => {
  const parts = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < body.length; i += 1) {
    const char = body[i];
    if (char === '\\') {
      current += char + (body[i + 1] ?? '');
      i += 1;
      continue;
    }
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === '|' && depth === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts;
};

// Turn one regex branch into the literal strings it can match. Only the shapes
// the books actually use are handled: optional groups, alternation and the
// "stem + endings" pattern. Anything else returns null and is reported.
const branchesToLiterals = (branch) => {
  // Collect every literal this branch can expand to. Optional groups are
  // handled by expanding the group AND the "group absent" case; an empty
  // alternative inside a group means that alternative adds no characters.
  const results = new Set();
  const walk = (text) => {
    const optional = text.match(/^(.*?)\(\?:([^()]*)\)\?(.*)$/s);
    if (optional) {
      const [, before, inner, after] = optional;
      for (const choice of splitAlternation(inner)) walk(before + choice + after);
      walk(before + after);
      return;
    }
    const group = text.match(/^(.*?)\(\?:([^()]*)\)(.*)$/s);
    if (group) {
      const [, before, inner, after] = group;
      for (const choice of splitAlternation(inner)) walk(before + choice + after);
      return;
    }
    if (/[\\[\]{}^$*+?.()]/.test(text)) {
      results.add(null);
      return;
    }
    if (text === '') return; // nothing left to match
    results.add(text);
  };
  walk(branch);
  return [...results];
};

const regexToLiterals = (key) => {
  const match = key.match(/^\/(.*)\/([a-z]*)$/s);
  if (!match) return { literals: [key], ok: true };
  const [, rawBody] = match;
  const boundary = rawBody.match(BOUNDARY);
  const body = boundary ? boundary[1] : rawBody;
  const literals = [];
  for (const branch of splitAlternation(body)) {
    const expanded = branchesToLiterals(branch);
    for (const value of expanded) {
      if (value === null) return { literals: [], ok: false };
      literals.push(value);
    }
  }
  return { literals: [...new Set(literals.filter(Boolean))], ok: true };
};

// Janitor's own normaliser: lowercase, then keep only a-z 0-9 _ space and
// hyphen. A key that survives this unchanged can never match Russian text.
const survivesNorm = (key) => /^[a-z0-9_\s-]+$/.test(key.toLowerCase());
const normDestroyed = (key) =>
  key.toLowerCase().replace(/[^a-z0-9_\s-]/g, ' ').replace(/\s+/g, ' ').trim() !== key.toLowerCase().trim();

const stripLabels = (content) =>
  content
    .replace(/\[[A-Z][A-Z0-9 /&'\-]{2,}\]\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

const totals = {
  entries: 0,
  keysRu: 0,
  keysAscii: 0,
  gated: 0,
  delayed: 0,
  recursionOpen: 0,
  constant: 0,
  labelsRemoved: 0,
  unparsedRegex: 0,
};
const warnings = [];
const bookReport = [];

for (const file of books) {
  const book = load(file);
  const uids = Object.keys(book.entries)
    .map(Number)
    .sort((a, b) => a - b);

  const entries = uids.map((uid) => {
    const entry = book.entries[uid];

    const toKeys = (list) => {
      const out = [];
      for (const raw of list) {
        const { literals, ok } = regexToLiterals(raw);
        if (!ok) {
          totals.unparsedRegex += 1;
          warnings.push(`04/${uid}: could not parse ${raw}`);
        }
        for (const literal of literals) {
          const value = literal.trim();
          if (!value) continue;
          if (/^[a-z0-9 _-]+$/i.test(value) && survivesNorm(value)) {
            out.push(value);
            totals.keysAscii += 1;
          } else if (normDestroyed(value)) {
            // The published engine strips these characters; keeping the key
            // would be a silent failure, so it is kept but flagged.
            out.push(value);
            totals.keysRu += 1;
          } else {
            out.push(value);
            totals.keysAscii += 1;
          }
        }
      }
      return [...new Set(out)];
    };

    const primary = toKeys(entry.key);
    const secondary = toKeys(entry.keysecondary);
    const gated = entry.selective === true && secondary.length > 0;

    const labels = (entry.content.match(/\[[A-Z][A-Z0-9 /&'\-]{2,}\]/g) ?? []).length;
    totals.labelsRemoved += labels;

    const record = {
      comment: entry.comment,
      content: stripLabels(entry.content),
      // On a gated entry only the second group sits in the unconditional list:
      // an unconditional primary key would open the gate on its own.
      keys: gated ? secondary : primary,
      constant: entry.constant === true,
      probability: entry.probability,
      insertionOrder: entry.order,
      sourceUid: uid,
    };

    if (gated) {
      record.requireAll = true;
      record.keysAnyRequire = primary;
      totals.gated += 1;
    } else {
      record.requireAll = false;
    }
    if (entry.delay > 0) {
      // Janitor counts the greeting as message 1; SillyTavern does not.
      record.minMessages = entry.delay + 1;
      record.minMessagesNote = 'Opening messages only; the keys must still match afterwards.';
      totals.delayed += 1;
    }
    if (entry.excludeRecursion === false || entry.preventRecursion === false) {
      record.recursionOpen = true;
      totals.recursionOpen += 1;
    }
    if (entry.constant === true) totals.constant += 1;

    return record;
  });

  const out = {
    formatVersion: '1.0',
    engine: 'janitorai-lorebook-script',
    note:
      'Build with tools/build-janitor.mjs. Read CONVERSION-NOTES.md before importing: the published ' +
      'Advanced Lorebook engine normalises text to ASCII, so non-ASCII keys cannot match. Prefer the ' +
      'visual Lorebook editor and verify one must-fire and one must-stay-off sentence in Test Chat.',
    character: book.name,
    sourceBook: file,
    entryCount: entries.length,
    entries,
  };
  // ASCII-escaped on disk, exactly like the source books: the language gate
  // requires it and any JSON parser restores the same strings on import.
  fs.writeFileSync(
    path.join(outDir, file.replace(/\.json$/, '.janitor.json')),
    `${JSON.stringify(out, null, 2).replace(/[\u0080-\uffff]/g, (char) =>
      `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
    )}\n`,
  );
  totals.entries += entries.length;
  bookReport.push({
    source: file,
    target: `lorebooks/janitor/${file.replace(/\.json$/, '.janitor.json')}`,
    character: book.name,
    entries: entries.length,
  });
}

fs.writeFileSync(
  path.join(outDir, 'manifest.json'),
  `${JSON.stringify(
    { formatVersion: '1.0', engine: 'janitorai-lorebook-script', books: bookReport, totals },
    null,
    2,
  )}\n`,
);

console.log(
  `janitor: ${totals.entries} entries, ${totals.keysAscii} ASCII keys, ${totals.keysRu} non-ASCII keys, ` +
    `${totals.gated} gated, ${totals.delayed} delayed, ${totals.constant} constant, ` +
    `${totals.labelsRemoved} labels removed, ${totals.unparsedRegex} unparsed regex`,
);
if (warnings.length) for (const line of warnings.slice(0, 10)) console.log('  warn:', line);
