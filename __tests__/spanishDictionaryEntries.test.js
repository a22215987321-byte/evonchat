import { applySpanishEntryEdit, normalizeSpanishEntryWord, resolveSpanishEntry, resolveConfirmedSpanishVerbEntry } from "../lib/spanishDictionaryEntries";
import { lookupWord } from "../lib/dictionary";
import sourceSenses from "../lib/spanishDictionarySenseData.json";
import { parseEntry, collectEntries } from "../scripts/buildDictEs";
import fs from "node:fs";
import path from "node:path";

jest.mock("../lib/dictEdits", () => ({ getEdit: () => null }));
const legacy = word => JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/dict-es", `${word[0]}.json`), "utf8"))[word] || null;

test("fixes the actual venir English-token bridge error at the lexical layer", () => {
  expect(legacy("venir").t).toContain("五官");
  const entry = resolveSpanishEntry(" Venir ", legacy("venir"));
  expect(entry).toMatchObject({ lemma: "venir", s: "v", t: "來", en: "to come", verbSenseId: "es:venir:v" });
  expect(entry.senses[0]).toMatchObject({ id: "es:venir:v", pos: "v", label: "動詞", zh: "來" });
  expect(entry.senses.some(s => s.zh?.includes("五官"))).toBe(false);
});

test.each([
  ["hablar", "說話"], ["comer", "吃"], ["vivir", "居住"], ["tener", "有"],
  ["hacer", "做"], ["ser", "是"], ["ir", "去"], ["lavar", "洗"], ["lavarse", "清洗自己"],
])("%s gets its own reviewed verb definition", (word, meaning) => {
  const entry = resolveSpanishEntry(word, legacy(word));
  expect(entry.senses[0].pos).toBe("v");
  expect(entry.senses[0].zh).toContain(meaning);
  expect(entry.verbSenseId).toBe(`es:${word}:v`);
});

test("retains genuine noun and verb senses under stable separate IDs", () => {
  const entry = resolveSpanishEntry("poder", legacy("poder"));
  expect(entry.senses.find(s => s.id === "es:poder:v")).toMatchObject({ pos: "v", zh: "能夠、可以" });
  expect(entry.senses.find(s => s.id === "es:poder:n")).toMatchObject({ pos: "n", gender: "m" });
  expect(entry.senses.find(s => s.pos === "n").en).toContain("power");
});

test("azul adjective takes precedence over Azul place name without inventing a verb", () => {
  expect(legacy("azul").s).toBe("prop");
  const entry = resolveSpanishEntry("Azul", legacy("azul"));
  expect(entry).toMatchObject({ s: "adj", t: "藍色的", verbSenseId: null });
  expect(entry.senses.some(s => s.pos === "n")).toBe(true);
  expect(entry.senses.some(s => s.pos === "prop")).toBe(true);
});

test("preserves unrelated unknown entries and explicit mixed senses", () => {
  const raw = { s: "n", t: "現有翻譯", en: "existing gloss", ex: "unchanged example" };
  const entry = resolveSpanishEntry("prueba-sin-lexico", raw);
  expect(entry).toMatchObject(raw);
  expect(entry.verbSenseId).toBeNull();
  expect(resolveSpanishEntry("unknown", null)).toBeNull();
  const mixed = resolveSpanishEntry("custom", { senses: [{ id: "noun-sense", pos: "n", zh: "名詞" }, { id: "verb-sense", pos: "v", zh: "動詞" }] });
  expect(mixed.verbSenseId).toBe("verb-sense");
  expect(mixed.senses.map(s => s.id)).toEqual(["noun-sense", "verb-sense"]);
});

test("normalization preserves ñ and stress and composes decomposed accents", () => {
  expect(normalizeSpanishEntryWord("  OI\u0301R ")).toBe("oír");
  expect(normalizeSpanishEntryWord("AÑO")).toBe("año");
  expect(normalizeSpanishEntryWord("él")).not.toBe(normalizeSpanishEntryWord("el"));
});

test("a confirmed verb with no lexical definition gets an empty verb sense, not a guessed meaning", () => {
  const entry = resolveConfirmedSpanishVerbEntry("averiguar", null);
  expect(entry).toMatchObject({ s: "v", t: null, en: "", verbSenseId: "es:averiguar:v" });
  expect(entry.senses).toHaveLength(1);
  expect(entry.senses[0]).toMatchObject({ pos: "v", label: "動詞", zh: null, en: "" });
});

