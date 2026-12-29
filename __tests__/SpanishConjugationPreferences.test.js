import React, { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import { onSnapshot, updateDoc } from "firebase/firestore";
import useSpanishConjugationPreferences from "../lib/useSpanishConjugationPreferences";
import SpanishConjugationSettings from "../components/SpanishConjugationSettings";
import {
  SPANISH_CONJUGATION_DEFAULT_IDS as defaults, normalizeSpanishConjugationSelection,
  readSpanishConjugationPreferences, cacheSpanishConjugationPreferences,
  spanishConjugationStorageKey, spanishConjugationOwnerKey,
} from "../lib/spanishConjugationPreferences";

jest.mock("../lib/firebase", () => ({ auth: { currentUser: null }, db: { kind: "test" } }));
jest.mock("firebase/auth", () => ({ onAuthStateChanged: jest.fn((_, callback) => { callback(null); return jest.fn(); }) }));
jest.mock("firebase/firestore", () => ({ doc: (_, collection, uid) => ({ collection, uid }), onSnapshot: jest.fn(), updateDoc: jest.fn() }));

const twoItems = ["indicativo.presente", "indicativo.futuro"];
let dom, root, host, subscription, result;
function Reader({ user = null, database = null }) {
  result = useSpanishConjugationPreferences({ user, db: database });
  return <output>{result.selectedIds.join(",")}</output>;
}
function Fixture() {
  const [open, setOpen] = useState(true);
  return <><Reader /><button onClick={() => setOpen(true)}>開啟</button><SpanishConjugationSettings user={null} db={null} open={open} onClose={() => setOpen(false)} /></>;
}
const render = async node => { await act(async () => root.render(node)); };
const click = async node => { expect(node).not.toBeNull(); await act(async () => node.click()); };
const byText = text => [...host.querySelectorAll("button")].find(node => node.textContent === text);
const check = id => host.querySelector(`input[value="${id}"]`);

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  window.HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  host = document.getElementById("root"); root = createRoot(host);
  updateDoc.mockReset(); updateDoc.mockResolvedValue(undefined);
  onSnapshot.mockReset(); onSnapshot.mockImplementation((ref, _options, callback, failure) => {
    subscription = { ref, callback, failure, cancelled: false };
    const current = subscription;
    return () => { current.cancelled = true; };
  });
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close();
  delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT;
});

test("validates stable IDs, removes duplicates and does not allow missing items to corrupt stored defaults", () => {
  expect(normalizeSpanishConjugationSelection(["unknown", "indicativo.futuro", "indicativo.presente", "indicativo.futuro"])).toEqual(twoItems);
  expect(normalizeSpanishConjugationSelection([])).toEqual(defaults);
  expect(normalizeSpanishConjugationSelection([], { allowEmpty: true })).toEqual([]);
  window.localStorage.setItem(spanishConjugationStorageKey("guest"), "broken json");
  expect(readSpanishConjugationPreferences("guest")).toEqual(defaults);
  expect(spanishConjugationOwnerKey({ uid: "anon", isAnonymous: true })).toBe("guest");
});

test("guests persist choices and immediately update other mounted readers; remount keeps choices", async () => {
  await render(<Reader />);
  await act(async () => result.save(twoItems));
  expect(host.textContent).toBe(twoItems.join(","));
  expect(readSpanishConjugationPreferences("guest")).toEqual(twoItems);
  await render(null); await render(<Reader />);
  expect(result.selectedIds).toEqual(twoItems);
  expect(updateDoc).not.toHaveBeenCalled();
});

test("local preference keys remain separate for different accounts and guest", async () => {
  cacheSpanishConjugationPreferences("one", twoItems);
  cacheSpanishConjugationPreferences("two", ["imperativo.afirmativo"]);
  await render(<Reader user={{ uid: "one" }} />);
  expect(result.selectedIds).toEqual(twoItems);
  await render(<Reader user={{ uid: "two" }} />);
  expect(result.selectedIds).toEqual(["imperativo.afirmativo"]);
  await render(<Reader />);
  expect(result.selectedIds).toEqual(defaults);
});

