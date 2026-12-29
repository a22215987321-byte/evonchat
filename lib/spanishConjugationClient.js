import { normalizeSpanishQuery } from './spanishConjugationText';
export { normalizeSpanishQuery } from './spanishConjugationText';

const queryCache = new Map();
const verbCache = new Map();
const CACHE_LIMIT = 80;
// Version the request URL so a browser's still-fresh eleven-item response
// cannot be reused by the new complete-table view after a deployment.
export const SPANISH_CONJUGATION_DATA_REVISION = '20261109-full23';
function aborted(signal) {
  if (signal?.aborted) { const error = new Error('Aborted'); error.name = 'AbortError'; throw error; }
}
function remember(cache, key, value) {
  cache.delete(key); cache.set(key, value);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
  return value;
}
async function get(kind, raw, { signal, refresh = false } = {}) {
  const key = normalizeSpanishQuery(raw);
  const cache = kind === 'q' ? queryCache : verbCache;
  aborted(signal);
  if (refresh) cache.delete(key);
  if (cache.has(key)) return remember(cache, key, cache.get(key));
  const response = await fetch(`/api/spanish-conjugation?${kind}=${encodeURIComponent(key)}&v=${SPANISH_CONJUGATION_DATA_REVISION}`, { signal });
  aborted(signal);
  if (response.status === 404 && kind === 'lemma') return remember(cache, key, null);
  if (!response.ok) throw new Error('conjugation-unavailable');
  const value = await response.json();
  aborted(signal);
  // Reject mismatched data even if a proxy or caller returns a stale payload.
  if ((kind === 'q' && (value.query !== key || !Array.isArray(value.candidates)))
      || (kind === 'lemma' && (value.lemma !== key || !value.items))) throw new Error('invalid-conjugation-response');
  return remember(cache, key, value);
}
export const lookupSpanishVerbs = (query, options) => get('q', query, options);
export const getSpanishConjugation = (lemma, options) => get('lemma', lemma, options);

// Explicit cache reset is useful when a dataset release is changed or in tests.
export function clearSpanishConjugationCache() { queryCache.clear(); verbCache.clear(); }
