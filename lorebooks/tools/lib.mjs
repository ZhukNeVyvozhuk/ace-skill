import fs from 'node:fs';
import path from 'node:path';


const BOUND_START = '(?<![\\p{L}\\p{N}_])';
const BOUND_END = '(?![\\p{L}\\p{N}_])';

// Build a JavaScript regex key for a Russian stem plus its inflected endings.
// A plain Cyrillic key never matches a different case ending, so
// so every inflecting key is expressed as a bounded stem with an explicit
// ending group. No /g flag: a cached global regex can alternate on .test().
export function ru(stem, endings = '') {
  const group = endings ? `(?:${endings})?` : '';
  // The boundary must wrap the whole alternation, otherwise `a|b` leaves `a`
  // unbounded at the tail and matches as a substring.
  const core = stem.includes('|') ? `(?:${stem}${group})` : `${stem}${group}`;
  return `/${BOUND_START}${core}${BOUND_END}/iu`;
}

// Native World Info entry with every field the validator recognises.
// Defaults follow the ACE lorebook template: position 1 (after character
// data), depth 4, probability 100. Recursion is a per-entry decision: entries
// are isolated unless a spec opts in with `recursion: true`, and every explicit
// entry carries both isolation controls per the gating chapter of the guide.
// Duplicate keys waste audit attention and can double-count in matching;
// the guide's collision audit treats one string listed twice as a defect.
function unique(list) {
  const seen = new Set();
  return list.filter((item) => (seen.has(item) ? false : (seen.add(item), true)));
}

export function entry(uid, spec) {
  const secondary = unique(spec.sec ?? []);
  const explicit = Boolean(spec.explicit);
  const recursion = Boolean(spec.recursion);
  return {
    uid,
    key: unique(spec.key ?? []),
    keysecondary: secondary,
    comment: spec.comment,
    content: spec.content.replace(/\s+/gu, ' ').trim(),
    constant: Boolean(spec.constant),
    vectorized: false,
    selective: secondary.length > 0,
    selectiveLogic: spec.logic ?? 0,
    order: spec.order ?? 100,
    position: spec.position ?? 1,
    disable: false,
    excludeRecursion: explicit ? true : !recursion,
    preventRecursion: explicit ? true : false,
    delayUntilRecursion: 0,
    delay: spec.delay ?? null,
    probability: 100,
    useProbability: true,
    depth: spec.depth ?? 4,
    group: '',
    groupOverride: false,
    groupWeight: 100,
    scanDepth: spec.scanDepth ?? null,
    caseSensitive: spec.caseSensitive ?? null,
    matchWholeWords: spec.matchWholeWords ?? null,
    useGroupScoring: null,
    outletName: '',
  };
}

export function writeBook(relativeFile, name, specs) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const file = path.join(root, relativeFile);
  const entries = {};
  specs.forEach((spec, index) => {
    entries[String(index)] = entry(index, spec);
  });
  const book = { name, entries };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(book, null, 2)}\n`, 'utf8');
  return file;
}
