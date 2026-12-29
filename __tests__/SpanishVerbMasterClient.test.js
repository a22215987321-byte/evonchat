import { searchSpanishVerbMaster, clearSpanishVerbMasterCache } from '../lib/spanishVerbMasterClient';

const originalFetch = global.fetch;
const reply = (value, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => value });
const result = (query, offset = 0, entries = [{ id: 'es:venir', lemma: 'venir' }]) => ({ query, offset, entries, totalVerbs: 14456, totalMatches: entries.length, hasMore: false, matchKind: 'infinitive', canAutoSelect: true });
beforeEach(() => { clearSpanishVerbMasterCache(); global.fetch = jest.fn(); });
afterEach(() => { global.fetch = originalFetch; });

test('full-source search normalizes case and NFC without removing accents or ñ', async () => {
  fetch.mockResolvedValueOnce(reply(result('venir'))).mockResolvedValueOnce(reply(result('venís'))).mockResolvedValueOnce(reply(result('tañer')));
  await searchSpanishVerbMaster(' Venir ');
  await searchSpanishVerbMaster('venir');
  await searchSpanishVerbMaster('veni\u0301s');
  await searchSpanishVerbMaster('TAÑER');
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(fetch.mock.calls[0][0]).toContain('q=venir&offset=0&limit=24');
  expect(fetch.mock.calls[1][0]).toContain('q=ven%C3%ADs');
  expect(fetch.mock.calls[2][0]).toContain('q=ta%C3%B1er');
});

test('pagination is cached by query and offset and never shares a level-dependent key', async () => {
  fetch.mockResolvedValueOnce(reply(result(''))).mockResolvedValueOnce(reply(result('', 24)));
  await searchSpanishVerbMaster('');
  await searchSpanishVerbMaster('', { offset: 24 });
  await searchSpanishVerbMaster('', { offset: 24 });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls.every(([url]) => !url.includes('level='))).toBe(true);
});

test('suggestion results retain the explicit instruction not to open an unconfirmed fragment', async () => {
  const suggestions = { ...result('hi'), matchKind: 'suggestions', canAutoSelect: false, entries: [{ id: 'es:hacer', lemma: 'hacer', matchedForms: ['hice'] }] };
  fetch.mockResolvedValueOnce(reply(suggestions));
  expect(await searchSpanishVerbMaster('hi')).toEqual(suggestions);
});

test('failures and mismatched query or page responses are rejected instead of becoming empty results', async () => {
  fetch.mockResolvedValueOnce(reply({}, 503)).mockResolvedValueOnce(reply(result('venir'))).mockResolvedValueOnce(reply(result('hacer', 24))).mockResolvedValueOnce(reply(result('hacer')));
  await expect(searchSpanishVerbMaster('hacer')).rejects.toThrow('verb-library-unavailable');
  await expect(searchSpanishVerbMaster('hacer')).rejects.toThrow('invalid-verb-library-response');
  await expect(searchSpanishVerbMaster('hacer')).rejects.toThrow('invalid-verb-library-response');
  await expect(searchSpanishVerbMaster('hacer')).resolves.toMatchObject({ query: 'hacer' });
  expect(fetch).toHaveBeenCalledTimes(4);
});

test('aborted old searches cannot enter the cache and retries retrieve fresh data', async () => {
  const controller = new AbortController();
  let complete;
  fetch.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
  const previous = searchSpanishVerbMaster('venir', { signal: controller.signal });
  controller.abort(); complete(reply(result('venir')));
  await expect(previous).rejects.toMatchObject({ name: 'AbortError' });
  fetch.mockResolvedValueOnce(reply(result('venir'))).mockResolvedValueOnce(reply(result('venir')));
  await searchSpanishVerbMaster('venir');
  await searchSpanishVerbMaster('venir', { refresh: true });
  expect(fetch).toHaveBeenCalledTimes(3);
});
