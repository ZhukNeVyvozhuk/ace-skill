# Shared World Info — editorial revisions for SillyTavern

## Current selection

Use **`cabaret-shared-v5.st.json` + `france-1950s-v4.st.json`**. Do not also enable cabaret v4. See `V5-REVIEW-RU.md` for source-backed changes, remaining personal-canon conflicts and current counts. Run `node lorebooks/shared/tests/check-v5.mjs` for explicit regression checks. The v4 notes below are retained as historical documentation, not the current import selection.

# Archived v4 notes

Import only `cabaret-shared-v4.st.json` and `france-1950s-v4.st.json`. Replace the previous shared books; do not enable both versions together. Individual character books and cards were not modified.

## Runtime changes

- Cabaret: chronology corrected for Florent (1938) and Hugo (1948); unsupported Claude career, buyer identity and Tuesday itinerary removed. Family/ownership details are no longer imposed. Relationships corrected where supplied character material contradicted the shared book.
- Entry 16 is now a constant public visual/communication reference. Claude has dark hair and occasional reading glasses, Hugo and Florent use supplied appearance descriptions. Lucien is mute; his congenital fixed smile is not an emotional cue. Roger's and Lucien's full visual descriptions remain unavailable: no replacement appearance was invented.
- Supporting roster moved to entry 61, on demand. Entry 54 (secret matrix) and 55 (duplicate era guard) removed from runtime. Original changed/removed texts retained in AUTHOR-ARCHIVE-DO-NOT-IMPORT.md for editorial review, not as approved canon.
- History: short constant frame and guard distinguish absence, rarity and milieu. Personal beliefs/voices are not prescribed by social generalizations. Entries 56–62 retain their original historical claims with explicit context qualifiers; these claims have NOT received a historical/legal source audit.
- Annual chronologies 1950–1959 (UID 2–11) are disabled, with no keys. To use one, enable the matching entry manually: it is constant while enabled. Disable it when changing scenarios. A whole-year chronology still requires month-sensitive narration and is not an automatic date engine.

## Measurements and checks

`gpt-tokenizer` / cl100k_base, content only:

| Book | Entries | Total tokens | Enabled constant tokens |
|---|---:|---:|---:|
| Cabaret | 60 | 11,034 | 411 |
| France | 84 | 25,976 | 260 |

Combined constant content: 671 tokens (original books: 833). This excludes ST formatting, card, personal books, history and conditional activations. Enabling a yearly chronology increases the constant load. Some history text grew through context qualifications; this is not a claim of universal token reduction.

Both files pass `node scripts/ace.mjs validate lorebook <file>`. All regex keys compiled in JavaScript without syntax errors. Neither a live ST chat nor a complete bilingual activation suite was run. These checks do not prove factual completeness, historical accuracy or absence of all secret leakage.

## Remaining work

- Obtain Roger and Lucien's current individual lorebooks/cards to complete visual anchors and verify their timeline and rumors.
- Audit unchanged canon suggestions and supporting-character secrets, especially rumor entries 33–37 and 41–50, against all five individual books. Removing the matrix is not a full knowledge-permission audit.
- Fact-check historical/legal entries against reliable sources before treating them as verified history.
- Run paired RU/EN activation and real ST context inspections with the actual card plus personal books. Existing ordinary keys were generally retained, not comprehensively redesigned.
- The character card's PRIVATE PLOT INFORMATION remains unchanged. Its secret is still always available if that block remains in the active description.
