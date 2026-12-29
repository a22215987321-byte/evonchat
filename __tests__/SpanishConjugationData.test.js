import { lookupSpanishVerbCandidates, readSpanishConjugation } from '../lib/spanishConjugationServer';
import { normalizeSpanishQuery } from '../lib/spanishConjugationText';
import catalog from '../data/spanish-conjugations/catalog.json';
import { FULL_CONJUGATION_GROUPS, FULL_CONJUGATION_ITEMS, FULL_CONJUGATION_IDS } from '../lib/spanishFullConjugationOptions';
import { SPANISH_CONJUGATION_ITEMS } from '../lib/spanishConjugationPreferences';
import fs from 'node:fs';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { createHash } from 'node:crypto';

// Independent gold forms: RAE/ASALE DPD conjugation models (amar/temer/partir,
// venir, ser, ir, tener, hacer, decir). Never derive expected forms from the
// production conjugator. See docs/SPANISH-CONJUGATION-SOURCE.md for references.
const gold = {
  venir: [
    ['vengo','vienes','viene','venimos','venís','vienen'],
    ['vine','viniste','vino','vinimos','vinisteis','vinieron'],
    ['venía','venías','venía','veníamos','veníais','venían'],
  ],
  hablar: [
    ['hablo','hablas','habla','hablamos','habláis','hablan'],
    ['hablé','hablaste','habló','hablamos','hablasteis','hablaron'],
    ['hablaba','hablabas','hablaba','hablábamos','hablabais','hablaban'],
  ],
  comer: [
    ['como','comes','come','comemos','coméis','comen'],
    ['comí','comiste','comió','comimos','comisteis','comieron'],
    ['comía','comías','comía','comíamos','comíais','comían'],
  ],
  vivir: [
    ['vivo','vives','vive','vivimos','vivís','viven'],
    ['viví','viviste','vivió','vivimos','vivisteis','vivieron'],
    ['vivía','vivías','vivía','vivíamos','vivíais','vivían'],
  ],
  ser: [
    ['soy','eres','es','somos','sois','son'],
    ['fui','fuiste','fue','fuimos','fuisteis','fueron'],
    ['era','eras','era','éramos','erais','eran'],
  ],
  ir: [
    ['voy','vas','va','vamos','vais','van'],
    ['fui','fuiste','fue','fuimos','fuisteis','fueron'],
    ['iba','ibas','iba','íbamos','ibais','iban'],
  ],
  tener: [
    ['tengo','tienes','tiene','tenemos','tenéis','tienen'],
    ['tuve','tuviste','tuvo','tuvimos','tuvisteis','tuvieron'],
    ['tenía','tenías','tenía','teníamos','teníais','tenían'],
  ],
  hacer: [
    ['hago','haces','hace','hacemos','hacéis','hacen'],
    ['hice','hiciste','hizo','hicimos','hicisteis','hicieron'],
    ['hacía','hacías','hacía','hacíamos','hacíais','hacían'],
  ],
  decir: [
    ['digo','dices','dice','decimos','decís','dicen'],
    ['dije','dijiste','dijo','dijimos','dijisteis','dijeron'],
    ['decía','decías','decía','decíamos','decíais','decían'],
  ],
  lavarse: [
    ['me lavo','te lavas','se lava','nos lavamos','os laváis','se lavan'],
    ['me lavé','te lavaste','se lavó','nos lavamos','os lavasteis','se lavaron'],
    ['me lavaba','te lavabas','se lavaba','nos lavábamos','os lavabais','se lavaban'],
  ],
};
const ids=['indicativo.presente','indicativo.preterito','indicativo.imperfecto'];
const forms=(lemma,id)=>readSpanishConjugation(lemma).items[id].rows.map(row=>row.forms);

test.each(Object.entries(gold))('%s matches independent six-person gold data in all three default tenses', (lemma,tables)=>{
  tables.forEach((table,i)=>expect(forms(lemma,ids[i])).toEqual(table.map(value=>[value])));
});

