import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, ArrowDown, Check, Eye, FileText, Folder, FolderPlus, Maximize2, Minimize2, MoreHorizontal, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";
import DocStyles from "./DocStyles";
import { SHARED_SPANISH_FAVORITES } from "../lib/sharedSpanishFavorites";
import styles from "./FavoritesLibrary.module.css";

function IconButton({ label, children, ...props }) {
  return <button type="button" className={styles.iconButton} title={label} aria-label={label} {...props}>{children}</button>;
}

// A child layer owns its focus and dismissal. A drag starting in the document
// and ending outside must not dismiss it or activate the library underneath.
function Layer({ label, active = true, onClose, small = false, expanded = false, children, reader = false, returnFocus }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  const outsideDown = useRef(false);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = returnFocus?.current || document.activeElement;
    if (!ref.current?.contains(document.activeElement)) {
      const input = ref.current?.querySelector('input:not([type="hidden"]),textarea');
      (input || ref.current)?.focus();
    }
    return () => {
      // React may remove the child's layer before clearing the parent's inert
      // attribute. Restore focus after that commit instead of losing it to body.
      window.requestAnimationFrame(() => {
        if (!ref.current?.isConnected && previous?.isConnected && !previous.closest("[inert]")) previous.focus({ preventScroll: true });
      });
    };
  }, []);
  useEffect(() => {
    if (!active) return;
    const keydown = event => {
      if (event.isComposing) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeRef.current?.(); }
      if (event.key !== "Tab") return;
      const buttons = [...ref.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[contenteditable="true"],[tabindex="0"]')]
        .filter(node => !node.hidden && node.getAttribute("aria-hidden") !== "true" && node.getClientRects().length);
      const first = buttons[0], last = buttons.at(-1);
      if (!first) { event.preventDefault(); ref.current.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === ref.current)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [active]);
  return <div className={styles.backdrop} data-favorites-backdrop={reader ? "reader" : small ? "menu" : "library"}
    onPointerDown={event => { outsideDown.current = event.target === event.currentTarget; }}
    onClick={event => {
      if (active && outsideDown.current && event.target === event.currentTarget) closeRef.current?.();
      outsideDown.current = false;
    }}>
    <section ref={ref} role="dialog" aria-label={label} aria-modal={active ? "true" : undefined}
      aria-hidden={!active || undefined} inert={!active ? "" : undefined} tabIndex={-1}
      className={`${styles.panel} ${small ? styles.small : ""} ${expanded ? styles.expanded : ""} ${reader ? styles.reader : ""}`}>
      {children}
    </section>
  </div>;
}

export default function FavoritesLibrary({ files, folders, loading, selected, mode, saveState, html, editor, renderSharedFile,
  onOpen, onCloseReader, onClose, onRead, onEdit, onCreateDocument, onCreateFolder, onRename, onRemove,
  onMove, onOrder, onPick, usedPercent }) {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [folder, setFolder] = useState(null);
  const [menu, setMenu] = useState(null);
  const [form, setForm] = useState(null);
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [readerExpanded, setReaderExpanded] = useState(false);
  const [sharedReader, setSharedReader] = useState(null);
  const [dragging, setDragging] = useState(null);
  const picker = useRef(null);
  const opener = useRef(null);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);
  const allFolders = new Map(folders.map(item => [item.name, item]));
  files.forEach(file => { if (file.folder && !allFolders.has(file.folder)) allFolders.set(file.folder, { name: file.folder, kind: "folder", id: `folder:${file.folder}`, virtual: true }); });
  const folderRows = [...allFolders.values()];
  const needle = query.trim().toLowerCase();
  const visibleFiles = files.filter(file => (folder !== null ? (file.folder || "") === folder : needle || !file.folder)
    && (!needle || file.name.toLowerCase().includes(needle) || (file.folder || "").toLowerCase().includes(needle)));
  const visibleFolders = folder === null ? folderRows.filter(item => !needle || item.name.toLowerCase().includes(needle)) : [];
  const visibleShared = folder === null ? SHARED_SPANISH_FAVORITES.filter(file =>
    file.name.toLowerCase().includes(needle) || file.content.toLowerCase().includes(needle)) : [];
  useEffect(() => {
    if (folder !== null && !folders.some(item => item.name === folder) && !files.some(file => file.folder === folder)) setFolder(null);
  }, [folder, folders, files]);
  const nested = Boolean(menu || form);
  const readerFile = sharedReader || selected;
  const closeReader = sharedReader ? () => setSharedReader(null) : onCloseReader;
  const displayName = file => file.name.replace(/^AI 收藏[－-]\s*/, "").replace(/\.(?:md|markdown|txt|html)$/i, "");
  function beginForm(kind, item = null) {
    if (!menu) opener.current = document.activeElement;
    setMenu(null); setName(item?.name || ""); setForm({ kind, item });
  }
  async function submitForm(event) {
    event.preventDefault(); if (busy || !name.trim()) return;
    setBusy(true);
    try {
      if (form.kind === "folder") await onCreateFolder(name);
      else if (form.kind === "rename") await onRename(form.item, name);
      else await onCreateDocument((folder ? `${folder}/` : "") + name);
      setForm(null);
    } finally { setBusy(false); }
  }
  async function moveOrder(item, amount) {
    const siblings = files.filter(file => (file.folder || "") === (item.folder || ""));
    const index = siblings.findIndex(file => file.id === item.id), target = index + amount;
    if (index < 0 || target < 0 || target >= siblings.length) return;
    [siblings[index], siblings[target]] = [siblings[target], siblings[index]];
    await onOrder(siblings); setMenu(null);
  }
  async function dropOn(item) {
    if (!dragging || dragging.id === item.id) return;
    const moving = dragging; setDragging(null);
    if (item.kind === "folder") { await onMove(moving, item.name); return; }
    if ((moving.folder || "") !== (item.folder || "")) await onMove(moving, item.folder || "");
    const siblings = files.filter(file => file.id !== moving.id && (file.folder || "") === (item.folder || ""));
    siblings.splice(siblings.findIndex(file => file.id === item.id), 0, moving);
    await onOrder(siblings);
  }
  function card(item) {
    const isFolder = item.kind === "folder";
    const isShared = SHARED_SPANISH_FAVORITES.includes(item);
    return <div key={item.id} className={styles.card} data-favorite-card={item.id} data-favorite-kind={isFolder ? "folder" : "file"}
      data-shared-favorite={isShared ? item.slug : undefined}
      draggable={!isFolder && !isShared} onDragStart={isShared ? undefined : event => { event.dataTransfer.effectAllowed = "move"; setDragging(item); }} onDragEnd={() => setDragging(null)}
      onDragOver={event => { if (dragging && !isShared) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; } }}
      onDrop={isShared ? undefined : event => { event.preventDefault(); dropOn(item); }}>
      <button className={styles.cardOpen} aria-label={`開啟 ${item.name}`} onClick={event => {
        opener.current = event.currentTarget;
        if (isFolder) setFolder(item.name);
        else if (isShared) setSharedReader(item);
        else onOpen(item);
      }}>
        <span className={isFolder ? styles.folderIcon : styles.fileIcon}>{isFolder ? <Folder size={30} strokeWidth={1.5} /> : <FileText size={28} strokeWidth={1.5} />}</span>
        <span className={styles.cardName}>{isFolder ? item.name : displayName(item)}</span>
        {isFolder && <span className={styles.count}>{files.filter(file => file.folder === item.name).length}</span>}
      </button>
      {!item.virtual && !isShared && <button className={styles.more} title="更多" aria-label={`管理 ${item.name}`} onClick={event => { opener.current = event.currentTarget; setMenu(item); setDestination(item.folder || ""); }}><MoreHorizontal size={20} /></button>}
    </div>;
  }
  return <div className={styles.root} data-file-library="favorites">
    <Layer label="收藏" active={!readerFile && !nested} onClose={onClose} expanded={expanded}>
      <header className={styles.header}>
        {folder !== null && <IconButton label="返回收藏" onClick={() => setFolder(null)}><ArrowLeft /></IconButton>}
        <h2>{folder ?? "收藏"}</h2>
        <div className={styles.actions}>
          <IconButton label="搜尋" aria-pressed={searchOpen} onClick={() => { setSearchOpen(!searchOpen); setQuery(""); }}><Search /></IconButton>
          <IconButton label="新增檔案" onClick={() => beginForm("file")}><Plus /></IconButton>
          {folder === null && <IconButton label="新增資料夾" disabled={folders.length >= 5} onClick={() => beginForm("folder")}><FolderPlus /></IconButton>}
          <IconButton label="上傳" onClick={() => picker.current?.click()}><Upload /></IconButton>
          <IconButton label={expanded ? "還原大小" : "最大化"} onClick={() => setExpanded(!expanded)} className={`${styles.iconButton} ${styles.desktopOnly}`}>{expanded ? <Minimize2 /> : <Maximize2 />}</IconButton>
          <IconButton label="關閉收藏" onClick={onClose}><X /></IconButton>
        </div>
      </header>
      {searchOpen && <div className={styles.search}><Search size={18} /><input autoFocus aria-label="搜尋收藏" placeholder="搜尋收藏" value={query} onChange={event => setQuery(event.target.value)} /></div>}
      <div className={styles.grid} data-favorites-grid="true">
        {visibleFolders.map(card)}{visibleShared.map(card)}{visibleFiles.map(card)}
        {loading ? <span className={styles.empty}>載入中…</span> : !visibleShared.length && !visibleFiles.length && !visibleFolders.length && <span className={styles.empty}>{needle ? "找不到收藏" : "尚無收藏"}</span>}
      </div>
      <footer className={styles.footer}><span>{files.length + SHARED_SPANISH_FAVORITES.length} 個收藏</span><span title="收藏與專案檔案共用 5 MB">{usedPercent}% / 5 MB</span></footer>
    </Layer>
    {readerFile && <Layer label="收藏內容" reader active={!nested} expanded={readerExpanded} onClose={closeReader} returnFocus={opener}>
      <header className={styles.header}>
        <h2 title={readerFile.name}>{displayName(readerFile)}</h2>
        <div className={styles.actions}>
          {!sharedReader && <>
            {saveState === "saving" && <span role="status" className={styles.saveState}>儲存中…</span>}
            {saveState === "error" && <span role="status" className={styles.saveState}>未儲存</span>}
            <IconButton label="閱讀" aria-pressed={mode === "read"} onClick={onRead}><Eye /></IconButton>
            <IconButton label="編輯" aria-pressed={mode === "edit"} onClick={onEdit}><Pencil /></IconButton>
          </>}
          <IconButton label={readerExpanded ? "還原大小" : "最大化"} onClick={() => setReaderExpanded(!readerExpanded)} className={`${styles.iconButton} ${styles.desktopOnly}`}>{readerExpanded ? <Minimize2 /> : <Maximize2 />}</IconButton>
          <IconButton label="關閉閱讀" onClick={closeReader}><X /></IconButton>
        </div>
      </header>
      <div className={styles.content} data-favorites-content="true">
        <div className={styles.readingColumn}>{sharedReader || mode === "read"
          ? <article className="pf-doc" data-shared-vocabulary={sharedReader ? true : undefined}
              dangerouslySetInnerHTML={{ __html: sharedReader ? renderSharedFile(sharedReader) : html }} />
          : editor}</div>
      </div>
    </Layer>}
    {menu && <Layer label="管理收藏" small onClose={() => setMenu(null)} returnFocus={opener}>
      <header className={styles.header}><h2>{displayName(menu)}</h2><IconButton label="關閉選單" onClick={() => setMenu(null)}><X /></IconButton></header>
      <div className={styles.menu}>
        <button onClick={() => beginForm("rename", menu)}><Pencil size={18} />重新命名</button>
        {menu.kind !== "folder" && <>
          <button onClick={() => moveOrder(menu, -1)} disabled={files.filter(file => (file.folder || "") === (menu.folder || ""))[0]?.id === menu.id}><ArrowUp size={18} />往前移</button>
          <button onClick={() => moveOrder(menu, 1)} disabled={files.filter(file => (file.folder || "") === (menu.folder || "")).at(-1)?.id === menu.id}><ArrowDown size={18} />往後移</button>
          <div className={styles.move}><select aria-label="移至資料夾" value={destination} onChange={event => setDestination(event.target.value)}><option value="">收藏</option>{folderRows.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}</select><button onClick={async () => { await onMove(menu, destination); setMenu(null); }}>移動</button></div>
        </>}
        <button className={styles.danger} onClick={async () => { await onRemove(menu); setMenu(null); }}><Trash2 size={18} />刪除</button>
      </div>
    </Layer>}
    {form && <Layer label={form.kind === "folder" ? "新增資料夾" : form.kind === "rename" ? "重新命名" : "新增檔案"} small onClose={() => { if (!busy) setForm(null); }} returnFocus={opener}>
      <form onSubmit={submitForm} className={styles.form}>
        <header className={styles.header}><h2>{form.kind === "folder" ? "新增資料夾" : form.kind === "rename" ? "重新命名" : "新增檔案"}</h2><IconButton label="取消" disabled={busy} onClick={() => setForm(null)}><X /></IconButton></header>
        <input required maxLength={200} aria-label={form.kind === "folder" ? "資料夾名稱" : form.kind === "rename" ? "名稱" : "檔名"} value={name} onChange={event => setName(event.target.value)} />
        <button className={styles.confirm} disabled={busy || !name.trim()} type="submit"><Check size={18} />確定</button>
      </form>
    </Layer>}
    <input ref={picker} type="file" multiple hidden accept=".md,.markdown,.txt,.json,.csv,.log,.yml,.yaml" onChange={onPick} />
    <DocStyles />
    {sharedReader && <style>{`
      [data-favorites-content] [data-shared-vocabulary] table { display: table; width: 100%; }
      [data-shared-vocabulary] th, [data-shared-vocabulary] td:first-child { white-space: nowrap; }
      [data-shared-vocabulary] td { overflow-wrap: normal; }
      @media (max-width: 600px) {
        [data-favorites-content] [data-shared-vocabulary] :is(th, td) { padding-inline: 5px; }
      }
    `}</style>}
  </div>;
}
