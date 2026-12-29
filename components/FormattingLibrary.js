import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { serverTimestamp } from "firebase/firestore";
import { Check, FileText, Plus, Search, Trash2, X } from "lucide-react";
import { projectFilesRepository } from "../lib/projectFilesRepository";
import { DEFAULT_PROJECT_ID, PROJECT_CAPACITY_BYTES } from "../lib/projectFilesShared";
import { DEFAULT_FORMATTING_NAME, FORMATTING_LIBRARY, formattingDocumentForSave, formattingEditorHtml, formattingCapacityError, formattingFilename, formattingFilenameFromContent, ownedProjectRows, storedTextSize, textToEditorHtml } from "../lib/formattingLibrary";
import { FORMATTING_TEMPLATES } from "../lib/formattingTemplates";
import styles from "./FormattingLibrary.module.css";

const RichTextEditor = dynamic(() => import("./RichTextEditor"), { ssr: false, loading: () => <div className={styles.empty}>載入中…</div> });
const EMPTY_HTML = textToEditorHtml("");
export const FORMATTING_LOAD_TIMEOUT_MS = 10000;

function IconButton({ label, children, ...props }) {
  return <button type="button" aria-label={label} title={label} className={styles.iconButton} {...props}>{children}</button>;
}

function Layer({ label, kind, active = true, onClose, children, returnFocus }) {
  const panel = useRef(null), close = useRef(onClose), outside = useRef(false);
  close.current = onClose;
  useEffect(() => {
    const previous = returnFocus?.current || document.activeElement;
    const target = panel.current?.querySelector("input:not(:disabled)");
    if (target) target.focus(); else if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
    return () => { window.requestAnimationFrame(() => {
      if (!panel.current?.isConnected && previous?.isConnected && !previous.closest("[inert]")) previous.focus({ preventScroll: true });
    }); };
  }, []);
  useEffect(() => {
    if (!active) return;
    const keydown = event => {
      if (event.isComposing) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close.current?.(); return; }
      if (event.key !== "Tab") return;
      const nodes = [...panel.current.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href],[contenteditable="true"],[tabindex="0"]')].filter(node => node.getClientRects().length && !node.hidden && !node.closest("[inert]"));
      const first = nodes[0], last = nodes.at(-1);
      if (!first) { event.preventDefault(); panel.current.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel.current)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [active]);
  return <div className={styles.backdrop} data-formatting-backdrop={kind}
    onPointerDown={event => { outside.current = event.target === event.currentTarget; }}
    onClick={event => { if (active && outside.current && event.target === event.currentTarget) close.current?.(); outside.current = false; }}>
    <section ref={panel} role="dialog" aria-label={label} aria-modal={active ? "true" : undefined} aria-hidden={!active || undefined} inert={!active ? "" : undefined} tabIndex={-1}
      className={`${styles.panel} ${kind === "editor" ? styles.editorPanel : ""}`}>{children}</section>
  </div>;
}

export default function FormattingLibrary({ user, projectId = DEFAULT_PROJECT_ID, repository = projectFilesRepository, onClose, initialText, initialName }) {
  const uid = user?.uid || "", scope = `${uid}\u0000${projectId}`;
  const scopeRef = useRef(scope); scopeRef.current = scope;
  const busyRef = useRef(false), mounted = useRef(true), opener = useRef(null), generation = useRef(0);
  const snapshotRef = useRef({ scope: null, rows: [] });
  const [rows, setRows] = useState([]), [loadedScope, setLoadedScope] = useState(null), [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [editor, setEditor] = useState(null), [saving, setSaving] = useState(false), [deleting, setDeleting] = useState(null);
  const [error, setError] = useState(""), [query, setQuery] = useState(""), [searchOpen, setSearchOpen] = useState(false), [retry, setRetry] = useState(0);
  const ownedRows = ownedProjectRows(rows, uid, projectId);
  const files = ownedRows.filter(row => row.library === FORMATTING_LIBRARY && row.kind !== "folder")
    .sort((a, b) => (b.updatedAt?.seconds || b.createdAt?.seconds || 0) - (a.updatedAt?.seconds || a.createdAt?.seconds || 0));
  const ready = Boolean(uid) && status === "ready" && loadedScope === scope;
  const readable = Boolean(uid) && loadedScope === scope;
  const visible = files.filter(file => String(file.name || "").toLowerCase().includes(query.trim().toLowerCase()));
  // The shared originals ship with the app. Only an owner's saved copy can
  // replace a template in their own list; public originals are never mutated.
  const templates = FORMATTING_TEMPLATES.filter(template => !files.some(file => file.sourceTemplateId === template.id));
  const visibleTemplates = templates.filter(template => template.name.toLowerCase().includes(query.trim().toLowerCase()));
  const used = ownedRows.filter(row => row.kind !== "folder").reduce((total, row) => total + storedTextSize(row), 0);
  const dirty = Boolean(editor && (editor.html !== editor.originalHtml || editor.name !== editor.originalName));

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);
  useEffect(() => {
    let live = true;
    let timer, unsubscribe, connectionState = "loading";
    const current = () => live && scopeRef.current === scope;
    const setConnectionState = value => { connectionState = value; setStatus(value); };
    const clearTimer = () => { if (timer !== undefined) window.clearTimeout(timer); timer = undefined; };
    // A retry may keep this account's last snapshot, but never another account's
    // files. Keep the editor draft independent of the connection lifecycle.
    const cached = snapshotRef.current.scope === scope ? snapshotRef.current : null;
    setRows(cached?.rows || []); setLoadedScope(cached ? scope : null);
    setConnectionState("loading"); setLoadError("");
    if (!uid) {
      snapshotRef.current = { scope: null, rows: [] };
      setConnectionState("error"); setLoadError("請先登入");
      return () => { live = false; };
    }
    const fail = problem => {
      if (!current()) return;
      clearTimer(); setConnectionState("error");
      const code = String(problem?.code || "").replace(/^firestore\//, "");
      if (code === "permission-denied" || code === "unauthenticated") {
        snapshotRef.current = { scope: null, rows: [] }; setRows([]); setLoadedScope(null);
      }
      setLoadError(code === "deadline-exceeded" ? "連線逾時，請重試"
        : code === "permission-denied" ? "無法讀取文件（權限不足）"
        : code === "unauthenticated" ? "請重新登入"
        : "無法載入，請重試");
    };
    const startTimer = () => {
      clearTimer();
      timer = window.setTimeout(() => fail({ code: "deadline-exceeded" }), FORMATTING_LOAD_TIMEOUT_MS);
    };
    startTimer();
    try {
      unsubscribe = repository.subscribe({ uid, projectId }, (values, metadata) => {
        if (!current()) return;
        if (!Array.isArray(values)) { fail(); return; }
        const owned = ownedProjectRows(values, uid, projectId);
        const fromCache = metadata?.fromCache === true;
        // An empty cache does not prove that the server library is empty. Show
        // any known files while awaiting server confirmation of shared quota.
        if (!fromCache || owned.length || metadata?.hasPendingWrites || snapshotRef.current.scope !== scope) {
          snapshotRef.current = { scope, rows: owned }; setRows(owned); setLoadedScope(scope);
        }
        if (fromCache) {
          if (connectionState === "ready") { setConnectionState("loading"); startTimer(); }
          return;
        }
        clearTimer(); setConnectionState("ready"); setLoadError("");
      }, fail);
    } catch (problem) { fail(problem); }
    const reconnect = () => { if (current() && connectionState !== "ready" && !busyRef.current) setRetry(value => value + 1); };
    const resume = () => { if (document.visibilityState === "visible") reconnect(); };
    window.addEventListener("online", reconnect);
    document.addEventListener("visibilitychange", resume);
    return () => {
      live = false; clearTimer(); if (typeof unsubscribe === "function") unsubscribe();
      window.removeEventListener("online", reconnect);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [uid, projectId, repository, scope, retry]);
  useEffect(() => {
    generation.current += 1;
    setEditor(typeof initialText === "string" ? {
      id: null, name: initialName || DEFAULT_FORMATTING_NAME, html: textToEditorHtml(initialText),
      originalName: DEFAULT_FORMATTING_NAME, originalHtml: EMPTY_HTML,
    } : null);
    setSaving(false); setDeleting(null); busyRef.current = false;
  }, [scope, initialText, initialName]);
  useEffect(() => {
    if (!dirty) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function openFile(file = null, source = document.activeElement) {
    const template = FORMATTING_TEMPLATES.find(item => item === file);
    if (busyRef.current || (!template && (!uid || (file && !readable)))) return;
    opener.current = source;
    const ownFile = template ? files.find(item => item.sourceTemplateId === template.id) : file;
    const sourceFile = ownFile || template;
    const templateId = template?.id || FORMATTING_TEMPLATES.find(item => item.id === ownFile?.sourceTemplateId)?.id || null;
    const html = formattingEditorHtml(sourceFile), name = sourceFile?.name || DEFAULT_FORMATTING_NAME;
    setError(""); setEditor({ id: ownFile?.id || null, templateId, name, html, originalName: name, originalHtml: html });
  }
  function closeEditor() {
    if (busyRef.current) return;
    if (dirty && !window.confirm("放棄未儲存的內容？")) return;
    setEditor(null); setError("");
  }
  function closeLibrary() {
    if (busyRef.current) return;
    if (editor) { closeEditor(); return; }
    onClose?.();
  }
  async function save() {
    if (busyRef.current || !editor || !ready) return;
    const savedScope = scope, savedGeneration = generation.current, current = editor;
    const isCurrent = () => mounted.current && scopeRef.current === savedScope && generation.current === savedGeneration;
    const existing = current.id ? files.find(row => row.id === current.id)
      : current.templateId ? files.find(row => row.sourceTemplateId === current.templateId) : null;
    if (current.id && !existing) { setError("檔案已不存在，請保留內容後重試"); return; }
    let documentData;
    try { documentData = formattingDocumentForSave(current.html); } catch { setError("無法讀取文字內容"); return; }
    const { content, editorHtml, size } = documentData;
    const capacityError = formattingCapacityError(ownedRows, size, existing?.id || null);
    if (capacityError) { setError(capacityError); return; }
    busyRef.current = true; setSaving(true); setError("");
    const data = { uid, projectId, library: FORMATTING_LIBRARY,
      name: current.templateId ? formattingFilename(current.name) : formattingFilenameFromContent(content, current.name),
      format: "text", content, editorHtml, size, folder: "", updatedAt: serverTimestamp(),
      ...(current.templateId ? { sourceTemplateId: current.templateId } : {}),
    };
    try {
      if (existing) await repository.update(existing.id, data);
      else await repository.create({ ...data, createdAt: serverTimestamp() });
      if (isCurrent()) setEditor(null);
    } catch {
      if (isCurrent()) setError("儲存失敗，請重試");
    } finally {
      if (isCurrent()) { busyRef.current = false; setSaving(false); }
    }
  }
  async function remove(file) {
    if (busyRef.current || !ready || !files.some(row => row.id === file.id)) return;
    if (!window.confirm(`刪除「${file.name}」？`)) return;
    const savedScope = scope, savedGeneration = generation.current;
    const isCurrent = () => mounted.current && scopeRef.current === savedScope && generation.current === savedGeneration;
    busyRef.current = true; setDeleting(file.id); setError("");
    try { await repository.remove(file.id); }
    catch { if (isCurrent()) setError("刪除失敗，請重試"); }
    finally { if (isCurrent()) { busyRef.current = false; setDeleting(null); } }
  }
  return <div className={styles.root} data-file-library="formatting">
    <Layer label="格式化" kind="library" active={!editor} onClose={closeLibrary}>
      <header className={styles.header}><h2>格式化</h2><div className={styles.actions}>
        <IconButton label="搜尋格式化" aria-pressed={searchOpen} onClick={() => { setSearchOpen(value => !value); setQuery(""); }}><Search /></IconButton>
        <IconButton label="新增文字" disabled={!uid || Boolean(deleting)} onClick={event => openFile(null, event.currentTarget)}><Plus /></IconButton>
        <IconButton label="關閉格式化" disabled={Boolean(deleting)} onClick={closeLibrary}><X /></IconButton>
      </div></header>
      {searchOpen && <div className={styles.search}><Search size={18} /><input aria-label="搜尋格式化" placeholder="搜尋" value={query} onChange={event => setQuery(event.target.value)} /></div>}
      <div className={styles.list} data-formatting-list="true">
        {visibleTemplates.map(template => <div key={template.id} className={styles.file} data-formatting-template={template.id}>
          <button className={styles.fileOpen} aria-label={`編輯 ${template.name}`} disabled={Boolean(deleting)} onClick={event => openFile(template, event.currentTarget)}><FileText size={22} /><span>{template.name}</span></button>
        </div>)}
        {visible.map(file => <div key={file.id} className={styles.file} data-formatting-file={file.id}>
          <button className={styles.fileOpen} aria-label={`編輯 ${file.name}`} disabled={Boolean(deleting)} onClick={event => openFile(file, event.currentTarget)}><FileText size={22} /><span>{file.name}</span></button>
          <IconButton label={`刪除 ${file.name}`} disabled={Boolean(deleting)} onClick={() => remove(file)}><Trash2 /></IconButton>
        </div>)}
        {status === "loading" && <div className={styles.empty}>載入中…</div>}
        {ready && !visible.length && !visibleTemplates.length && <div className={styles.empty}>{query ? "找不到文件" : "尚無文件"}</div>}
      </div>
      {!editor && loadError && <div className={styles.notice} role="alert">{loadError}{uid && <button type="button" onClick={() => setRetry(value => value + 1)}>重試</button>}</div>}
      {!editor && error && <div className={styles.notice} role="alert">{error}</div>}
      <footer className={styles.footer}><span>{files.length + templates.length} 個文件</span><span title="與收藏及專案檔案共用容量">{Math.min(100, Math.round(used / PROJECT_CAPACITY_BYTES * 100))}% / 5 MB</span></footer>
    </Layer>
    {editor && <Layer label="編輯格式化" kind="editor" onClose={closeEditor} returnFocus={opener}>
      <header className={styles.header}>
        <input className={styles.filename} aria-label="檔名" placeholder="檔名" maxLength={150} value={editor.name} disabled={saving} onChange={event => setEditor(value => ({ ...value, name: event.target.value }))} />
        <IconButton label="關閉編輯" disabled={saving} onClick={closeEditor}><X /></IconButton>
      </header>
      <div className={styles.editor} inert={saving ? "" : undefined} aria-busy={saving}>
        <RichTextEditor symbolShortcuts value={editor.html} onChange={html => { if (!busyRef.current) setEditor(value => value ? { ...value, html } : value); }} />
      </div>
      {loadError && <div className={styles.notice} role="alert">{loadError}{uid && <button type="button" onClick={() => setRetry(value => value + 1)}>重試</button>}</div>}
      <footer className={styles.saveBar}>{error && <span role="alert" className={styles.error}>{error}</span>}
        <button className={styles.save} disabled={saving || !ready} onClick={save}><Check size={18} />{saving ? "儲存中…" : "存入格式化"}</button>
      </footer>
    </Layer>}
  </div>;
}
