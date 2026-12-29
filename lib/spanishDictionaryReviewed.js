import spanishA1Dict from "./spanishA1Dict";
import { VERB_INDEX } from "./spanishVerbs/verbIndex";

// Match bilingual learning definitions by Spanish headword and part of speech,
// never by an arbitrary token in an English gloss.
export const SPANISH_REVIEWED_ENTRIES = Object.fromEntries(
  Object.entries(spanishA1Dict).map(([word, entry]) => [word.normalize("NFC"), {
    pos: entry.partOfSpeech.replace(/\.$/, ""), zh: entry.zh, en: entry.en,
    example: [entry.example, entry.exampleZh].filter(Boolean).join("\n"),
    source: "evonchat-spanish-a1",
  }])
);

for (const entry of VERB_INDEX) {
  const previous = SPANISH_REVIEWED_ENTRIES[entry.infinitive];
  if (!previous || previous.pos === "v") {
    SPANISH_REVIEWED_ENTRIES[entry.infinitive] = {
      ...previous, pos: "v", zh: entry.zh, en: entry.en,
      source: "evonchat-spanish-verb-index",
    };
  }
}

// Definitions absent from the older A1 list; conjugations are provided by the
// shared verb provider, not by these lexical records.
Object.assign(SPANISH_REVIEWED_ENTRIES, {
  lavar: { pos: "v", zh: "洗；清洗", en: "to wash", source: "wiktionary-lavar-reviewed" },
  lavarse: { pos: "v", zh: "清洗自己；洗身", en: "to wash oneself", source: "wiktionary-lavarse-reviewed" },
});
