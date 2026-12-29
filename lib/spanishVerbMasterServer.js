// Full, source-confirmed lexicon. Teaching content is optional metadata, never
// an existence check. Existing dictionary morphology API remains unchanged.
import fs from 'node:fs';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import catalog from '../data/spanish-conjugations/catalog.json';
import metadata from '../data/spanish-verb-master/metadata.json';
import teaching from '../data/spanish-verb-master/teaching.json';
import { lookupSpanishVerbCandidates } from './spanishConjugationServer';
import { normalizeSpanishQuery } from './spanishConjugationText';

const DATA_DIR = path.join(process.cwd(), 'data', 'spanish-verb-master');
const known = new Map(catalog.lemmas.map((lemma, index) => [lemma, index]));
const browseOrder = catalog.lemmas.map((lemma, index) => index).sort((a, b) => catalog.lemmas[a].localeCompare(catalog.lemmas[b], 'es'));
const cache = new Map();
const searchCache = new Map();
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
// Accent tolerance is only for suggestions. ñ never folds to n.
export const foldSpanishSuggestion = text => text.replace(/[áéíóúü]/g, c => ({ á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' })[c]);

function readIndex(filename) {
  if (cache.has(filename)) {
    const value = cache.get(filename);
    cache.delete(filename); cache.set(filename, value);
    return value;
  }
  // filename comes only from the checked-in manifest, never user input.
  const value = JSON.parse(brotliDecompressSync(fs.readFileSync(path.join(DATA_DIR, filename))).toString('utf8'));
  cache.set(filename, value);
  if (cache.size > 5) cache.delete(cache.keys().next().value);
  return value;
}

function entryFor(lemma, match = {}) {
  const extra = own(teaching.byLemma, lemma) ? teaching.byLemma[lemma] : null;
  const related = [];
  // Related-navigation only: both entries are independently source-attested.
  // Their meanings, teaching cards and conjugations are never merged.
  if (lemma.endsWith('se') && known.has(lemma.slice(0, -2))) related.push(lemma.slice(0, -2));
  if (known.has(`${lemma}se`)) related.push(`${lemma}se`);
  return {
    id: `es:${lemma}`, lemma, meaning: extra?.meaning || null,
    levels: extra?.levels || [], usageIds: extra?.usageIds || [], b2Ids: extra?.b2Ids || [],
    relatedLemmas: related, matchType: match.matchType || 'browse',
    matchedForms: match.matchedForms || [], analyses: match.analyses || [],
  };
}

function matchingSuggestions(query) {
  if (searchCache.has(query)) return searchCache.get(query);
  const folded = foldSpanishSuggestion(query);
  const result = new Map();
  const add = (index, form, lemmaMatch = false) => {
    const lemma = catalog.lemmas[index];
    if (!lemma) return;
    const spellingExact = (lemmaMatch ? lemma : form).startsWith(query);
    const priority = lemmaMatch ? (spellingExact ? 0 : 2) : (spellingExact ? 1 : 3);
    if (!result.has(index)) result.set(index, { index, priority, matchType: spellingExact ? 'prefix' : 'accent', matchedForms: [] });
    const item = result.get(index);
    if (priority < item.priority) { item.priority = priority; item.matchType = spellingExact ? 'prefix' : 'accent'; }
    if (!lemmaMatch && !item.matchedForms.includes(form)) {
      item.matchedForms.push(form);
      item.matchedForms.sort((a, b) => Number(b.startsWith(query)) - Number(a.startsWith(query)) || a.localeCompare(b, 'es'));
      if (item.matchedForms.length > 3) item.matchedForms.length = 3;
    }
  };
  // 14k dictionary identifiers are cheap to filter. No forms are generated.
  catalog.lemmas.forEach((lemma, index) => { if (foldSpanishSuggestion(lemma).startsWith(folded)) add(index, lemma, true); });
  if (folded.length === 1) {
    const short = readIndex('short-prefix.json.br');
    if (own(short, folded)) for (const [index, forms] of short[folded]) for (const form of forms) add(index, form);
  } else {
    const prefix = folded.slice(0, 2);
    const filename = own(metadata.prefixShards, prefix) ? metadata.prefixShards[prefix] : null;
    if (filename) {
      const rows = readIndex(filename);
      // Binary range lookup over build-time sorted forms. Only the matching
      // range is visited; duplicate lemma matches are combined before paging.
      let low = 0, high = rows.length;
      while (low < high) { const middle = (low + high) >>> 1; if (rows[middle][0] < folded) low = middle + 1; else high = middle; }
      for (let i = low; i < rows.length && rows[i][0].startsWith(folded); i++) {
        const [, form, indices] = rows[i];
        for (const index of indices) add(index, form);
      }
    }
  }
  const sorted = [...result.values()].sort((a, b) => a.priority - b.priority || catalog.lemmas[a.index].localeCompare(catalog.lemmas[b.index], 'es'));
  searchCache.set(query, sorted);
  if (searchCache.size > 32) searchCache.delete(searchCache.keys().next().value);
  return sorted;
}

export function searchSpanishVerbLibrary(rawQuery = '', { offset = 0, limit = 24 } = {}) {
  const query = normalizeSpanishQuery(rawQuery);
  const safeOffset = Math.max(0, Math.floor(Number(offset) || 0));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 24)));
  const base = { query, totalVerbs: catalog.lemmas.length, source: metadata.source, revision: metadata.revision, offset: safeOffset };
  let matches, matchKind = 'browse', canAutoSelect = false;
  if (!query) matches = browseOrder.map(index => ({ index }));
  else {
    const exact = lookupSpanishVerbCandidates(query);
    if (exact.candidates.length) {
      matchKind = known.has(query) ? 'infinitive' : 'form';
      canAutoSelect = matchKind === 'infinitive' || exact.candidates.length === 1;
      // Exact candidates are never truncated by the suggestion page size, so
      // ambiguous forms always expose every valid lemma and analysis.
      return { ...base, offset: 0, totalMatches: exact.candidates.length, hasMore: false, matchKind, canAutoSelect,
        entries: exact.candidates.map(candidate => entryFor(candidate.lemma, {
          ...candidate, matchedForms: candidate.matchType === 'form' ? [query] : [],
        })),
      };
    }
    if (/[\u3400-\u9fff]/u.test(query)) {
      matchKind = 'gloss';
      matches = Object.entries(teaching.byLemma).filter(([, value]) => normalizeSpanishQuery([value.meaning, ...(value.glosses || [])].filter(Boolean).join(' ')).includes(query))
        .map(([lemma]) => ({ index: known.get(lemma), matchType: 'gloss' }))
        .sort((a, b) => catalog.lemmas[a.index].localeCompare(catalog.lemmas[b.index], 'es'));
      canAutoSelect = matches.length === 1;
    } else if (/^[a-záéíóúüñ]+(?: [a-záéíóúüñ]+)*$/u.test(query)) {
      matchKind = 'suggestions'; matches = matchingSuggestions(query);
    } else { matchKind = 'suggestions'; matches = []; }
  }
  return { ...base, totalMatches: matches.length, hasMore: safeOffset + safeLimit < matches.length, matchKind, canAutoSelect,
    entries: matches.slice(safeOffset, safeOffset + safeLimit).map(match => entryFor(catalog.lemmas[match.index], match)),
  };
}

export const SPANISH_VERB_MASTER_METADATA = metadata;
