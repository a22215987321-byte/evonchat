import { normalizeSpanishQuery } from './spanishConjugationText';

export const SPANISH_VERB_MASTER_REVISION = '20261111-master';
const cache = new Map();
const CACHE_LIMIT = 64;

function checkAbort(signal) {
  if (signal?.aborted) { const error = new Error('Aborted'); error.name = 'AbortError'; throw error; }
}

export async function searchSpanishVerbMaster(rawQuery, { offset = 0, limit = 24, signal, refresh = false } = {}) {
  const query = normalizeSpanishQuery(rawQuery);
  const key = JSON.stringify([query, offset, limit]);
  checkAbort(signal);
  if (refresh) cache.delete(key);
  if (cache.has(key)) return cache.get(key);
  const parameters = new URLSearchParams({ q: query, offset: String(offset), limit: String(limit), v: SPANISH_VERB_MASTER_REVISION });
  const response = await fetch(`/api/spanish-verb-library?${parameters}`, { signal });
  checkAbort(signal);
  if (!response.ok) throw new Error('verb-library-unavailable');
  const data = await response.json();
  checkAbort(signal);
  if (data.query !== query || data.offset !== offset || !Array.isArray(data.entries)
    || !Number.isInteger(data.totalVerbs) || !Number.isInteger(data.totalMatches)
    || data.entries.some(entry => !entry.id || typeof entry.lemma !== 'string')) {
    throw new Error('invalid-verb-library-response');
  }
  cache.set(key, data);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
  return data;
}

export function clearSpanishVerbMasterCache() { cache.clear(); }
