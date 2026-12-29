import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, BookOpen, Calculator, ChartNoAxesCombined, Database, FileText, Languages, Lightbulb, ListChecks, PenLine, Search, X } from "lucide-react";
import { filterGuestSkills } from "../lib/guestSkills";
import styles from "./GuestSkillsSheet.module.css";

const ICONS = {
  summary: FileText, write: PenLine, translate: Languages, plan: ListChecks, ideas: Lightbulb, explain: BookOpen,
  academic: BookOpen, account: Search, competitive: ListChecks, decision: ListChecks,
  evidence: FileText, expansion: ArrowUpRight, market: Search, opportunity: Lightbulb,
  finance: Calculator, data: Database, sales: ChartNoAxesCombined,
};
export function GuestSkillIcon({ name, size = 20 }) {
  const Icon = ICONS[name] || FileText;
  return <Icon size={size} strokeWidth={1.7} aria-hidden="true" />;
}

export default function GuestSkillsSheet({ open, onClose, onSelect, embedded = false, onRestoreFocus }) {
  const dialogRef = useRef(null);
  const [search, setSearch] = useState("");
  const id = useId();
  const titleId = `guest-skills-title-${id}`;
  const descriptionId = `guest-skills-description-${id}`;

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    const viewport = window.visualViewport;
    const updateHeight = () => {
      if (!embedded) dialog.style.setProperty("--skills-viewport-height", `${viewport?.height || window.innerHeight}px`);
    };
    setSearch("");
    updateHeight();
    viewport?.addEventListener("resize", updateHeight);
    window.addEventListener("resize", updateHeight);
    if (embedded) dialog.querySelector("button")?.focus({ preventScroll: true });
    else dialog.showModal();
    return () => {
      viewport?.removeEventListener("resize", updateHeight);
      window.removeEventListener("resize", updateHeight);
      const restoreFocus = !embedded || dialog.contains(document.activeElement) || document.activeElement === document.body;
      if (!embedded) dialog.close();
      if (restoreFocus && trigger?.isConnected) {
        if (onRestoreFocus) onRestoreFocus(trigger);
        else trigger.focus({ preventScroll: true });
      }
    };
  }, [open, embedded, onRestoreFocus]);

  if (!open || typeof document === "undefined") return null;
  const skills = filterGuestSkills(search);

  const Surface = embedded ? "div" : "dialog";
  const sheet = <Surface ref={dialogRef} className={`${styles.sheet}${embedded ? ` ${styles.embedded}` : ""}`}
      role={embedded ? "dialog" : undefined} aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={embedded ? undefined : onClose}
      onKeyDown={event => { if (embedded && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onClose(); } }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={styles.panel}>
        <div className={styles.handle} aria-hidden="true" />
        <header className={styles.header}>
          <div><span className={styles.eyebrow}>EVON WORKSPACE</span><h2 id={titleId}>Skills <span>任務範本</span></h2></div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="關閉 Skills" autoFocus><X size={20} /></button>
        </header>
        <p id={descriptionId} className={styles.description}>選一個範本填入輸入框並補上資料。AI 回覆功能會在之後接入。</p>
        <label className={styles.search}><Search size={18} aria-hidden="true" /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="搜尋任務範本" aria-label="搜尋 Skills" /></label>
        <div className={styles.list}>
          {skills.map(skill => <button type="button" key={skill.id} className={styles.card} onClick={() => onSelect(skill.id)}>
            <span className={styles.icon}><GuestSkillIcon name={skill.icon} /></span>
            <span className={styles.copy}><span className={styles.meta}>{skill.category}{skill.professional && <em>專業</em>}</span><strong>{skill.title}</strong><span>{skill.description}</span></span>
            <ArrowUpRight size={16} className={styles.arrow} aria-hidden="true" />
          </button>)}
          {skills.length === 0 && <p className={styles.empty} role="status">沒有符合的範本，試試「寫作」、「財務」、「資料」或「銷售」。</p>}
        </div>
        <p className={styles.note}>目前只提供可編輯的指令範本，不會呼叫 AI、執行工具或讀取外部資料。</p>
      </section>
    </Surface>;
  return embedded ? sheet : createPortal(sheet, document.body);
}
