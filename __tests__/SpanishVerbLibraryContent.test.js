const data = require('../data/spanish-verb-library.json');
const { validateContent } = require('../scripts/validate-spanish-verb-library-content.cjs');
const example = text => data.EXAMPLES.find(e=>e.text===text);
const clone = () => JSON.parse(JSON.stringify(data));
const word = (sentence,surface,occurrence=0) => example(sentence).tokens.filter(t=>t.surface===surface)[occurrence];

test('stored content has 20 cards per level, 120 distinct examples and structurally valid annotations',()=>{
  expect(validateContent(data)).toEqual([]);
  expect(data.CONTENT_METADATA.counts).toEqual({usages:60,examples:120,uniqueCardVerbs:39,uniqueAnnotatedVerbs:62});
  expect(new Set(data.USAGES.filter(u=>u.verbId==='querer').map(u=>u.level))).toEqual(new Set(['A1','A2','B1']));
  expect(data.VERBS.filter(v=>v.lemma==='querer')).toHaveLength(1);
  expect(data.VERBS.filter(v=>['ir','irse'].includes(v.lemma)).map(v=>v.lemma)).toEqual(['ir','irse']);
  const annotatedVerbs=data.EXAMPLES.flatMap(e=>e.tokens.filter(t=>t.pos==='動詞'));
  expect(annotatedVerbs).toHaveLength(184);
  expect(annotatedVerbs.filter(t=>!t.grammar.nonfinite)).toHaveLength(155);
  expect(annotatedVerbs.filter(t=>t.grammar.nonfinite)).toHaveLength(29);
  expect(data.EXAMPLES.flatMap(e=>e.tokens).filter(t=>t.surface==='juntos').map(t=>t.pos)).toEqual(['形容詞','形容詞']);
});

// These expected grammatical readings are manually specified, not derived from
// the content builder or conjugation engine. They catch context-sensitive errors.
test('both verbs in the required wish sentence have their own correct analysis',()=>{
  const sentence='Quiero que vengas mañana.';
  expect(word(sentence,'Quiero')).toMatchObject({lemma:'querer',grammar:{moodId:'indicativo',tenseId:'presente',personId:'yo',number:'singular'}});
  expect(word(sentence,'vengas')).toMatchObject({lemma:'venir',grammar:{moodId:'subjuntivo',tenseId:'presente',personId:'tu',number:'singular'}});
  expect(example(sentence).structures[0]).toMatchObject({start:0,end:17,label:'querer que＋虛擬式'});
});

test('auxiliary and participle are distinct from the compound tense spanning both',()=>{
  const sentence='Hoy he comido arroz.';
  expect(word(sentence,'he')).toMatchObject({lemma:'haber',grammar:{moodId:'indicativo',tenseId:'presente',personId:'yo'}});
  expect(word(sentence,'comido')).toMatchObject({lemma:'comer',grammar:{moodId:'impersonal',nonfinite:'participio'}});
  expect(word(sentence,'comido').grammar).not.toHaveProperty('personId');
  const span=example(sentence).structures[0];
  expect(sentence.slice(span.start,span.end)).toBe('he comido');
  expect(span.grammar).toEqual({moodId:'indicativo',tenseId:'perfecto',personId:'yo',number:'singular'});
});

test('future and progressive periphrases preserve the individual nonfinite forms',()=>{
  expect(word('Voy a estudiar esta noche.','Voy').grammar).toMatchObject({moodId:'indicativo',tenseId:'presente'});
  expect(word('Voy a estudiar esta noche.','estudiar').grammar).toEqual({moodId:'impersonal',tenseId:'infinitivo',nonfinite:'infinitivo'});
  expect(word('Estoy estudiando en la biblioteca.','estudiando').grammar).toEqual({moodId:'impersonal',tenseId:'gerundio',nonfinite:'gerundio'});
  expect(word('Los niños están comiendo en la cocina.','están').grammar.personId).toBe('ellosEllasUstedes');
});

