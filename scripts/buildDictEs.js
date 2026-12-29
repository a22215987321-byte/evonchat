// Deterministic Spanish lexical import. Preserve headword + POS associations;
// never translate an arbitrary token from an English definition via ECDICT.
// Full rebuild: node scripts/buildDictEs.js
// Small reviewed supplement: node scripts/buildDictEs.js --reviewed <source.data>
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const SOURCE_COMMIT = "8e3d52ebb39217bdb8b3998500c92ddf7dfd519a";
const DATA_URL = `https://raw.githubusercontent.com/doozan/spanish_data/${SOURCE_COMMIT}/es-en.data`;
const OUT_DIR = path.join(ROOT, "public", "dict-es");
const normalize = word => word.trim().normalize("NFC").toLocaleLowerCase("es");

function parseEntry(block) {
  const lines = block.split(/\r?\n/);
  const word = (lines.shift() || "").trim().normalize("NFC");
  if (!/^[a-záéíóúüñ][a-záéíóúüñ'-]*$/i.test(word)) return null;
  const senses = [];
  let current = null;
  for (const line of lines) {
    const pos = line.match(/^pos:\s*(.+)$/);
    if (pos) {
      current = { pos: pos[1].trim(), gender: "", glosses: [] };
      if (!["suffix", "prefix", "symbol"].includes(current.pos)) senses.push(current);
      continue;
    }
    if (!current) continue;
    const gender = line.match(/^\s{2}g:\s*(.+)$/);
    if (gender) current.gender = gender[1].trim();
    const gloss = line.match(/^(\s+)(_?gloss):\s*(.+)$/);
    if (gloss) current.glosses.push({ depth: gloss[1].length, text: gloss[3].trim() });
  }
  return {
    word,
    senses: senses.filter(s => s.glosses.length).map(sense => {
      // An umbrella gloss can precede actual nested meanings; prefer its first
      // leaf rather than showing "Senses relating to ..." as the definition.
      let index = 0;
      while (index + 1 < sense.glosses.length && sense.glosses[index + 1].depth > sense.glosses[index].depth) index++;
      return {
        id: `es:${encodeURIComponent(word)}:${sense.pos}`, headword: word,
        pos: sense.pos, gender: sense.gender, en: sense.glosses[index].text,
        glosses: [...new Set(sense.glosses.map(g => g.text))],
      };
    }),
  };
}

function readReviewedWords() {
  // Trusted local project modules only; downloaded dictionary text is parsed.
  const a1 = { module: { exports: null } }, verbs = { module: { exports: null } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "lib/spanishA1Dict.js"), "utf8").replace("export default spanishA1Dict;", "module.exports = spanishA1Dict;"), a1);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "lib/spanishVerbs/verbIndex.js"), "utf8").replace("export const VERB_INDEX =", "module.exports ="), verbs);
  return new Set([...Object.keys(a1.module.exports), ...verbs.module.exports.map(v => v.infinitive), "lavar", "lavarse", "vino", "canto"].map(normalize));
}

function collectEntries(text, allowed) {
  const records = Object.create(null);
  for (const block of text.split(/_____\r?\n/)) {
    const parsed = parseEntry(block);
    if (!parsed?.senses.length) continue;
    const key = normalize(parsed.word);
    if (allowed && !allowed.has(key)) continue;
    const entries = records[key] ||= [];
    for (const sense of parsed.senses) {
      const found = entries.find(existing => existing.id === sense.id);
      if (found) found.glosses = [...new Set([...found.glosses, ...sense.glosses])];
      else entries.push(sense);
    }
  }
  // Prefer exact lowercase entries over names like Azul, retaining both.
  for (const [word, senses] of Object.entries(records)) senses.sort((a, b) => Number(b.headword === word) - Number(a.headword === word));
  return records;
}

async function main() {
  const reviewedOnly = process.argv.includes("--reviewed");
  const input = process.argv.slice(2).find(arg => !arg.startsWith("--"));
  const bytes = input ? fs.readFileSync(path.resolve(input)) : Buffer.from(await fetch(DATA_URL).then(response => {
    if (!response.ok) throw Error(`Dictionary download failed: ${response.status}`);
    return response.arrayBuffer();
  }));
  const entries = collectEntries(bytes.toString("utf8"), reviewedOnly ? readReviewedWords() : null);
  if (reviewedOnly) {
    const payload = { source: { url: DATA_URL, commit: SOURCE_COMMIT, sha256: crypto.createHash("sha256").update(bytes).digest("hex"), attribution: "Wiktionary contributors; doozan/spanish_data", license: "CC-BY-SA (upstream es-en.data attribution)" }, entries };
    const serialized = JSON.stringify(payload) + "\n";
    fs.writeFileSync(path.join(ROOT, "lib/spanishDictionarySenseData.json"), serialized);
    fs.writeFileSync(path.join(OUT_DIR, "reviewed-senses.json"), serialized);
    console.log(JSON.stringify({ reviewedEntries: Object.keys(entries).length, source: payload.source }));
    return;
  }
  const shards = Object.create(null);
  for (const [word, senses] of Object.entries(entries)) {
    const first = senses[0];
    (shards[word[0]] ||= Object.create(null))[word] = { s: first.pos, g: first.gender, en: first.en, t: null, senses };
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [letter, data] of Object.entries(shards)) fs.writeFileSync(path.join(OUT_DIR, `${letter}.json`), JSON.stringify(data));
  console.log(JSON.stringify({ entries: Object.keys(entries).length, shards: Object.keys(shards).length }));
}

module.exports = { parseEntry, collectEntries };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
