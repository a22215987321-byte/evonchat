// Full-library metadata is separate from the existing eleven preference IDs.
// These stable IDs match the pinned server data; labels never drive lookups.
import { SPANISH_CONJUGATION_ITEMS } from './spanishConjugationPreferences';

const existing = Object.fromEntries(SPANISH_CONJUGATION_ITEMS.map(item => [item.id, item]));
const item = (id, label, spanish, extra = {}) => ({
  ...existing[id], id, label, spanish, rare: false, nonfinite: false, ...extra,
});

export const FULL_CONJUGATION_GROUPS = [
  { id: 'indicativo', label: '直陳式', spanish: 'Indicativo', items: [
    item('indicativo.presente', '現在式', 'Presente'),
    item('indicativo.imperfecto', '未完成過去式', 'Pretérito imperfecto'),
    item('indicativo.preterito', '簡單過去式', 'Pretérito perfecto simple / Indefinido'),
    item('indicativo.futuro', '簡單未來式', 'Futuro simple'),
    item('indicativo.condicional', '簡單條件式', 'Condicional simple'),
    item('indicativo.perfecto', '現在完成式', 'Pretérito perfecto compuesto'),
    item('indicativo.pluscuamperfecto', '過去完成式', 'Pretérito pluscuamperfecto'),
    item('indicativo.anterior', '前過去式', 'Pretérito anterior', { rare: true }),
    item('indicativo.futuroPerfecto', '未來完成式', 'Futuro compuesto / perfecto'),
    item('indicativo.condicionalPerfecto', '條件完成式', 'Condicional compuesto'),
  ] },
  { id: 'subjuntivo', label: '虛擬式', spanish: 'Subjuntivo', items: [
    item('subjuntivo.presente', '現在式', 'Presente'),
    item('subjuntivo.imperfecto', '未完成過去式', 'Pretérito imperfecto', { alternatives: '-ra / -se' }),
    item('subjuntivo.perfecto', '現在完成式', 'Pretérito perfecto compuesto'),
    item('subjuntivo.pluscuamperfecto', '過去完成式', 'Pretérito pluscuamperfecto', { alternatives: '-ra / -se' }),
    item('subjuntivo.futuro', '簡單未來式', 'Futuro simple', { rare: true }),
    item('subjuntivo.futuroPerfecto', '未來完成式', 'Futuro compuesto / perfecto', { rare: true }),
  ] },
  { id: 'imperativo', label: '命令式', spanish: 'Imperativo', items: [
    item('imperativo.afirmativo', '肯定命令', 'Imperativo afirmativo'),
    item('imperativo.negativo', '否定命令', 'Imperativo negativo'),
  ] },
  { id: 'impersonal', label: '非人稱形式', spanish: 'Formas no personales', items: [
    item('impersonal.infinitivo', '不定式', 'Infinitivo', { nonfinite: true }),
    item('impersonal.infinitivoCompuesto', '複合不定式', 'Infinitivo compuesto', { nonfinite: true }),
    item('impersonal.gerundio', '副動詞', 'Gerundio', { nonfinite: true }),
    item('impersonal.gerundioCompuesto', '複合副動詞', 'Gerundio compuesto', { nonfinite: true }),
    item('impersonal.participio', '分詞', 'Participio', { nonfinite: true }),
  ] },
].map(group => ({ ...group, items: group.items.map(value => ({
  ...value, moodId: group.id, groupId: group.id, moodLabel: group.label, moodSpanish: group.spanish,
})) }));

export const FULL_CONJUGATION_ITEMS = FULL_CONJUGATION_GROUPS.flatMap(group => group.items);
export const FULL_CONJUGATION_IDS = FULL_CONJUGATION_ITEMS.map(value => value.id);
export const CONJUGATION_PERSON_LABELS = {
  yo: 'yo', tu: 'tú', elEllaUsted: 'él / ella / usted',
  nosotros: 'nosotros / nosotras', vosotros: 'vosotros / vosotras',
  ellosEllasUstedes: 'ellos / ellas / ustedes', usted: 'usted', ustedes: 'ustedes',
  nonfinite: '非人稱形式',
};
export const CONJUGATION_STATUS_LABELS = {
  available: '已有資料', defective: '缺變動詞的限制', missingData: '資料尚未提供', notApplicable: '文法上不適用',
};
