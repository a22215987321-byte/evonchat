import { Schema } from '@tiptap/pm/model';
import { JSDOM } from 'jsdom';
import { formattingClickTarget, formattingLineRange } from '../lib/formattingEditorSelection';

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { content: 'inline*', group: 'block' },
    heading: { content: 'inline*', group: 'block' },
    bulletList: { content: 'listItem+', group: 'block' },
    listItem: { content: 'paragraph block*' },
    codeBlock: { content: 'text*', group: 'block', code: true, marks: '' },
    hardBreak: { inline: true, group: 'inline', selectable: false },
    text: { group: 'inline' },
  },
  marks: { bold: {}, italic: {} },
});
const text = (value, marks) => schema.text(value, marks);
const node = (name, children) => schema.nodes[name].create(null, children);
const doc = (...children) => node('doc', children);
const paragraph = (...children) => node('paragraph', children);

test('plain and visually wrapped paragraphs select their entire text without altering marks', () => {
  const document = doc(paragraph(text('Start '), text('bold', [schema.marks.bold.create()]), text(' finish')));
  const before = document.toJSON();
  for (const pos of [1, 4, 8, 18]) expect(formattingLineRange(document, pos)).toEqual({ from: 1, to: 18, blockFrom: 1, blockTo: 18 });
  expect(document.toJSON()).toEqual(before);
});

test('hard breaks separate logical lines and choose the right side of each boundary', () => {
  const document = doc(paragraph(text('One'), node('hardBreak'), text('Two'), node('hardBreak'), text('Three')));
  expect(formattingLineRange(document, 1)).toMatchObject({ from: 1, to: 4 });
  expect(formattingLineRange(document, 4)).toMatchObject({ from: 1, to: 4 });
  expect(formattingLineRange(document, 5)).toMatchObject({ from: 5, to: 8 });
  expect(formattingLineRange(document, 8)).toMatchObject({ from: 5, to: 8 });
  expect(formattingLineRange(document, 9)).toMatchObject({ from: 9, to: 14 });
});

test('empty paragraphs and empty hard-break lines return a valid empty selection', () => {
  expect(formattingLineRange(doc(paragraph()), 1)).toEqual({ from: 1, to: 1, blockFrom: 1, blockTo: 1 });
  const document = doc(paragraph(node('hardBreak'), node('hardBreak'), text('Text'), node('hardBreak')));
  expect(formattingLineRange(document, 1)).toMatchObject({ from: 1, to: 1 });
  expect(formattingLineRange(document, 2)).toMatchObject({ from: 2, to: 2 });
  expect(formattingLineRange(document, 8)).toMatchObject({ from: 8, to: 8 });
});

test('list items and headings select their own textblock rather than adjacent siblings', () => {
  const document = doc(node('heading', text('Heading')), node('bulletList', [node('listItem', paragraph(text('First'))), node('listItem', paragraph(text('Second')))]));
  const positions = [];
  document.descendants((current, pos) => { if (current.isTextblock) positions.push([current.textContent, pos + 1]); });
  for (const [value, pos] of positions) expect(formattingLineRange(document, pos + 2)).toEqual({ from: pos, to: pos + value.length, blockFrom: pos, blockTo: pos + value.length });
});

test('invalid positions and code blocks cannot trigger accidental formatting', () => {
  const document = doc(paragraph(text('A')), node('codeBlock', text('const value = 1;')));
  for (const pos of [-1, .5, NaN, Infinity, document.content.size + 1]) expect(formattingLineRange(document, pos)).toBeNull();
  expect(formattingLineRange(document, 5)).toBeNull();
  expect(formattingLineRange(null, 0)).toBeNull();
});

test('positions at paragraph document boundaries resolve to the adjacent textblock', () => {
  const document = doc(paragraph(text('First')), paragraph(text('Next')));
  expect(formattingLineRange(document, 0)).toMatchObject({ from: 1, to: 6 });
  expect(formattingLineRange(document, 7)).toMatchObject({ from: 8, to: 12 });
  expect(formattingLineRange(document, document.content.size)).toMatchObject({ from: 8, to: 12 });
});

