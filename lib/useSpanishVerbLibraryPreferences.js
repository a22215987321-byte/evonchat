import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { auth, db as defaultDb } from "./firebase";
import { spanishConjugationOwnerKey } from "./spanishConjugationPreferences";

export const SPANISH_VERB_LIBRARY_PROFILE_FIELD = "spanishVerbLibraryPreferences";
export const SPANISH_VERB_LIBRARY_PREFERENCES_EVENT = "evon:spanish-verb-library-preferences";
const TIMEOUT_MS = 12000;
const LEVELS = ["all", "A1", "A2", "B1"];

export function normalizeSpanishVerbLibraryPreferences(value) {
  return {
    level: LEVELS.includes(value?.level) ? value.level : "A1",
    includePrevious: value?.includePrevious === true,
  };
}

export function spanishVerbLibraryStorageKey(ownerKey) {
  return `evonchat:es-verb-library:v1:${encodeURIComponent(ownerKey || "guest")}`;
}

export function readSpanishVerbLibraryPreferences(ownerKey) {
  try {
    const record = JSON.parse(window.localStorage.getItem(spanishVerbLibraryStorageKey(ownerKey)) || "null");
    return normalizeSpanishVerbLibraryPreferences(record?.version === 1 ? record : undefined);
  } catch { return normalizeSpanishVerbLibraryPreferences(); }
}

function cachePreferences(ownerKey, value, required) {
  const record = { version: 1, ...normalizeSpanishVerbLibraryPreferences(value) };
  try { window.localStorage.setItem(spanishVerbLibraryStorageKey(ownerKey), JSON.stringify(record)); }
  catch (cause) {
    if (required) throw new Error("無法儲存在此瀏覽器，請檢查儲存空間後重試。", { cause });
  }
  window.dispatchEvent(new window.CustomEvent(SPANISH_VERB_LIBRARY_PREFERENCES_EVENT, { detail: { ownerKey, value: record } }));
}

// Only acknowledged account settings are cached. An optimistic screen choice
// survives a write error on screen, while the error makes its unsaved state clear.
export default function useSpanishVerbLibraryPreferences({ user: providedUser, db: providedDb } = {}) {
  // SSR and the first browser render must agree. Read auth/storage only after
  // mounting; an already signed-in browser must not hydrate different controls.
  const [observedUser, setObservedUser] = useState(null);
  const user = providedUser === undefined ? observedUser : providedUser;
  const ownerKey = spanishConjugationOwnerKey(user);
  const database = providedDb === undefined ? defaultDb : providedDb;
  const cloud = ownerKey !== "guest" && Boolean(database);
  const [revision, setRevision] = useState(0);
  const session = useMemo(() => ({
    ownerKey, database, cloud, value: normalizeSpanishVerbLibraryPreferences(),
    active: true, dirty: false, sequence: 0, tail: Promise.resolve(),
  }), [ownerKey, database, cloud, revision]);
  const activeSession = useRef(session);
  activeSession.current = session;
  const [state, setState] = useState(() => ({ session, value: session.value, ready: !cloud, saving: false, error: "" }));
  const publish = useCallback((target, fields) => {
    if (target.active && activeSession.current === target) {
      setState(previous => ({
        ...(previous.session === target ? previous : { session: target, value: target.value, ready: !target.cloud, saving: false, error: "" }),
        ...fields,
      }));
    }
  }, []);

  useEffect(() => {
    if (providedUser !== undefined) return undefined;
    return onAuthStateChanged(auth, setObservedUser);
  }, [providedUser]);

  useEffect(() => {
    session.active = true;
    let active = true, timer, unsubscribe;
    if (!session.dirty) session.value = readSpanishVerbLibraryPreferences(ownerKey);
    publish(session, { value: session.value, ready: !cloud, saving: false, error: "" });
    const accept = value => {
      if (!active || session.dirty) return;
      session.value = normalizeSpanishVerbLibraryPreferences(value);
      publish(session, { value: session.value, ready: true, error: "" });
    };
    const localChange = event => {
      if (event.detail?.ownerKey === ownerKey) accept(event.detail.value);
    };
    const storageChange = event => {
      if (event.key === spanishVerbLibraryStorageKey(ownerKey) || event.key === null) accept(readSpanishVerbLibraryPreferences(ownerKey));
    };
    window.addEventListener(SPANISH_VERB_LIBRARY_PREFERENCES_EVENT, localChange);
    window.addEventListener("storage", storageChange);
    if (cloud) {
      const failed = () => {
        window.clearTimeout(timer);
        if (active && !session.dirty) publish(session, { ready: true, error: "無法讀取帳號設定，請檢查網絡後重試。" });
      };
      timer = window.setTimeout(failed, TIMEOUT_MS);
      try {
        unsubscribe = onSnapshot(doc(database, "users", ownerKey), { includeMetadataChanges: true }, snapshot => {
          if (!active || snapshot.metadata?.hasPendingWrites || snapshot.metadata?.fromCache) return;
          window.clearTimeout(timer);
          if (session.dirty) return;
          const record = snapshot.data()?.[SPANISH_VERB_LIBRARY_PROFILE_FIELD];
          const value = normalizeSpanishVerbLibraryPreferences(record?.version === 1 ? record : undefined);
          cachePreferences(ownerKey, value, false);
          accept(value);
        }, failed);
      } catch { failed(); }
    }
    return () => {
      active = false; session.active = false;
      window.clearTimeout(timer);
      unsubscribe?.();
      window.removeEventListener(SPANISH_VERB_LIBRARY_PREFERENCES_EVENT, localChange);
      window.removeEventListener("storage", storageChange);
    };
  }, [session, ownerKey, cloud, database, publish]);

  const update = useCallback(patch => {
    if (!session.active || activeSession.current !== session) return Promise.resolve(false);
    const value = {
      level: LEVELS.includes(patch?.level) ? patch.level : session.value.level,
      includePrevious: typeof patch?.includePrevious === "boolean" ? patch.includePrevious : session.value.includePrevious,
    };
    session.value = value;
    session.dirty = true;
    const sequence = ++session.sequence;
    publish(session, { value, ready: true, saving: true, error: "" });
    // Serialize full records so a slow first update cannot undo a newer choice.
    const task = session.tail.then(async () => {
      let timer;
      const latest = () => session.active && activeSession.current === session && sequence === session.sequence;
      try {
        if (cloud) {
          await Promise.race([
            updateDoc(doc(database, "users", ownerKey), { [SPANISH_VERB_LIBRARY_PROFILE_FIELD]: { version: 1, ...value } }),
            new Promise((_, reject) => { timer = window.setTimeout(() => reject(new Error("尚未確認儲存，請檢查網絡後重試。")), TIMEOUT_MS); }),
          ]);
        }
        if (latest()) {
          cachePreferences(ownerKey, value, !cloud);
          session.dirty = false;
          publish(session, { value, saving: false, error: "" });
        }
        return true;
      } catch (cause) {
        if (latest()) publish(session, { saving: false, error: cause?.message?.includes("請") ? cause.message : "儲存失敗，這次選擇尚未保存，請檢查網絡後重試。" });
        return false;
      } finally { window.clearTimeout(timer); }
    });
    session.tail = task;
    return task;
  }, [session, ownerKey, database, cloud, publish]);

  const current = state.session === session ? state : { value: session.value, ready: !cloud, saving: false, error: "" };
  return {
    ...current.value, ready: current.ready, saving: current.saving, error: current.error,
    update, reload: useCallback(() => setRevision(value => value + 1), []),
  };
}
