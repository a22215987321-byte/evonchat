const TEXT_BLOCKS = 'p,h1,h2,h3,h4,h5,h6,pre';

// A line is delimited by an explicit hard break. A paragraph that merely wraps
// on a narrow screen stays one selection, independent of viewport width.
export function formattingLineRange(doc, pos) {
  if (!doc || !Number.isInteger(pos) || pos < 0 || pos > doc.content.size) return null;
  let resolved = doc.resolve(pos);
  if (!resolved.parent.isTextblock) {
    const next = doc.nodeAt(pos);
    if (next?.isTextblock) resolved = doc.resolve(pos + 1);
    else if (pos > 0 && doc.resolve(pos - 1).parent.isTextblock) resolved = doc.resolve(pos - 1);
    else return null;
  }
  const node = resolved.parent;
  if (node.type.spec.code) return null;
  const blockFrom = resolved.start(), blockTo = resolved.end();
  let from = blockFrom, to = blockTo, ended = false;
  node.forEach((child, offset) => {
    if (ended || !['hardBreak', 'hard_break'].includes(child.type.name)) return;
    if (offset < resolved.parentOffset) from = blockFrom + offset + child.nodeSize;
    else { to = blockFrom + offset; ended = true; }
  });
  return { from, to, blockFrom, blockTo };
}

function visibleRect(node) {
  const rect = node.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? rect : null;
}

function textEdge(node, last) {
  if (!node) return null;
  if (node.nodeType === 3) return { node, offset: last ? node.nodeValue.length : 0 };
  const children = [...node.childNodes];
  if (last) children.reverse();
  for (const child of children) {
    const result = textEdge(child, last);
    if (result) return result;
  }
  return null;
}

function nearTextPoint(node, offset) {
  if (node?.nodeType === 3) return [{ node, offset }];
  return [textEdge(node?.childNodes?.[offset], false), textEdge(node?.childNodes?.[offset - 1], true)].filter(Boolean);
}

function hitsTextGlyph(view, block, pos, x, y) {
  const document = view.dom.ownerDocument, points = [];
  // Both browser caret APIs are supported; Safari exposes caretRangeFromPoint.
  const caret = document.caretPositionFromPoint?.(x, y);
  if (caret) points.push(...nearTextPoint(caret.offsetNode, caret.offset));
  else {
    const range = document.caretRangeFromPoint?.(x, y);
    if (range) points.push(...nearTextPoint(range.startContainer, range.startOffset));
  }
  for (const at of [pos - 1, pos, pos + 1]) {
    if (at < 0 || at > view.state.doc.content.size) continue;
    try { const point = view.domAtPos(at); points.push(...nearTextPoint(point.node, point.offset)); } catch { /* A detached node has no DOM position. */ }
  }
  for (const point of points) {
    if (!block.contains(point.node)) continue;
    for (const offset of [point.offset - 1, point.offset]) {
      const character = point.node.nodeValue[offset];
      if (!character || /[\s\u200b]/u.test(character)) continue;
      const range = document.createRange();
      range.setStart(point.node, offset); range.setEnd(point.node, offset + 1);
      const hit = [...range.getClientRects()].some(rect => rect.width > 0 && rect.height > 0
        && x >= rect.left - .25 && x <= rect.right + .25 && y >= rect.top && y <= rect.bottom);
      range.detach?.();
      if (hit) return true;
    }
  }
  return false;
}

// Read DOM geometry only. The caller owns transactions, pointer movement,
// composition and scrolling guards; this function never changes selection.
export function formattingClickTarget(view, { clientX: x, clientY: y, target } = {}) {
  if (!view?.dom || !view.state?.doc || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const host = view.dom, container = host.closest('.rte-body') || host;
  if (!target || !container.contains(target)) return null;
  const frame = visibleRect(container);
  if (!frame || x < frame.left || x > frame.right || y < frame.top || y > frame.bottom) return null;
  const element = target.nodeType === 1 ? target : target.parentElement;
  // Cell padding belongs to that cell, never to a neighbouring paragraph in
  // another column at the same vertical position.
  const cell = element?.closest('td,th');
  const searchRoot = cell && host.contains(cell) ? cell : host;
  const direct = element?.closest(TEXT_BLOCKS);
  let block = null, rect = null, distance = Infinity;
  const directRect = direct && host.contains(direct) ? visibleRect(direct) : null;
  if (directRect && y >= directRect.top && y <= directRect.bottom) {
    block = direct; rect = directRect; distance = 0;
  }
  // Text clicks are the common path: avoid measuring an entire long document.
  for (const candidate of block ? [] : searchRoot.querySelectorAll(TEXT_BLOCKS)) {
    const box = visibleRect(candidate);
    if (!box) continue;
    const dy = Math.max(box.top - y, y - box.bottom, 0);
    if (dy > 18 || dy > distance) continue;
    const style = host.ownerDocument.defaultView?.getComputedStyle(candidate);
    const lineHeight = Number.parseFloat(style?.lineHeight) || Number.parseFloat(style?.fontSize) * 1.5 || 24;
    const tolerance = Math.min(18, Math.max(8, lineHeight / 2));
    if (dy > tolerance || dy > distance || (dy === distance && candidate !== direct)) continue;
    block = candidate; rect = box; distance = dy;
  }
  if (!block) return null;
  let blockFrom, blockTo, hit;
  try {
    blockFrom = view.posAtDOM(block, 0);
    blockTo = view.posAtDOM(block, block.childNodes.length);
    hit = view.posAtCoords({ left: Math.max(rect.left + 1, Math.min(rect.right - 1, x)), top: Math.max(rect.top + 1, Math.min(rect.bottom - 1, y)) });
  } catch { return null; }
  const pos = Math.max(blockFrom, Math.min(blockTo, hit?.pos ?? blockFrom));
  const range = formattingLineRange(view.state.doc, pos);
  if (!range || range.blockFrom !== blockFrom) return null;
  return { ...range, blank: !hitsTextGlyph(view, block, pos, x, y), block };
}
