import React, { act } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { JSDOM } from "jsdom";
import { onSnapshot, updateDoc } from "firebase/firestore";
import useSpanishVerbLibraryPreferences, {
  normalizeSpanishVerbLibraryPreferences, readSpanishVerbLibraryPreferences, spanishVerbLibraryStorageKey,
} from "../lib/useSpanishVerbLibraryPreferences";

jest.mock("../lib/firebase", () => ({ auth: { currentUser: null }, db: { kind: "test" } }));
jest.mock("firebase/auth", () => ({ onAuthStateChanged: jest.fn((_, callback) => { callback(null); return jest.fn(); }) }));
jest.mock("firebase/firestore", () => ({ doc: (_, collection, uid) => ({ collection, uid }), onSnapshot: jest.fn(), updateDoc: jest.fn() }));

let dom, root, host, result, subscription;
const defaults = { level: "A1", includePrevious: false };
const database = { test: true };
function Reader({ user = null, db = null }) {
  result = useSpanishVerbLibraryPreferences({ user, db });
  return <output>{result.level}:{String(result.includePrevious)}:{result.error}</output>;
}
const render = async node => { await act(async () => root.render(node)); };
const server = value => ({ metadata: {}, data: () => ({ spanishVerbLibraryPreferences: { version: 1, ...value } }) });
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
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

test("corrupt or unsupported persisted settings use A1 without previous levels", () => {
  expect(normalizeSpanishVerbLibraryPreferences({ level: "B2", includePrevious: "true" })).toEqual(defaults);
  window.localStorage.setItem(spanishVerbLibraryStorageKey("guest"), "broken json");
  expect(readSpanishVerbLibraryPreferences("guest")).toEqual(defaults);
  window.localStorage.setItem(spanishVerbLibraryStorageKey("guest"), JSON.stringify({ version: 9, level: "B1", includePrevious: true }));
  expect(readSpanishVerbLibraryPreferences("guest")).toEqual(defaults);
});

test("server markup hydrates with default controls before applying a stored B1 choice", async () => {
  await act(async () => root.unmount());
  const serverHtml = renderToString(<Reader />);
  expect(serverHtml).toContain("A1");
  expect(serverHtml).toContain("false");
  host.innerHTML = serverHtml;
  window.localStorage.setItem(spanishVerbLibraryStorageKey("guest"), JSON.stringify({ version: 1, level: "B1", includePrevious: true }));
  const recoverable = jest.fn();
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    await act(async () => { root = hydrateRoot(host, <Reader />, { onRecoverableError: recoverable }); });
    expect(recoverable).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(result.level).toBe("B1"); expect(result.includePrevious).toBe(true);
    expect(host.textContent).toBe("B1:true:");
  } finally { consoleError.mockRestore(); }
});

test("guest choices persist across remounts; partial updates preserve the other choice", async () => {
  await render(<Reader user={{ uid: "anonymous", isAnonymous: true }} />);
  await act(async () => { expect(await result.update({ level: "B1" })).toBe(true); });
  await act(async () => result.update({ includePrevious: true }));
  expect(readSpanishVerbLibraryPreferences("guest")).toEqual({ level: "B1", includePrevious: true });
  await render(null); await render(<Reader />);
  expect(result.level).toBe("B1"); expect(result.includePrevious).toBe(true);
  expect(updateDoc).not.toHaveBeenCalled();
});

test("all-library browsing persists without changing account ownership or the existing level default", async () => {
  expect(normalizeSpanishVerbLibraryPreferences()).toEqual(defaults);
  await render(<Reader />);
  await act(async () => result.update({ level: "all" }));
  expect(readSpanishVerbLibraryPreferences("guest").level).toBe("all");
  await render(null); await render(<Reader />);
  expect(result.level).toBe("all");
  await render(<Reader user={{ uid: "account-all" }} db={database} />);
  expect(result.level).toBe("A1");
  await act(async () => subscription.callback(server({ level: "all" })));
  expect(result.level).toBe("all");
  await act(async () => result.update({ level: "B1" }));
  expect(readSpanishVerbLibraryPreferences("guest").level).toBe("all");
  expect(readSpanishVerbLibraryPreferences("account-all").level).toBe("B1");
});

test("account and guest storage stay separate, including the immediate render after switching", async () => {
  window.localStorage.setItem(spanishVerbLibraryStorageKey("one"), JSON.stringify({ version: 1, level: "B1", includePrevious: true }));
  window.localStorage.setItem(spanishVerbLibraryStorageKey("two"), JSON.stringify({ version: 1, level: "A2", includePrevious: false }));
  await render(<Reader user={{ uid: "one" }} />);
  expect(result.level).toBe("B1");
  await render(<Reader user={{ uid: "two" }} />);
  expect(result.level).toBe("A2"); expect(result.includePrevious).toBe(false);
  await render(<Reader />);
  expect(result.level).toBe("A1");
});

