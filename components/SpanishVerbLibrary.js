import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { VERBS, USAGES, EXAMPLES } from "../lib/spanishVerbLibraryData";
import useSpanishVerbLibraryPreferences from "../lib/useSpanishVerbLibraryPreferences";
import useSpanishConjugationPreferences from "../lib/useSpanishConjugationPreferences";
import useSpanishVerbMaster from "../lib/useSpanishVerbMaster";
import { getSpanishConjugation, normalizeSpanishQuery } from "../lib/spanishConjugationClient";
import { FULL_CONJUGATION_GROUPS, FULL_CONJUGATION_ITEMS, CONJUGATION_PERSON_LABELS } from "../lib/spanishFullConjugationOptions";
import SpanishConjugationSettings from "./SpanishConjugationSettings";
import SpanishStudyBackButton from "./SpanishStudyBackButton";
import { SpanishConjugationStatus } from "./SpanishDictionaryConjugation";
import styles from "./SpanishVerbLibrary.module.css";

const LEVELS = ["A1", "A2", "B1"];
const verbs = new Map(VERBS.map(verb => [verb.id, verb]));
const examples = new Map(EXAMPLES.map(example => [example.id, example]));
const POS = { verb: "動詞", noun: "名詞", adjective: "形容詞", adverb: "副詞", pronoun: "代名詞", determiner: "限定詞", article: "冠詞", preposition: "介系詞", conjunction: "連詞", numeral: "數詞", interjection: "感嘆詞", punctuation: "標點符號", contraction: "縮合形式", auxiliary: "助動詞" };
const PEOPLE = { yo: "第一人稱單數", tu: "第二人稱單數", elEllaUsted: "第三人稱單數", nosotros: "第一人稱複數", vosotros: "第二人稱複數", ellosEllasUstedes: "第三人稱複數", usted: "敬稱單數", ustedes: "敬稱複數" };
const NONFINITE = { infinitivo: "不定式", gerundio: "副動詞", participio: "分詞" };

function grammarLabel(grammar) {
  if (!grammar) return "";
  if (grammar.moodId === "impersonal" || grammar.nonfinite) return NONFINITE[grammar.nonfinite || grammar.tenseId] || grammar.nonfinite || grammar.tenseId;
  const item = FULL_CONJUGATION_ITEMS.find(item => item.id === `${grammar.moodId}.${grammar.tenseId}`);
  return [item ? `${item.moodLabel}・${item.label}` : grammar.label, PEOPLE[grammar.personId], grammar.impersonal ? "非人稱用法（無主詞）" : ""].filter(Boolean).join("・");
}

function HighlightedSentence({ example, lemma }) {
  const target = example.tokens.filter(token => token.lemma === lemma || (lemma.endsWith("se") && token.lemma === lemma.slice(0, -2)));
  const pieces = [];
  let end = 0;
  for (const token of target) {
    if (token.start < end) continue;
    pieces.push(example.text.slice(end, token.start));
    pieces.push(<mark key={token.start}>{example.text.slice(token.start, token.end)}</mark>);
    end = token.end;
  }
  pieces.push(example.text.slice(end));
  return pieces;
}

function ExampleCard({ example, lemma }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return <section className={styles.example} data-example-id={example.id}>
    <button className={styles.exampleButton} type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>
      <span className={styles.sentence} lang="es"><HighlightedSentence example={example} lemma={lemma} /></span>
      <span className={styles.translation}>{example.translation}</span>
      <ChevronDown size={17} className={expanded ? styles.chevronOpen : styles.chevron} aria-hidden="true" />
    </button>
    {expanded && <div id={id} className={styles.explanation}>
      <dl>{example.tokens.map(token => <div key={`${token.start}-${token.end}`} className={styles.token} data-token-start={token.start} data-token-end={token.end}>
        <dt lang="es">{token.surface}</dt>
        <dd><span>{token.meaning}</span><small>{POS[token.pos] || token.pos}</small>
          {token.lemma && <span className={styles.grammar}>原形 <b lang="es">{token.lemma}</b>{grammarLabel(token.grammar) && <> · {grammarLabel(token.grammar)}</>}{token.derivation?.use === "adjetivo" && " · 分詞作形容詞"}</span>}
          {token.parts?.length > 0 && <span className={styles.grammar}>{token.parts.map((part, index) => <span key={index}>{index > 0 ? " ＋ " : ""}<b lang="es">{part.normalized || part.surface || part.text}</b>{part.pos ? ` · ${POS[part.pos] || part.pos}` : ""}{part.meaning ? `（${part.meaning}）` : ""}{part.lemma ? ` · ${part.lemma}` : ""}{part.grammar ? ` · ${grammarLabel(part.grammar)}` : ""}</span>)}</span>}
        </dd>
      </div>)}</dl>
      {example.structures?.length > 0 && <div className={styles.structures}>{example.structures.map((structure, index) => <p key={index}>
        <strong lang="es">{example.text.slice(structure.start, structure.end)}</strong>
        <span>{structure.label}</span>{structure.grammar && <span>{grammarLabel(structure.grammar)}</span>}<span>{structure.explanation}</span>
      </p>)}</div>}
      {example.note && <p className={styles.note}>{example.note}</p>}
    </div>}
  </section>;
}

