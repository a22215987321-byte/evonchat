import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Check, ChevronDown, Download, ExternalLink, FilePlus, FileText, PenLine, Upload } from "lucide-react";
import MarkdownMessage from "./MarkdownMessage";
import styles from "./ZettlrRoom.module.css";

const untitled = "未命名.md";
const downloadUrl = "https://www.zettlr.com/download";
const saveWarning = "無法儲存在此裝置，請匯出 Markdown 保留內容。";

function makeDocument(name = untitled, text = "") {
  return { id: crypto.randomUUID(), name, text, revision: "", updated: 0 };
}

function readDocument(raw) {
  try {
    const doc = JSON.parse(raw);
    return typeof doc?.id === "string" && typeof doc.name === "string" && typeof doc.text === "string" ? doc : null;
  } catch { return null; }
}

function exportName(name) {
  const safe = name.trim().replace(/[\\/:*?"<>|\u0000-\u001F]/g, "_").replace(/[. ]+$/, "") || "未命名";
  return /\.(md|markdown)$/i.test(safe) ? safe : safe + ".md";
}

function Documents({ ownerId }) {
  const prefix = "evonchat:zettlr:v1:" + encodeURIComponent(ownerId) + ":";
  const sessionKey = prefix + "active";
  const [files, setFiles] = useState([]);
  const [activeId, setActiveId] = useState("");
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);
  const editor = useRef(null);
  const mounted = useRef(false);
  const current = files.find(file => file.id === activeId);
  const hasUnsaved = files.some(file => file.unsaved);
  useEffect(() => {
    if (!hasUnsaved) return;
    function warn(event) { event.preventDefault(); event.returnValue = ""; }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsaved]);

  useEffect(() => {
    mounted.current = true;
    const documents = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(prefix)) continue;
        const doc = readDocument(localStorage.getItem(key));
        if (doc && key === prefix + doc.id) documents.push(doc);
      }
    } catch { setError("無法讀取本機草稿，你仍可編輯並匯出 Markdown。"); }
    documents.sort((a, b) => b.updated - a.updated);
    if (!documents.length) documents.push(makeDocument());
    let selected;
    try { selected = sessionStorage.getItem(sessionKey); } catch {}
    setFiles(documents);
    setActiveId(documents.find(doc => doc.id === selected)?.id || documents[0].id);
    return () => { mounted.current = false; };
  }, [prefix, sessionKey]);

  function select(id) {
    setActiveId(id);
    try { sessionStorage.setItem(sessionKey, id); } catch {}
  }

  function save(doc) {
    const next = { ...doc, unsaved: false, updated: Date.now(), revision: crypto.randomUUID() };
    let message = "";
    try {
      const stored = readDocument(localStorage.getItem(prefix + doc.id));
      // Keep both copies if a second window has since edited this document.
      if (stored && stored.revision !== doc.revision) {
        next.id = crypto.randomUUID();
        message = "另一個視窗已修改文件，這次編輯已另存副本。";
        setFiles(list => list.map(file => file.id === stored.id ? stored : file));
      }
      localStorage.setItem(prefix + next.id, JSON.stringify(next));
    } catch {
      // The in-memory revision still refers to the last successful write.
      next.revision = doc.revision;
      next.unsaved = true;
    }
    setError(message);
    setFiles(list => list.some(file => file.id === next.id)
      ? list.map(file => file.id === next.id ? next : file)
      : [next, ...list]);
    select(next.id);
  }

  function add(doc) {
    save(doc);
    setPreview(false);
    requestAnimationFrame(() => editor.current?.focus());
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!/\.(md|markdown)$/i.test(file.name)) {
      setError("請選擇 .md 或 .markdown 文件。");
      return;
    }
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (mounted.current) add(makeDocument(file.name, text));
    } catch {
      if (mounted.current) setError("無法讀取文件，請選擇 UTF-8 Markdown 文件。");
    }
  }

  function exportFile() {
    if (!current) return;
    const url = URL.createObjectURL(new Blob([current.text], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = exportName(current.name);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  return <>
    <div className={styles.toolbar}>
      <div className={styles.picker}>
        <FileText size={16} aria-hidden="true" />
        <select aria-label="切換文件" value={activeId} onChange={e => { select(e.target.value); setError(""); }}>
          {files.map(file => <option key={file.id} value={file.id}>{file.name || untitled}</option>)}
        </select>
        <ChevronDown size={14} aria-hidden="true" />
      </div>
      <div className={styles.fileActions}>
        <button type="button" title="新增文件" aria-label="新增文件" disabled={!current} onClick={() => add(makeDocument())}><FilePlus size={18} /><span>新增</span></button>
        <button type="button" title="匯入 Markdown" aria-label="匯入 Markdown" disabled={!current} onClick={() => input.current?.click()}><Upload size={17} /><span>匯入</span></button>
        <button type="button" title="匯出 Markdown" aria-label="匯出 Markdown" disabled={!current} onClick={exportFile}><Download size={17} /><span>匯出</span></button>
        <input ref={input} type="file" accept=".md,.markdown" aria-label="選擇 Markdown 文件" onChange={importFile} hidden />
      </div>
    </div>
    <div className={styles.paper}>
      <div className={styles.documentBar}>
        <input className={styles.filename} aria-label="檔案名稱" placeholder={untitled}
          value={current?.name || ""} disabled={!current} onChange={e => save({ ...current, name: e.target.value })} />
        <div className={styles.modes} role="group" aria-label="文件檢視">
          <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}><PenLine size={15} />編輯</button>
          <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}><BookOpen size={15} />預覽</button>
        </div>
      </div>
      {preview
        ? <article className={styles.preview} aria-label="Markdown 預覽"><MarkdownMessage content={current?.text || ""} /></article>
        : <textarea ref={editor} className={styles.editor} aria-label="Markdown 內容" placeholder="開始寫 Markdown…" spellCheck={false}
          value={current?.text || ""} disabled={!current} onChange={e => save({ ...current, text: e.target.value })} />}
      <div className={styles.status} role="status">
        {current?.unsaved || error ? <span className={styles.error}>{current?.unsaved ? saveWarning : error}</span> : current?.revision ? <><Check size={14} /> 已儲存在此裝置</> : "本機草稿"}
      </div>
    </div>
  </>;
}

export default function ZettlrRoom({ ownerId, onClose }) {
  return <section className={styles.room} aria-label="Zettlr" data-workspace-gesture-lock="true" data-disable-drawer-swipe="true">
    <header className={styles.header}>
      {onClose && <button type="button" className={styles.back} title="返回功能選單" aria-label="返回功能選單" onClick={onClose}><ArrowLeft size={20} /></button>}
      <div className={styles.heading}><h1>Zettlr</h1><span>Markdown 工作區</span></div>
      <a className={styles.official} href={downloadUrl} target="_blank" rel="noopener noreferrer">下載 Zettlr <ExternalLink size={14} /></a>
    </header>
    {ownerId == null ? <div className={styles.pending} role="status">載入文件…</div> : <Documents key={ownerId} ownerId={ownerId} />}
  </section>;
}
