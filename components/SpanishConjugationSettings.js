import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import useSpanishConjugationPreferences from "../lib/useSpanishConjugationPreferences";
import { SPANISH_CONJUGATION_GROUPS, SPANISH_CONJUGATION_DEFAULT_IDS, normalizeSpanishConjugationSelection } from "../lib/spanishConjugationPreferences";
import styles from "./SpanishConjugationSettings.module.css";

function SettingsPanel({ user, db, onClose, returnFocusRef }) {
  const preference = useSpanishConjugationPreferences({ user, db });
  const [draft, setDraft] = useState(preference.selectedIds);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const headingId = useId();
  const validationId = useId();
  const ownerRef = useRef(preference.ownerKey);

  useEffect(() => {
    if (ownerRef.current !== preference.ownerKey) {
      ownerRef.current = preference.ownerKey;
      setDirty(false); setError(""); setDraft(preference.selectedIds);
    } else if (!dirty) setDraft(preference.selectedIds);
  }, [preference.ownerKey, preference.selectedIds, dirty]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      dialog.close?.();
      document.body.style.overflow = overflow;
      const focusTarget = returnFocusRef?.current || previousFocus;
      if (focusTarget?.isConnected) focusTarget.focus?.({ preventScroll: true });
    };
  }, [returnFocusRef]);

  const close = () => { if (!preference.saving) onClose(); };
  const toggle = id => {
    setDirty(true); setError("");
    setDraft(previous => normalizeSpanishConjugationSelection(previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id], { allowEmpty: true }));
  };
  const save = async event => {
    event.preventDefault();
    if (!draft.length || !preference.ready || preference.saving) return;
    setError("");
    try { await preference.save(draft); onClose(); }
    catch (failure) { setError(failure.message || "儲存失敗，請再試一次。"); }
  };

  return <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={headingId} onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
    }} onKeyDown={event => {
      if (event.key !== "Tab") return;
      const controls = [...dialogRef.current.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]')];
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
    <form className={styles.form} onSubmit={save}>
      <header className={styles.header}>
        <div><span className={styles.eyebrow}>西語字典</span><h2 id={headingId}>動詞變位顯示</h2></div>
        <button ref={closeRef} type="button" className={styles.close} aria-label="關閉動詞變位設定" onClick={close} disabled={preference.saving}><X size={22} /></button>
      </header>
      <div className={styles.options} aria-busy={!preference.ready}>
        {!preference.ready && <p className={styles.status} role="status">載入設定中…</p>}
        {preference.syncError && <p className={styles.error} role="status">{preference.syncError} <button type="button" onClick={preference.reload}>重試</button></p>}
        {SPANISH_CONJUGATION_GROUPS.map(group => <fieldset key={group.id} disabled={preference.saving} className={styles.group}>
          <legend>{group.label}<span lang="es">{group.spanish}</span></legend>
          {group.items.map(item => <label key={item.id} className={styles.option}>
            <input type="checkbox" checked={draft.includes(item.id)} onChange={() => toggle(item.id)} value={item.id} />
            <span><strong>{item.label}</strong><span lang="es">{item.spanish}</span></span>
          </label>)}
        </fieldset>)}
      </div>
      <footer className={styles.footer}>
        <div className={styles.summary}><span role="status">已選取 {draft.length} 項</span><button type="button" className={styles.reset} disabled={preference.saving} onClick={() => { setDraft([...SPANISH_CONJUGATION_DEFAULT_IDS]); setDirty(true); setError(""); }}>恢復預設</button></div>
        {!draft.length && <p id={validationId} className={styles.error} role="alert">請至少選擇一種變位項目</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.actions}><button type="button" onClick={close} disabled={preference.saving}>取消</button><button type="submit" className={styles.save} disabled={!draft.length || !preference.ready || preference.saving} aria-describedby={!draft.length ? validationId : undefined}>{preference.saving ? "儲存中…" : "儲存"}</button></div>
      </footer>
    </form>
  </dialog>;
}

export default function SpanishConjugationSettings({ open, ...props }) {
  return open ? <SettingsPanel {...props} /> : null;
}
