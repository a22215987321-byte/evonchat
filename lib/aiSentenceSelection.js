const BLOCKS = "p,li,h1,h2,h3,h4,h5,h6,blockquote,td,th";
export const AI_SELECTION_EXCLUDED = "a,pre,code,button,input,textarea,select,form,[contenteditable='true'],[data-ai-selection-ignore]";

const elementOf = node => node?.nodeType === 1 ? node : node?.parentElement;

export function isSelectableAiNode(root, node) {
  const element = elementOf(node);
  return Boolean(root && element && root.contains(element) && !element.closest(AI_SELECTION_EXCLUDED));
}

function endsSentence(text, index) {
  const char = text[index];
  if (char !== ".") return /[!?。！？]/.test(char);
  if (/\d/.test(text[index - 1] || "") && /\d/.test(text[index + 1] || "")) return false;
  if (/[A-Za-z0-9]/.test(text[index + 1] || "")) return false;
  const before = text.slice(0, index);
  if (/\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|e\.g|i\.e)$/i.test(before)) return false;
  if (/\b(?:[A-Za-z]\.)+[A-Za-z]$/.test(before)) return false;
  return true;
}

// UTF-16 offsets intentionally match DOM Range offsets, including emoji.
export function sentenceBounds(text, offset) {
  if (typeof text !== "string" || !text.trim()) return null;
  const spans = [];
  const add = (start, end) => {
    while (start < end && /\s/.test(text[start])) start++;
    while (end > start && /\s/.test(text[end - 1])) end--;
    if (start < end) spans.push({ start, end, text: text.slice(start, end) });
  };
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\n") { add(start, i); start = i + 1; continue; }
    if (!endsSentence(text, i)) continue;
    let end = i + 1;
    while (end < text.length && /[.!?。！？"'”’」』）)\]】]/.test(text[end])) end++;
    add(start, end);
    start = end;
    i = end - 1;
  }
  add(start, text.length);
  const point = Math.max(0, Math.min(Number.isFinite(offset) ? offset : 0, text.length));
  return spans.find(span => point < span.end) || spans.at(-1) || null;
}

function blockText(block) {
  let text = "";
  const nodes = [];
  const boundary = () => { if (!text.endsWith("\n")) text += "\n"; };
  const visit = node => {
    if (node.nodeType === 3) {
      nodes.push({ node, start: text.length, end: text.length + node.data.length });
      // Markdown soft line breaks remain in the same visual paragraph.
      // Equal-length spaces preserve the DOM's UTF-16 coordinate mapping.
      text += node.data.replace(/[\r\n]/g, " ");
    } else if (node.nodeType === 1) {
      // Links, inline code and nested paragraphs are boundaries, never part of
      // a generated selection. Ordinary inline emphasis remains continuous.
      if (node !== block && (node.matches(AI_SELECTION_EXCLUDED) || node.matches(BLOCKS) || node.tagName === "BR")) { boundary(); return; }
      node.childNodes.forEach(visit);
    }
  };
  visit(block);
  return { text, nodes };
}

function pointOffset(model, node, offset, document) {
  const exact = model.nodes.find(entry => entry.node === node);
  if (exact) return exact.start + Math.min(Math.max(0, offset), node.data.length);
  const point = document.createRange();
  try { point.setStart(node, offset); point.collapse(true); } catch { return null; }
  for (const entry of model.nodes) {
    const start = document.createRange();
    start.setStart(entry.node, 0); start.collapse(true);
    if (point.compareBoundaryPoints(0, start) <= 0) return entry.start;
  }
  return model.text.length;
}

export function sentenceRange(root, node, offset) {
  if (!isSelectableAiNode(root, node)) return null;
  const element = elementOf(node);
  const nearestBlock = element.closest(BLOCKS);
  const block = nearestBlock && root.contains(nearestBlock) ? nearestBlock : root;
  const model = blockText(block);
  const point = pointOffset(model, node, offset, root.ownerDocument);
  if (point === null) return null;
  const bounds = sentenceBounds(model.text, point);
  if (!bounds) return null;
  const first = model.nodes.find(entry => entry.end > bounds.start);
  const last = model.nodes.find(entry => entry.start < bounds.end && entry.end >= bounds.end);
  if (!first || !last) return null;
  const range = root.ownerDocument.createRange();
  range.setStart(first.node, bounds.start - first.start);
  range.setEnd(last.node, bounds.end - last.start);
  return range;
}

export function selectionSnapshot(container, range) {
  if (!range || range.collapsed) return null;
  const startElement = elementOf(range.startContainer);
  const host = startElement?.closest("[data-ai-selectable]");
  if (!host || !container?.contains(host) || !host.contains(range.endContainer)) return null;
  if (!isSelectableAiNode(host, range.startContainer) || !isSelectableAiNode(host, range.endContainer)) return null;
  // Native selections may span paragraphs, but must not consume links, code,
  // or controls that have independent interaction and copy behavior.
  const fragment = range.cloneContents();
  if (fragment.querySelector(AI_SELECTION_EXCLUDED)) return null;
  let text = "";
  const breakLine = () => { if (text && !text.endsWith("\n")) text += "\n"; };
  const read = node => {
    if (node.nodeType === 3) { text += node.data; return; }
    const block = node.nodeType === 1 && node.matches(BLOCKS);
    if (block || node.nodeName === "BR") breakLine();
    node.childNodes.forEach(read);
    if (block) breakLine();
  };
  read(fragment);
  text = text.trim();
  return text ? { host, range: range.cloneRange(), text } : null;
}

export function caretAtPoint(document, x, y) {
  if (document.caretPositionFromPoint) {
    const point = document.caretPositionFromPoint(x, y);
    if (point) return { node: point.offsetNode, offset: point.offset };
  }
  const range = document.caretRangeFromPoint?.(x, y);
  return range ? { node: range.startContainer, offset: range.startOffset } : null;
}

export function sentenceToolbarPosition(rect, size, viewport) {
  const margin = 8;
  const width = Math.min(size.width, Math.max(0, viewport.width - margin * 2));
  const height = Math.min(size.height, Math.max(0, viewport.height - margin * 2));
  const minLeft = viewport.left + margin, minTop = viewport.top + margin;
  const maxLeft = Math.max(minLeft, viewport.left + viewport.width - margin - width);
  const maxTop = Math.max(minTop, viewport.top + viewport.height - margin - height);
  const above = rect.top - height - 10;
  return {
    left: Math.max(minLeft, Math.min(rect.left + rect.width / 2 - width / 2, maxLeft)),
    top: Math.max(minTop, Math.min(above >= minTop ? above : rect.bottom + 10, maxTop)),
    maxWidth: Math.max(0, viewport.width - margin * 2),
  };
}

// The existing composer is a single-line input: keep the quote readable there
// and preserve the draft verbatim instead of silently discarding its text.
export function appendAiQuote(draft, selectedText) {
  const text = String(selectedText || "").replace(/\s+/g, " ").trim();
  if (!text) return draft || "";
  return `${draft || ""}${draft && !/\s$/.test(draft) ? " " : ""}「${text}」 `;
}
