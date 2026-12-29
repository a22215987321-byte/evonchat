import { useEffect, useState } from "react";
import { normalizeSpanishQuery, lookupSpanishVerbs, getSpanishConjugation } from "./spanishConjugationClient";

// Query keys guard the render as well as completion callbacks: a stale verb is
// never painted for even one frame after the search text changes.
export default function useSpanishDictionaryVerb(rawQuery, enabled) {
  const query = enabled ? normalizeSpanishQuery(rawQuery) : "";
  const [attempt, setAttempt] = useState(0);
  const [lookup, setLookup] = useState({ key: "", status: "idle", candidates: [] });
  const [choice, setChoice] = useState({ key: "", lemma: "" });
  const [table, setTable] = useState({ key: "", status: "idle", data: null });
  useEffect(() => {
    if (!query) return;
    const abort = new AbortController();
    setLookup({ key: query, status: "loading", candidates: [] });
    const timer = setTimeout(() => {
      lookupSpanishVerbs(query, { signal: abort.signal }).then(data => {
        if (!abort.signal.aborted) setLookup({ key: query, status: "ready", candidates: data.candidates || [] });
      }).catch(error => {
        if (!abort.signal.aborted) setLookup({ key: query, status: "error", candidates: [], error });
      });
    }, 160);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [query, attempt]);
  const current = query && lookup.key === query ? lookup : { status: query ? "loading" : "idle", candidates: [] };
  const candidates = current.candidates;
  const chosen = choice.key === query && candidates.find(candidate => candidate.lemma === choice.lemma);
  const exact = candidates.find(candidate => candidate.lemma === query && candidate.matchType === "infinitive");
  const candidate = chosen || exact || (candidates.length === 1 ? candidates[0] : null);
  const lemma = candidate?.lemma || "";
  useEffect(() => {
    if (!lemma) return;
    const abort = new AbortController();
    setTable({ key: lemma, status: "loading", data: null });
    getSpanishConjugation(lemma, { signal: abort.signal }).then(data => {
      if (!abort.signal.aborted) setTable({ key: lemma, status: data ? "ready" : "missing", data });
    }).catch(error => {
      if (!abort.signal.aborted) setTable({ key: lemma, status: error?.status === 404 ? "missing" : "error", data: null });
    });
    return () => abort.abort();
  }, [lemma, attempt]);
  return {
    query, status: current.status, candidates, candidate, lemma,
    table: lemma && table.key === lemma ? table : { status: lemma ? "loading" : "idle", data: null },
    choose: value => setChoice({ key: query, lemma: value }),
    retry: () => setAttempt(value => value + 1),
  };
}
