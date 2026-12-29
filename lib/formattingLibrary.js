import { byteLen, FILE_MAX_BYTES, PROJECT_CAPACITY_BYTES } from "./projectFilesShared";
import createDOMPurify from "dompurify";

export const FORMATTING_LIBRARY = "formatting";
export const DEFAULT_FORMATTING_NAME = "未命名.txt";
const htmlCleaners = new WeakMap();
const MAX_TABLE_SPAN = 100;
const MAX_COLUMN_WIDTH = 2000;

export function textToEditorHtml(value = "") {
  const text = String(value).replace(/\r\n?/g, "\n");
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return `<p>${escaped.replace(/\n/g, "<br>")}</p>`;
}

// Work only inside a detached template. Markup is never attached or executed;
// TXT keeps words, paragraph breaks, list markers and table cell separators.
export function editorHtmlToText(html, documentRef = typeof document === "undefined" ? null : document) {
  if (!documentRef) throw new Error("無法讀取文字內容");
  const template = documentRef.createElement("template");
  template.innerHTML = String(html || "");
  const blocks = new Set(["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE", "SECTION", "ARTICLE"]);
  const ignored = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "IFRAME", "OBJECT", "SVG", "MATH"]);
  function walk(node) {
    if (node.nodeType === 3) return node.nodeValue || "";
    if (node.nodeType !== 1 && node.nodeType !== 11) return "";
    const tag = node.tagName;
    if (ignored.has(tag)) return "";
    if (tag === "BR") return "\n";
    if (tag === "HR") return "\n\n";
    if (tag === "UL" || tag === "OL") {
      let index = Number.parseInt(node.getAttribute("start") || "1", 10);
      if (!Number.isFinite(index)) index = 1;
      return [...node.children].filter(child => child.tagName === "LI")
        .map(child => (tag === "OL" ? `${index++}. ` : "• ") + [...child.childNodes].map(walk).join("").replace(/\n+$/, ""))
        .join("\n") + "\n\n";
    }
    if (tag === "TR") return [...node.children].map(child => walk(child).replace(/\n+$/, "")).join("\t") + "\n";
    const value = [...node.childNodes].map(walk).join("");
    return value + (blocks.has(tag) ? "\n\n" : "");
  }
  // Only remove the paragraph delimiter added by the final block. Explicit BR
  // line breaks and spaces inside the final paragraph remain part of the TXT.
  let result = [...template.content.childNodes].map(walk).join("");
  const last = template.content.lastElementChild;
  if (last && (blocks.has(last.tagName) || last.tagName === "UL" || last.tagName === "OL") && result.endsWith("\n\n")) result = result.slice(0, -2);
  return result.replace(/\u00a0/g, " ").replace(/\r\n?/g, "\n");
}

