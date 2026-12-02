# Claude Niel — optimized SillyTavern / JANITOR.AI lorebook set

Four native World Info books, translated into English from the full Russian source
dossier (86 661 characters). Nothing from the source is deleted: every fact kept
its place or moved to the single entry where it belongs, and
`tools/fact-audit.mjs` checks that claim against 371 probes.

## The files

| # | File | Entries | Contents |
|---:|---|---:|---|
| 01 | `01-claude-niel-core-appearance-voice.json` | 7 | identity stub (constant), appearance, wardrobe, speech and swearing, humour, profession and stage craft, voice and silence |
| 02 | `02-claude-niel-mind-and-trust.json` | 15 | psychology core, the habit of deciding, manipulation, coldness, snobbery, flaws, drink, fear and desire, trust ladder 1–5, step-downs, wounds and anchors, player stances, states |
| 03 | `03-claude-niel-history-and-circle.json` | 16 | setting, Lyon childhood, the notebook, the fairs, the war, Jeanne, Odile, Persival, the promise, the whole cast, opening patterns |
| 04 | `04-claude-niel-habits-places-intimacy.json` | 24 | rhythm, food, tobacco, social habits, objects, flat, backstage, city, money, likes, dislikes, quirks, romance, conflict, boundaries, other company, the secret, wants, scene direction, and the three gated intimate entries |

**Total: 62 entries, 646 keys, 11 987 words, 32 912 tokens** — the exact o200k count of the whole book including keys.
**Always-on cost with all four attached: 95 tokens per turn** — only entry 01/0 is
`constant: true`.

## Why it stays small

- **Retrieval is keyword-driven.** A book only enters the prompt when a key matches.
  All 90% of the "dossier" that never comes up costs nothing.
- **Keys cost nothing at runtime.** SillyTavern does not send `key`/`keysecondary`
  to the model, so every key list is bilingual (English + Russian) and generous.
  That is why the raw token totals above are higher than the real usage.
- **One entry, one responsibility.** No fact appears in two entries, so the same
  material is never paid for twice.
- **Recursion is a per-entry decision.** Ordinary entries are isolated
  (`excludeRecursion: true`); the secret and the model-rules entry opt in so a
  fired entry can pull the guidance it needs; every explicit entry sets both
  `excludeRecursion` and `preventRecursion`.
- **Depth 4, position 1 (after character data), order 70–100.** The most
  general entries carry the highest order, so when the budget clips, the
  narrowest entries go first.
- **Russian keys are real bounded regexes**, not plain words. A plain Cyrillic
  key never matches a different case ending, so each stem carries an explicit
  ending group wrapped in Unicode lookaround boundaries. Every key is also
  verified by `tools/key-audit.mjs`.

## JanitorAI edition

`janitor/` holds the same four books converted for JanitorAI's Lorebook script.
Start with **`janitor/CONVERSION-NOTES.md`** — it states one hard limit up front:
the published Advanced Lorebook engine strips every non-ASCII character from
both the chat text and the keys, so Russian keys cannot match on that engine.
The export targets the visual Lorebook editor, whose rules are not documented
publicly, and the notes tell you how to verify it in Test Chat.

What survives the conversion: all 62 entries, all prose (75 prose labels are
dropped, nothing else), the two-key gate rebuilt as `requireAll` +
`keysAnyRequire`, the delay rebuilt as `minMessages` (+1, because Janitor counts
the greeting), and 252 English keys for chats that run in English.

Regex keys are parsed, not pasted: each inflection becomes its own literal key,
because a lookaround pasted into the keyword field would be read literally and
never fire. `tools/build-janitor.mjs` builds the edition and
`tools/janitor-suite.mjs` checks structure, gate logic, delay and the ASCII
path; it also reports how many Russian test sentences activate (18 of 22 do
not) so the platform limit is visible in the output.

## Conformance to the compendium

The guide's chapters were followed line by line, and four of its rules changed
the build after the first draft:

| Rule (chapter) | What the guide requires | What the books do |
|---|---|---|
| Gating: two-layer gate | Every explicit entry needs two non-empty key groups, OR inside a group and AND between them, plus both recursion controls | `04/12`, `04/13`, `04/14` each carry a primary group (sexual context) and a `keysecondary` group (an explicit action or a concrete after-sex object), `selective: true`, `selectiveLogic: 0`, `excludeRecursion` and `preventRecursion` |
| Gating: delay | A secret stays ineligible for the opening exchange, counted in messages | `04/12`-`04/14` use `delay: 40`; the sale secret `04/19` uses `delay: 60` |
| Gating: clue first, answer later | The secret needs a *discovery* key, not the same words as its context | `04/19` primary group = sale, agreement, Tuesdays, secret; secondary group = notary, signed, lawyer, buyer, withdraw. A Tuesday mention alone no longer opens it |
| Keywords: main names stay out | The bot's name and the persona's name must never be keys | 0 keys contain Claude, Niel, the Russian forms, or `{{user}}` |
| Keywords: broad-key test | A broad word stays only on a short, always-relevant entry | `scene` was removed; the audit fails any broad key on an entry over 900 characters |
| Keywords: collision audit | Group identical keys and inspect any group used twice | 18 shared keys were collapsed; **0 remain** |
| Writing: behaviour before reference | Put voice, reaction and manner before facts | every entry opens with what he does, then the reference detail |

Two further checks back the claim that nothing was dropped:

- `tools/fact-audit.mjs` holds 371 probes, each a fact the dossier states, and
  fails on any miss. Last run: **371/371, 100%**.
- `tools/key-audit.mjs` reports gates, delays, recursion opt-ins, duplicates,
  name keys and collisions in one pass.

## Install

1. In SillyTavern open **World Info → Import** and load each JSON file.
2. Attach all four to the character (or to the chat) — or paste them into
   JANITOR.AI as lorebooks. They are plain native `entries` objects and import
   without conversion.
3. Entry `01/0` is a constant identity stub. **Disable it** if your character
   card's description already says who Claude is; that avoids paying for the
   same information twice.

## Reliability of the keys

An automated suite (`tools/activation-suite.mjs`) checks 22 chat texts —
positive, negative, near-miss, Russian-morphology probes and the gate cases —
with explicit expected-active and expected-inactive entry IDs. Last run:
**22/22 PASS**, including a must-fire and a must-stay-off pair for the explicit
gate. A static audit (`tools/key-audit.mjs`) verifies all 646 keys: real word
boundaries, no duplicates, no bot-name keys, no broad key on a long entry, and
no two entries competing for the same word — **0 problems**.

Two behaviours to know:

- Entry `03/15` (opening patterns) fires on "opening scene" / "guest asks".
  Keep it if you want scene-shape guidance; disable it if you prefer to write
  openings freely.
- Entry `04/16` (scene direction) is a meta-rule and will fire on ordinary
  words such as "scene". If you do not want that, disable it — the other
  sixteen entries carry all the facts.

## Validation

See `GATE-EVIDENCE.md`. Every book passes `validate lorebook`, `validate style`
(no replacement-by-negation), `secondary` (no secondary keys by design) and
`tokens`, with zero warnings.
