const fs = require('node:fs');
const path = require('node:path');

const finiteMoods = new Set(['indicativo','subjuntivo','imperativo']);
const tenses = {
  indicativo:new Set(['presente','preterito','imperfecto','perfecto','pluscuamperfecto','anterior','futuro','futuroPerfecto','condicional','condicionalPerfecto']),
  subjuntivo:new Set(['presente','imperfecto','perfecto','pluscuamperfecto','futuro','futuroPerfecto']),
  imperativo:new Set(['afirmativo','negativo']),
};
const finitePersons = new Set(['yo','tu','elEllaUsted','nosotros','vosotros','ellosEllasUstedes']);
const imperativePersons = new Set(['tu','usted','nosotros','vosotros','ustedes']);
const nonfinites = new Set(['infinitivo','gerundio','participio']);
const pluralPersons = new Set(['nosotros','vosotros','ellosEllasUstedes','ustedes']);
function validateContent(data) {
  const errors = [];
  const check = (condition, message) => { if (!condition) errors.push(message); };
  const {VERBS=[],USAGES=[],EXAMPLES=[]} = data;
  const unique = (items, label) => {
    const seen = new Set();
    for (const item of items) { check(typeof item.id === 'string' && !!item.id,`${label}: missing id`); check(!seen.has(item.id),`${label}: duplicate id ${item.id}`); seen.add(item.id); }
    return seen;
  };
  const verbIds = unique(VERBS,'verbs');
  const usageIds = unique(USAGES,'usages');
  const exampleIds = unique(EXAMPLES,'examples');
  check(USAGES.length === 60,`Expected 60 usage cards, got ${USAGES.length}`);
  check(EXAMPLES.length >= 120,`Expected at least 120 examples, got ${EXAMPLES.length}`);
  check(new Set(VERBS.map(v=>v.lemma)).size === VERBS.length,'Verb lemmas must be unique');
  check(new Set(EXAMPLES.map(e=>e.text.normalize('NFC').toLocaleLowerCase('es'))).size === EXAMPLES.length,'Example sentences must be distinct');
  for (const level of ['A1','A2','B1']) check(USAGES.filter(u=>u.level===level).length === 20,`${level}: expected 20 cards`);
  const examplesById = new Map(EXAMPLES.map(e=>[e.id,e]));
  const usagesById = new Map(USAGES.map(u=>[u.id,u]));
  for (const v of VERBS) {
    check(v.id===v.lemma,`${v.id}: canonical lemma ID mismatch`);
    check(typeof v.meaning==='string'&&v.meaning.length>0,`${v.id}: missing core meaning`);
    check(typeof v.conjugationSource==='string'&&v.conjugationSource.length>0,`${v.id}: missing conjugation source`);
  }
  const assigned = new Set();
  const usageKeys = new Set();
  for (const u of USAGES) {
    check(verbIds.has(u.verbId),`${u.id}: dangling verb reference`);
    check(['A1','A2','B1'].includes(u.level),`${u.id}: unsupported level`);
    check(!!u.title&&!!u.meaning&&!!u.reference?.url,`${u.id}: missing content/reference`);
    check(Array.isArray(u.exampleIds)&&u.exampleIds.length>=2,`${u.id}: fewer than two examples`);
    const usageKey = `${u.verbId}|${u.title}`;
    check(!usageKeys.has(usageKey),`${u.id}: duplicate semantic usage card`); usageKeys.add(usageKey);
    for (const id of u.exampleIds||[]) {
      check(exampleIds.has(id),`${u.id}: missing example ${id}`);
      check(!assigned.has(id),`${id}: assigned to multiple cards`); assigned.add(id);
      const example = examplesById.get(id);
      if (!example) continue;
      check(example.usageId===u.id,`${id}: reverse usage reference mismatch`);
      check(example.level===u.level,`${id}: card/example level mismatch`);
      check(example.tokens.some(t=>t.lemma===u.verbId),`${id}: target lemma missing`);
    }
  }
  const checkGrammar = (token, label) => {
    if (token.pos==='動詞') check(!!token.lemma&&!!token.grammar,`${label}: verb missing lemma/grammar`);
    if (token.lemma) check(verbIds.has(token.lemma),`${label}: lemma absent from dictionary`);
    const g = token.grammar;
    if (!g) return;
    check(token.pos==='動詞',`${label}: non-verb incorrectly tagged as verb`);
    if (g.nonfinite) {
      check(g.moodId==='impersonal'&&nonfinites.has(g.nonfinite)&&g.tenseId===g.nonfinite,`${label}: invalid nonfinite classification`);
      check(!g.personId&&!g.number,`${label}: nonfinite cannot have a person/number`);
    } else {
      check(finiteMoods.has(g.moodId),`${label}: invalid finite mood`);
      check(tenses[g.moodId]?.has(g.tenseId),`${label}: invalid finite tense`);
      const validPersons = g.moodId==='imperativo'?imperativePersons:finitePersons;
      check(validPersons.has(g.personId),`${label}: invalid grammatical person`);
      check(g.number===(pluralPersons.has(g.personId)?'plural':'singular'),`${label}: person/number mismatch`);
      if (g.impersonal) check(g.personId==='elEllaUsted'&&g.number==='singular',`${label}: impersonal finite must use grammatical third singular`);
    }
  };
  const checkRange = (span,text,label) => {
    check(Number.isInteger(span.start)&&Number.isInteger(span.end)&&span.start>=0&&span.end>span.start&&span.end<=text.length,`${label}: invalid UTF-16 range`);
    if (span.surface!==undefined) check(text.slice(span.start,span.end)===span.surface,`${label}: surface/offset mismatch`);
  };
  for (const example of EXAMPLES) {
    const {id,text,translation,tokens,structures} = example;
    check(usageIds.has(example.usageId),`${id}: orphan example`);
    check(assigned.has(id),`${id}: not listed by usage card`);
    check(text===text.normalize('NFC'),`${id}: text must be NFC`);
    check(!/[\u3400-\u9fff]/u.test(text),`${id}: Chinese mixed into Spanish sentence`);
    check(/[\u3400-\u9fff]/u.test(translation||''),`${id}: missing Traditional Chinese translation`);
    check(Array.isArray(tokens)&&tokens.length>0,`${id}: missing tokens`);
    check(Array.isArray(structures),`${id}: structures must be an array`);
    let previousEnd=0;
    for (const [index,token] of (tokens||[]).entries()) {
      const label=`${id}[${index}] ${token.surface}`;
      checkRange(token,text,label);
      check(token.start>=previousEnd,`${label}: token order/overlap error`);
      check(!/\S/u.test(text.slice(previousEnd,token.start)),`${label}: unannotated text gap`);
      check(!!token.meaning&&!!token.pos,`${label}: missing contextual meaning/part of speech`);
      checkGrammar(token,label);
      if (token.parts) {
        let partEnd=token.start;
        for (const part of token.parts) {
          checkRange(part,text,`${label} part`);
          check(part.start===partEnd&&part.end<=token.end,`${label}: attached/contraction part range mismatch`);
          check(!!part.normalized&&!!part.meaning&&!!part.pos,`${label}: incomplete part analysis`);
          checkGrammar(part,`${label} part`);
          partEnd=part.end;
        }
        check(partEnd===token.end,`${label}: parts must cover the full original token`);
      }
      if (token.derivation) check(token.pos==='形容詞'&&!token.grammar,`${label}: participial adjective must not masquerade as finite tense`);
      if (example.level==='A1'&&token.grammar) check(token.grammar.moodId==='indicativo'&&token.grammar.tenseId==='presente'||token.grammar.nonfinite==='infinitivo',`${label}: grammar exceeds conservative A1 scope`);
      previousEnd=token.end;
    }
    check(!/\S/u.test(text.slice(previousEnd)),`${id}: unannotated sentence ending`);
    for (const span of structures||[]) {
      checkRange(span,text,`${id} structure`);
      check(tokens.some(t=>t.start===span.start)&&tokens.some(t=>t.end===span.end),`${id}: structure must align with token boundaries`);
      check(!!span.label&&!!span.explanation,`${id}: missing structure explanation`);
    }
    check(!!example.note,`${id}: missing sentence explanation`);
    check(example.level===usagesById.get(example.usageId)?.level,`${id}: mismatched level`);
  }
  return errors;
}

module.exports = { validateContent };
if (require.main===module) {
  const filename=path.resolve(__dirname,'..','data','spanish-verb-library.json');
  const data=JSON.parse(fs.readFileSync(filename,'utf8'));
  const errors=validateContent(data);
  if (errors.length) { console.error(errors.join('\n')); process.exitCode=1; }
  else console.log(`Validated ${data.USAGES.length} usage cards, ${data.EXAMPLES.length} annotated examples and ${data.VERBS.length} unique lemmas.`);
}
