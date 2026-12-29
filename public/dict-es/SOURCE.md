# Spanish dictionary lexical correction

The original Spanish-English dictionary was imported from
[doozan/spanish_data](https://github.com/doozan/spanish_data), derived from
[Wiktionary contributors](https://en.wiktionary.org/). The upstream README
specifically attributes **es-en.data** under **CC BY-SA** (the repository also
contains differently licensed datasets). The lexical sense supplement in
`lib/spanishDictionarySenseData.json` retains that CC BY-SA attribution and is
also available as [reviewed-senses.json](./reviewed-senses.json). This adapted
supplement is distributed under CC BY-SA 4.0. See
[Wiktionary licensing](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)
and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Pinned source:
`https://raw.githubusercontent.com/doozan/spanish_data/8e3d52ebb39217bdb8b3998500c92ddf7dfd519a/es-en.data`

SHA-256: `a228f069c5983ee2a598515b55dc3818eddfe24d2d08d68cd44c33517353e350`

The supplement contains 343 existing learning-lexicon headwords and relevant
homographs. It preserves source headword, part of speech, grammatical gender,
English glosses and distinct sense IDs. Lowercase lexical entries precede
proper names with the same case-insensitive spelling. Nested actual meanings
precede umbrella descriptions in compatibility fields. This is an adaptation
of the source, not a new claim that all legacy Chinese translations are verified.

Chinese definitions for those existing learning entries are matched by exact
Spanish headword plus part of speech from EVONCHAT's `spanishA1Dict` and
`spanishVerbs/verbIndex`. The added `lavar` (洗；清洗) and `lavarse`
(清洗自己；洗身) lexical definitions were checked against
[lavar](https://en.wiktionary.org/wiki/lavar#Spanish) and
[lavarse](https://en.wiktionary.org/wiki/lavarse#Spanish).

Confirmed legacy defect: the old importer selected an arbitrary English word
from a gloss and looked it up in ECDICT without matching its sense or POS.
For example, the umbrella text for `venir` was translated through the English
noun `senses`; `vivir` through the adjective `live`; and `poder` through `be`.
The old case-insensitive first-record rule also preferred the name `Azul` over
the adjective `azul` and discarded additional POS records.

`scripts/buildDictEs.js` now preserves all POS records and actual nested
meanings and does not perform this unsafe translation bridge. A future full
rebuild falls back to the source English where no reviewed Chinese meaning
exists. This release does **not** rebuild the full legacy shard collection.
Its shared runtime adapter applies reviewed lexical corrections and exposes
separate senses consistently to dictionary cards and shared word popups.

Reproduce the small supplement with:

    node scripts/buildDictEs.js --reviewed path/to/pinned/es-en.data
