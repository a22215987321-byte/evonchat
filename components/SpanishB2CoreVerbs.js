import { useEffect, useId, useRef, useState } from "react";
import { Download } from "lucide-react";
import { B2_CATEGORIES, B2_CATALOG_META, getB2Category } from "../lib/spanishB2Catalog";
import SpanishStudyBackButton from "./SpanishStudyBackButton";
import styles from "./SpanishB2CoreVerbs.module.css";

export default function SpanishB2CoreVerbs({ onBack, backHref, initialCategory = 2, onCategoryChange }) {
  const [categoryId, setCategoryId] = useState(() => getB2Category(initialCategory).id);
  const scrollRef = useRef(null);
  const categoryNavRef = useRef(null);
  const contentId = useId();
  const category = getB2Category(categoryId);
  useEffect(() => { setCategoryId(getB2Category(initialCategory).id); }, [initialCategory]);
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = 0; }, [categoryId]);
  useEffect(() => {
    const nav = categoryNavRef.current;
    const selected = nav?.querySelector('[aria-pressed="true"]');
    if (!selected) return;
    const navRect = nav.getBoundingClientRect();
    const selectedRect = selected.getBoundingClientRect();
    if (selectedRect.left < navRect.left || selectedRect.right > navRect.right) {
      nav.scrollLeft += selectedRect.left - navRect.left - (nav.clientWidth - selectedRect.width) / 2;
    }
  }, [categoryId]);
  function selectCategory(id) {
    setCategoryId(id);
    onCategoryChange?.(id);
  }
  return <section className={styles.root} data-spanish-b2 data-embedded-study={onBack && !backHref ? true : undefined} aria-label={B2_CATALOG_META.title}>
    <header className={styles.header} data-study-toolbar>
      <SpanishStudyBackButton onBack={onBack} backHref={backHref} className={styles.iconButton} />
      <div ref={categoryNavRef} className={styles.categories} role="group" aria-label="B2 分類" data-disable-drawer-swipe="true">
        {B2_CATEGORIES.map(item => <button key={item.id} type="button" title={item.title} aria-pressed={categoryId === item.id} aria-controls={contentId} onClick={() => selectCategory(item.id)}>第{item.id}類</button>)}
      </div>
      <a className={styles.iconButton} href="/spanish/b2-core-verbs.md" download aria-label="下載 Markdown" title="下載 Markdown"><Download size={21} aria-hidden="true" /></a>
    </header>
    <div ref={scrollRef} id={contentId} className={styles.scroll} data-b2-category={category.id}>
      <h2>{category.id}. {category.title}</h2>
      <table className={styles.table}>
        <caption className={styles.srOnly}>B2 第{category.id}類核心動詞、中文釋義、語法及雙語例句</caption>
        <thead><tr><th scope="col">編號</th><th scope="col">原形動詞與固定搭配</th><th scope="col">繁體中文解釋</th><th scope="col">語法與語氣觸發提示</th><th scope="col">B2 高階例句與中譯</th></tr></thead>
        <tbody>{category.entries.map(entry => <tr key={entry.id} data-b2-entry={entry.id}>
          <td className={styles.number}>{entry.id}</td><th scope="row" lang="es">{entry.expression}</th>
          <td data-label="意思與用法差別">{entry.meaning}</td><td data-label="語法提示">{entry.grammar}</td>
          <td data-label="例句"><p lang="es">{entry.example}</p><p className={styles.translation}>{entry.translation}</p></td>
        </tr>)}</tbody>
      </table>
      <footer className={styles.footer}><p lang="es">{category.titleEs}</p>B2 學習建議，並非 PCIC／DELE 官方固定或必考動詞名單。<a href="/spanish/verb-library-source#b2" target="_blank" rel="noreferrer">來源與編排</a></footer>
    </div>
  </section>;
}
