import { webcrypto } from "node:crypto";
import { saveAiAnswer, aiAnswerId, aiAnswerContent } from "../lib/aiAnswerLibrary";
import { auth } from "../lib/firebase";
import { getDocFromServer, getDocsFromServer, writeBatch } from "firebase/firestore";
import { byteLen, FILE_MAX_BYTES, PROJECT_CAPACITY_BYTES } from "../lib/projectFilesShared";

jest.mock("../lib/firebase", () => ({ auth: { currentUser: { uid: "owner" } } }));
jest.mock("firebase/firestore", () => ({
  collection: (_, ...parts) => ({ parts }), doc: (_, ...parts) => ({ parts }),
  query: (ref, ...filters) => ({ ...ref, filters }), where: (...args) => args,
  serverTimestamp: () => "SERVER_TIME", getDocFromServer: jest.fn(), getDocsFromServer: jest.fn(), writeBatch: jest.fn(),
}));

const params = { db: {}, user: { uid: "owner" }, question: "What is a night person?", answer: "A **night person** feels active at night.", plainText: "A night person feels active at night." };
const records = new Map();
const path = ref => ref.parts.join("/");
let failCommit, batchSet, batchCommit;
beforeAll(() => { Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true }); });
beforeEach(() => {
  jest.clearAllMocks(); records.clear(); failCommit = false;
  auth.currentUser = { uid: "owner" };
  getDocsFromServer.mockImplementation(async () => ({ docs: [...records].filter(([key]) => key.startsWith("projectFiles/")).map(([key, value]) => ({ id: key.split("/")[1], data: () => value })) }));
  getDocFromServer.mockImplementation(async ref => ({ exists: () => records.has(path(ref)), data: () => records.get(path(ref)) }));
  writeBatch.mockImplementation(() => {
    const pending = [];
    batchSet = jest.fn((ref, data, options) => pending.push({ key: path(ref), data, options }));
    batchCommit = jest.fn(async () => {
      if (failCommit) throw Object.assign(new Error("denied"), { code: "permission-denied" });
      pending.forEach(({ key, data, options }) => records.set(key, options?.merge ? { ...records.get(key), ...data } : data));
    });
    return { set: batchSet, commit: batchCommit };
  });
});

test("one acknowledged atomic batch saves plain self-note, markdown file and own chat summary", async () => {
  records.set("users/owner", { nickname: "Synthetic owner", avatar: "🌿" });
  const result = await saveAiAnswer(params);
  expect(writeBatch).toHaveBeenCalledTimes(1);
  expect(batchSet).toHaveBeenCalledTimes(3);
  expect(batchCommit).toHaveBeenCalledTimes(1);
  expect(records.get(`private_chats/owner_owner/messages/${result.id}`)).toMatchObject({ senderId: "owner", sender: "Synthetic owner", text: `AI 收藏\n${params.question}\n\n${params.plainText}` });
  const file = records.get(`projectFiles/${result.id}`);
  expect(file).toMatchObject({ uid: "owner", projectId: "default", library: "favorites", content: aiAnswerContent(params.question, params.answer) });
  expect(file.size).toBe(byteLen(file.content));
  expect(file.name).toMatch(/\.md$/);
  expect(file.format).toBeUndefined();
  expect(records.get("private_chats/owner_owner").unreadCount).toEqual({ owner: 0 });
  expect(getDocsFromServer.mock.calls[0][0].filters).toEqual([["uid", "==", "owner"], ["projectId", "==", "default"]]);
});

test("stable IDs survive reloads, separate accounts and do not expose content", async () => {
  const id = await aiAnswerId("owner", params.question, params.answer);
  expect(id).toMatch(/^ai_[a-f0-9]{64}$/);
  expect(await aiAnswerId("owner", params.question, params.answer)).toBe(id);
  expect(await aiAnswerId("other", params.question, params.answer)).not.toBe(id);
});

test("repeated save keeps both copies and preserves later user edits", async () => {
  const first = await saveAiAnswer(params);
  records.get(`projectFiles/${first.id}`).content = "My edited document";
  expect(await saveAiAnswer(params)).toEqual({ id: first.id, alreadySaved: true });
  expect(writeBatch).toHaveBeenCalledTimes(1);
  expect(records.get(`projectFiles/${first.id}`).content).toBe("My edited document");
});

test.each(["file", "note"])("retry restores a deleted %s without overwriting the surviving copy", async missing => {
  const { id } = await saveAiAnswer(params);
  const noteKey = `private_chats/owner_owner/messages/${id}`;
  const fileKey = `projectFiles/${id}`;
  const survivor = missing === "file" ? noteKey : fileKey;
  records.set(survivor, { ...records.get(survivor), customEdit: true });
  records.delete(missing === "file" ? fileKey : noteKey);
  await saveAiAnswer(params);
  expect(records.has(noteKey) && records.has(fileKey)).toBe(true);
  expect(records.get(survivor).customEdit).toBe(true);
});

test("a rejected commit leaves neither destination behind; retry succeeds", async () => {
  failCommit = true;
  await expect(saveAiAnswer(params)).rejects.toMatchObject({ code: "permission-denied" });
  expect(records.size).toBe(0);
  failCommit = false;
  await saveAiAnswer(params);
  expect(records.size).toBe(3);
});

test("quota and UTF-8 single-file limit fail before creating either copy", async () => {
  records.set("projectFiles/existing", { size: PROJECT_CAPACITY_BYTES - 10 });
  await expect(saveAiAnswer(params)).rejects.toThrow("空間不足");
  expect(writeBatch).not.toHaveBeenCalled();
  records.clear();
  await expect(saveAiAnswer({ ...params, answer: "文".repeat(Math.ceil(FILE_MAX_BYTES / 3)) })).rejects.toThrow("512 KB");
  expect(writeBatch).not.toHaveBeenCalled();
});

test("logged-out and mismatched accounts cannot select another user's destination", async () => {
  auth.currentUser = null;
  await expect(saveAiAnswer(params)).rejects.toThrow("登入");
  auth.currentUser = { uid: "different-owner" };
  await expect(saveAiAnswer(params)).rejects.toThrow("登入");
  expect(getDocsFromServer).not.toHaveBeenCalled();
  expect(writeBatch).not.toHaveBeenCalled();
});

test("an account change during reads prevents the write", async () => {
  getDocsFromServer.mockImplementation(async () => { auth.currentUser = { uid: "other" }; return { docs: [] }; });
  await expect(saveAiAnswer(params)).rejects.toThrow("登入狀態已變更");
  expect(writeBatch).not.toHaveBeenCalled();
});

test("offline reads cannot report a successful favorite or queue partial data", async () => {
  getDocsFromServer.mockRejectedValue(Object.assign(new Error("offline"), { code: "unavailable" }));
  await expect(saveAiAnswer(params)).rejects.toMatchObject({ code: "unavailable" });
  expect(writeBatch).not.toHaveBeenCalled();
});
