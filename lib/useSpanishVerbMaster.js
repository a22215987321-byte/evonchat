import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeSpanishQuery } from './spanishConjugationText';
import { searchSpanishVerbMaster } from './spanishVerbMasterClient';

const PAGE_SIZE = 24;
const EMPTY = { entries: [], totalMatches: 0, hasMore: false, canAutoSelect: false };

// Both the render key and the request session guard against old search results.
// A level is intentionally not an argument: every query uses the same master.
export default function useSpanishVerbMaster(rawQuery) {
  const query = normalizeSpanishQuery(rawQuery);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ key: null, status: 'loading', ...EMPTY });
  const [totalVerbs, setTotalVerbs] = useState(null);
  const sessionRef = useRef(null);
  const browseStateRef = useRef(null);
  const currentQueryRef = useRef(query);
  currentQueryRef.current = query;

  useEffect(() => {
    const session = { query, abort: new AbortController(), more: null };
    sessionRef.current = session;
    if (!query && browseStateRef.current) {
      setState(browseStateRef.current);
      return () => { session.abort.abort(); session.more?.abort(); };
    }
    setState({ key: query, status: 'loading', ...EMPTY });
    const timer = setTimeout(() => {
      searchSpanishVerbMaster(query, { signal: session.abort.signal, refresh: attempt > 0 }).then(data => {
        if (session.abort.signal.aborted || currentQueryRef.current !== query) return;
        setTotalVerbs(data.totalVerbs);
        setState({ ...data, key: query, status: 'ready', moreStatus: 'idle' });
      }).catch(() => {
        if (!session.abort.signal.aborted && currentQueryRef.current === query) setState({ key: query, status: 'error', ...EMPTY });
      });
    }, query ? 160 : 0);
    return () => { clearTimeout(timer); session.abort.abort(); session.more?.abort(); };
  }, [query, attempt]);

  useEffect(() => {
    if (state.key === '' && state.status === 'ready') browseStateRef.current = { ...state, moreStatus: 'idle' };
  }, [state]);

  const current = state.key === query ? state : { status: 'loading', ...EMPTY };
  const loadMore = useCallback(async () => {
    const session = sessionRef.current;
    if (!session || session.query !== query || session.more || state.key !== query || !state.hasMore) return;
    const controller = new AbortController();
    session.more = controller;
    setState(previous => ({ ...previous, moreStatus: 'loading' }));
    try {
      const data = await searchSpanishVerbMaster(query, { offset: state.entries.length, signal: controller.signal, refresh: state.moreStatus === 'error' });
      if (controller.signal.aborted || currentQueryRef.current !== query || sessionRef.current !== session) return;
      setState(previous => {
        if (previous.key !== query) return previous;
        const byId = new Map(previous.entries.map(entry => [entry.id, entry]));
        data.entries.forEach(entry => byId.set(entry.id, entry));
        return { ...previous, entries: [...byId.values()], hasMore: data.hasMore, moreStatus: 'idle' };
      });
    } catch {
      if (!controller.signal.aborted && currentQueryRef.current === query && sessionRef.current === session) setState(previous => ({ ...previous, moreStatus: 'error' }));
    } finally { if (session.more === controller) session.more = null; }
  }, [query, state]);

  return { ...current, query, totalVerbs: current.totalVerbs ?? totalVerbs, retry: () => setAttempt(value => value + 1), loadMore };
}
