import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { searchSpanishVerbLibrary, foldSpanishSuggestion } from '../lib/spanishVerbMasterServer';
import { readSpanishConjugation } from '../lib/spanishConjugationServer';
import handler from '../pages/api/spanish-verb-library';
import catalog from '../data/spanish-conjugations/catalog.json';
import metadata from '../data/spanish-verb-master/metadata.json';
import teaching from '../data/spanish-verb-master/teaching.json';
import learning from '../data/spanish-verb-library.json';
import { B2_ALL_ENTRIES } from '../lib/spanishB2Catalog';

const noCards = ['bailar', 'cantar', 'dibujar', 'sonreír', 'freír', 'caber', 'tejer', 'toser', 'hilvanar', 'hilar'];
const find = query => searchSpanishVerbLibrary(query);
const lemmas = result => result.entries.map(entry => entry.lemma);
const response = () => {
  const res = { headers: {}, code: 200, body: null };
  res.setHeader = (key, value) => { res.headers[key] = value; };
  res.status = code => { res.code = code; return res; };
  res.json = body => { res.body = body; return res; };
  return res;
};

test('counts distinguish the full source lexicon from teaching cards and source-only definitions', () => {
  expect(metadata.totalVerbs).toBe(catalog.lemmas.length);
  expect(metadata.totalVerbs).toBe(14456);
  expect(new Set(catalog.lemmas).size).toBe(14456);
  const teachingVerbs = new Set(learning.USAGES.map(usage => learning.VERBS.find(verb => verb.id === usage.verbId).lemma));
  expect(teachingVerbs.size).toBe(39);
  expect(metadata.teachingVerbCount).toBe(teachingVerbs.size);
  expect(metadata.usageCardCount).toBe(60);
  expect(metadata.entriesWithTeaching).toBe(397);
  expect(metadata.b2LinkedCount).toBe(358);
  expect(metadata.unlinkedTeachingEntries.map(entry => entry.lemma)).toEqual(['externalizar', 'hackear']);
  expect(metadata.provenance.sourceListVerified).toBe(true);
});

test('all confirmed master entries are reachable through deduplicated pagination without teaching filters', () => {
  const seen = new Set();
  for (let offset = 0; offset < metadata.totalVerbs; offset += 100) {
    const page = searchSpanishVerbLibrary('', { offset, limit: 100 });
    expect(page.totalMatches).toBe(14456);
    expect(page.matchKind).toBe('browse');
    expect(page.entries.length).toBeLessThanOrEqual(100);
    for (const entry of page.entries) {
      expect(seen.has(entry.id)).toBe(false);
      expect(entry.id).toBe(`es:${entry.lemma}`);
      seen.add(entry.id);
    }
  }
  expect(seen.size).toBe(14456);
});

test.each(noCards)('%s exists and exposes full conjugation without adding any usage cards', lemma => {
  const result = find(lemma);
  expect(result.matchKind).toBe('infinitive');
  expect(result.canAutoSelect).toBe(true);
  const entry = result.entries[0];
  expect(entry.lemma).toBe(lemma);
  expect(entry.usageIds).toEqual([]);
  expect(entry.b2Ids).toEqual([]);
  expect(entry.levels).toEqual([]);
  expect(Object.keys(readSpanishConjugation(lemma).items)).toHaveLength(23);
  expect(learning.USAGES.some(usage => learning.VERBS.find(verb => verb.id === usage.verbId).lemma === lemma)).toBe(false);
  expect(B2_ALL_ENTRIES.some(item => (item.lemma || item.expression.split(/\s/)[0]) === lemma)).toBe(false);
});

test('exact infinitives win, normalized spelling preserves accent and ñ', () => {
  expect(lemmas(find('  VeNir  '))[0]).toBe('venir');
  expect(find('venir').canAutoSelect).toBe(true);
  expect(find('sonrei\u0301r').entries[0].lemma).toBe('sonreír');
  expect(foldSpanishSuggestion('año')).toBe('año');
  expect(foldSpanishSuggestion('venís')).toBe('venis');
  const accent = find('oir');
  expect(accent.canAutoSelect).toBe(false);
  expect(accent.entries.some(entry => entry.lemma === 'oír')).toBe(true);
  expect(find('anadir').entries.some(entry => entry.lemma === 'añadir')).toBe(false);
  const accentedPrefix = find('é');
  expect(accentedPrefix.entries.find(entry => entry.lemma === 'ser')?.matchedForms).toContain('éramos');
  expect(accentedPrefix.entries[0].matchType).toBe('prefix');
  expect(find('e').entries[0].lemma.startsWith('e')).toBe(true);
});

test('reverse lookup retains every valid lemma and grammatical ambiguity', () => {
  const vengo = find('vengo');
  expect(lemmas(vengo).sort()).toEqual(['vengar', 'venir']);
  expect(vengo.canAutoSelect).toBe(false);
  expect(lemmas(find('hice'))).toEqual(['hacer']);
  expect(find('hice').canAutoSelect).toBe(true);
  const fui = searchSpanishVerbLibrary('fui', { limit: 1 });
  expect(lemmas(fui).sort()).toEqual(['ir', 'ser']);
  expect(fui.entries).toHaveLength(2);
  expect(fui.hasMore).toBe(false);
  expect(fui.canAutoSelect).toBe(false);
  expect(fui.entries.every(entry => entry.analyses.some(analysis => analysis.itemId === 'indicativo.preterito' && analysis.personId === 'yo' && analysis.region === 'castellano'))).toBe(true);
  const hablamos = find('hablamos').entries.find(entry => entry.lemma === 'hablar');
  expect(hablamos.analyses.map(item => item.itemId)).toEqual(expect.arrayContaining(['indicativo.presente', 'indicativo.preterito']));
});

