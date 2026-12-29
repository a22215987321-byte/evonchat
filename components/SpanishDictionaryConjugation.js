import { CONJUGATION_ITEMS } from "../lib/spanishConjugationOptions";
import styles from "./SpanishDictionaryConjugation.module.css";

const PEOPLE = {
  yo: "yo", tu: "tú", elEllaUsted: "él / ella / usted",
  nosotros: "nosotros / nosotras", vosotros: "vosotros / vosotras",
  ellosEllasUstedes: "ellos / ellas / ustedes", usted: "usted", ustedes: "ustedes", nonfinite: "非人稱形式",
};
const labelFor = analysis => {
  const item = CONJUGATION_ITEMS.find(item => item.id === analysis.itemId);
  return item ? `${item.moodLabel} · ${item.label}` : [analysis.moodSpanish, analysis.spanish].filter(Boolean).join(" · ");
};

export function SpanishVerbCandidates({ result }) {
  if (result.candidates.length < 2) return null;
  return <section className={styles.candidates} aria-label="動詞候選">
    <p>「{result.query}」可對應以下動詞</p>
    <div>{result.candidates.map(candidate => <button type="button" key={candidate.lemma}
      aria-pressed={result.lemma === candidate.lemma} onClick={() => result.choose(candidate.lemma)}>{candidate.lemma}</button>)}</div>
  </section>;
}

export function SpanishConjugationStatus({ status, onRetry }) {
  if (status === "loading") return <p className={styles.status} role="status">正在載入變位資料…</p>;
  if (status === "error") return <div className={styles.status} role="alert">變位資料載入失敗 <button type="button" onClick={onRetry}>重試</button></div>;
  if (status === "missing") return <p className={styles.status}>暫無變位資料</p>;
  return null;
}

export default function SpanishDictionaryConjugation({ result, selectedIds, onSettings }) {
  const { table, candidate } = result;
  const analyses = candidate?.matchType === "form" ? candidate.analyses || [] : [];
  return <section className={styles.section} aria-label={`${result.lemma} 動詞變位`} data-conjugation-lemma={result.lemma}>
    <header className={styles.heading}><h3>動詞變位</h3><button type="button" onClick={onSettings}>自訂時態</button></header>
    <p className={styles.region}>西班牙用法（含 vosotros）</p>
    {analyses.length > 0 && <details className={styles.analyses}>
      <summary>符合的變位分析（{analyses.length}）</summary>
      <ul>{analyses.map((analysis, index) => <li key={`${analysis.itemId}-${analysis.personId}-${index}`}>
        {labelFor(analysis)} · {PEOPLE[analysis.personId] || analysis.personId}
        {analysis.regionLabel ? ` · ${analysis.regionLabel}` : ""}
      </li>)}</ul>
    </details>}
    <SpanishConjugationStatus status={table.status} onRetry={result.retry} />
    {table.status === "ready" && CONJUGATION_ITEMS.filter(item => selectedIds.includes(item.id)).map(item => {
      const rows = table.data?.items?.[item.id]?.rows;
      return <article className={styles.tense} key={item.id} data-conjugation-item={item.id}>
        <h4><span>{item.moodLabel} · {item.label}</span><small lang="es">{item.moodSpanish} · {item.spanish}</small></h4>
        {!rows?.length ? <p className={styles.status}>此項目暫無資料</p> : <table>
          <thead><tr><th scope="col">人稱</th><th scope="col">變位</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.personId}>
            <th scope="row" lang="es">{PEOPLE[row.personId] || row.personId}</th>
            <td lang="es">{row.forms?.length ? row.forms.map(form => <span className={styles.form} key={form}>{form}</span>) : <span lang="zh-Hant" className={styles.unavailable}>此項目暫無資料</span>}</td>
          </tr>)}</tbody>
        </table>}
        {table.data?.items?.[item.id]?.note && <p className={styles.status}>{table.data.items[item.id].note}</p>}
      </article>;
    })}
    {table.status === "ready" && table.data?.source?.url && <div className={styles.sources}>
      <a className={styles.source} href={table.data.source.url} target="_blank" rel="noreferrer">變位資料：{table.data.source.name}</a>
      <a className={styles.source} href="/licenses/spanish-conjugation-MIT.txt" target="_blank" rel="noreferrer">MIT 授權</a>
    </div>}
  </section>;
}