// Preserve only the formatting supported by this editor. The TXT remains the
// canonical text; this optional sidecar never becomes executable page markup.
export function sanitizeFormattingHtml(html, documentRef = typeof document === "undefined" ? null : document) {
  const view = documentRef?.defaultView;
  if (!view) throw new Error("無法讀取文字格式");
  let cleaner = htmlCleaners.get(view);
  if (!cleaner) { cleaner = createDOMPurify(view); htmlCleaners.set(view, cleaner); }
  const safe = cleaner.sanitize(String(html || ""), {
    ALLOWED_TAGS: ["p", "div", "br", "h1", "h2", "h3", "blockquote", "pre", "code", "ul", "ol", "li", "strong", "b", "em", "i", "u", "s", "strike", "span", "hr", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "colgroup", "col"],
    ALLOWED_ATTR: ["style", "start", "class", "colspan", "rowspan", "colwidth", "width", "align"], ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false,
    RETURN_TRUSTED_TYPE: false,
  });
  const template = documentRef.createElement("template"); template.innerHTML = safe;
  for (const node of template.content.querySelectorAll("[style],[start],[class],[colspan],[rowspan],[colwidth],[width],[align]")) {
    const cell = node.tagName === "TD" || node.tagName === "TH";
    if (node.hasAttribute("style")) {
      const size = node.style.fontSize, color = node.style.color, align = node.style.textAlign;
      const width = node.style.width, minWidth = node.style.minWidth;
      node.removeAttribute("style");
      if (/^\d+(?:\.\d+)?px$/.test(size) && Number.parseFloat(size) >= 1 && Number.parseFloat(size) <= 200) node.style.fontSize = size;
      if (/^(?:#[a-f\d]{3,8}|[a-z]+|(?:rgb|rgba|hsl|hsla)\([\d\s.,%+\-/]+\))$/i.test(color)) node.style.color = color;
      if ((["P", "H1", "H2", "H3"].includes(node.tagName) || cell) && ["left", "center", "right", "justify"].includes(align)) node.style.textAlign = align;
      // Tiptap regenerates the table's total width from cells. Only retain
      // bounded individual COL widths; discard arbitrary layout/CSS URLs.
      if (node.tagName === "COL") for (const [property, value] of [["width", width], ["minWidth", minWidth]]) {
        if (/^\d+(?:\.\d+)?px$/.test(value) && Number.parseFloat(value) >= 1 && Number.parseFloat(value) <= MAX_COLUMN_WIDTH) node.style[property] = value;
      }
    }
    if (node.hasAttribute("start") && (node.tagName !== "OL" || !/^-?\d{1,7}$/.test(node.getAttribute("start")))) node.removeAttribute("start");
    if (node.hasAttribute("class")) {
      const wrapper = node.tagName === "DIV" && node.classList.contains("tableWrapper") && [...node.children].some(child => child.tagName === "TABLE");
      if (wrapper) node.setAttribute("class", "tableWrapper"); else node.removeAttribute("class");
    }
    for (const attribute of ["colspan", "rowspan"]) if (node.hasAttribute(attribute)) {
      const value = node.getAttribute(attribute);
      if (!cell || !/^\d{1,3}$/.test(value) || Number(value) < 1 || Number(value) > MAX_TABLE_SPAN) node.removeAttribute(attribute);
      else node.setAttribute(attribute, String(Number(value)));
    }
    if (node.hasAttribute("colwidth")) {
      const widths = node.getAttribute("colwidth").split(",").map(value => value.trim());
      const span = Number(node.getAttribute("colspan") || 1);
      if (!cell || widths.length !== span || widths.length > MAX_TABLE_SPAN || widths.some(value => !/^\d{1,4}$/.test(value) || Number(value) > MAX_COLUMN_WIDTH)) node.removeAttribute("colwidth");
      else node.setAttribute("colwidth", widths.map(Number).join(","));
    }
    if (node.hasAttribute("width")) {
      const value = node.getAttribute("width");
      if (node.tagName !== "COL" || !/^\d{1,4}$/.test(value) || Number(value) < 1 || Number(value) > MAX_COLUMN_WIDTH) node.removeAttribute("width");
      else node.setAttribute("width", String(Number(value)));
    }
    if (node.hasAttribute("align")) {
      const value = node.getAttribute("align").toLowerCase();
      if (cell && !node.style.textAlign && ["left", "center", "right"].includes(value)) node.style.textAlign = value;
      node.removeAttribute("align");
    }
  }
  return template.innerHTML;
}

export function formattingEditorHtml(file, documentRef = typeof document === "undefined" ? null : document) {
  const content = String(file?.content || "");
  if (typeof file?.editorHtml === "string" && file.editorHtml) {
    try {
      const html = sanitizeFormattingHtml(file.editorHtml, documentRef);
      // An older client can change TXT without clearing the sidecar. Never
      // restore stale words or formatting from a different version of its text.
      if (editorHtmlToText(html, documentRef) === content) return html;
    } catch { /* The escaped TXT is the safe backward-compatible fallback. */ }
  }
  return textToEditorHtml(content);
}

export function formattingDocumentForSave(html, documentRef = typeof document === "undefined" ? null : document) {
  const content = editorHtmlToText(html, documentRef);
  let editorHtml = "";
  const safe = sanitizeFormattingHtml(html, documentRef);
  const template = documentRef.createElement("template"); template.innerHTML = safe;
  if (content || template.content.querySelector("table")) {
    // Ordinary paragraphs and BRs are already represented losslessly in TXT.
    // Keep tables (including blank grids), headings/lists/marks/alignment
    // rather than discarding their meaning or turning cells into loose text.
    const formatted = template.content.querySelector("table,h1,h2,h3,blockquote,pre,code,ul,ol,li,strong,b,em,i,u,s,strike,hr,[style]");
    if (formatted && editorHtmlToText(safe, documentRef) === content) editorHtml = safe;
  }
  return { content, editorHtml, size: byteLen(content) + byteLen(editorHtml) };
}

export function formattingFilename(value) {
  let name = String(value || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").trim();
  name = name.replace(/\.[a-z0-9]{1,10}$/i, "").slice(0, 120).trim();
  return `${name || "未命名"}.txt`;
}

export function formattingFilenameFromContent(content, fallback = DEFAULT_FORMATTING_NAME) {
  // Keep the first English run on a single line. Chinese text and punctuation
  // delimit vocabulary/phrases; apostrophes and hyphens stay inside words.
  const phrase = String(content || "").match(/[A-Za-z]+(?:['’\-][A-Za-z]+)*(?:[ \t]+[A-Za-z]+(?:['’\-][A-Za-z]+)*)*/)?.[0];
  if (!phrase) return formattingFilename(fallback);
  const normalized = phrase.replace(/[ \t]+/g, " ");
  const bounded = normalized.length > 120
    ? normalized.slice(0, 121).replace(/\s+\S*$/, "").slice(0, 120)
    : normalized;
  return formattingFilename(bounded);
}

export function ownedProjectRows(rows, uid, projectId) {
  return rows.filter(row => row && row.uid === uid && row.projectId === projectId);
}

export function storedTextSize(row) {
  const declared = Number.isFinite(row?.size) && row.size >= 0 ? row.size : 0;
  const actual = byteLen(String(row?.content || "")) + byteLen(typeof row?.editorHtml === "string" ? row.editorHtml : "");
  return Math.max(declared, actual);
}

export function formattingCapacityError(rows, size, previousId = null) {
  if (size > FILE_MAX_BYTES) return "單檔上限 512 KB";
  const used = rows.filter(row => row.kind !== "folder" && row.id !== previousId).reduce((total, row) => total + storedTextSize(row), 0);
  return used + size > PROJECT_CAPACITY_BYTES ? "已達共用容量上限（5 MB）" : "";
}