test("signed-in preferences subscribe to owner document and only apply acknowledged server updates", async () => {
  const database = { test: true };
  await render(<Reader user={{ uid: "one" }} database={database} />);
  expect(subscription.ref).toEqual({ collection: "users", uid: "one" });
  expect(result.ready).toBe(false);
  await act(async () => subscription.callback({ metadata: { hasPendingWrites: true }, data: () => ({ spanishConjugationPreferences: { version: 1, items: twoItems } }) }));
  expect(result.selectedIds).toEqual(defaults);
  await act(async () => subscription.callback({ metadata: { fromCache: false }, data: () => ({ spanishConjugationPreferences: { version: 1, items: twoItems } }) }));
  expect(result.selectedIds).toEqual(twoItems);
  expect(result.ready).toBe(true);
  await act(async () => result.save(["imperativo.negativo"]));
  expect(updateDoc).toHaveBeenCalledWith({ collection: "users", uid: "one" }, { spanishConjugationPreferences: { version: 1, items: ["imperativo.negativo"] } });
  expect(readSpanishConjugationPreferences("one")).toEqual(["imperativo.negativo"]);
});

test("cloud rejection preserves original preference and does not claim a saved local replacement", async () => {
  await render(<Reader user={{ uid: "one" }} database={{ test: true }} />);
  updateDoc.mockRejectedValueOnce(new Error("permission-denied"));
  await act(async () => { await expect(result.save(twoItems)).rejects.toThrow("儲存失敗"); });
  expect(result.selectedIds).toEqual(defaults);
  expect(readSpanishConjugationPreferences("one")).toEqual(defaults);
  expect(result.saving).toBe(false);
});

test("previous-account callbacks cannot overwrite the next account after switching", async () => {
  const database = { test: true };
  await render(<Reader user={{ uid: "one" }} database={database} />);
  const previous = subscription;
  await render(<Reader user={{ uid: "two" }} database={database} />);
  expect(previous.cancelled).toBe(true);
  await act(async () => previous.callback({ metadata: {}, data: () => ({ spanishConjugationPreferences: { version: 1, items: twoItems } }) }));
  expect(result.ownerKey).toBe("two"); expect(result.selectedIds).toEqual(defaults);
});

test("modal offers 11 grouped choices, cancel discards, save updates reader, and reset remains draft until saved", async () => {
  await render(<Fixture />);
  expect(host.querySelectorAll('input[type="checkbox"]')).toHaveLength(11);
  expect([...host.querySelectorAll("legend")].map(node => node.textContent)).toEqual(["直陳式Indicativo", "虛擬式Subjuntivo", "命令式Imperativo"]);
  await click(check("indicativo.preterito")); await click(check("indicativo.imperfecto")); await click(check("indicativo.futuro"));
  await click(byText("取消"));
  expect(result.selectedIds).toEqual(defaults);
  await click(byText("開啟"));
  expect(check("indicativo.preterito").checked).toBe(true);
  await click(check("indicativo.preterito")); await click(check("indicativo.imperfecto")); await click(check("indicativo.futuro"));
  await click(byText("儲存"));
  expect(host.querySelector("dialog")).toBeNull(); expect(result.selectedIds).toEqual(twoItems);
  await click(byText("開啟")); await click(byText("恢復預設"));
  expect(result.selectedIds).toEqual(twoItems); expect(check("indicativo.preterito").checked).toBe(true);
  await click(byText("儲存")); expect(result.selectedIds).toEqual(defaults);
});

test("empty draft disables save with the requested validation while defaults restores it", async () => {
  await render(<Fixture />);
  for (const id of defaults) await click(check(id));
  expect(byText("儲存").disabled).toBe(true);
  expect(host.textContent).toContain("請至少選擇一種變位項目");
  expect(host.textContent).toContain("已選取 0 項");
  expect(result.selectedIds).toEqual(defaults);
  await click(byText("恢復預設"));
  expect(byText("儲存").disabled).toBe(false);
});
