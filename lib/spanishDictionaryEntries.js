import { SPANISH_REVIEWED_ENTRIES } from "./spanishDictionaryReviewed";
import sourceSenses from "./spanishDictionarySenseData.json";

const POS_LABELS = {
  v: "動詞", n: "名詞", adj: "形容詞", adv: "副詞", pron: "代名詞",
  prep: "介系詞", conj: "連接詞", interj: "感嘆詞", num: "數詞",
  prop: "專有名詞", article: "冠詞", determiner: "限定詞", phrase: "片語",
};

export function normalizeSpanishEntryWord(value) {
  return String(value || "").trim().normalize("NFC").toLocaleLowerCase("es");
}

function canonicalPos(value) {
  const pos = String(value || "").trim().replace(/\.$/, "").toLowerCase();
  const aliases = { verb: "v", noun: "n", adjective: "adj", adverb: "adv", "proper noun": "prop" };
  return Object.hasOwn(aliases, pos) ? aliases[pos] : pos;
}

// The old English-token translation bridge sometimes attached an adjective or
// noun translation to a Spanish verb. Only reject mechanically explicit POS
// mismatches; unlabelled definitions and user edits are not guessed at.
function legacyMeaningForPos(value, pos) {
  if (typeof value !== "string" || !Object.hasOwn(POS_LABELS, pos)) return value;
  const tags = { v: "v", vt: "v", vi: "v", n: "n", a: "adj", adj: "adj", ad: "adv", adv: "adv", pron: "pron", prep: "prep", conj: "conj", interj: "interj" };
  const sections = [...value.matchAll(/^[ \t]*((?:(?:vt|vi|adj|adv|pron|prep|conj|interj|n|v|a|ad)\.[ \t]*(?:[,&/][ \t]*)?)+)/gim)];
  if (!sections.length || sections[0].index !== 0) return value;
  const expected = pos === "prop" ? "n" : pos;
  const matching = sections.flatMap((section, index) => {
    const declared = section[1].toLowerCase().match(/[a-z]+(?=\.)/g) || [];
    if (!declared.some(tag => tags[tag] === expected)) return [];
    return [value.slice(section.index, sections[index + 1]?.index ?? value.length).trim()];
  });
  return matching.join("\n") || null;
}

function makeSense(word, entry, source) {
  const pos = canonicalPos(entry.pos || entry.s || entry.partOfSpeech);
  const origin = entry.source || source;
  const zh = entry.zh ?? entry.t ?? null;
  return {
    id: entry.id || `es:${encodeURIComponent(word)}:${pos || "other"}`,
    headword: entry.headword || word,
    pos,
    label: POS_LABELS[pos] || pos || "詞條",
    zh: origin === "legacy-dictionary" ? legacyMeaningForPos(zh, pos) : zh,
    en: entry.en || "",
    gender: entry.gender ?? entry.g ?? "",
    source: origin,
    ...(entry.glosses ? { glosses: entry.glosses } : {}),
  };
}

// Compatibility fields still support existing popups. The inline conjugation
// table can attach to a stable verbSenseId instead of assuming the first POS.
export function resolveSpanishEntry(rawWord, rawEntry) {
  const word = normalizeSpanishEntryWord(rawWord);
  const reviewed = Object.hasOwn(SPANISH_REVIEWED_ENTRIES, word) ? SPANISH_REVIEWED_ENTRIES[word] : undefined;
  const upstream = Object.hasOwn(sourceSenses.entries, word) ? sourceSenses.entries[word] : undefined;
  if (!rawEntry && !reviewed && !upstream) return null;
  let senses = (upstream || rawEntry?.senses || []).map(entry => makeSense(word, entry, "wiktionary-spanish"));
  if (!senses.length && rawEntry) senses = [makeSense(word, rawEntry, "legacy-dictionary")];

  if (reviewed) {
    const pos = canonicalPos(reviewed.pos);
    const match = senses.find(sense => sense.pos === pos && sense.headword === word);
    const corrected = makeSense(word, {
      ...match, pos, zh: reviewed.zh, en: reviewed.en, source: reviewed.source,
    }, reviewed.source);
    senses = [corrected, ...senses.filter(sense => sense.id !== corrected.id)];
  }
  const first = senses[0];
  return {
    ...(rawEntry || {}), id: `es:${encodeURIComponent(word)}`, lemma: word,
    s: first?.pos || rawEntry?.s || "", g: first?.gender || "",
    t: first?.zh ?? null, en: first?.en || rawEntry?.en || "",
    ...(reviewed?.example ? { ex: reviewed.example } : {}),
    senses,
    verbSenseId: senses.find(sense => sense.pos === "v")?.id || null,
  };
}

export function resolveSpanishShard(shard = {}) {
  return Object.fromEntries(Object.entries(shard).map(([word, entry]) => [word, resolveSpanishEntry(word, entry)]));
}

// Only call after the conjugation provider has confirmed this exact infinitive.
// A legacy shard may contain just a noun homograph; keep it and add a separate
// verb sense with no invented definition rather than attach a table to the noun.
export function resolveConfirmedSpanishVerbEntry(rawWord, rawEntry) {
  const word = normalizeSpanishEntryWord(rawWord);
  const resolved = rawEntry?.id === `es:${encodeURIComponent(word)}` && Array.isArray(rawEntry.senses)
    ? rawEntry : resolveSpanishEntry(word, rawEntry || null);
  if (resolved?.verbSenseId) return resolved;
  const senses = (resolved?.senses || []).filter(sense => sense.pos || sense.zh || sense.en);
  const verb = makeSense(word, { pos: "v", zh: null, en: "" }, "verified-conjugation-lemma");
  return {
    ...(resolved || {}), id: `es:${encodeURIComponent(word)}`, lemma: word,
    s: senses[0]?.pos || "v", g: senses[0]?.gender || "",
    t: senses[0]?.zh ?? null, en: senses[0]?.en || "",
    senses: [...senses, verb], verbSenseId: verb.id,
  };
}

// Existing dictionary edits address the primary displayed sense. Keep its
// compatibility fields and structured sense together; other POS meanings stay.
export function applySpanishEntryEdit(entry, fields, senseId = entry?.senses?.[0]?.id) {
  if (!fields) return entry;
  if (!entry) return { ...fields };
  const senses = (entry.senses || []).map(sense => {
    if (sense.id !== senseId) return sense;
    const pos = Object.hasOwn(fields, "s") ? canonicalPos(fields.s) : sense.pos;
    return {
      ...sense, pos, label: POS_LABELS[pos] || pos || "詞條",
      ...(Object.hasOwn(fields, "t") ? { zh: fields.t } : {}),
      ...(Object.hasOwn(fields, "en") ? { en: fields.en } : {}),
      ...(Object.hasOwn(fields, "g") ? { gender: fields.g } : {}),
      source: "user-dictionary-edit",
    };
  });
  return { ...entry, ...fields, senses, verbSenseId: senses.find(sense => sense.pos === "v")?.id || null };
}