test('catalog is pinned, licensed, broad and contains only declared source verbs',()=>{
  expect(catalog.lemmas).toHaveLength(14456);
  expect(catalog.source).toMatchObject({name:'@jirimracek/conjugate-esp',version:'2.3.6',license:'MIT',orthography:'2010'});
  expect(readSpanishConjugation('zzzimaginar')).toBeNull();
  expect(readSpanishConjugation('azul')).toBeNull();
  expect(lookupSpanishVerbCandidates('azul').candidates).toEqual([]);
});
test('case/trim/NFC normalization preserves accent and ñ distinctions',()=>{
  expect(normalizeSpanishQuery('  VE NI\u0301S  ')).toBe('ve nís');
  expect(readSpanishConjugation(' Venir ').lemma).toBe('venir');
  expect(lookupSpanishVerbCandidates('VENI\u0301S').candidates.map(v=>v.lemma)).toContain('venir');
  expect(lookupSpanishVerbCandidates('venis').candidates.map(v=>v.lemma)).not.toContain('venir');
  expect(lookupSpanishVerbCandidates('baño').candidates.map(v=>v.lemma)).toContain('bañar');
  expect(lookupSpanishVerbCandidates('bano').candidates.map(v=>v.lemma)).not.toContain('bañar');
});
test('reverse lookup preserves ambiguous lemmas and every supported tense/person analysis',()=>{
  // vengo is also the first-person present of vengar: never hide this valid
  // ambiguity merely because the older, smaller word list omitted vengar.
  expect(lookupSpanishVerbCandidates('vengo').candidates.map(v=>v.lemma).sort()).toEqual(['vengar','venir']);
  const fui=lookupSpanishVerbCandidates('fui').candidates;
  expect(fui.map(v=>v.lemma).sort()).toEqual(['ir','ser']);
  fui.forEach(v=>expect(v.analyses).toEqual([expect.objectContaining({moodId:'indicativo',tenseId:'preterito',personId:'yo',region:'castellano'})]));
  const hablo=lookupSpanishVerbCandidates('hablamos').candidates.find(v=>v.lemma==='hablar');
  expect(hablo.analyses.map(a=>a.itemId)).toEqual(expect.arrayContaining(['indicativo.presente','indicativo.preterito']));
  const venia=lookupSpanishVerbCandidates('venía').candidates.find(v=>v.lemma==='venir');
  expect(venia.analyses.map(a=>a.personId)).toEqual(['yo','elEllaUsted']);
  expect(lookupSpanishVerbCandidates('venir').candidates[0]).toMatchObject({lemma:'venir',matchType:'infinitive'});
});
test('imperatives have five appropriate persons, including formal and reflexive forms',()=>{
  const affirmative=readSpanishConjugation('lavarse').items['imperativo.afirmativo'];
  expect(affirmative.rows.map(v=>v.personId)).toEqual(['tu','usted','nosotros','vosotros','ustedes']);
  expect(affirmative.rows.map(v=>v.forms)).toEqual(['lávate','lávese','lavémonos','lavaos','lávense'].map(v=>[v]));
  expect(forms('lavarse','imperativo.negativo')).toEqual(['no te laves','no se lave','no nos lavemos','no os lavéis','no se laven'].map(v=>[v]));
  expect(forms('venir','imperativo.afirmativo')).toEqual(['ven','venga','vengamos','venid','vengan'].map(v=>[v]));
  expect(lookupSpanishVerbCandidates('lávese').candidates.find(v=>v.lemma==='lavarse').analyses[0]).toMatchObject({personId:'usted',region:'castellano',sourceRegion:'formal'});
});
test('compound forms, both subjunctive alternatives and dual participles are retained',()=>{
  expect(forms('hacer','indicativo.perfecto')[0]).toEqual(['he hecho']);
  expect(forms('lavarse','indicativo.pluscuamperfecto')[0]).toEqual(['me había lavado']);
  expect(forms('venir','subjuntivo.imperfecto')[3]).toEqual(['viniéramos','viniésemos']);
  expect(forms('freír','indicativo.perfecto')[0]).toEqual(['he freído','he frito']);
  expect(lookupSpanishVerbCandidates('viniese').candidates.find(v=>v.lemma==='venir').analyses.map(a=>a.personId)).toEqual(['yo','elEllaUsted']);
});
test('genuinely defective forms remain null and unavailable usage metadata is preserved',()=>{
  const verb=readSpanishConjugation('lloviznar');
  expect(verb.items['indicativo.presente'].rows[0].forms).toBeNull();
  expect(verb.items['indicativo.presente'].rows[2].forms).toEqual(['llovizna']);
  expect(verb.items['imperativo.afirmativo'].rows.every(v=>v.forms===null)).toBe(true);
  expect(verb.sourceVariants.every(v=>v.defective)).toBe(true);
});
test('empty, punctuation and oversized query never fabricate analyses',()=>{
  ['', '../venir', '__proto__', 'constructor', 'x'.repeat(81)].forEach(q=>expect(lookupSpanishVerbCandidates(q).candidates).toEqual([]));
});