function clickFixture() {
  const dom = new JSDOM('<div class="rte-body"><div class="ProseMirror"><p>Hello world</p><p>Second line</p></div></div>', { pretendToBeVisual: true });
  const container = dom.window.document.querySelector('.rte-body'), host = container.firstElementChild, blocks = [...host.children];
  const rect = (left, top, right, bottom) => ({ left, top, right, bottom, width: right - left, height: bottom - top });
  container.getBoundingClientRect = () => rect(10, 10, 310, 400);
  host.getBoundingClientRect = () => rect(30, 30, 290, 400);
  blocks.forEach((block, index) => {
    block.style.lineHeight = '30px';
    block.getBoundingClientRect = () => rect(30, 30 + index * 50, 290, 60 + index * 50);
  });
  const document = doc(paragraph(text('Hello world')), paragraph(text('Second line')));
  dom.window.Range.prototype.getClientRects = function () {
    const index = blocks.indexOf(this.startContainer.parentElement);
    return [rect(30 + this.startOffset * 10, 30 + index * 50, 30 + this.endOffset * 10, 60 + index * 50)];
  };
  const view = {
    dom: host, state: { doc: document },
    posAtDOM: (block, offset) => (block === blocks[0] ? 1 : 14) + (offset ? 11 : 0),
    posAtCoords: ({ left, top }) => ({ pos: (top >= 80 ? 14 : 1) + Math.max(0, Math.min(11, Math.round((left - 30) / 10))) }),
    domAtPos: pos => pos <= 12 ? { node: blocks[0].firstChild, offset: Math.max(0, pos - 1) } : { node: blocks[1].firstChild, offset: Math.max(0, pos - 14) },
  };
  return { dom, view, blocks, container };
}

test('clicks on visible letters are distinguished from spaces and paragraph-side whitespace', () => {
  const { dom, view, blocks } = clickFixture();
  expect(formattingClickTarget(view, { clientX: 53, clientY: 44, target: blocks[0] })).toMatchObject({ from: 1, to: 12, blank: false, block: blocks[0] });
  expect(formattingClickTarget(view, { clientX: 85, clientY: 44, target: blocks[0] })).toMatchObject({ from: 1, to: 12, blank: true });
  expect(formattingClickTarget(view, { clientX: 230, clientY: 44, target: blocks[0] })).toMatchObject({ from: 1, to: 12, blank: true });
  dom.window.close();
});

test('gutter and nearby paragraph gap clicks select the nearest line; distant empty space does not', () => {
  const { dom, view, container } = clickFixture();
  expect(formattingClickTarget(view, { clientX: 18, clientY: 90, target: container })).toMatchObject({ from: 14, to: 25, blank: true });
  expect(formattingClickTarget(view, { clientX: 180, clientY: 65, target: container })).toMatchObject({ from: 1, to: 12, blank: true });
  expect(formattingClickTarget(view, { clientX: 180, clientY: 75, target: container })).toMatchObject({ from: 14, to: 25, blank: true });
  expect(formattingClickTarget(view, { clientX: 180, clientY: 300, target: container })).toBeNull();
  expect(formattingClickTarget(view, { clientX: 500, clientY: 90, target: container })).toBeNull();
  expect(formattingClickTarget(view, { clientX: 100, clientY: 90, target: dom.window.document.body })).toBeNull();
  dom.window.close();
});

test('stale DOM mappings and non-coordinate activations do not select unrelated content', () => {
  const { dom, view, blocks } = clickFixture();
  expect(formattingClickTarget(view, { clientX: NaN, clientY: 44, target: blocks[0] })).toBeNull();
  view.posAtDOM = () => { throw new Error('Detached'); };
  expect(formattingClickTarget(view, { clientX: 100, clientY: 44, target: blocks[0] })).toBeNull();
  dom.window.close();
});