test('partial-input suggestions come from known infinitives and full forms, never generate a fragment', () => {
  const all = [];
  const first = searchSpanishVerbLibrary('hi', { limit: 100 });
  for (let offset = 0; offset < first.totalMatches; offset += 100) all.push(...searchSpanishVerbLibrary('hi', { offset, limit: 100 }).entries);
  expect(first.matchKind).toBe('suggestions');
  expect(first.canAutoSelect).toBe(false);
  expect(all.some(entry => entry.lemma === 'hilar')).toBe(true);
  expect(all.some(entry => entry.lemma === 'hacer' && entry.matchedForms.some(form => form.startsWith('hi')))).toBe(true);
  expect(new Set(all.map(entry => entry.lemma)).size).toBe(all.length);
  expect(all.some(entry => entry.lemma === 'hi')).toBe(false);
  expect(find('h').totalMatches).toBeGreaterThan(first.totalMatches);
});

test('complete-form, pronominal and compound analyses stay distinct', () => {
  const plain = find('ir').entries[0];
  const pronominal = find('irse').entries[0];
  expect(plain.id).not.toBe(pronominal.id);
  expect(plain.relatedLemmas).toContain('irse');
  expect(pronominal.relatedLemmas).toContain('ir');
  expect(lemmas(find('me lavo'))).toContain('lavarse');
  expect(lemmas(find('me he lavado'))).toContain('lavarse');
  expect(lemmas(find('haberse lavado'))).toContain('lavarse');
  expect(find('me la').canAutoSelect).toBe(false);
  expect(find('me la').entries.some(entry => entry.lemma === 'lavarse')).toBe(true);
});

test('Chinese lookup attaches existing teaching metadata including B2 without changing known entry set', () => {
  const result = find('身分');
  expect(result.matchKind).toBe('gloss');
  expect(lemmas(result)).toContain('ser');
  expect(result.canAutoSelect).toBe(result.totalMatches === 1);
  const uniqueGloss = find('身分與特徵');
  expect(lemmas(uniqueGloss)).toEqual(['ser']);
  expect(uniqueGloss.canAutoSelect).toBe(true);
  const b2 = find('argumentar').entries[0];
  expect(b2.levels).toContain('B2');
  expect(b2.b2Ids).toContain(1);
  for (const [lemma, extra] of Object.entries(teaching.byLemma)) {
    expect(catalog.lemmas).toContain(lemma);
    for (const id of extra.b2Ids) expect(B2_ALL_ENTRIES.some(entry => entry.id === id && (entry.lemma || entry.expression.split(/\s/)[0]) === lemma)).toBe(true);
  }
});

test('unknown suffix-shaped words and non-verbs never produce invented verb tables', () => {
  for (const word of ['zzinventar', 'zzinventer', 'zzinventir', 'constructor', '__proto__']) {
    expect(find(word).entries).toEqual([]);
    expect(readSpanishConjugation(word)).toBeNull();
  }
  // azul itself is not a verb; the master search may still suggest attested
  // prefix lemmas azular/azulear, but must never auto-open an azul table.
  expect(find('azul').canAutoSelect).toBe(false);
  expect(find('azul').entries.some(entry => entry.lemma === 'azul')).toBe(false);
  expect(readSpanishConjugation('azul')).toBeNull();
});

test('all generated shards match the build manifest', () => {
  for (const record of metadata.files) {
    const bytes = fs.readFileSync(path.join(process.cwd(), 'data/spanish-verb-master', record.file));
    expect(bytes.length).toBe(record.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(record.sha256);
  }
  expect(metadata.prefixFormCount).toBe(catalog.formCount);
  expect(metadata.analysisCount).toBe(catalog.analysisCount);
});

test('API validates bounds and cannot disguise transport failure as no matching entry', () => {
  for (const query of [{ q: ['venir'] }, { q: 'a'.repeat(101) }, { limit: '0' }, { limit: '101' }, { offset: '-1' }, { offset: ['0'] }]) {
    const res = response(); handler({ method: 'GET', query }, res); expect(res.code).toBe(400);
  }
  const success = response(); handler({ method: 'GET', query: { q: 'hice' } }, success);
  expect(success.code).toBe(200); expect(success.body.entries[0].lemma).toBe('hacer');
  let isolatedHandler;
  jest.isolateModules(() => { isolatedHandler = require('../pages/api/spanish-verb-library').default; });
  const fail = jest.spyOn(fs, 'readFileSync').mockImplementation(() => { throw Object.assign(new Error('Unavailable'), { code: 'EIO' }); });
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  const unavailable = response(); isolatedHandler({ method: 'GET', query: { q: 'zzx' } }, unavailable);
  // The old reverse source is needed for every new exact lookup; a disk/API
  // error must remain an explicit 503, never turn into an empty suggestion.
  expect(unavailable.code).toBe(503);
  expect(unavailable.body.error).toBe('verb-library-unavailable');
  fail.mockRestore(); log.mockRestore();
});