test("a confirmed verb preserves a noun homograph in a separate sense", () => {
  const entry = resolveConfirmedSpanishVerbEntry("averiguar", { s: "n", t: "保留原詞條", en: "existing noun gloss" });
  expect(entry.senses.map(s => s.pos)).toEqual(["n", "v"]);
  expect(entry.senses[0]).toMatchObject({ zh: "保留原詞條", en: "existing noun gloss" });
  expect(entry.senses[1]).toMatchObject({ id: entry.verbSenseId, zh: null, en: "" });
  expect(resolveConfirmedSpanishVerbEntry("venir", legacy("venir")).t).toBe("來");
});

test("valid dictionary headwords cannot accidentally resolve Object prototype properties", () => {
  const entry = resolveSpanishEntry("constructor", { s: "n", en: "builder", t: "建造者" });
  expect(entry.t).toBe("建造者");
  expect(entry.senses).toHaveLength(1);
  const records = collectEntries("constructor\npos: n\n  gloss: builder\n");
  expect(records.constructor[0].en).toBe("builder");
});

test("saved user dictionary edits update the displayed sense and survive confirmed-verb resolution", () => {
  const original = resolveSpanishEntry("poder", legacy("poder"));
  const entry = applySpanishEntryEdit(original, { t: "使用者修訂", ex: "使用者例句" });
  expect(entry.t).toBe("使用者修訂");
  expect(entry.senses[0].zh).toBe("使用者修訂");
  expect(entry.ex).toBe("使用者例句");
  expect(entry.senses.find(s => s.pos === "n")).toEqual(original.senses.find(s => s.pos === "n"));
  expect(resolveConfirmedSpanishVerbEntry("poder", entry).senses[0].zh).toBe("使用者修訂");
  expect(original.senses[0].zh).toBe("能夠、可以");
});

test("drops only explicitly mismatched legacy POS translations and retains the English definition", () => {
  expect(legacy("fuir").t).toMatch(/^a\./);
  const entry = resolveSpanishEntry("fuir", legacy("fuir"));
  expect(entry).toMatchObject({ s: "v", t: null, en: 'obsolete form of "huir"', verbSenseId: "es:fuir:v" });
  expect(entry.senses[0].zh).toBeNull();
  const mixed = resolveSpanishEntry("unreviewed-mixed", { s: "v", t: "n. 名詞義\nvt. 動詞義\n附帶說明" });
  expect(mixed.t).toBe("vt. 動詞義\n附帶說明");
  expect(applySpanishEntryEdit(entry, { t: "a. 使用者自行編輯" }).senses[0].zh).toBe("a. 使用者自行編輯");
});

test("preserves POS-matching noun, proper noun and verb translations, and unmarked meanings", () => {
  for (const [s, t] of [["n", "n. 名詞義"], ["prop", "n. 地名"], ["v", "vt. & vi. 動詞義"], ["adj", "a. 形容詞義"], ["v", "沒有詞性標記的原有釋義"]]) {
    expect(resolveSpanishEntry("unreviewed-compatible", { s, t }).t).toBe(t);
  }
});

test("legacy shared lookup gets the same corrected lexical record", async () => {
  const original = global.fetch;
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ venir: legacy("venir") }) }));
  try {
    expect(await lookupWord(" Venir ", "es")).toMatchObject({ s: "v", t: "來", verbSenseId: "es:venir:v" });
  } finally { global.fetch = original; }
});

test("import keeps POS linked to its own gloss and uses nested real meanings", () => {
  const entry = parseEntry("venir\npos: v\n  gloss: Senses relating to movement.\n    _gloss: to come\n    _gloss: to arrive\npos: n\n  g: m\n  gloss: a noun sense\n");
  expect(entry.senses.map(s => [s.pos, s.en])).toEqual([["v", "to come"], ["n", "a noun sense"]]);
  expect(entry.senses[0].glosses).toContain("to arrive");
  expect(entry.senses[0]).not.toHaveProperty("t");
  const records = collectEntries("Azul\npos: prop\n  gloss: a city\n_____\nazul\npos: adj\n  gloss: blue\n");
  expect(records.azul.map(s => s.id)).toEqual(["es:azul:adj", "es:Azul:prop"]);
});

test("small lexical supplement is pinned and has unique stable sense IDs", () => {
  expect(sourceSenses.source.commit).toBe("8e3d52ebb39217bdb8b3998500c92ddf7dfd519a");
  for (const senses of Object.values(sourceSenses.entries)) expect(new Set(senses.map(s => s.id)).size).toBe(senses.length);
  expect(JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/dict-es/reviewed-senses.json"), "utf8"))).toEqual(sourceSenses);
});