function ConjugationPanel({ lemma, user, db, mode, onModeChange }) {
  const [table, setTable] = useState({ key: lemma, status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [settings, setSettings] = useState(false);
  const preference = useSpanishConjugationPreferences({ user, db });
  useEffect(() => {
    const abort = new AbortController();
    setTable({ key: lemma, status: "loading" });
    getSpanishConjugation(lemma, { signal: abort.signal, refresh: attempt > 0 }).then(data => {
      if (!abort.signal.aborted) setTable({ key: lemma, status: data ? "ready" : "missing", data });
    }).catch(() => { if (!abort.signal.aborted) setTable({ key: lemma, status: "error" }); });
    return () => abort.abort();
  }, [lemma, attempt]);
  const current = table.key === lemma ? table : { status: "loading" };
  return <>
    <section className={styles.inlineConjugation} aria-label={`${lemma} 動詞變位`}>
      <div className={styles.tableControls}>
        <div className={styles.segment} aria-label="變位檢視"><button type="button" aria-pressed={mode === "full"} onClick={() => onModeChange("full")}>完整變位</button><button type="button" aria-pressed={mode === "mine"} onClick={() => onModeChange("mine")}>我的時態</button></div>
        <button type="button" className={styles.textButton} onClick={() => setSettings(true)}>自訂時態</button>
      </div>
      <div className={styles.tableBody} data-library-conjugation={lemma}>
        <p className={styles.subtle}>西班牙用法（含 tú、vosotros）</p>
        <SpanishConjugationStatus status={current.status} onRetry={() => setAttempt(value => value + 1)} />
        {current.status === "ready" && FULL_CONJUGATION_GROUPS.map(group => {
          const selected = group.items.filter(item => mode === "full" || preference.selectedIds.includes(item.id));
          if (!selected.length) return null;
          return <section key={group.id} className={styles.mood}><h3>{group.label} <span lang="es">{group.spanish}</span></h3>
            {selected.map(item => {
              const data = current.data.items[item.id];
              return <details className={styles.tense} key={`${mode}-${item.id}`} open={!item.rare} data-full-conjugation-item={item.id}>
                <summary><span>{item.label}<small lang="es">{item.spanish}</small></span>{item.rare && <em>罕用／書面語</em>}</summary>
                {!data?.rows?.length ? <p className={styles.note}>此項目暫無資料</p> : <table><thead><tr><th>{item.nonfinite ? "形式" : "人稱"}</th><th>變位</th></tr></thead><tbody>{data.rows.map(row => <tr key={row.personId}>
                  <th scope="row" lang={item.nonfinite ? "zh-Hant" : "es"}>{item.nonfinite ? item.label : CONJUGATION_PERSON_LABELS[row.personId] || row.personId}</th>
                  <td>{row.forms?.length ? row.forms.map(form => <span lang="es" key={form}>{form}</span>) : <span className={styles.subtle}>{row.status === "defective" ? "缺變動詞：此用法無此形式" : "此項目暫無資料"}</span>}</td>
                </tr>)}</tbody></table>}
                {data?.notApplicablePersons?.includes("yo") && <p className={styles.formNote}>命令式不適用 yo。</p>}
                {data?.note && <p className={styles.formNote}>{data.note}</p>}
              </details>;
            })}
          </section>;
        })}
        <p className={styles.subtle}><a href="/licenses/spanish-conjugation-MIT.txt" target="_blank" rel="noreferrer">conjugate-esp 2.3.6 · MIT</a></p>
      </div>
    </section>
    <SpanishConjugationSettings open={settings} user={user} db={db} onClose={() => setSettings(false)} />
  </>;
}

function UsageCard({ usage, onOpen, compact = false }) {
  const verb = verbs.get(usage.verbId);
  return <article className={styles.card} data-usage-id={usage.id} data-usage-level={usage.level} data-verb-lemma={verb.lemma}>
    <div className={styles.cardTitle}>{!compact && <h2 lang="es">{verb.lemma}</h2>}<span>{usage.level}</span></div>
    {!compact && <p className={styles.meaning}>{verb.meaning}</p>}
    <h3>{usage.title}</h3>{usage.meaning && usage.meaning !== usage.title && <p className={styles.usageMeaning}>{usage.meaning}</p>}
    {onOpen && <button type="button" className={styles.tableButton} onClick={() => onOpen(verb.lemma)}>查看完整變位</button>}
    <div className={styles.examples}>{usage.exampleIds.map(id => <ExampleCard key={id} example={examples.get(id)} lemma={verb.lemma} />)}</div>
  </article>;
}

function VerbTeachingContent({ entry, sectionRef }) {
  const [b2, setB2] = useState({ key: entry.lemma, status: "loading", entries: [] });
  const [attempt, setAttempt] = useState(0);
  const b2Key = (entry.b2Ids || []).join(',');
  useEffect(() => {
    let active = true;
    const ids = new Set(entry.b2Ids || []);
    if (!ids.size) { setB2({ key: entry.lemma, status: "ready", entries: [] }); return; }
    setB2({ key: entry.lemma, status: "loading", entries: [] });
    import('../lib/spanishB2Catalog').then(module => {
      if (active) setB2({ key: entry.lemma, status: "ready", entries: module.B2_ALL_ENTRIES.filter(item => ids.has(item.id)) });
    }).catch(() => { if (active) setB2({ key: entry.lemma, status: "error", entries: [] }); });
    return () => { active = false; };
  }, [entry.lemma, b2Key, attempt]);
  const usageIds = new Set(entry.usageIds || []);
  const usages = USAGES.filter(usage => usageIds.has(usage.id));
  const currentB2 = b2.key === entry.lemma ? b2 : { status: "loading", entries: [] };
  const hasTeaching = usages.length || (entry.b2Ids || []).length;
  return <section ref={sectionRef} className={styles.teaching} data-teaching-content={entry.lemma}>
    <h3>用法與例句</h3>
    {!hasTeaching && <><p className={styles.subtle}>此動詞暫無分級用法卡。</p><p className={styles.subtle}>此動詞的例句尚未編寫。</p></>}
    <div className={styles.cards}>{usages.map(usage => <UsageCard key={usage.id} usage={usage} compact />)}</div>
    {!!(entry.b2Ids || []).length && currentB2.status === "loading" && <p className={styles.subtle} role="status">正在載入 B2 用法…</p>}
    {!!(entry.b2Ids || []).length && currentB2.status === "error" && <p className={styles.error} role="alert">B2 用法載入失敗。<button type="button" onClick={() => setAttempt(value => value + 1)}>重試</button></p>}
    <div className={styles.cards}>{currentB2.entries.map(item => <article key={item.id} className={styles.card} data-b2-usage-id={item.id}>
      <div className={styles.cardTitle}><h3 lang="es">{item.expression}</h3><span>B2</span></div>
      <p className={styles.usageMeaning}>{item.meaning}</p><p className={styles.note}>{item.grammar}</p>
      <div className={styles.b2Example}><p lang="es">{item.example}</p><p className={styles.translation}>{item.translation}</p></div>
    </article>)}</div>
  </section>;
}

function EntryAnalyses({ entry }) {
  if (!entry.analyses?.length) return null;
  return <details className={styles.analyses}><summary>相符的語法分析（{entry.analyses.length}）</summary>
    <ul>{entry.analyses.map((analysis, index) => <li key={`${analysis.itemId}-${analysis.personId}-${index}`}>
      <span>{grammarLabel(analysis)}</span><small lang="es">{(analysis.forms || []).join(' / ')}{analysis.region ? ` · ${analysis.region}` : ''}</small>
    </li>)}</ul>
  </details>;
}

function MasterEntryDetail({ entry, query, user, db, mode, onModeChange, onRelated }) {
  const teachingRef = useRef(null);
  const hasTeaching = entry.usageIds?.length || entry.b2Ids?.length;
  return <div className={styles.detail} data-master-detail={entry.lemma}>
    <section className={styles.entryHeading}>
      {query && query !== entry.lemma && entry.matchType === 'form' && <p className={styles.matchReason} lang="es">{query} → {entry.lemma}</p>}
      <div className={styles.cardTitle}><h2 lang="es">{entry.lemma}</h2><span>{entry.levels?.length ? entry.levels.join(' · ') : '未分級'}</span></div>
      <p className={styles.meaning}>{entry.meaning || '此動詞暫無中文釋義。'}</p>
      <EntryAnalyses entry={entry} />
      <div className={styles.entryActions}>
        {hasTeaching ? <button type="button" className={styles.textButton} onClick={() => teachingRef.current?.scrollIntoView({ block: 'start' })}>用法與例句 <ChevronDown size={15} aria-hidden="true" /></button> : null}
        {entry.relatedLemmas?.map(lemma => <button type="button" className={styles.textButton} key={lemma} onClick={() => onRelated(lemma)}>相關詞條 <span lang="es">{lemma}</span></button>)}
      </div>
    </section>
    <ConjugationPanel key={entry.lemma} lemma={entry.lemma} user={user} db={db} mode={mode} onModeChange={onModeChange} />
    <VerbTeachingContent key={entry.lemma} entry={entry} sectionRef={teachingRef} />
  </div>;
}

function MasterEntryList({ result, onChoose }) {
  return <>
    {result.status === 'loading' && <p className={styles.subtle} role="status">正在查詢動詞…</p>}
    {result.status === 'error' && <p className={styles.error} role="alert">動詞庫載入失敗，請檢查網絡後重試。<button type="button" onClick={result.retry}>重試</button></p>}
    {result.status === 'ready' && !result.entries.length && <p className={styles.empty}>未找到符合的動詞或變位。</p>}
    {result.status === 'ready' && !!result.entries.length && <>
      {result.matchKind === 'suggestions' && <p className={styles.subtle}>選擇相符的動詞或變位</p>}
      {result.matchKind === 'form' && result.entries.length > 1 && <p className={styles.subtle}>這個形式對應多個動詞，請選擇詞條。</p>}
      <div className={styles.entryGrid}>{result.entries.map(entry => <button type="button" key={entry.id} className={styles.entryButton} data-master-entry={entry.lemma} onClick={() => onChoose(entry)}>
        <strong lang="es">{entry.lemma}</strong><small>{entry.levels?.length ? entry.levels.join(' · ') : '未分級'}</small>
        {entry.matchedForms?.length > 0 && entry.matchType !== 'infinitive' && <span lang="es" className={styles.matchedForm}>{entry.matchedForms.slice(0, 3).join(' / ')} → {entry.lemma}</span>}
        {entry.meaning && <span className={styles.entryMeaning}>{entry.meaning}</span>}
      </button>)}</div>
      {result.hasMore && <div className={styles.pagination}>
        <span className={styles.subtle}>{result.entries.length.toLocaleString('zh-Hant')} / {result.totalMatches.toLocaleString('zh-Hant')}</span>
        <button type="button" data-master-load-more className={styles.tableButton} disabled={result.moreStatus === 'loading'} onClick={result.loadMore}>{result.moreStatus === 'loading' ? '載入中…' : result.moreStatus === 'error' ? '載入失敗，重試' : '載入更多'}</button>
      </div>}
    </>}
  </>;
}

export default function SpanishVerbLibrary({ user, db, initialQuery = "", onBack, backHref }) {
  const preferences = useSpanishVerbLibraryPreferences({ user, db });
  const [query, setQuery] = useState(initialQuery);
  const [choice, setChoice] = useState(null);
  const [mode, setMode] = useState("full");
  const scrollRef = useRef(null);
  const browseScroll = useRef(0);
  const candidateScroll = useRef(0);
  const pendingScroll = useRef(null);
  const normalized = normalizeSpanishQuery(query);
  const result = useSpanishVerbMaster(normalized);
  const manualChoice = choice?.key === normalized ? choice.entry : null;
  const automaticChoice = normalized && result.status === 'ready' && result.canAutoSelect
    ? result.entries.find(entry => entry.lemma === normalized && entry.matchType === 'infinitive') || result.entries[0] : null;
  const selected = manualChoice || automaticChoice;
  const visibleCards = useMemo(() => USAGES.filter(usage => usage.level === preferences.level), [preferences.level]);
  const changeQuery = value => {
    const next = normalizeSpanishQuery(value);
    if (!normalized && next) browseScroll.current = manualChoice ? candidateScroll.current : scrollRef.current?.scrollTop || 0;
    if (normalized && !next) pendingScroll.current = browseScroll.current;
    else if (next !== normalized) pendingScroll.current = 0;
    setChoice(null); setQuery(value);
  };
  const choose = entry => { candidateScroll.current = scrollRef.current?.scrollTop || 0; pendingScroll.current = 0; setChoice({ key: normalized, entry }); };
  const returnToList = () => { pendingScroll.current = candidateScroll.current; setChoice(null); };
  const changeLevel = level => { setChoice(null); preferences.update({ level }); pendingScroll.current = 0; browseScroll.current = 0; };
  useEffect(() => {
    if (pendingScroll.current === null) return;
    // Paginated browse data may still be loading after clearing a search.
    if (!normalized && preferences.level === 'all' && result.status === 'loading') return;
    const top = pendingScroll.current;
    pendingScroll.current = null;
    scrollRef.current?.scrollTo({ top });
  }, [normalized, selected?.lemma, preferences.level, result.status]);
  return <div className={styles.root} data-spanish-library data-embedded-study={onBack && !backHref ? true : undefined} role="region" aria-label="西語動詞庫">
    <header className={styles.header} data-study-toolbar>
      <div className={styles.topRow}>
        <SpanishStudyBackButton onBack={onBack} backHref={backHref} className={styles.backButton} />
        <label className={styles.search}><Search size={18} aria-hidden="true" /><input value={query} onChange={event => changeQuery(event.target.value)} aria-label="搜尋西語動詞庫" placeholder="動詞、變位或中文" autoComplete="off" spellCheck="false" maxLength={100} />{query && <button type="button" aria-label="清除搜尋" onClick={() => changeQuery("")}><X size={18} /></button>}</label>
      </div>
      {normalized ? <div className={styles.scope} data-master-scope><span>搜尋範圍：全部已收錄動詞</span><span data-master-count>{result.totalVerbs != null ? `${result.totalVerbs.toLocaleString('zh-Hant')} 詞條` : '載入中…'}</span></div>
        : <div className={styles.levels} aria-label="學習級別">{["all", ...LEVELS].map(level => <button type="button" key={level} aria-pressed={preferences.level === level} onClick={() => changeLevel(level)}>{level === 'all' ? '全部' : level}</button>)}</div>}
    </header>
    <div className={styles.scroll} ref={scrollRef} data-library-scroll>
      {preferences.error && <p className={styles.error} role="alert">{preferences.error}<button type="button" onClick={() => preferences.update({ level: preferences.level })}>重試儲存</button></p>}
      {!normalized && preferences.level === 'all' && <p className={styles.catalogCount} data-master-count>{result.totalVerbs != null ? `${result.totalVerbs.toLocaleString('zh-Hant')} 個已收錄動詞` : '正在載入動詞庫…'}</p>}
      {selected ? <>
        {manualChoice && !automaticChoice && <button type="button" className={styles.returnList} data-master-return-list onClick={returnToList}>← {normalized ? '返回候選詞條' : '返回全部動詞'}</button>}
        <MasterEntryDetail entry={selected} query={normalized} user={user} db={db} mode={mode} onModeChange={setMode} onRelated={changeQuery} />
      </> : normalized || preferences.level === 'all' ? <MasterEntryList result={result} onChoose={choose} />
        : <div className={styles.cards}>{visibleCards.map(usage => <UsageCard key={usage.id} usage={usage} onOpen={changeQuery} />)}</div>}
      <footer className={styles.footer}>級別為參考 PCIC 編排的學習建議。<a href="/spanish/verb-library-source" target="_blank" rel="noreferrer">內容與資料來源</a></footer>
    </div>
  </div>;
}
