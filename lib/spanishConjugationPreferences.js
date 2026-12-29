// Stable IDs are shared by the dictionary data adapter and preference UI.
export const SPANISH_CONJUGATION_GROUPS = [
  { id: "indicativo", label: "直陳式", spanish: "Indicativo", items: [
    { id: "indicativo.presente", label: "現在式", spanish: "Presente" },
    { id: "indicativo.preterito", label: "簡單過去式", spanish: "Pretérito perfecto simple / Indefinido" },
    { id: "indicativo.imperfecto", label: "未完成過去式", spanish: "Pretérito imperfecto" },
    { id: "indicativo.perfecto", label: "現在完成式", spanish: "Pretérito perfecto compuesto" },
    { id: "indicativo.pluscuamperfecto", label: "過去完成式", spanish: "Pretérito pluscuamperfecto" },
    { id: "indicativo.futuro", label: "簡單未來式", spanish: "Futuro simple" },
    { id: "indicativo.condicional", label: "簡單條件式", spanish: "Condicional simple" },
  ] },
  { id: "subjuntivo", label: "虛擬式", spanish: "Subjuntivo", items: [
    { id: "subjuntivo.presente", label: "現在式", spanish: "Presente" },
    { id: "subjuntivo.imperfecto", label: "未完成過去式", spanish: "Pretérito imperfecto" },
  ] },
  { id: "imperativo", label: "命令式", spanish: "Imperativo", items: [
    { id: "imperativo.afirmativo", label: "肯定命令", spanish: "Imperativo afirmativo" },
    { id: "imperativo.negativo", label: "否定命令", spanish: "Imperativo negativo" },
  ] },
];

export const SPANISH_CONJUGATION_ITEMS = SPANISH_CONJUGATION_GROUPS.flatMap(group => group.items.map(item => ({ ...item, moodId: group.id, moodLabel: group.label, moodSpanish: group.spanish })));
export const SPANISH_CONJUGATION_DEFAULT_IDS = ["indicativo.presente", "indicativo.preterito", "indicativo.imperfecto"];
export const SPANISH_CONJUGATION_PREFERENCES_EVENT = "evon:spanish-conjugation-preferences";
export const SPANISH_CONJUGATION_PROFILE_FIELD = "spanishConjugationPreferences";

export function normalizeSpanishConjugationSelection(value, { allowEmpty = false } = {}) {
  const requested = new Set(Array.isArray(value) ? value : []);
  const selection = SPANISH_CONJUGATION_ITEMS.filter(item => requested.has(item.id)).map(item => item.id);
  return selection.length || allowEmpty ? selection : [...SPANISH_CONJUGATION_DEFAULT_IDS];
}

export function spanishConjugationOwnerKey(user) {
  return typeof user?.uid === "string" && user.uid && user.isAnonymous !== true ? user.uid : "guest";
}

export function spanishConjugationStorageKey(ownerKey) {
  return `evonchat:es-conjugation:v1:${encodeURIComponent(ownerKey || "guest")}`;
}

export function readSpanishConjugationPreferences(ownerKey) {
  if (typeof window === "undefined") return [...SPANISH_CONJUGATION_DEFAULT_IDS];
  try {
    const raw = JSON.parse(window.localStorage.getItem(spanishConjugationStorageKey(ownerKey)) || "null");
    return normalizeSpanishConjugationSelection(raw?.version === 1 ? raw.items : undefined);
  } catch { return [...SPANISH_CONJUGATION_DEFAULT_IDS]; }
}

export function cacheSpanishConjugationPreferences(ownerKey, items, { required = false } = {}) {
  const normalized = normalizeSpanishConjugationSelection(items, { allowEmpty: true });
  if (!normalized.length) throw new Error("請至少選擇一種變位項目");
  if (typeof window === "undefined") return normalized;
  const record = { version: 1, items: normalized };
  try { window.localStorage.setItem(spanishConjugationStorageKey(ownerKey), JSON.stringify(record)); }
  catch (error) { if (required) throw new Error("無法儲存在此瀏覽器，請檢查儲存空間後重試。", { cause: error }); }
  window.dispatchEvent(new window.CustomEvent(SPANISH_CONJUGATION_PREFERENCES_EVENT, { detail: { ownerKey, items: normalized } }));
  return normalized;
}
