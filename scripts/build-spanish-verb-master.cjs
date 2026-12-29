/* Deterministic full-source lookup index. This does not generate conjugations.
 * Reads only the verified catalog and the existing precomputed reverse shards.
 * Run: node scripts/build-spanish-verb-master.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const sourceDir = path.join(root, 'data/spanish-conjugations');
const outputDir = path.join(root, 'data/spanish-verb-master');
const catalog = JSON.parse(fs.readFileSync(path.join(sourceDir, 'catalog.json'), 'utf8'));
const learning = JSON.parse(fs.readFileSync(path.join(root, 'data/spanish-verb-library.json'), 'utf8'));
const known = new Set(catalog.lemmas);
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const fold = text => text.replace(/[áéíóúü]/g, c => ({ á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' })[c]);
const asModule = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const sort = (a, b) => a < b ? -1 : a > b ? 1 : 0;

async function main() {
  assert.equal(known.size, catalog.lemmas.length, 'Source lemmas must be unique');
  // Verify the checked-in catalog against the actual pinned published package,
  // not a union of lesson cards. Build dependencies stay outside runtime.
  const packageDir = path.join(root, '.tmp/spanish-conjugation-build-source/package');
  const pkg = JSON.parse(fs.readFileSync(path.join(packageDir, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '2.3.6');
  const { Conjugator } = require(path.join(packageDir, 'dist'));
  assert.deepEqual(new Conjugator('2010').getVerbListSync().sort(), catalog.lemmas);
  let b2Source = fs.readFileSync(path.join(root, 'lib/spanishB2Catalog.js'), 'utf8');
  for (const file of ['spanishB2CoreVerbs.js', ...Array.from({ length: 7 }, (_, i) => `spanishB2Category${i + 2}.js`)]) {
    b2Source = b2Source.replace(`"./${file}"`, JSON.stringify(asModule(fs.readFileSync(path.join(root, 'lib', file), 'utf8'))));
  }
  const { B2_ALL_ENTRIES } = await import(asModule(b2Source));
  const byLemma = Object.create(null);
  const unlinkedTeachingEntries = [];
  const ensure = lemma => byLemma[lemma] ||= { meaning: null, glosses: [], levels: [], usageIds: [], b2Ids: [] };
  for (const verb of learning.VERBS) {
    if (known.has(verb.lemma) && verb.meaning) { ensure(verb.lemma).meaning = verb.meaning; ensure(verb.lemma).glosses.push(verb.meaning); }
  }
  for (const usage of learning.USAGES) {
    const verb = learning.VERBS.find(item => item.id === usage.verbId);
    assert.ok(verb, `Missing teaching verb ${usage.verbId}`);
    assert.ok(known.has(verb.lemma), `Unknown teaching verb ${verb.lemma}`);
    const entry = ensure(verb.lemma);
    if (!entry.levels.includes(usage.level)) entry.levels.push(usage.level);
    entry.usageIds.push(usage.id);
    entry.glosses.push(...[usage.title, usage.meaning].filter(Boolean));
  }
  for (const item of B2_ALL_ENTRIES) {
    // The first published category has no lemma field; its leading expression
    // word is the explicitly authored infinitive, not an inferred inflection.
    const lemma = item.lemma || item.expression.split(/\s/u)[0];
    if (!known.has(lemma)) {
      unlinkedTeachingEntries.push({ module: 'B2', id: item.id, lemma, reason: 'not-in-pinned-source' });
      continue;
    }
    const entry = ensure(lemma);
    entry.meaning ||= item.meaning;
    if (!entry.levels.includes('B2')) entry.levels.push('B2');
    entry.b2Ids.push(item.id);
    entry.glosses.push(item.meaning);
  }
  for (const entry of Object.values(byLemma)) entry.glosses = [...new Set(entry.glosses)];
  fs.mkdirSync(outputDir, { recursive: true });
  const files = [];
  const write = (filename, value, compressed = false) => {
    let bytes = Buffer.from(JSON.stringify(value));
    if (compressed) bytes = zlib.brotliCompressSync(bytes, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } });
    fs.writeFileSync(path.join(outputDir, filename), bytes);
    files.push({ file: filename, bytes: bytes.length, sha256: sha(bytes) });
  };
  const buckets = new Map();
  const short = new Map();
  let forms = 0;
  for (let i = 0; i < 64; i++) {
    const name = `reverse-${i.toString(16).padStart(2, '0')}.json.br`;
    const bytes = fs.readFileSync(path.join(sourceDir, name));
    const expected = catalog.files[name];
    assert.ok(expected, `Missing source manifest record: ${name}`);
    assert.equal(sha(bytes), expected.sha256, `Source shard hash: ${name}`);
    const shard = JSON.parse(zlib.brotliDecompressSync(bytes).toString('utf8'));
    for (const [form, analyses] of Object.entries(shard)) {
      assert.ok(form && form !== '-' && Array.isArray(analyses) && analyses.length);
      const key = fold(form);
      const lemmas = [...new Set(analyses.map(row => row[0]))].sort((a, b) => a - b);
      const prefix = key.slice(0, 2);
      if (!buckets.has(prefix)) buckets.set(prefix, []);
      buckets.get(prefix).push([key, form, lemmas]);
      const first = key[0];
      if (!short.has(first)) short.set(first, new Map());
      const firstEntries = short.get(first);
      for (const lemmaIndex of lemmas) {
        let spellings = firstEntries.get(lemmaIndex);
        if (!spellings) firstEntries.set(lemmaIndex, spellings = new Map());
        let examples = spellings.get(form[0]);
        if (!examples) spellings.set(form[0], examples = []);
        // Stable bounded reasons for short suggestions, not a substitute for
        // the full exact reverse analyses retained in the original dataset.
        examples.push(form);
        examples.sort(sort);
        if (examples.length > 3) examples.length = 3;
      }
      forms++;
    }
  }
  assert.equal(forms, catalog.formCount);
  const prefixShards = {};
  for (const [prefix, records] of [...buckets].sort(([a], [b]) => sort(a, b))) {
    records.sort((a, b) => sort(a[0], b[0]) || sort(a[1], b[1]));
    const filename = `prefix-${[...prefix].map(c => c.codePointAt(0).toString(16).padStart(4, '0')).join('')}.json.br`;
    write(filename, records, true);
    prefixShards[prefix] = filename;
  }
  write('short-prefix.json.br', Object.fromEntries([...short].sort(([a], [b]) => sort(a, b)).map(([first, values]) => [first, [...values].sort(([a], [b]) => a - b).map(([index, spellings]) => [index, [...spellings.values()].flat().sort(sort)])])), true);
  write('teaching.json', { schema: 1, byLemma, unlinkedTeachingEntries });
  const usageLemmas = new Set(learning.USAGES.map(usage => learning.VERBS.find(verb => verb.id === usage.verbId).lemma));
  const metadata = {
    schema: 1, revision: '20261111-master1', totalVerbs: catalog.lemmas.length,
    source: catalog.source, prefixFormCount: forms, analysisCount: catalog.analysisCount,
    conjugationItemCount: catalog.items.length, usageCardCount: learning.USAGES.length,
    exampleCount: learning.EXAMPLES.length, teachingVerbCount: usageLemmas.size,
    b2EntryCount: B2_ALL_ENTRIES.length, b2LinkedCount: B2_ALL_ENTRIES.length - unlinkedTeachingEntries.length,
    entriesWithTeaching: Object.values(byLemma).filter(entry => entry.usageIds.length || entry.b2Ids.length).length,
    entriesWithGloss: Object.values(byLemma).filter(entry => entry.meaning).length,
    unlinkedTeachingEntries, prefixShards,
    provenance: { catalogSha256: sha(fs.readFileSync(path.join(sourceDir, 'catalog.json'))), packageVersion: pkg.version, sourceListVerified: true, teachingDoesNotGateLexicon: true },
    files,
  };
  fs.writeFileSync(path.join(outputDir, 'metadata.json'), JSON.stringify(metadata));
  console.log(JSON.stringify({ passed: true, totalVerbs: metadata.totalVerbs, teachingVerbCount: metadata.teachingVerbCount, linkedB2: metadata.b2LinkedCount, entriesWithTeaching: metadata.entriesWithTeaching, prefixForms: forms, files: files.length + 1, bytes: files.reduce((sum, file) => sum + file.bytes, 0), unlinkedTeachingEntries }, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