test('reflexive, impersonal and adjective uses are distinguished',()=>{
  expect(word('Me levanto a las siete.','levanto')).toMatchObject({lemma:'levantarse',grammar:{personId:'yo'}});
  expect(word('Me voy ahora.','voy').lemma).toBe('irse');
  expect(word('Hay tres libros en la bolsa.','Hay').grammar).toMatchObject({personId:'elEllaUsted',number:'singular',impersonal:true});
  expect(word('La puerta está cerrada.','cerrada')).toMatchObject({pos:'形容詞',lemma:'cerrar',derivation:{form:'participio',use:'adjetivo'}});
  expect(word('La puerta está cerrada.','cerrada')).not.toHaveProperty('grammar');
});

test('enclitic and contraction offsets retain the original spelling and normalized components',()=>{
  const d=word('Dímelo ahora.','Dímelo');
  expect(d.parts.map(p=>p.surface)).toEqual(['Dí','me','lo']);
  expect(d.parts.map(p=>p.normalized)).toEqual(['di','me','lo']);
  expect(d.parts[0]).toMatchObject({start:0,end:2,lemma:'decir',grammar:{moodId:'imperativo',tenseId:'afirmativo',personId:'tu'}});
  const al=word('Voy al mercado.','al');
  expect(al.parts.map(p=>p.normalized)).toEqual(['a','el']);
  expect(al.parts.map(p=>p.surface).join('')).toBe('al');
  expect(word('Ana viene del parque.','del').parts.map(p=>p.normalized)).toEqual(['de','el']);
  expect(word('Vendré mañana para ayudarte.','ayudarte').parts[0].grammar.nonfinite).toBe('infinitivo');
});

test('homographs and repeated words receive contextual lemmas and distinct positions',()=>{
  expect(word('Fui delegado de clase el año pasado.','Fui').lemma).toBe('ser');
  expect(word('Hacía buen tiempo, por eso fuimos a la playa.','fuimos').lemma).toBe('ir');
  expect(word('Di un libro a Ana.','Di')).toMatchObject({lemma:'dar',grammar:{moodId:'indicativo',tenseId:'preterito',personId:'yo'}});
  expect(word('Di la verdad.','Di')).toMatchObject({lemma:'decir',grammar:{moodId:'imperativo',tenseId:'afirmativo',personId:'tu'}});
  const repeated=example('Cuando era niño, era muy tímido.').tokens.filter(t=>t.surface==='era');
  expect(repeated.map(t=>t.start)).toEqual([7,17]);
  const repeatedA=example('Vuelvo a casa a las seis.').tokens.filter(t=>t.surface==='a');
  expect(repeatedA.map(t=>[t.start,t.meaning])).toEqual([[7,'到；引出目的地'],[14,'在；引出時間']]);
});

test('validator rejects realistic content regressions instead of merely counting rows',()=>{
  const missingGrammar=clone(); delete missingGrammar.EXAMPLES[0].tokens[0].grammar;
  expect(validateContent(missingGrammar).some(e=>e.includes('verb missing lemma/grammar'))).toBe(true);
  const badOffset=clone(); badOffset.EXAMPLES[0].tokens[0].end=2;
  expect(validateContent(badOffset).some(e=>e.includes('surface/offset mismatch'))).toBe(true);
  const reordered=clone(); reordered.EXAMPLES[0].tokens.reverse();
  expect(validateContent(reordered).some(e=>e.includes('token order/overlap'))).toBe(true);
  const badLevel=clone(); badLevel.EXAMPLES[0].level='B1';
  expect(validateContent(badLevel).some(e=>e.includes('card/example level mismatch'))).toBe(true);
  const duplicate=clone(); duplicate.EXAMPLES[1].text=duplicate.EXAMPLES[0].text;
  expect(validateContent(duplicate)).toContain('Example sentences must be distinct');
  const badInfinitive=clone(); badInfinitive.EXAMPLES.find(e=>e.text==='Voy a estudiar esta noche.').tokens[2].grammar.personId='yo';
  expect(validateContent(badInfinitive).some(e=>e.includes('nonfinite cannot have a person/number'))).toBe(true);
});
