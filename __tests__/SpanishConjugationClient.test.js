import { lookupSpanishVerbs, getSpanishConjugation, clearSpanishConjugationCache } from '../lib/spanishConjugationClient';

const originalFetch=global.fetch;
beforeEach(()=>{clearSpanishConjugationCache();global.fetch=jest.fn();});
afterEach(()=>{global.fetch=originalFetch;});
const reply=(value,status=200)=>({ok:status>=200&&status<300,status,json:async()=>value});

test('normalizes queries and caches full verb data independently of display selection',async()=>{
  const lookup={query:'venir',candidates:[{lemma:'venir',analyses:[]}]};
  const verb={lemma:'venir',items:{'indicativo.presente':{rows:[]}}};
  fetch.mockResolvedValueOnce(reply(lookup)).mockResolvedValueOnce(reply(verb));
  expect(await lookupSpanishVerbs(' Venir ')).toBe(lookup);
  expect(await lookupSpanishVerbs('venir')).toBe(lookup);
  expect(await getSpanishConjugation('venir')).toBe(verb);
  expect(await getSpanishConjugation('VENIR')).toBe(verb);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][0]).toBe('/api/spanish-conjugation?lemma=venir&v=20261109-full23');
});
test('a failed request can be retried and is never cached as a missing result',async()=>{
  fetch.mockResolvedValueOnce(reply({},503)).mockResolvedValueOnce(reply({lemma:'tener',items:{}}));
  await expect(getSpanishConjugation('tener')).rejects.toThrow('conjugation-unavailable');
  await expect(getSpanishConjugation('tener')).resolves.toMatchObject({lemma:'tener'});
  expect(fetch).toHaveBeenCalledTimes(2);
});
test('missing, failures and mismatched stale payloads have distinct outcomes',async()=>{
  fetch.mockResolvedValueOnce(reply({},404));
  await expect(getSpanishConjugation('unknownar')).resolves.toBeNull();
  fetch.mockResolvedValueOnce(reply({lemma:'venir',items:{}}));
  await expect(getSpanishConjugation('hacer')).rejects.toThrow('invalid-conjugation-response');
  fetch.mockResolvedValueOnce(reply({query:'venir',candidates:[]}));
  await expect(lookupSpanishVerbs('comer')).rejects.toThrow('invalid-conjugation-response');
});
test('aborting an old request prevents caching and cannot contaminate another query',async()=>{
  const controller=new AbortController();
  let resolve;
  fetch.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
  const old=getSpanishConjugation('venir',{signal:controller.signal});
  controller.abort();
  resolve(reply({lemma:'venir',items:{}}));
  await expect(old).rejects.toMatchObject({name:'AbortError'});
  fetch.mockResolvedValueOnce(reply({lemma:'hacer',items:{}}));
  await expect(getSpanishConjugation('hacer')).resolves.toMatchObject({lemma:'hacer'});
  fetch.mockResolvedValueOnce(reply({lemma:'venir',items:{}}));
  await getSpanishConjugation('venir');
  expect(fetch).toHaveBeenCalledTimes(3);
});
