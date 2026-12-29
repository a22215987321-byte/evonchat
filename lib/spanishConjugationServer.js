// Server-only adapter over pinned, precomputed forms. No runtime conjugation,
// suffix guessing, external API requests or language-model completion.
import fs from 'node:fs';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import catalog from '../data/spanish-conjugations/catalog.json';
import { normalizeSpanishQuery } from './spanishConjugationText';

const DATA_DIR = path.join(process.cwd(), 'data', 'spanish-conjugations');
const known = new Set(catalog.lemmas);
const shardCache = new Map();
const MAX_SHARDS = 8;
export const SPANISH_CONJUGATION_SOURCE = catalog.source;

function shard(text) {
  let h = 0;
  for (const c of text) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return (h % 64).toString(16).padStart(2, '0');
}
function readShard(type, key) {
  const filename = `${type}-${shard(key)}.json.br`;
  if (shardCache.has(filename)) {
    const cached = shardCache.get(filename);
    shardCache.delete(filename); shardCache.set(filename, cached);
    return cached;
  }
  // The filename is constructed only from a fixed type and a bounded hash.
  const value = JSON.parse(brotliDecompressSync(fs.readFileSync(path.join(DATA_DIR, filename))).toString('utf8'));
  shardCache.set(filename, value);
  if (shardCache.size > MAX_SHARDS) shardCache.delete(shardCache.keys().next().value);
  return value;
}
function own(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
function isSearchable(query) { return query.length <= 80 && /^[a-záéíóúüñ]+(?: [a-záéíóúüñ]+)*$/.test(query); }

export function lookupSpanishVerbCandidates(rawQuery) {
  const query = normalizeSpanishQuery(rawQuery);
  const candidates = new Map();
  if (known.has(query)) candidates.set(query, { lemma: query, matchType: 'infinitive', analyses: [] });
  if (isSearchable(query)) {
    const bucket = readShard('reverse', query);
    const analyses = own(bucket, query) ? bucket[query] : [];
    for (const [lemmaIndex, itemIndex, personIndex] of analyses) {
      const lemma = catalog.lemmas[lemmaIndex];
      const item = catalog.items[itemIndex];
      const [moodId, tenseId] = item.id.split('.');
      if (!candidates.has(lemma)) candidates.set(lemma, { lemma, matchType: 'form', analyses: [] });
      candidates.get(lemma).analyses.push({
        itemId: item.id, moodId, tenseId, personId: item.persons[personIndex],
        region: 'castellano', sourceRegion: moodId === 'imperativo' && [1,4].includes(personIndex) ? 'formal' : 'castellano',
        spanish: item.spanish, moodSpanish: item.mood, forms: [query],
        ...(lemma === 'haber' && query === 'hay' ? { usage: 'impersonal-existential', note: 'hay 表示存在，沒有主語；不是「他擁有」。' } : {}),
      });
    }
  }
  return { query, candidates: [...candidates.values()], source: catalog.source };
}

export function readSpanishConjugation(rawLemma) {
  const lemma = normalizeSpanishQuery(rawLemma);
  if (!known.has(lemma)) return null;
  const raw = readShard('tables', lemma)[lemma];
  if (!raw) return null;
  function itemNote(item, index) {
    const notes = [];
    if (lemma === 'haber' && item.id === 'indicativo.presente') notes.push('ha 用作第三人稱單數助動詞；hay 是沒有主語的非人稱存在用法（「有」），不能解釋成「他擁有」。');
    if (lemma === 'haber' && item.mood === 'Imperativo') notes.push('罕用／書面語：haber 的命令式保留歷史形式，現代一般西語不使用這種命令用法。');
    if (item.mood === 'Impersonal' && lemma.endsWith('se')) notes.push(item.id === 'impersonal.participio'
      ? '分詞本身不附加反身代詞；複合形式的代詞放在助動詞 haber。'
      : '此處以詞條的 se 顯示；實際使用須依句中主語選擇 me、te、se、nos 或 os，位置依句型而定。');
    if (raw.t[index]?.some(forms=>forms?.some(form=>/cripto$/.test(form)))) notes.push('保留合法的 -crito／-cripto 分詞寫法；-cripto 主要見於拉普拉塔河地區。');
    return notes.length ? { note: notes.join(' ') } : {};
  }
  return {
    lemma, region: 'castellano', reflexive: lemma.endsWith('se'), source: catalog.source,
    items: Object.fromEntries(catalog.items.map((item,i)=>[item.id, {
      id: item.id, moodId: item.id.split('.')[0], tenseId: item.id.split('.')[1], region: 'castellano',
      nonfinite: item.mood === 'Impersonal', origin: raw.supplement?.items.includes(item.id) ? (raw.supplement.origin || 'rae-verified-composition') : item.origin,
      notApplicablePersons: item.mood === 'Imperativo' ? ['yo'] : [],
      ...itemNote(item, i),
      rows: item.persons.map((personId,p)=>({
        personId, forms: raw.t[i]?.[p] ?? null,
        status: raw.t[i]?.[p]?.length ? 'available'
          : raw.v.length && raw.v.every(variant => variant.missing[i]?.includes(p) && !variant.dataMissing?.[i]?.includes(p)) ? 'defective' : 'missingData',
      })),
    }])),
    ...(raw.supplement ? { supplement: raw.supplement } : {}),
    // Preserve restrictions of defective usages rather than inventing forms.
    // When a word also has a complete usage, its valid forms remain visible.
    sourceVariants: raw.v.map((variant,i)=>({
      id: String(i), model: variant.model, defective: variant.defective,
      unavailable: Object.fromEntries(catalog.items.map((item,j)=>[item.id, (variant.missing[j] || []).map(p=>item.persons[p])]).filter(([,people])=>people.length)),
      unavailabilityReasons: Object.fromEntries(catalog.items.map((item,j)=>[item.id, Object.fromEntries((variant.missing[j] || []).map(p=>[
        item.persons[p], variant.dataMissing?.[j]?.includes(p) ? 'missingData' : 'defective',
      ]))]).filter(([,people])=>Object.keys(people).length)),
    })),
  };
}
