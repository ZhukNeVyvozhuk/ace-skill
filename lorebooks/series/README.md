# Series-wide optimization workbench — NOT a final import package

## Current working stage: pass2

See **`PASS2-REVIEW-RU.md`**. Pass2 performs conservative description-backed deduplication of three constant blocks and disables one fully covered conditional scent entry. All 690 entries are mapped in `PASS2-LEDGER.json`; 686 are unchanged from pass1. Twenty files pass the lorebook validator. These are card-dependent working versions, not a final ST-tested release. Run `tools/build-pass2.mjs` and `tools/check-pass2.mjs` after pass1. Greetings remain excluded.

## Card intake and first working revision

All five cards are now available as audit snapshots. **`first_mes` and `alternate_greetings` are deliberately excluded** from those snapshots and from canon/coverage/deduplication work. See `CARD-INTAKE-RU.md` for current findings. `pass1/` is a 20-book keys/metadata working revision, not the final optimized package. Reproduce with `node lorebooks/series/tools/build-pass1.mjs` and `node lorebooks/series/tools/check-pass1.mjs`.

The baseline notes below describe the earlier intake stage; the previous request for the other four cards is now satisfied.

This directory freezes the actual selected sources so future changes can be compared without relying on temporary uploads. Do not import `source/` alongside existing books: these are baseline copies, not an additional set of World Info.

## Selected baseline

- Claude: the user's latest supplied 92-entry `-3` edition, NOT the older 62-entry repository edition.
- Hugo, Florent, Lucien, Roger: the 16 supplied personal books.
- Shared: cabaret v5 and France v4.
- Card: the user's Claude.json, including their intentional removal of two roleplay instructions. Other full cards are not available.

The source manifest records SHA-256 for all 22 books. `tools/audit.mjs` verifies hashes before generating `BASELINE.json`.

## Reproduce

```
npm install
node lorebooks/series/tools/audit.mjs
```

Requires the repository's pinned `gpt-tokenizer`. Counts use cl100k_base, content only. Exploratory paired probes compare personal-book keys on one message; they do NOT implement live ST history, recursion, budget truncation, timed effects, vector retrieval or prompt placement. Equal sets do not prove correct activation; unequal sets flag cases for review. Plain literal keys are checked as case-insensitive substrings, so results depend on the actual ST whole-word/case settings.

## Baseline measurements

| Personal set | Entries | All content | Enabled constant content |
|---|---:|---:|---:|
| Claude | 92 | 18,268 | 0 |
| Hugo | 96 | 16,523 | 0 |
| Florent | 159 | 25,993 | 952 |
| Lucien | 196 | 30,982 | 693 |
| Roger | 147 | 17,554 | 745 |
| Shared (two books) | 144 | 36,288 | 752 |

All regex keys compile. The narrow Cyrillic + ASCII word-class scan found no matches in this selection; this is not a semantic key audit. No whole-entry exact content duplicates were found; this says nothing about paraphrased/partial duplication with cards or other entries.

Five of 30 exploratory RU/EN pairs yielded different sets. Examples:

- Florent: “Люсьен вошёл в гримёрку” misses the Lucien relationship entry, while the English equivalent hits it. That entry has no Russian keys.
- Roger: English “Thank you, I will do it myself” hits Marcel Thierry “Sel”, because `Sel` is a literal substring of `myself` under substring matching. Use a bounded alias or verify whole-word configuration; do not remove the NPC's lore.
- Lucien: “thank you” loads a scenario/script entry without an equivalent Russian trigger. Dressing-room language also yields different sets.
- Claude: the conflict pair loads an extra general argument entry in English, despite both languages reaching the relationship-conflict entry.

## Response to the pasted prompt review

- History UID 15 (Western Europe) and UID 71 (men's fashion) are already non-constant. Their appearance in a prompt does not establish constant activation. Inspect matched keys, selected history and actual ST settings before disabling them.
- The core date/priority text overlaps partly across shared books, but those books must remain independently usable. Do not merge them silently or remove core identity/setting from all cards.
- No glasses conflict exists merely because an inventory lists reading glasses; qualify usage rather than inventing a new restriction such as “only in private” without canon support.
- Do not fill example dialogue or restore removed {{user}}/initiative restrictions without the user's request. Empty card fields are intentional and prompt-template tags are not lorebook content.
- Portaits/knowledge instructions reduce errors but cannot guarantee that a model never invents a detail or leaks a secret.

## Editing contract for the next pass

1. Obtain the current full cards for Hugo, Florent, Roger and Lucien. Prior pasted excerpts are references, not assured copies of the deployed cards. Obtain actual ST matching settings and, ideally, context traces for representative scenes before claiming runtime costs.
2. Preserve source snapshots. Create a source-entry → destination mapping for every move, split and intentional deduplication. Repeated factual prose may be consolidated only when its surviving location is explicit. Do not delete unique facts to meet a token target.
3. Resolve acknowledged personal-canon conflicts with the author. Shared books do not override personal canon; a description of an NPC does not silently rewrite that NPC's own identity. Keep public rumors distinct from confirmed truth.
4. Optimize activation first: bounded short aliases, Russian variants, thematic specificity, appropriate secondary conditions. Do not confuse count delays with earned trust.
5. Deduplicate with each current card; decide whether constant personal rules are needed case by case. Do not disable Florent/Lucien/Roger's rule blocks before checking what their cards retain.
6. For each touched theme, add RU/EN must-fire and must-stay-off assertions and exact active sets. Include ordinary inflections, direct/indirect NPC mentions, short aliases within unrelated words, nonsexual touch, dates in memories and secret mentions.
7. Measure whole assembled prompts using actual ST settings. Report light/typical/dense scenes separately; a total file token count is not a per-turn cost.

Current deliverable is a reproducible baseline and review, not a claim that all five sets are finalized or fact-complete. No personal lore content or user card was modified in this pass.

## Subsequent working passes

The baseline-era statements above are historical. Current sanitized cards for all five characters have since been received; see `CARD-INTAKE-RU.md` and `card-manifest.json`. Pass2 and its exact preservation ledger are described in `PASS2-REVIEW-RU.md`.

Pass3 is an **experimental explicit-context gate variant**, not an automatic replacement for pass2. See `PASS3-REVIEW-RU.md`, `PASS3-CHECKS.json`, and `PASS3-VALIDATION.json`: 690 content strings preserved relative to pass2, 59 key/secondary edits, 20/20 schema validations. The broader repository unit suite still has two unresolved failures (language policy and release archive inventory). No measured neutral-fixture token savings or full runtime correctness claim is made.
