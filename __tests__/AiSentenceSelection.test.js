import React, { act, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import AiSentenceSelection from "../components/AiSentenceSelection";
import { appendAiQuote } from "../lib/aiSentenceSelection";
jest.mock("../lib/toast", () => ({ toast: jest.fn() }));
let dom, root, container, writeText, originalNavigator;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div><button id="outside">Outside</button>', { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  global.requestAnimationFrame = callback => setTimeout(callback, 0); global.cancelAnimationFrame = clearTimeout;
  originalNavigator = Object.getOwnPropertyDescriptor(global, "navigator"); writeText = jest.fn(async () => {});
  Object.defineProperty(global, "navigator", { configurable: true, value: { clipboard: { writeText } } });
  window.Range.prototype.getBoundingClientRect = () => ({ top: 180, bottom: 220, left: 40, right: 280, width: 240, height: 40 });
  window.HTMLElement.prototype.getBoundingClientRect = () => ({ top: 0, bottom: 80, left: 0, right: 220, width: 220, height: 80 });
  window.HTMLElement.prototype.attachEvent = function () {}; window.HTMLElement.prototype.detachEvent = function () {};
  container = document.getElementById("root"); root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close();
  if (originalNavigator) Object.defineProperty(global, "navigator", originalNavigator); else delete global.navigator;
  for (const key of ["window", "document", "IS_REACT_ACT_ENVIRONMENT", "requestAnimationFrame", "cancelAnimationFrame"]) delete global[key];
});
function Harness({ resetKey = "a", quote = () => {}, disabled = false }) {
  const listRef = useRef(null), fieldRef = useRef(null); const [draft, setDraft] = useState("Existing draft");
  return <><div ref={listRef}><div data-ai-selectable tabIndex={-1}>
    <p>Before. Learn <strong>English <em>every day</em></strong> at home! Next.</p><p>Another paragraph.</p>
    <pre><code>Untouched code.</code></pre><p><a href="#">Untouched link.</a></p>
  </div><p data-user-message>User text.</p></div><input ref={fieldRef} value={draft} aria-label="Composer" onChange={e => setDraft(e.target.value)} />
    <AiSentenceSelection rootRef={listRef} resetKey={resetKey} disabled={disabled} onQuote={text => { quote(text); setDraft(value => appendAiQuote(value, text)); fieldRef.current.focus(); }} /></>;
}
const render = async props => act(async () => root.render(<Harness {...props} />));
const toolbar = () => document.querySelector('[role="toolbar"]');
const tick = async () => act(async () => new Promise(resolve => setTimeout(resolve, 75)));
const click = async label => act(async () => Simulate.click([...toolbar().querySelectorAll("button")].find(el => el.textContent === label)));
const nativeEvent = async (element, type, options = {}) => {
  const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, ...options });
  for (const [key, value] of Object.entries(options)) if (!(key in event)) Object.defineProperty(event, key, { value });
  await act(async () => element.dispatchEvent(event)); return event;
};
const pointTo = node => { document.caretRangeFromPoint = () => { const range = document.createRange(); range.setStart(node, 2); range.collapse(true); return range; }; };
const doubleClick = async () => { const em = document.querySelector("em"); pointTo(em.firstChild); await nativeEvent(em, "dblclick", { button: 0, clientX: 100, clientY: 200 }); };
test("double-click expands inline sentence; copy is plain; quote preserves draft and focuses", async () => {
  const quote = jest.fn(); await render({ quote }); await doubleClick();
  expect(window.getSelection().toString()).toBe("Learn English every day at home!"); expect(toolbar().textContent).toBe("複製朗讀引用");
  expect(toolbar().querySelector('[aria-label="朗讀（尚未開放）"]').disabled).toBe(true);
  await click("複製"); expect(writeText).toHaveBeenCalledWith("Learn English every day at home!");
  await click("引用"); expect(quote).toHaveBeenCalledWith("Learn English every day at home!");
  const field = document.querySelector('[aria-label="Composer"]'); expect(field.value).toBe("Existing draft 「Learn English every day at home!」 ");
  expect(document.activeElement).toBe(field); expect(toolbar()).toBeNull(); expect(window.getSelection().toString()).toBe("");
});
test("native selection opens toolbar; outside, Escape, conversation reset and disabled clear", async () => {
  await render(); const text = document.querySelector("p").firstChild;
  const range = document.createRange(); range.setStart(text, 0); range.setEnd(text, 6); window.getSelection().addRange(range);
  document.dispatchEvent(new window.Event("selectionchange")); await tick(); expect(toolbar()).not.toBeNull();
  await nativeEvent(document.getElementById("outside"), "pointerdown"); expect(toolbar()).toBeNull();
  await doubleClick(); await act(async () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }))); expect(toolbar()).toBeNull();
  await doubleClick(); await render({ resetKey: "b" }); expect(toolbar()).toBeNull(); expect(window.getSelection().isCollapsed).toBe(true);
  await doubleClick(); await render({ resetKey: "b", disabled: true }); expect(toolbar()).toBeNull();
});
test("keyboard enters toolbar, skips disabled read and Escape returns to answer", async () => {
  await render(); await doubleClick();
  await act(async () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true })));
  expect(document.activeElement.textContent).toBe("複製");
  await act(async () => document.activeElement.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true })));
  expect(document.activeElement.textContent).toBe("引用");
  await act(async () => document.activeElement.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));
  expect(toolbar()).toBeNull(); expect(document.activeElement.hasAttribute("data-ai-selectable")).toBe(true);
});
test("touch double-tap expands; dragging and cancellation never prevent native scrolling", async () => {
  await render(); const em = document.querySelector("em"); pointTo(em.firstChild);
  const options = { pointerType: "touch", pointerId: 1, isPrimary: true, clientX: 100, clientY: 200 };
  for (let i = 0; i < 2; i++) { await nativeEvent(em, "pointerdown", options); await nativeEvent(em, "pointerup", options); } expect(toolbar()).not.toBeNull();
  await nativeEvent(document.getElementById("outside"), "pointerdown");
  for (let i = 0; i < 2; i++) { const event = await nativeEvent(em, "pointerdown", options); expect(event.defaultPrevented).toBe(false); await nativeEvent(em, "pointermove", { ...options, clientY: 250 }); await nativeEvent(em, "pointerup", { ...options, clientY: 250 }); } expect(toolbar()).toBeNull();
  await nativeEvent(em, "pointerdown", options); await nativeEvent(em, "pointercancel", options); await nativeEvent(em, "pointerup", options); expect(toolbar()).toBeNull();
});
test("right clicks, code, links and user messages retain normal behavior", async () => {
  await render();
  for (const element of [document.querySelector("code"), document.querySelector("a"), document.querySelector("[data-user-message]")]) { pointTo(element.firstChild); await nativeEvent(element, "dblclick", { button: 0 }); expect(toolbar()).toBeNull(); }
  const em = document.querySelector("em"); pointTo(em.firstChild); await nativeEvent(em, "dblclick", { button: 2 }); expect(toolbar()).toBeNull();
});