test("only confirmed server snapshots initialize an account; writes touch only the new profile field", async () => {
  await render(<Reader user={{ uid: "one" }} db={database} />);
  expect(subscription.ref).toEqual({ collection: "users", uid: "one" });
  expect(result.ready).toBe(false);
  await act(async () => subscription.callback({ ...server({ level: "B1" }), metadata: { fromCache: true } }));
  expect(result.level).toBe("A1");
  await act(async () => subscription.callback({ ...server({ level: "B1" }), metadata: { hasPendingWrites: true } }));
  expect(result.level).toBe("A1");
  await act(async () => subscription.callback(server({ level: "A2", includePrevious: true })));
  expect(result.ready).toBe(true); expect(result.level).toBe("A2");
  await act(async () => result.update({ level: "B1" }));
  expect(updateDoc).toHaveBeenCalledWith({ collection: "users", uid: "one" }, {
    spanishVerbLibraryPreferences: { version: 1, level: "B1", includePrevious: true },
  });
});

test("rapid changes apply immediately, serialize saves and reject old snapshots while saving", async () => {
  const first = deferred(), second = deferred();
  updateDoc.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  await render(<Reader user={{ uid: "one" }} db={database} />);
  let firstSave, secondSave;
  await act(async () => { firstSave = result.update({ level: "A2" }); });
  await act(async () => { secondSave = result.update({ level: "B1", includePrevious: true }); });
  expect(result.level).toBe("B1"); expect(result.saving).toBe(true);
  expect(updateDoc).toHaveBeenCalledTimes(1);
  await act(async () => subscription.callback(server(defaults)));
  expect(result.level).toBe("B1");
  await act(async () => { first.resolve(); await firstSave; });
  expect(updateDoc).toHaveBeenCalledTimes(2); expect(result.saving).toBe(true);
  await act(async () => { second.resolve(); await secondSave; });
  expect(result.saving).toBe(false);
  expect(readSpanishVerbLibraryPreferences("one")).toEqual({ level: "B1", includePrevious: true });
});

test("write failure preserves the current screen, reports unsaved state and does not replace confirmed storage", async () => {
  await render(<Reader user={{ uid: "one" }} db={database} />);
  await act(async () => subscription.callback(server({ level: "A2", includePrevious: false })));
  updateDoc.mockRejectedValueOnce(new Error("permission-denied"));
  await act(async () => { expect(await result.update({ level: "B1" })).toBe(false); });
  expect(result.level).toBe("B1"); expect(result.saving).toBe(false); expect(result.error).toContain("尚未保存");
  expect(readSpanishVerbLibraryPreferences("one").level).toBe("A2");
  await act(async () => subscription.callback(server(defaults)));
  expect(result.level).toBe("B1"); expect(result.error).toContain("尚未保存");
  await act(async () => { expect(await result.update({ includePrevious: true })).toBe(true); });
  expect(result.error).toBe(""); expect(readSpanishVerbLibraryPreferences("one")).toEqual({ level: "B1", includePrevious: true });
});

test("old account subscriptions and save completion cannot overwrite the next account", async () => {
  const pending = deferred(); updateDoc.mockReturnValueOnce(pending.promise);
  await render(<Reader user={{ uid: "one" }} db={database} />);
  const previous = subscription;
  let save;
  await act(async () => { save = result.update({ level: "B1" }); });
  await render(<Reader user={{ uid: "two" }} db={database} />);
  expect(previous.cancelled).toBe(true); expect(result.level).toBe("A1");
  await act(async () => subscription.callback(server({ level: "A2", includePrevious: true })));
  await act(async () => { previous.callback(server({ level: "B1" })); pending.resolve(); await save; });
  expect(result.level).toBe("A2"); expect(result.includePrevious).toBe(true); expect(result.saving).toBe(false);
});

test("storage denial is visible to guests and reload discards an unsaved screen choice", async () => {
  await render(<Reader />);
  const write = jest.spyOn(window.Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
  await act(async () => { expect(await result.update({ level: "B1" })).toBe(false); });
  expect(result.level).toBe("B1"); expect(result.error).toContain("無法儲存");
  write.mockRestore();
  await act(async () => result.reload());
  expect(result.level).toBe("A1"); expect(result.error).toBe("");
});

test("account read failure shows cached settings with a retryable error", async () => {
  await render(<Reader user={{ uid: "one" }} db={database} />);
  const previous = subscription;
  await act(async () => subscription.failure(new Error("offline")));
  expect(result.ready).toBe(true); expect(result.error).toContain("無法讀取");
  await act(async () => result.reload());
  expect(previous.cancelled).toBe(true); expect(result.ready).toBe(false); expect(result.error).toBe("");
  await act(async () => subscription.callback(server({ level: "B1", includePrevious: true })));
  expect(result.level).toBe("B1"); expect(result.ready).toBe(true);
});
