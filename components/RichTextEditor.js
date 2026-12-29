import { useEffect, useState, useCallback, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";
import { formattingClickTarget } from "../lib/formattingEditorSelection";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import { TableKit } from "@tiptap/extension-table";
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Undo2, Redo2, Search, Type, Palette, X, Table2,
} from "lucide-react";

// 專案檔案庫的所見即所得編輯器。原本是一個編輯 Markdown 的 textarea，但
// Markdown 這個格式本身沒有底線、對齊、文字顏色、任意字級這四樣東西，所以
// 換成 Tiptap（ProseMirror）、內容改存 HTML。
//
// 舊文件相容：ProjectFilesPanel 會看 doc 的 format 欄位，沒有這個欄位的就是
// 以前存的 Markdown，先用 marked 轉成 HTML 再餵進來，存檔時寫入
// format:"html"。所以舊檔打開就會被就地升級，不需要另外跑一次資料轉檔。

// Tiptap 沒有官方的字級擴充，自己補一個掛在 TextStyle 上——就是把
// style="font-size: Npx" 這個屬性讀寫成一個可以套用/取消的 mark。
const FontSize = Extension.create({
  name: "fontSize",
  addOptions() { return { types: ["textStyle"] }; },
  addGlobalAttributes() {
    return [{
      types: this.options.types,
      attributes: {
        fontSize: {
          default: null,
          parseHTML: (el) => el.style.fontSize?.replace(/['"]/g, "") || null,
          renderHTML: (attrs) => (attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {}),
        },
      },
    }];
  },
  addCommands() {
    return {
      setFontSize: (size) => ({ chain }) => chain().setMark("textStyle", { fontSize: size }).run(),
      unsetFontSize: () => ({ chain }) =>
        chain().setMark("textStyle", { fontSize: null }).removeEmptyTextStyle().run(),
    };
  },
});

const FONT_SIZES = ["12px", "14px", "16px", "18px", "20px", "24px", "30px", "36px"];
const COLORS = [
  { v: null, label: "預設" },
  { v: "#dc2626", label: "紅" },
  { v: "#ea580c", label: "橙" },
  { v: "#ca8a04", label: "黃" },
  { v: "#16a34a", label: "綠" },
  { v: "#2563eb", label: "藍" },
  { v: "#7c3aed", label: "紫" },
  { v: "#6b7280", label: "灰" },
];

function Btn({ on, disabled, title, onClick, children }) {
  return (
    <button type="button" title={title} disabled={disabled}
      className={"rte-btn" + (on ? " on" : "")}
      // 用 onMouseDown + preventDefault 而不是 onClick：按下工具列按鈕時
      // 不能讓編輯器失焦，否則選取範圍會消失，套用格式就沒有目標了。
      onMouseDown={(e) => { e.preventDefault(); if (!disabled) onClick(); }}>
      {children}
    </button>
  );
}

export default function RichTextEditor({ value, onChange, onBlur, symbolShortcuts = false }) {
  const [, force] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [findMsg, setFindMsg] = useState("");
  const [menu, setMenu] = useState(null); // "size" | "color" | null
  const [lineBold, setLineBold] = useState(false);
  const [tableRows, setTableRows] = useState(4);
  const [tableCols, setTableCols] = useState(2);
  const tableMenuRef = useRef(null);
  const tableButtonRef = useRef(null);
  const lastValueRef = useRef(value);
  const tapRef = useRef(null);

  const editor = useEditor({
    immediatelyRender: false, // Next.js SSR：不要在伺服器端就渲染
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Underline,
      TextStyle,
      Color,
      FontSize,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      ...(symbolShortcuts ? [TableKit.configure({ table: { resizable: false, renderWrapper: true, cellMinWidth: 90 } })] : []),
    ],
    content: value || "",
    editorProps: { attributes: { "aria-label": "文字內容" } },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      lastValueRef.current = html;
      onChange?.(html);
    },
    onBlur: () => onBlur?.(),
    // 工具列的 on/off 狀態要跟著游標位置更新，不然按鈕不會亮
    onSelectionUpdate: () => force((n) => n + 1),
    onTransaction: () => force((n) => n + 1),
  });

  // 切換檔案時把新內容灌進編輯器。比對 lastValueRef 是為了避免把自己剛打的
  // 字又設定回去一次（那會把游標踢到開頭）。
  useEffect(() => {
    if (!editor) return;
    if (value === lastValueRef.current) return;
    lastValueRef.current = value;
    setLineBold(false);
    editor.commands.setContent(value || "", { emitUpdate: false });
  }, [value, editor]);

  useEffect(() => {
    if (menu !== "table") return;
    const outside = event => {
      if (!tableMenuRef.current?.contains(event.target) && !tableButtonRef.current?.contains(event.target)) setMenu(null);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [menu]);

  const runFind = useCallback((all) => {
    if (!editor || !findText) return;
    const html = editor.getHTML();
    // 只在純文字層面做取代，不碰標籤，避免把 <p style="..."> 裡的字串也換掉
    const parts = html.split(/(<[^>]*>)/g);
    let count = 0;
    const next = parts.map((seg) => {
      if (seg.startsWith("<")) return seg;
      if (!seg.includes(findText)) return seg;
      if (all) {
        count += seg.split(findText).length - 1;
        return seg.split(findText).join(replaceText);
      }
      if (count === 0 && seg.includes(findText)) {
        count = 1;
        return seg.replace(findText, replaceText);
      }
      return seg;
    }).join("");
    if (!count) { setFindMsg("找不到「" + findText + "」"); return; }
    editor.commands.setContent(next, { emitUpdate: true });
    setFindMsg("已取代 " + count + " 處");
  }, [editor, findText, replaceText]);

  function startTap(event) {
    if (!symbolShortcuts || event.button !== 0 || event.isPrimary === false || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      tapRef.current = null;
      return;
    }
    tapRef.current = { x: event.clientX, y: event.clientY, at: Date.now(), cancelled: false };
  }
  function moveTap(event) {
    const tap = tapRef.current;
    if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 8) tap.cancelled = true;
  }
  function cancelTap() { if (tapRef.current) tapRef.current.cancelled = true; }
  function clickLine(event) {
    const tap = tapRef.current;
    tapRef.current = null;
    if (!symbolShortcuts || !editor || editor.isDestroyed || !editor.isEditable || editor.view.composing
      || !tap || tap.cancelled || Date.now() - tap.at > 600 || event.detail > 1
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const range = formattingClickTarget(editor.view, event);
    if (!range || (!lineBold && !range.blank)) return;
    event.preventDefault(); event.stopPropagation();
    const { state, view } = editor;
    let transaction = state.tr.setSelection(TextSelection.create(state.doc, range.from, range.to));
    if (lineBold) {
      const bold = state.schema.marks.bold;
      if (!bold) return;
      let allBold = true, hasText = false;
      state.doc.nodesBetween(range.from, range.to, node => {
        if (!node.isText || !node.text?.length) return;
        hasText = true;
        if (!bold.isInSet(node.marks)) allBold = false;
      });
      transaction = closeHistory(transaction);
      if (hasText) {
        if (allBold) transaction.removeMark(range.from, range.to, bold);
        else transaction.addMark(range.from, range.to, bold.create());
      } else {
        const marks = state.storedMarks || state.doc.resolve(range.from).marks();
        transaction.setStoredMarks(bold.isInSet(marks) ? bold.removeFromSet(marks) : bold.create().addToSet(marks));
      }
    }
    view.dispatch(transaction);
    if (lineBold) view.dispatch(closeHistory(view.state.tr));
    view.focus();
  }

  if (!editor) return <div className="rte-loading">載入編輯器…</div>;

  const curSize = editor.getAttributes("textStyle").fontSize || null;
  const curColor = editor.getAttributes("textStyle").color || null;
  const inTable = symbolShortcuts && editor.isActive("table");
  const tableCommand = command => {
    if (editor.isDestroyed || editor.view.composing) return;
    editor.chain().focus().command(({ tr }) => { closeHistory(tr); return true; })[command]().run();
    editor.view.dispatch(closeHistory(editor.state.tr));
    setMenu(null);
  };

  const insertSymbol = symbol => {
    if (editor.isDestroyed || !editor.isEditable || editor.view.composing) return;
    editor.chain().focus(null, { scrollIntoView: false }).command(({ tr }) => {
      const selection = tr.selection instanceof TextSelection ? tr.selection : TextSelection.between(tr.selection.$from, tr.selection.$to);
      const { from, to } = selection;
      closeHistory(tr);
      tr.insertText(symbol, from, to);
      return true;
    }).run();
    editor.view.dispatch(closeHistory(editor.state.tr));
  };

  return (
    <div className="rte-root" data-formatting-line-bold={symbolShortcuts && lineBold ? "true" : undefined}
      onKeyDownCapture={event => {
        if (menu === "table" && event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault(); event.stopPropagation(); setMenu(null); tableButtonRef.current?.focus(); return;
        }
        if (symbolShortcuts && lineBold && event.key === "Escape" && !event.nativeEvent.isComposing && !editor.view.composing) {
          event.preventDefault(); event.stopPropagation(); setLineBold(false);
        }
      }}>
      <div className="rte-bar">
        {/* 復原／取消復原：Tiptap 的 History 擴充自己維護堆疊，工具列按鈕
            跟 Ctrl+Z 走同一套，不會像 textarea 那樣被程式化改值弄壞。 */}
        <Btn title="復原 (Ctrl+Z)" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}><Undo2 size={16} /></Btn>
        <Btn title="取消復原 (Ctrl+Y)" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}><Redo2 size={16} /></Btn>
        <span className="rte-div" />

        {symbolShortcuts && <>
          {[{ symbol: "#", label: "插入 #" }, { symbol: "(", label: "插入左括號 (" }, { symbol: ")", label: "插入右括號 )" }].map(({ symbol, label }) => (
            <button key={symbol} type="button" className="rte-btn rte-symbol" title={label} aria-label={label}
              onPointerDown={event => event.preventDefault()}
              onMouseDown={event => event.preventDefault()}
              onClick={() => insertSymbol(symbol)}>{symbol}</button>
          ))}
          <button type="button" className={`rte-btn rte-symbol rte-line-bold${lineBold ? " on" : ""}`}
            aria-label="逐行粗體" title="逐行粗體" aria-pressed={lineBold}
            onPointerDown={event => event.preventDefault()} onMouseDown={event => event.preventDefault()}
            onClick={() => { setLineBold(value => !value); setMenu(null); }}>b</button>
          <button ref={tableButtonRef} type="button" className={`rte-btn rte-symbol${inTable || menu === "table" ? " on" : ""}`}
            aria-label="表格" title="表格" aria-expanded={menu === "table"}
            onPointerDown={event => event.preventDefault()} onMouseDown={event => event.preventDefault()}
            onClick={() => { setMenu(current => current === "table" ? null : "table"); setLineBold(false); }}><Table2 size={19} /></button>
          <span className="rte-div" />
        </>}

        <Btn title="粗體 (Ctrl+B)" on={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={16} /></Btn>
        <Btn title="斜體 (Ctrl+I)" on={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={16} /></Btn>
        <Btn title="底線 (Ctrl+U)" on={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}><UnderlineIcon size={16} /></Btn>
        <Btn title="刪除線" on={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough size={16} /></Btn>
        <span className="rte-div" />

        <Btn title="靠左" on={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()}><AlignLeft size={16} /></Btn>
        <Btn title="置中" on={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()}><AlignCenter size={16} /></Btn>
        <Btn title="靠右" on={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()}><AlignRight size={16} /></Btn>
        <Btn title="左右對齊" on={editor.isActive({ textAlign: "justify" })} onClick={() => editor.chain().focus().setTextAlign("justify").run()}><AlignJustify size={16} /></Btn>
        <span className="rte-div" />

        <Btn title="項目符號" on={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}><List size={16} /></Btn>
        <Btn title="數字編號" on={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={16} /></Btn>
        <span className="rte-div" />

        {/* 文字大小 */}
        <div className="rte-pop-wrap">
          <Btn title="文字大小" on={!!curSize || menu === "size"} onClick={() => setMenu(menu === "size" ? null : "size")}><Type size={16} /></Btn>
          {menu === "size" && (
            <div className="rte-pop">
              <button className={!curSize ? "on" : ""}
                onMouseDown={(e) => { e.preventDefault(); editor.chain().focus().unsetFontSize().run(); setMenu(null); }}>預設</button>
              {FONT_SIZES.map((s) => (
                <button key={s} className={curSize === s ? "on" : ""}
                  onMouseDown={(e) => { e.preventDefault(); editor.chain().focus().setFontSize(s).run(); setMenu(null); }}>
                  <span style={{ fontSize: Math.min(parseInt(s, 10), 20) }}>{parseInt(s, 10)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 文字顏色 */}
        <div className="rte-pop-wrap">
          <Btn title="文字顏色" on={!!curColor || menu === "color"} onClick={() => setMenu(menu === "color" ? null : "color")}>
            <Palette size={16} />
            {curColor && <span className="rte-swatch" style={{ background: curColor }} />}
          </Btn>
          {menu === "color" && (
            <div className="rte-pop rte-pop-color">
              {COLORS.map((c) => (
                <button key={c.label} title={c.label} className={curColor === c.v ? "on" : ""}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (c.v) editor.chain().focus().setColor(c.v).run();
                    else editor.chain().focus().unsetColor().run();
                    setMenu(null);
                  }}>
                  <span className="rte-dot" style={{ background: c.v || "var(--text)", opacity: c.v ? 1 : 0.35 }} />
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="rte-div" />

        <Btn title="尋找與取代" on={findOpen} onClick={() => { setFindOpen((v) => !v); setFindMsg(""); }}><Search size={16} /></Btn>
        {symbolShortcuts && menu === "table" && <div ref={tableMenuRef} className="rte-table-menu" role="group" aria-label="表格工具">
          {inTable ? <>
            {[
              ["addRowAfter", "新增一行"], ["addColumnAfter", "新增一欄"],
              ["deleteRow", "刪除此行"], ["deleteColumn", "刪除此欄"],
              ["toggleHeaderRow", "切換表頭"], ["deleteTable", "刪除表格"],
            ].map(([command, label]) => <button key={command} type="button" disabled={!editor.can()[command]()}
              onPointerDown={event => event.preventDefault()} onMouseDown={event => event.preventDefault()}
              onClick={() => tableCommand(command)}>{label}</button>)}
          </> : <>
            <label>行<input type="number" aria-label="表格行數" min="1" max="30" value={tableRows} onChange={event => setTableRows(event.target.value)} /></label>
            <label>欄<input type="number" aria-label="表格欄數" min="1" max="8" value={tableCols} onChange={event => setTableCols(event.target.value)} /></label>
            <button type="button" className="rte-table-create" disabled={!Number.isInteger(Number(tableRows)) || !Number.isInteger(Number(tableCols)) || tableRows < 1 || tableRows > 30 || tableCols < 1 || tableCols > 8}
              onMouseDown={event => event.preventDefault()} onClick={() => {
                editor.chain().focus().insertTable({ rows: Number(tableRows), cols: Number(tableCols), withHeaderRow: true }).run();
                setMenu(null);
              }}>建立表格</button>
          </>}
        </div>}
      </div>

      {findOpen && (
        <div className="rte-find">
          <input value={findText} onChange={(e) => { setFindText(e.target.value); setFindMsg(""); }} placeholder="尋找" autoFocus />
          <input value={replaceText} onChange={(e) => setReplaceText(e.target.value)} placeholder="取代為" />
          <button onMouseDown={(e) => { e.preventDefault(); runFind(false); }}>取代一個</button>
          <button onMouseDown={(e) => { e.preventDefault(); runFind(true); }}>全部取代</button>
          {findMsg && <span className="rte-findmsg">{findMsg}</span>}
          <span style={{ flex: 1 }} />
          <button className="rte-findclose" onMouseDown={(e) => { e.preventDefault(); setFindOpen(false); }}><X size={14} /></button>
        </div>
      )}

      <EditorContent editor={editor} className="rte-body"
        onPointerDownCapture={startTap} onPointerMoveCapture={moveTap}
        onPointerCancelCapture={cancelTap} onScrollCapture={cancelTap} onClickCapture={clickLine} />

      <style>{`
        .rte-root { display: flex; flex-direction: column; height: 100%; min-height: 0; }
        .rte-loading { padding: 24px; color: var(--text-faint); font-size: 13px; }
        .rte-bar {
          position: relative; z-index: 2;
          display: flex; align-items: center; gap: 1px; flex-wrap: wrap;
          padding: 6px 8px; border-bottom: 1px solid var(--border-soft); flex-shrink: 0;
        }
        .rte-btn {
          display: flex; align-items: center; justify-content: center; position: relative;
          width: 30px; height: 30px; border: none; background: none; border-radius: 7px;
          color: var(--text-muted); cursor: pointer;
        }
        .rte-btn:hover:not(:disabled) { background: var(--panel-hover); color: var(--text); }
        .rte-bar .rte-btn.rte-symbol { width: 44px; height: 44px; flex-shrink: 0; font-size: 17px; font-weight: 700; }
        .rte-bar .rte-line-bold { font-family: Georgia, serif; font-size: 21px; }
        .rte-root[data-formatting-line-bold="true"] .ProseMirror { cursor: pointer; }
        .rte-table-menu { position: absolute; top: calc(100% + 6px); left: 8px; right: 8px;
          max-width: 340px; z-index: 40; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
          padding: 12px; border: 1px solid #dedee6; border-radius: 16px; background: #fff;
          color: #292934; box-shadow: 0 12px 34px #19192722; }
        .rte-table-menu label { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; }
        .rte-table-menu input { width: 100%; min-width: 0; height: 44px; padding: 0 10px; border: 1px solid #dedee6;
          border-radius: 8px; font-size: 16px; background: #fff; color: #292934; }
        .rte-table-menu button { min-height: 44px; border: 1px solid #e5e5eb; border-radius: 9px;
          background: #f7f7fa; color: #292934; font-size: 14px; cursor: pointer; }
        .rte-table-menu button:hover { background: #eeedf7; }
        .rte-table-menu button:disabled { opacity: .35; cursor: default; }
        .rte-table-menu .rte-table-create { grid-column: 1 / -1; background: #6b57bd; color: #fff; border-color: #6b57bd; font-weight: 700; }
        .rte-btn.on { background: var(--panel-hover); color: var(--accent); }
        .rte-btn:disabled { opacity: 0.3; cursor: default; }
        .rte-div { width: 1px; height: 18px; background: var(--border-soft); margin: 0 5px; flex-shrink: 0; }
        .rte-swatch { position: absolute; bottom: 3px; left: 50%; transform: translateX(-50%);
          width: 13px; height: 2.5px; border-radius: 2px; }

        .rte-pop-wrap { position: relative; }
        .rte-pop {
          position: absolute; top: 34px; left: 0; z-index: 30;
          background: var(--panel); border: 1px solid var(--border);
          border-radius: 10px; padding: 5px; display: flex; flex-direction: column; gap: 1px;
          box-shadow: 0 10px 28px rgba(0,0,0,0.18); min-width: 74px;
        }
        .rte-pop button {
          border: none; background: none; border-radius: 6px; padding: 5px 9px;
          color: var(--text); cursor: pointer; font-size: 13px; text-align: left;
          display: flex; align-items: center; gap: 7px;
        }
        .rte-pop button:hover { background: var(--panel-hover); }
        .rte-pop button.on { background: var(--panel-hover); color: var(--accent); font-weight: 600; }
        .rte-pop-color { flex-direction: row; flex-wrap: wrap; width: 118px; }
        .rte-pop-color button { padding: 5px; }
        .rte-dot { width: 18px; height: 18px; border-radius: 50%; display: block;
          border: 1px solid rgba(0,0,0,0.12); }

        .rte-find {
          display: flex; align-items: center; gap: 7px; flex-wrap: wrap;
          padding: 7px 9px; border-bottom: 1px solid var(--border-soft);
          background: var(--panel-alt); flex-shrink: 0;
        }
        .rte-find input {
          height: 30px; border: 1px solid var(--border); border-radius: 8px;
          background: var(--panel); color: var(--text); font-size: 13px; padding: 0 9px;
          outline: none; width: 130px;
        }
        .rte-find input:focus { border-color: var(--accent); }
        .rte-find button {
          height: 30px; padding: 0 11px; border: 1px solid var(--border); border-radius: 8px;
          background: var(--panel); color: var(--text); font-size: 12.5px; cursor: pointer;
        }
        .rte-find button:hover { background: var(--panel-hover); }
        .rte-findclose { width: 30px; padding: 0 !important; display: flex;
          align-items: center; justify-content: center; }
        .rte-findmsg { font-size: 12px; color: var(--text-faint); }

        .rte-body { flex: 1; min-height: 0; overflow-y: auto; padding: 20px 24px 40px; }
        /* 字體／字級／字重／行距刻意跟 ProjectFilesPanel 的 .pf-doc 完全一致。
           在此之前這裡沒有宣告 font-family，會繼承成 --font-body（黑體），而
           閱讀模式是襯線——同一份文件在兩個模式下長得不一樣，切換時整段文字
           會跳掉。對齊之後，編輯看到的就是最後讀到的樣子。 */
        /* max-width 與 margin:0 auto 跟 .pf-doc 對齊——面板最大化或左欄收合時
           編輯區也會變得很寬，不限寬的話一行會拉得比閱讀模式長很多，切換模式
           就會看到整段重新斷行。 */
        .rte-body .ProseMirror { outline: none; min-height: 100%;
          /* PfLiningNum 在 ProjectFilesPanel 裡宣告（@font-face 是整份文件共用），
             這個編輯器只會出現在那個面板內，所以直接引用。閱讀模式跟編輯模式
             的字體必須完全一樣，切換時才不會跳動。 */
          font-family: "PfLiningNum", Georgia, "Times New Roman", "Noto Serif TC", serif;
          font-variant-numeric: lining-nums;
          font-size: 18px; font-weight: 500; line-height: 1.85; color: var(--text);
          max-width: 74ch; margin: 0 auto; }
        .rte-body .ProseMirror > *:first-child { margin-top: 0; }
        .rte-body .ProseMirror p { margin: 0 0 0.9em; }
        .rte-body .ProseMirror strong { font-weight: 800; }
        .rte-body .ProseMirror h1 { font-size: 1.85em; font-weight: 800; margin: 1.3em 0 0.45em; }
        .rte-body .ProseMirror h2 { font-size: 1.5em; font-weight: 800; margin: 1.25em 0 0.4em; }
        .rte-body .ProseMirror h3 { font-size: 1.22em; font-weight: 800; margin: 1.2em 0 0.35em; }
        .rte-body .ProseMirror ul { list-style: disc; padding-left: 1.5em; margin: 0 0 0.9em; }
        .rte-body .ProseMirror ol { padding-left: 1.5em; margin: 0 0 0.9em; }
        .rte-body .ProseMirror li { margin-bottom: 0.3em; }
        .rte-body .ProseMirror blockquote { margin: 0 0 0.9em; padding-left: 1em;
          border-left: 3px solid var(--border); color: var(--text-muted); }
        .rte-body .ProseMirror code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.87em; background: var(--panel-alt); padding: 2px 5px; border-radius: 5px; }
        .rte-body .ProseMirror pre { background: var(--panel-alt); padding: 13px 15px;
          border-radius: 10px; overflow-x: auto; margin: 0 0 0.9em; }
        .rte-body .ProseMirror pre code { background: none; padding: 0; }
        .rte-body .ProseMirror hr { border: none; border-top: 1px solid var(--border); margin: 1.5em 0; }
        .rte-body .ProseMirror a { color: var(--accent); text-decoration: underline; }
        .rte-body .ProseMirror .tableWrapper { overflow-x: auto; margin: 0 0 1.2em; border: 1px solid #e9e9ed;
          border-radius: 18px; background: #fff; overscroll-behavior-x: contain; }
        .rte-body .ProseMirror table { border-collapse: separate; border-spacing: 0; table-layout: fixed;
          width: 100%; margin: 0; color: #29292d; font-family: Arial, "Noto Sans TC", sans-serif; font-size: 18px; line-height: 1.55; }
        .rte-body .ProseMirror td, .rte-body .ProseMirror th { min-width: 90px; padding: 15px 18px;
          border: 0; border-right: 1px solid #eeeeef; border-bottom: 1px solid #e9e9ed; position: relative;
          text-align: left; vertical-align: top; overflow-wrap: anywhere; background: #fff; font-weight: 400; }
        .rte-body .ProseMirror th { background: #f0f0f1; font-weight: 700; }
        .rte-body .ProseMirror tr > :last-child { border-right: 0; }
        .rte-body .ProseMirror tr:last-child > * { border-bottom: 0; }
        .rte-body .ProseMirror td > p, .rte-body .ProseMirror th > p { margin: 0; min-height: 1.55em; }
        .rte-body .ProseMirror .selectedCell::after { content: ""; position: absolute; inset: 0; background: #7665ce22; pointer-events: none; }
        @media (max-width: 600px) {
          .rte-body .ProseMirror td, .rte-body .ProseMirror th { padding: 12px 10px; }
        }
        .rte-body::-webkit-scrollbar { width: 6px; }
        .rte-body::-webkit-scrollbar-track { background: transparent; }
        .rte-body::-webkit-scrollbar-thumb { background: var(--text-dim); border-radius: 3px; }
      `}</style>
    </div>
  );
}
