import { JSDOM } from "jsdom";
import { appendAiQuote, sentenceBounds, sentenceRange, selectionSnapshot, sentenceToolbarPosition } from "../lib/aiSentenceSelection";

let dom, document;
beforeEach(() => { dom = new JSDOM('<main><div data-ai-selectable tabindex="-1" id="answer"></div></main>'); document = dom.window.document; });
afterEach(() => dom.window.close());
const answer = html => { const root = document.getElementById("answer"); root.innerHTML = html; return root; };

test.each([
  ["First sentence. Another one! Last?", 18, "Another one!"],
  ["  今天天氣好。明天呢？出門吧！", 9, "明天呢？"],
  ['She said, "Try it!" Next.', 12, 'She said, "Try it!"'],
  ["Dr. Lee paid 3.14 dollars. Thanks!", 10, "Dr. Lee paid 3.14 dollars."],
  ["One line\nSecond line without a period", 14, "Second line without a period"],
  ["Hello 😀 world. Next.", 8, "Hello 😀 world."],
  ["Stop?! Then go.", 3, "Stop?!"],
  ["Only one sentence", 100, "Only one sentence"],
])("finds sentence boundaries: %s", (text, offset, expected) => {
  const bounds = sentenceBounds(text, offset); expect(bounds.text).toBe(expected); expect(text.slice(bounds.start, bounds.end)).toBe(expected);
});
test("empty text cannot create a selection", () => expect(sentenceBounds(" \n ", 0)).toBeNull());

test("real DOM Range spans strong/em and soft Markdown line breaks", () => {
  const root = answer('<p>First. Learn <strong>English <em>every</em> day</strong>\nat home! Next.</p><p>Other paragraph.</p>');
  const range = sentenceRange(root, root.querySelector("em").firstChild, 2);
  expect(range.toString()).toBe("Learn English every day\nat home!");
  expect(range.startContainer).toBe(root.querySelector("p").firstChild); expect(range.startOffset).toBe(7);
  expect(range.endContainer).toBe(root.querySelector("p").lastChild);
  expect(selectionSnapshot(root.parentElement, range).text).toBe("Learn English every day\nat home!");
});
test("adjacent paragraphs never become one sentence", () => {
  const root = answer("<p>Paragraph with no stop</p><p>Next paragraph ends here.</p>");
  expect(sentenceRange(root, root.querySelector("p").firstChild, 3).toString()).toBe("Paragraph with no stop");
});
test("nested lists, breaks, links and code are hard boundaries", () => {
  const root = answer('<ul><li>Parent sentence<ul><li>Nested item.</li></ul></li></ul><p>Before<br>After break. Read <a href="#">a link</a> safely. Type <code>run()</code> next.</p>');
  expect(sentenceRange(root, root.querySelector("li").firstChild, 3).toString()).toBe("Parent sentence");
  const p = root.querySelector("p");
  expect(sentenceRange(root, p.firstChild, 3).toString()).toBe("Before");
  expect(sentenceRange(root, p.childNodes[2], 2).toString()).toBe("After break.");
  expect(sentenceRange(root, root.querySelector("a").firstChild, 2)).toBeNull();
  expect(sentenceRange(root, root.querySelector("code").firstChild, 2)).toBeNull();
  const mixed = document.createRange(); mixed.selectNodeContents(p); expect(selectionSnapshot(root.parentElement, mixed)).toBeNull();
});
test("native selection never crosses into another answer", () => {
  const root = answer("<p>First sentence.</p><p>Second sentence.</p>");
  const range = document.createRange(); range.selectNodeContents(root); expect(selectionSnapshot(root.parentElement, range).text).toBe("First sentence.\nSecond sentence.");
  const next = document.createElement("div"); next.dataset.aiSelectable = ""; next.textContent = "Elsewhere"; root.parentElement.append(next);
  range.setStart(root.firstChild.firstChild, 0); range.setEnd(next.firstChild, 4); expect(selectionSnapshot(root.parentElement, range)).toBeNull();
});
test("element boundary offset resolves the next inline text node", () => {
  const root = answer("<p>First. <strong>Second sentence.</strong> Last.</p>"); expect(sentenceRange(root, root.firstChild, 1).toString()).toBe("Second sentence.");
});
test("toolbar clamps both edges of keyboard-reduced viewport", () => {
  const view = { left: 20, top: 40, width: 320, height: 240 };
  for (const rect of [{ left: -200, top: 42, width: 20, bottom: 60 }, { left: 600, top: 270, width: 20, bottom: 290 }]) {
    const position = sentenceToolbarPosition(rect, { width: 220, height: 80 }, view);
    expect(position.left).toBeGreaterThanOrEqual(28); expect(position.left + 220).toBeLessThanOrEqual(332);
    expect(position.top).toBeGreaterThanOrEqual(48); expect(position.top + 80).toBeLessThanOrEqual(272);
  }
});
test("quote preserves draft and normalizes selected newlines for single-line input", () => {
  expect(appendAiQuote("My draft", "This is\n bold text.")).toBe("My draft 「This is bold text.」 ");
  expect(appendAiQuote("My draft  ", "Selected.")).toBe("My draft  「Selected.」 ");
  expect(appendAiQuote("", "中文句子。")).toBe("「中文句子。」 ");
  expect(appendAiQuote("Do not lose me", "  ")).toBe("Do not lose me");
});
