import { useCallback, useEffect, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { auth, db as defaultDb } from "./firebase";
import {
  SPANISH_CONJUGATION_PROFILE_FIELD, SPANISH_CONJUGATION_PREFERENCES_EVENT,
  normalizeSpanishConjugationSelection, spanishConjugationOwnerKey,
  spanishConjugationStorageKey, readSpanishConjugationPreferences,
  cacheSpanishConjugationPreferences,
} from "./spanishConjugationPreferences";

const TIMEOUT_MS = 12000;

export default function useSpanishConjugationPreferences({ user: providedUser, db: providedDb } = {}) {
  const [observedUser, setObservedUser] = useState(() => auth.currentUser || null);
  const user = providedUser === undefined ? observedUser : providedUser;
  const ownerKey = spanishConjugationOwnerKey(user);
  const database = providedDb === undefined ? defaultDb : providedDb;
  const cloud = ownerKey !== "guest" && Boolean(database);
  const [state, setState] = useState(() => ({ ownerKey, items: readSpanishConjugationPreferences(ownerKey), ready: !cloud, error: "" }));
  const [savingKey, setSavingKey] = useState(null);
  const [revision, setRevision] = useState(0);
  const activeOwner = useRef(ownerKey);
  activeOwner.current = ownerKey;

  useEffect(() => {
    if (providedUser !== undefined) return undefined;
    return onAuthStateChanged(auth, setObservedUser);
  }, [providedUser]);

  useEffect(() => {
    let active = true;
    let timer;
    const setItems = (items, ready = true, error = "") => {
      if (active) setState({ ownerKey, items: normalizeSpanishConjugationSelection(items), ready, error });
    };
    setItems(readSpanishConjugationPreferences(ownerKey), !cloud);
    const localChange = event => {
      if (event.detail?.ownerKey === ownerKey) setItems(event.detail.items);
    };
    const storageChange = event => {
      if (event.key === spanishConjugationStorageKey(ownerKey) || event.key === null) setItems(readSpanishConjugationPreferences(ownerKey));
    };
    window.addEventListener(SPANISH_CONJUGATION_PREFERENCES_EVENT, localChange);
    window.addEventListener("storage", storageChange);
    let unsubscribe;
    if (cloud) {
      const failed = () => {
        window.clearTimeout(timer);
        if (active) setState(previous => ({ ownerKey, items: previous.ownerKey === ownerKey ? previous.items : readSpanishConjugationPreferences(ownerKey), ready: true, error: "無法讀取帳號設定，請檢查網絡後重試。" }));
      };
      timer = window.setTimeout(failed, TIMEOUT_MS);
      unsubscribe = onSnapshot(doc(database, "users", ownerKey), { includeMetadataChanges: true }, snapshot => {
        if (!active || snapshot.metadata?.hasPendingWrites) return;
        // Cached records are useful while offline, but must not overwrite a
        // more recent local selection before the server confirms its version.
        if (snapshot.metadata?.fromCache) return;
        window.clearTimeout(timer);
        const record = snapshot.data()?.[SPANISH_CONJUGATION_PROFILE_FIELD];
        const items = normalizeSpanishConjugationSelection(record?.version === 1 ? record.items : undefined);
        cacheSpanishConjugationPreferences(ownerKey, items);
        setItems(items);
      }, failed);
    }
    return () => {
      active = false;
      window.clearTimeout(timer);
      unsubscribe?.();
      window.removeEventListener(SPANISH_CONJUGATION_PREFERENCES_EVENT, localChange);
      window.removeEventListener("storage", storageChange);
    };
  }, [ownerKey, cloud, database, revision]);

  const save = useCallback(async selection => {
    const items = normalizeSpanishConjugationSelection(selection, { allowEmpty: true });
    if (!items.length) throw new Error("請至少選擇一種變位項目");
    const savingOwner = ownerKey;
    setSavingKey(savingOwner);
    let timer;
    try {
      if (cloud) {
        const write = updateDoc(doc(database, "users", savingOwner), {
          [SPANISH_CONJUGATION_PROFILE_FIELD]: { version: 1, items },
        });
        await Promise.race([write, new Promise((_, reject) => {
          timer = window.setTimeout(() => reject(new Error("尚未確認儲存，請檢查網絡後重試。")), TIMEOUT_MS);
        })]);
      }
      cacheSpanishConjugationPreferences(savingOwner, items, { required: !cloud });
      if (activeOwner.current === savingOwner) setState({ ownerKey: savingOwner, items, ready: true, error: "" });
      return items;
    } catch (error) {
      if (error?.message?.includes("請")) throw error;
      throw new Error("儲存失敗，請檢查網絡後重試。", { cause: error });
    } finally {
      window.clearTimeout(timer);
      setSavingKey(previous => previous === savingOwner ? null : previous);
    }
  }, [ownerKey, cloud, database]);

  const current = state.ownerKey === ownerKey ? state : { items: readSpanishConjugationPreferences(ownerKey), ready: !cloud, error: "" };
  return { selectedIds: current.items, ready: current.ready, syncError: current.error, saving: savingKey === ownerKey, save, reload: () => setRevision(value => value + 1), ownerKey };
}
