# JanitorAI edition

Four books, converted from the SillyTavern edition in the parent folder. Same 62
entries, same gate design, rebuilt for the JanitorAI Lorebook script.

**Read this page before importing.** One limitation decides how you use these
files, and it is not something the export can fix.

## The one thing to know first

The published JanitorAI lorebook engine (`Advanced Lorebook v12`, linked from
JanitorAI's own help centre) normalises text before matching:

```js
s = s.toLowerCase();
s = s.replace(/[^a-z0-9_\s-]/g, " ");   // everything outside a-z 0-9 _ space is dropped
```

It applies that to the **chat text and the keys alike**. A Russian sentence is
reduced to an empty string, and so is a Russian key, so **no Russian keyword can
match on that engine** — not in these books, not in any book. This is a property
of the platform, measured in `tools/janitor-suite.mjs`, not a defect in the
conversion.

What that means in practice:

| Target | Russian keys | What to do |
|---|---|---|
| Visual Lorebook editor (the normal form) | Expected to work; its matching rules are not documented publicly | Import and verify in Test Chat with one sentence that must fire and one that must not |
| Advanced Lorebook script (v12) | Cannot match; text is reduced to ASCII | Use the visual editor, or add English keys if the chat is in English |

The files are built for the visual editor and keep the Russian keys. The script
edition is legacy, kept for people who need its gates.

## What is in the folder

| File | Entries |
|---|---:|
| `01-claude-niel-core-appearance-voice.janitor.json` | 7 |
| `02-claude-niel-mind-and-trust.janitor.json` | 15 |
| `03-claude-niel-history-and-circle.janitor.json` | 16 |
| `04-claude-niel-habits-places-intimacy.janitor.json` | 24 |
| `manifest.json` | build totals |

62 entries, 2 323 keys (2 071 Cyrillic, 252 Latin), 4 gated, 4 delayed, 1 constant.

## How to import

1. Profile picture → **Scripts** → **New Script** → **Lorebook**.
2. Name it after the book (the name is inside the file as `character`).
3. Open the **JSON editor** (`<>` icon) and paste the book's `entries` array.
   Paste the array only, not the surrounding object.
4. Save, then **Assign to your character** in the right-hand panel. An
   unassigned book never fires.
5. Open **Test Chat**, show the **Debug Panel**, send one sentence that must
   fire the entry and one that must not, and read the **Changes** tab.

Message depth: the script scans the last N messages, default 3. Set it to 1 if
only your own words should trigger entries.

## What the conversion changed, and why

| SillyTavern | Here | Reason |
|---|---|---|
| `/regex/iu` keys with `\p{L}` boundaries | literal keys, one per grammatical form | The engine has no regex keys, and it strips the lookaround characters. A pasted regex would be read as literal text and never match. |
| `key` + `keysecondary` + `selective` | `keysAnyRequire` (first group) + `keys` (second group) + `requireAll: true` | Reproduces "one key from group A **and** one from group B". The second group sits in the unconditional list on purpose: an unconditional key from the first group would open the gate alone — the empty-secondary trap. |
| `delay: 40` / `delay: 60` | `minMessages: 41` / `61` | Janitor counts the greeting as message 1. |
| `excludeRecursion` / `preventRecursion` | `recursionOpen: true` flag | JanitorAI has no recursion control. The flag names the entries where the source allowed recursion. |
| `[BRACKET LABELS]` in prose | removed | 75 of them across the books. They cost tokens and change nothing on this platform. Nothing else was cut: every sentence of content is present. |

Nothing was deleted to make the conversion smaller. Word counts per book are in
`manifest.json`.

## English keys

The books already carry English keys alongside the Russian ones (`appearance`,
`tailcoat`, `joke`, `notary`, `signed`, and so on) — 252 ASCII keys in total.
If you run the character in English, those keys are what will fire, and the
suite proves they do. For a full English edition the prose would need
translating; that is a separate job, not a conversion.

## Verification

`lorebooks/tools/janitor-suite.mjs` checks four things and fails loudly:

1. **Structure** — every entry, key count and gate survives the conversion, and
   prose only ever shrinks (labels), never grows.
2. **Gate logic** — each of the 4 gated entries opens with both groups present
   and stays shut with either group alone.
3. **Delay** — each delayed entry is silent one message before `minMessages` and
   open at it.
4. **ASCII path** — an English key really does activate through the engine's own
   matcher.

It also reports how many of the 22 Russian fixture texts produce no activation
(18) so the platform limit is visible in the output rather than buried here.