test('full table covers 10 indicative, 6 subjunctive, 2 imperative and 5 nonfinite items without changing preferences',()=>{
  expect(FULL_CONJUGATION_GROUPS.map(group=>group.items.length)).toEqual([10,6,2,5]);
  expect(new Set(FULL_CONJUGATION_IDS).size).toBe(23);
  expect(Object.keys(readSpanishConjugation('venir').items).sort()).toEqual([...FULL_CONJUGATION_IDS].sort());
  expect(SPANISH_CONJUGATION_ITEMS).toHaveLength(11);
  expect(FULL_CONJUGATION_IDS).toEqual(expect.arrayContaining(SPANISH_CONJUGATION_ITEMS.map(item=>item.id)));
  expect(FULL_CONJUGATION_ITEMS.filter(item=>item.rare).map(item=>item.id).sort()).toEqual(['indicativo.anterior','subjuntivo.futuro','subjuntivo.futuroPerfecto']);
});

// RAE amar/temer/partir full models attest the auxiliary forms below. The
// venir irregular model independently attests vinier-/vinies- and venido.
test('new finite tables match independent full-table expectations including both subjunctive alternatives',()=>{
  const expected = {
    'indicativo.anterior': ['hube venido','hubiste venido','hubo venido','hubimos venido','hubisteis venido','hubieron venido'],
    'indicativo.futuroPerfecto': ['habré venido','habrás venido','habrá venido','habremos venido','habréis venido','habrán venido'],
    'indicativo.condicionalPerfecto': ['habría venido','habrías venido','habría venido','habríamos venido','habríais venido','habrían venido'],
    'subjuntivo.perfecto': ['haya venido','hayas venido','haya venido','hayamos venido','hayáis venido','hayan venido'],
    'subjuntivo.futuro': ['viniere','vinieres','viniere','viniéremos','viniereis','vinieren'],
    'subjuntivo.futuroPerfecto': ['hubiere venido','hubieres venido','hubiere venido','hubiéremos venido','hubiereis venido','hubieren venido'],
  };
  Object.entries(expected).forEach(([id,values])=>expect(forms('venir',id)).toEqual(values.map(value=>[value])));
  expect(forms('venir','subjuntivo.pluscuamperfecto')).toEqual([
    ['hubiera venido','hubiese venido'],['hubieras venido','hubieses venido'],['hubiera venido','hubiese venido'],
    ['hubiéramos venido','hubiésemos venido'],['hubierais venido','hubieseis venido'],['hubieran venido','hubiesen venido'],
  ]);
});

test.each([
  ['hablar','hablar','haber hablado','hablando','habiendo hablado','hablado'],
  ['comer','comer','haber comido','comiendo','habiendo comido','comido'],
  ['vivir','vivir','haber vivido','viviendo','habiendo vivido','vivido'],
  ['venir','venir','haber venido','viniendo','habiendo venido','venido'],
  ['hacer','hacer','haber hecho','haciendo','habiendo hecho','hecho'],
  ['lavarse','lavarse','haberse lavado','lavándose','habiéndose lavado','lavado'],
  ['irse','irse','haberse ido','yéndose','habiéndose ido','ido'],
])('%s has independently checked nonfinite forms and no fabricated person', (lemma,...expected)=>{
  const ids=['impersonal.infinitivo','impersonal.infinitivoCompuesto','impersonal.gerundio','impersonal.gerundioCompuesto','impersonal.participio'];
  const verb=readSpanishConjugation(lemma);
  ids.forEach((id,i)=>{
    expect(verb.items[id].nonfinite).toBe(true);
    expect(verb.items[id].rows).toEqual([{personId:'nonfinite',forms:[expected[i]],status:'available'}]);
  });
});

test('verbal double participles survive in both compound nonfinite forms and reverse lookup',()=>{
  expect(forms('freír','impersonal.participio')).toEqual([['freído','frito']]);
  expect(forms('freír','impersonal.infinitivoCompuesto')).toEqual([['haber freído','haber frito']]);
  expect(forms('freír','impersonal.gerundioCompuesto')).toEqual([['habiendo freído','habiendo frito']]);
  expect(forms('imprimir','impersonal.infinitivoCompuesto')).toEqual([['haber imprimido','haber impreso']]);
  expect(lookupSpanishVerbCandidates('haberse lavado').candidates.find(value=>value.lemma==='lavarse').analyses).toEqual([
    expect.objectContaining({itemId:'impersonal.infinitivoCompuesto',personId:'nonfinite'}),
  ]);
  expect(lookupSpanishVerbCandidates('habiendo frito').candidates.find(value=>value.lemma==='freír').analyses).toEqual([
    expect.objectContaining({itemId:'impersonal.gerundioCompuesto',personId:'nonfinite'}),
  ]);
});

