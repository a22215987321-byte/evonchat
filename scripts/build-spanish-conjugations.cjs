/* Rebuild the checked-in, deterministic Spanish forms; never run on user input.
 * Prepare isolated source packages (do not add a runtime dependency):
 * npm pack @jirimracek/conjugate-esp@2.3.6 --pack-destination .tmp --ignore-scripts
 * npm pack fast-diff@1.2.0 --pack-destination .tmp --ignore-scripts
 * node scripts/build-spanish-conjugations.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const work = path.join(root, '.tmp', 'spanish-conjugation-build-source');
const out = path.join(root, 'data', 'spanish-conjugations');
const sourceTar = path.join(root, '.tmp', 'jirimracek-conjugate-esp-2.3.6.tgz');
const diffTar = path.join(root, '.tmp', 'fast-diff-1.2.0.tgz');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const packageIntegrity = 'zMljc/hNojyvDShjhYOBV607WKiU0BRN6/FLwG+BwY3eSqI+Ta3xXDT9dNyFExO+D8KhyMlU5ehry3U3uScNCA==';
const diffIntegrity = 'xJuoT5+L99XlZ8twedaRf6Ax2TgQVxvgZOYoPKqZufmJib0tL2tegPBOZb1pVNgIhlqDlA0eO0c3wBvQcmzx4w==';
assert.equal(crypto.createHash('sha512').update(fs.readFileSync(sourceTar)).digest('base64'), packageIntegrity);
assert.equal(crypto.createHash('sha512').update(fs.readFileSync(diffTar)).digest('base64'), diffIntegrity);
fs.mkdirSync(work, { recursive: true });
execFileSync('tar', ['-xzf', sourceTar, '-C', work]);
const diffDir = path.join(work, 'package', 'node_modules', 'fast-diff');
fs.mkdirSync(diffDir, { recursive: true });
execFileSync('tar', ['-xzf', diffTar, '-C', diffDir, '--strip-components', '1']);
const { Conjugator } = require(path.join(work, 'package', 'dist'));
const conjugator = new Conjugator('2010');
conjugator.useHighlight(false);
const lemmas = conjugator.getVerbListSync().sort();
assert.equal(lemmas.length, 14456);
// The upstream validator repeatedly sorts its immutable known-word list.
// Cache that list only; conjugation logic/data are unchanged.
conjugator.getVerbListSync = () => lemmas;
// Explicit adapter keys, not labels: the first eleven are the product choices.
const specs = [
  ['indicativo.presente', 'Indicativo', 'Presente', 'Presente'],
  ['indicativo.preterito', 'Indicativo', 'PreteritoIndefinido', 'Pretérito perfecto simple'],
  ['indicativo.imperfecto', 'Indicativo', 'PreteritoImperfecto', 'Pretérito imperfecto'],
  ['indicativo.perfecto', 'Indicativo', 'PreteritoPerfecto', 'Pretérito perfecto compuesto'],
  ['indicativo.pluscuamperfecto', 'Indicativo', 'PreteritoPluscuamperfecto', 'Pretérito pluscuamperfecto'],
  ['indicativo.futuro', 'Indicativo', 'FuturoImperfecto', 'Futuro simple'],
  ['indicativo.condicional', 'Indicativo', 'CondicionalSimple', 'Condicional simple'],
  ['subjuntivo.presente', 'Subjuntivo', 'Presente', 'Presente'],
  ['subjuntivo.imperfecto', 'Subjuntivo', ['PreteritoImperfectoRa', 'PreteritoImperfectoSe'], 'Pretérito imperfecto'],
  ['imperativo.afirmativo', 'Imperativo', 'Afirmativo', 'Imperativo afirmativo'],
  ['imperativo.negativo', 'Imperativo', 'Negativo', 'Imperativo negativo'],
  ['indicativo.anterior', 'Indicativo', 'PreteritoAnterior', 'Pretérito anterior'],
  ['indicativo.futuroPerfecto', 'Indicativo', 'FuturoPerfecto', 'Futuro perfecto'],
  ['indicativo.condicionalPerfecto', 'Indicativo', 'CondicionalCompuesto', 'Condicional compuesto'],
  ['subjuntivo.futuro', 'Subjuntivo', 'FuturoImperfecto', 'Futuro simple'],
  ['subjuntivo.perfecto', 'Subjuntivo', 'PreteritoPerfecto', 'Pretérito perfecto compuesto'],
  ['subjuntivo.pluscuamperfecto', 'Subjuntivo', ['PreteritoPluscuamperfectoRa', 'PreteritoPluscuamperfectoSe'], 'Pretérito pluscuamperfecto'],
  ['subjuntivo.futuroPerfecto', 'Subjuntivo', 'FuturoPerfecto', 'Futuro perfecto'],
  ['impersonal.gerundio', 'Impersonal', 'Gerundio', 'Gerundio'],
  ['impersonal.participio', 'Impersonal', 'Participio', 'Participio'],
  ['impersonal.infinitivo', 'Impersonal', 'Infinitivo', 'Infinitivo'],
  ['impersonal.infinitivoCompuesto', 'Impersonal', 'InfinitivoCompuesto', 'Infinitivo compuesto'],
  ['impersonal.gerundioCompuesto', 'Impersonal', 'GerundioCompuesto', 'Gerundio compuesto'],
];
const persons = ['yo', 'tu', 'elEllaUsted', 'nosotros', 'vosotros', 'ellosEllasUstedes'];
const commandPersons = ['tu', 'usted', 'nosotros', 'vosotros', 'ustedes'];
const compoundKeys = new Set(['PreteritoPerfecto', 'PreteritoPluscuamperfecto', 'PreteritoPluscuamperfectoRa', 'PreteritoPluscuamperfectoSe', 'PreteritoAnterior', 'FuturoPerfecto', 'CondicionalCompuesto']);
// One reviewed upstream omission: RAE DLE explicitly supplies these compound
// forms despite the pinned source's bimorfop restriction. No suffix guessing.
const reviewedCompoundSupplements = new Map([['usucapir', 'https://dle.rae.es/usucapir']]);
const haber = conjugator.conjugateSync('haber', 'castellano').find(result=>!result.info.defective).conjugation;
function shard(text) { let h=0; for(const c of text) h=(h*31+c.codePointAt(0))>>>0; return (h%64).toString(16).padStart(2,'0'); }
function sourceCell(value, result) {
  let forms = valid(value);
  const alternatives = valid(result.conjugation.Impersonal?.Participio);
  // The only slash alternants in 2.3.6 are the RAE-attested -crito/-cripto
  // pairs. Carry their verbal variants through source-attested haber forms.
  if (forms?.length === 1 && alternatives?.length > 1) {
    const ending = alternatives.find(part=>forms[0].endsWith(` ${part}`));
    if (ending) forms = alternatives.map(part=>forms[0].slice(0,-ending.length)+part);
  }
  return { forms, status: forms ? 'available' : value === '-' && result.info.defective ? 'defective' : 'missingData' };
}
function compoundNonfinite(result, key) {
  const source = result.conjugation.Impersonal;
  const reviewedSupplement = reviewedCompoundSupplements.has(source?.Infinitivo);
  const simple = sourceCell(source?.[key === 'InfinitivoCompuesto' ? 'Infinitivo' : 'Gerundio'], result);
  const participle = sourceCell(source?.Participio, result);
  if ((!simple.forms && !reviewedSupplement) || !participle.forms) {
    return { forms: null, status: [simple, participle].some(cell => cell.status === 'missingData') ? 'missingData' : 'defective' };
  }
  // A participle can also be adjectival. Require the SAME source variant to
  // attest it after haber, so a defective/adjectival-only usage is not filled.
  const attested = [...compoundKeys].some(tense => result.conjugation.Indicativo?.[tense]?.some(form =>
    typeof form === 'string' && participle.forms.some(part=>form.endsWith(` ${part}`))));
  if (!attested && !reviewedSupplement) return { forms: null, status: 'missingData' };
  // RAE DPD modelos + pronombres personales átonos §3e: in compound
  // nonfinite forms enclitics attach to HABER, never to the participle.
  // The lemma's se is the citation form; actual me/te/nos/os depends on context.
  const reflexive = source.Infinitivo.endsWith('se');
  const auxiliary = key === 'InfinitivoCompuesto' ? (reflexive ? 'haberse' : 'haber') : (reflexive ? 'habiéndose' : 'habiendo');
  return { forms: participle.forms.map(part => `${auxiliary} ${part}`), status: 'available' };
}
function cellsFor(result, formal, spec) {
  const [, mood, keys] = spec;
  const source = result.conjugation;
  if(mood === 'Imperativo') {
    const informal = source.Imperativo?.[keys];
    const polite = formal?.conjugation.Imperativo?.[keys];
    return [informal?.[1], polite?.[1], informal?.[3], informal?.[4], polite?.[4]].map((v,i)=>{
      // RAE DPD haber: historical imperative tú is habe, not auxiliary he.
      if (source.Impersonal?.Infinitivo === 'haber' && !result.info.defective && keys === 'Afirmativo' && i === 0) return { forms: ['habe'], status: 'available', upstreamMissing: true };
      return sourceCell(v, result);
    });
  }
  if(mood === 'Impersonal') return [keys.endsWith('Compuesto') ? compoundNonfinite(result, keys) : sourceCell(source.Impersonal?.[keys], result)];
  return persons.map((_, i)=>{
    const cells = (Array.isArray(keys)?keys:[keys]).map(k=>{
      // RAE DPD haber §1/4: the existential singular present is hay. The
      // pinned defective variant incorrectly repeats auxiliary ha here.
      if (source.Impersonal?.Infinitivo === 'haber' && result.info.defective && mood === 'Indicativo' && k === 'Presente' && i === 2) {
        return { forms: ['hay'], status: 'available', upstreamMissing: true };
      }
      const cell = sourceCell(source[mood]?.[k]?.[i], result);
      if (!cell.forms && reviewedCompoundSupplements.has(source.Impersonal?.Infinitivo) && compoundKeys.has(k)) {
        const auxiliaryForm = haber[mood]?.[k]?.[i];
        const part = valid(source.Impersonal.Participio);
        assert.ok(auxiliaryForm?.endsWith(' habido') && part?.length === 1);
        return { forms: [auxiliaryForm.slice(0,-'habido'.length) + part[0]], status: 'available', upstreamMissing: true };
      }
      return cell;
    });
    const values = [...new Set(cells.flatMap(cell=>cell.forms || []))];
    return { forms: values.length ? values : null, status: values.length ? 'available' : cells.some(cell=>cell.status === 'missingData') ? 'missingData' : 'defective', upstreamMissing: cells.some(cell=>cell.upstreamMissing) };
  });
}
function valid(value) {
  if (typeof value !== 'string' || !value.trim() || value === '-') return null;
  assert.ok(!/[<>]/.test(value), 'Unexpected markup in source form');
  if (value.includes('/')) assert.match(value, /^([a-záéíóúüñ]+)crito\/\1cripto$/, 'Unreviewed source alternatives');
  return [...new Set(value.split('/').map(form=>form.normalize('NFC').trim()))];
}
const tables=Array.from({length:64},()=>({})), reverse=Array.from({length:64},()=>({}));
// Small independent RAE gold checks run BEFORE any full rebuild or output.
// They are deliberately literal expectations, not computed by the source.
function verifyGold(lemma, id, expected) {
  const native = conjugator.conjugateSync(lemma, 'castellano');
  const formal = conjugator.conjugateSync(lemma, 'formal');
  const rows = native.map((result,i)=>cellsFor(result,formal[i],specs.find(spec=>spec[0]===id)));
  const merged = rows[0].map((_,p)=>[...new Set(rows.flatMap(variant=>variant[p].forms || []))]);
  assert.deepEqual(merged, expected, `${lemma} ${id}: independent RAE expectation`);
}
verifyGold('venir', 'indicativo.anterior', ['hube venido','hubiste venido','hubo venido','hubimos venido','hubisteis venido','hubieron venido'].map(v=>[v]));
verifyGold('venir', 'subjuntivo.pluscuamperfecto', [
  ['hubiera venido','hubiese venido'],['hubieras venido','hubieses venido'],['hubiera venido','hubiese venido'],
  ['hubiéramos venido','hubiésemos venido'],['hubierais venido','hubieseis venido'],['hubieran venido','hubiesen venido'],
]);
verifyGold('lavarse', 'imperativo.afirmativo', ['lávate','lávese','lavémonos','lavaos','lávense'].map(v=>[v]));
verifyGold('lavarse', 'impersonal.infinitivoCompuesto', [['haberse lavado']]);
verifyGold('irse', 'impersonal.gerundioCompuesto', [['habiéndose ido']]);
verifyGold('freír', 'impersonal.infinitivoCompuesto', [['haber freído','haber frito']]);
verifyGold('venir', 'impersonal.gerundio', [['viniendo']]);
verifyGold('inscribirse', 'impersonal.infinitivoCompuesto', [['haberse inscrito','haberse inscripto']]);
verifyGold('describir', 'indicativo.perfecto', ['he','has','ha','hemos','habéis','han'].map(aux=>[`${aux} descrito`,`${aux} descripto`]));
verifyGold('usucapir', 'impersonal.gerundioCompuesto', [['habiendo usucapido']]);
verifyGold('haber', 'indicativo.presente', [['he'],['has'],['ha','hay'],['hemos'],['habéis'],['han']]);
verifyGold('haber', 'imperativo.afirmativo', [['habe'],['haya'],['hayamos'],['habed'],['hayan']]);
console.log('Independent RAE gold checks passed; building 23-item tables.');
if (process.argv.includes('--check-source')) process.exit(0);
let formCount=0, analysisCount=0;
for(let n=0;n<lemmas.length;n++) {
  const lemma=lemmas[n], native=conjugator.conjugateSync(lemma,'castellano'), formal=conjugator.conjugateSync(lemma,'formal');
  assert.ok(Array.isArray(native)&&native.length && Array.isArray(formal)&&formal.length, lemma);
  assert.equal(native.length,formal.length,lemma+' variants');
  native.forEach((result,i)=>{
    assert.equal(result.info.model,formal[i].info.model,lemma+' model order');
    assert.equal(Boolean(result.info.defective),Boolean(formal[i].info.defective),lemma+' defective order');
    assert.equal(result.conjugation.Impersonal.Participio,formal[i].conjugation.Impersonal.Participio,lemma+' participle order');
  });
  const variants=native.map((result,i)=>({
    model:result.info.model, defective:Boolean(result.info.defective),
    cells:specs.map(spec=>cellsFor(result,formal[i],spec)),
  }));
  const merged=specs.map((_,i)=>variants[0].cells[i].map((_,p)=>{
    const values=[...new Set(variants.flatMap(v=>v.cells[i][p].forms||[]))];
    return values.length?values:null;
  }));
  const unavailable=variants.map(v=>({model:v.model,defective:v.defective,
    missing:v.cells.map(rows=>rows.flatMap((cell,i)=>cell.forms===null || cell.upstreamMissing?[i]:[])),
    dataMissing:v.cells.map(rows=>rows.flatMap((cell,i)=>cell.status==='missingData' || cell.upstreamMissing?[i]:[])),
  }));
  tables[parseInt(shard(lemma),16)][lemma]={t:merged,v:unavailable,
    ...(reviewedCompoundSupplements.has(lemma) ? { supplement: { reference: reviewedCompoundSupplements.get(lemma), items: specs.filter(([,mood,key])=>(mood==='Impersonal' && key.endsWith('Compuesto')) || (Array.isArray(key)?key:[key]).some(k=>compoundKeys.has(k))).map(spec=>spec[0]) } } : {}),
    ...(lemma === 'haber' ? { supplement: { reference: 'https://www.rae.es/dpd/haber', origin: 'rae-verified-correction', items: ['indicativo.presente','imperativo.afirmativo'] } } : {}),
  };
  merged.forEach((rows,itemIndex)=>rows.forEach((forms,personIndex)=>(forms||[]).forEach(form=>{
    const bucket=reverse[parseInt(shard(form),16)];
    if(!Object.prototype.hasOwnProperty.call(bucket,form)){bucket[form]=[];formCount++;}
    bucket[form].push([n,itemIndex,personIndex]);analysisCount++;
  })));
}
fs.mkdirSync(out,{recursive:true});
const files={};
for(const [name,shards] of [['tables',tables],['reverse',reverse]]) shards.forEach((data,i)=>{
  const filename=name+'-'+i.toString(16).padStart(2,'0')+'.json.br';
  const bytes=zlib.brotliCompressSync(Buffer.from(JSON.stringify(data)),{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}});
  fs.writeFileSync(path.join(out,filename),bytes); files[filename]={bytes:bytes.length,sha256:hash(bytes)};
});
const source={name:'@jirimracek/conjugate-esp',version:'2.3.6',url:'https://github.com/jirimracek/conjugate-esp',license:'MIT',licenseUrl:'/licenses/spanish-conjugation-MIT.txt',orthography:'2010',region:'castellano + formal commands'};
const provenance={packageTarball:'https://registry.npmjs.org/@jirimracek/conjugate-esp/-/conjugate-esp-2.3.6.tgz',integrity:'sha512-'+packageIntegrity,buildDependency:{name:'fast-diff',version:'1.2.0',license:'Apache-2.0',integrity:'sha512-'+diffIntegrity},adapter:'Castellano six-person tables; formal source command slots map only to usted/ustedes; NFC exact forms; source - means null; aggregate source variants without replacing missing forms. Infinitive/gerund compound forms use only source-attested verbal participles plus haber/habiendo (haberse/habiéndose for pronominal citation forms); retain defective restrictions separately from missing data.',nonfiniteCompositionReferences:['https://www.rae.es/dpd/ayuda/modelos-de-conjugacion-verbal','https://www.rae.es/dpd/pronombres%20personales%20%C3%A1tonos']};
provenance.reviewedSupplements = {
  haber: { rule: 'Correct the defective existential present third-person singular from ha to hay, retaining auxiliary ha; correct historical affirmative imperative tu from he to habe, marked as rare.', reference: 'https://www.rae.es/dpd/haber' },
  usucapir: { rule: 'Pinned haber auxiliary + pinned usucapido participle, only compound paradigms explicitly listed by RAE DLE; source restrictions retained in variant metadata.', reference: 'https://dle.rae.es/usucapir' },
  slashParticiples: { rule: 'Split only the source-listed -crito/-cripto alternatives, retain each in participles and source-attested haber compounds; no new participles inferred.', references: ['https://www.rae.es/dpd/escribir','https://www.rae.es/dpd/describir','https://www.rae.es/dpd/inscribir','https://www.rae.es/dpd/suscribir'] },
};
const catalog={schema:2,source,provenance,lemmas,items:specs.map(([id,mood,,spanish])=>({id,mood,spanish,persons:mood==='Imperativo'?commandPersons:mood==='Impersonal'?['nonfinite']:persons,origin:/^impersonal\.(infinitivo|gerundio)Compuesto$/.test(id)?'rae-composition':'pinned-source'})),formCount,analysisCount,files};
fs.writeFileSync(path.join(out,'catalog.json'),JSON.stringify(catalog));
fs.mkdirSync(path.join(root,'public','licenses'),{recursive:true});
fs.copyFileSync(path.join(work,'package','LICENSE'),path.join(root,'public','licenses','spanish-conjugation-MIT.txt'));
console.log(JSON.stringify({verbs:lemmas.length,forms:formCount,analyses:analysisCount,files:Object.keys(files).length,bytes:Object.values(files).reduce((n,f)=>n+f.bytes,0)}));