test('grammatical inapplicability and defective usage are explicitly distinguished',()=>{
  const verb=readSpanishConjugation('lloviznar');
  expect(verb.items['imperativo.afirmativo'].notApplicablePersons).toEqual(['yo']);
  expect(verb.items['imperativo.afirmativo'].rows.map(row=>row.personId)).not.toContain('yo');
  expect(verb.items['indicativo.presente'].rows[0]).toMatchObject({forms:null,status:'defective'});
  expect(verb.items['indicativo.presente'].rows[2]).toMatchObject({forms:['llovizna'],status:'available'});
  expect(verb.sourceVariants[0].unavailabilityReasons['indicativo.presente'].yo).toBe('defective');
  expect(verb.items['impersonal.infinitivoCompuesto'].origin).toBe('rae-composition');
  expect(readSpanishConjugation('lavarse').items['impersonal.gerundioCompuesto'].note).toContain('主語');
});

test('source slash-separated legal participles are separate searchable forms, including their compound variants',()=>{
  expect(forms('describir','impersonal.participio')).toEqual([['descrito','descripto']]);
  expect(forms('describir','indicativo.perfecto')[0]).toEqual(['he descrito','he descripto']);
  expect(forms('inscribirse','impersonal.infinitivoCompuesto')).toEqual([['haberse inscrito','haberse inscripto']]);
  expect(lookupSpanishVerbCandidates('descripto').candidates.map(candidate=>candidate.lemma)).toContain('describir');
  expect(readSpanishConjugation('inscribirse').items['impersonal.infinitivoCompuesto'].note).toContain('拉普拉塔');
});

test('independently reviewed usucapir compound omission is supplemented while original source gaps remain traceable',()=>{
  const verb=readSpanishConjugation('usucapir');
  expect(forms('usucapir','impersonal.infinitivoCompuesto')).toEqual([['haber usucapido']]);
  expect(forms('usucapir','impersonal.gerundioCompuesto')).toEqual([['habiendo usucapido']]);
  expect(forms('usucapir','indicativo.perfecto')).toEqual(['he usucapido','has usucapido','ha usucapido','hemos usucapido','habéis usucapido','han usucapido'].map(value=>[value]));
  expect(verb.items['impersonal.gerundio'].rows[0]).toMatchObject({forms:null,status:'defective'});
  expect(verb.items['indicativo.presente'].rows[0]).toMatchObject({forms:null,status:'defective'});
  expect(verb.items['indicativo.perfecto'].origin).toBe('rae-verified-composition');
  expect(verb.sourceVariants[0].unavailabilityReasons['indicativo.perfecto'].yo).toBe('missingData');
  expect(verb.supplement.reference).toBe('https://dle.rae.es/usucapir');
});

test('haber includes independently verified existential hay without replacing auxiliary ha',()=>{
  expect(forms('haber','indicativo.presente')[2]).toEqual(['ha','hay']);
  expect(lookupSpanishVerbCandidates('hay').candidates.find(value=>value.lemma==='haber').analyses).toEqual([
    expect.objectContaining({itemId:'indicativo.presente',personId:'elEllaUsted',usage:'impersonal-existential'}),
  ]);
  expect(readSpanishConjugation('haber').items['indicativo.presente'].note).toContain('沒有主語');
  expect(readSpanishConjugation('haber').items['indicativo.presente'].origin).toBe('rae-verified-correction');
  expect(forms('haber','imperativo.afirmativo')[0]).toEqual(['habe']);
  expect(readSpanishConjugation('haber').items['imperativo.afirmativo'].note).toContain('罕用');
});

test('every published shard has matching integrity and all declared lemmas have structurally complete 23-item data',()=>{
  const observed = new Set();
  for (const [filename,manifest] of Object.entries(catalog.files)) {
    const bytes=fs.readFileSync(path.join(process.cwd(),'data','spanish-conjugations',filename));
    expect(bytes.length).toBe(manifest.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(manifest.sha256);
    if (!filename.startsWith('tables-')) continue;
    const entries=JSON.parse(brotliDecompressSync(bytes).toString('utf8'));
    for (const [lemma,table] of Object.entries(entries)) {
      observed.add(lemma);
      if(table.t.length!==23 || table.v.some(variant=>variant.missing.length!==23 || variant.dataMissing.length!==23)) throw new Error(`Incomplete shape: ${lemma}`);
      table.t.forEach((rows,i)=>{
        if(rows.length!==catalog.items[i].persons.length) throw new Error(`Incorrect persons: ${lemma} ${catalog.items[i].id}`);
        rows.forEach((forms,p)=>{
          if(forms === null && table.v.some(variant=>variant.dataMissing[i].includes(p))) throw new Error(`Unresolved data gap: ${lemma} ${catalog.items[i].id}`);
          if(forms?.some(form=>!form || /[<>/]/.test(form))) throw new Error(`Unsplit/invalid form: ${lemma} ${catalog.items[i].id}`);
        });
      });
    }
  }
  expect([...observed].sort()).toEqual(catalog.lemmas);
});
