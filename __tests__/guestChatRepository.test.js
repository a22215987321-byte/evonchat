import { addDoc, collection, doc, getDocs, onSnapshot, orderBy, query, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { createGuestChatRepository } from "../lib/guestChatRepository";

jest.mock("../lib/firebase", () => ({ db: { name: "default-database" } }));
jest.mock("../lib/admin", () => ({ OWNER_EMAIL: "synthetic-owner@example.invalid" }));
jest.mock("firebase/firestore", () => ({
  addDoc: jest.fn(), collection: jest.fn(), doc: jest.fn(), getDocs: jest.fn(), onSnapshot: jest.fn(), orderBy: jest.fn(), query: jest.fn(),
  serverTimestamp: jest.fn(), updateDoc: jest.fn(), writeBatch: jest.fn(),
}));

let repository, database, sequence, batches, stop;
const snapDoc = (id, data) => ({ id, data: () => data, exists: () => true, ref: { path: "messages/" + id } });
const snapshot = documents => ({ docs: documents });
beforeEach(() => {
  jest.clearAllMocks(); database = { name: "synthetic-database" }; sequence = 0; batches = []; stop = jest.fn();
  const reference = (parent, parts, type) => ({ database: parent.database || parent, path: [parent.path, ...parts].filter(Boolean).join("/"), type, id: parts.at(-1) });
  collection.mockImplementation((parent, ...parts) => reference(parent, parts, "collection"));
  doc.mockImplementation((parent, ...parts) => reference(parent, parts.length ? parts : ["message-" + ++sequence], "doc"));
  orderBy.mockImplementation((field, direction) => ({ field, direction })); query.mockImplementation((ref, ...constraints) => ({ ...ref, constraints }));
  serverTimestamp.mockReturnValue({ syntheticTimestamp: true }); onSnapshot.mockReturnValue(stop);
  addDoc.mockResolvedValue({ id: "created-chat" }); updateDoc.mockResolvedValue(); getDocs.mockResolvedValue(snapshot([]));
  writeBatch.mockImplementation(() => {
    const batch = { set: jest.fn(), update: jest.fn(), delete: jest.fn(), commit: jest.fn().mockResolvedValue() };
    batches.push(batch); return batch;
  });
  repository = createGuestChatRepository({ database });
});

test("subscriptions use the caller UID and canonical document IDs without writes", () => {
  const profile = jest.fn(), chats = jest.fn(), messages = jest.fn(), error = jest.fn();
  expect(repository.subscribeProfile("owner", profile, error)).toBe(stop);
  expect(onSnapshot.mock.calls[0][0].path).toBe("guest_users/owner");
  onSnapshot.mock.calls[0][1](snapDoc("owner", { ownerId: "owner", uid: "forged-field", nickname: "Visitor" }));
  expect(profile).toHaveBeenLastCalledWith({ ownerId: "owner", uid: "owner", nickname: "Visitor" });
  repository.subscribeChats("owner", chats, error);
  expect(onSnapshot.mock.calls[1][0]).toEqual(expect.objectContaining({ path: "guest_users/owner/chats", constraints: [{ field: "updatedAt", direction: "desc" }] }));
  onSnapshot.mock.calls[1][1](snapshot([snapDoc("real-chat", { ownerId: "owner", id: "forged-field", title: "Title" }), snapDoc("other", { ownerId: "other" })]));
  expect(chats).toHaveBeenLastCalledWith([{ ownerId: "owner", id: "real-chat", title: "Title" }]);
  repository.subscribeMessages("owner", "real-chat", messages, error);
  expect(onSnapshot.mock.calls[2][0]).toEqual(expect.objectContaining({ path: "guest_users/owner/chats/real-chat/messages", constraints: [{ field: "createdAt", direction: undefined }] }));
  onSnapshot.mock.calls[2][1](snapshot([snapDoc("real-message", { ownerId: "owner", text: "Hello" })]));
  expect(messages).toHaveBeenLastCalledWith([{ id: "real-message", ownerId: "owner", text: "Hello" }]);
  expect(onSnapshot.mock.calls.every(call => call[2] === error)).toBe(true);
  expect(addDoc).not.toHaveBeenCalled(); expect(updateDoc).not.toHaveBeenCalled(); expect(writeBatch).not.toHaveBeenCalled();
});

test("missing profile and empty chats stay empty, including repeated empty snapshots after deletion", () => {
  const profile = jest.fn(), chats = jest.fn(); repository.subscribeProfile("owner", profile);
  onSnapshot.mock.calls[0][1]({ exists: () => false }); expect(profile).toHaveBeenCalledWith(null);
  onSnapshot.mock.calls[0][1](snapDoc("owner", { ownerId: "other" })); expect(profile).toHaveBeenLastCalledWith(null);
  repository.subscribeChats("owner", chats);
  for (let index = 0; index < 3; index++) onSnapshot.mock.calls[1][1](snapshot([]));
  expect(chats).toHaveBeenLastCalledWith([]); expect(addDoc).not.toHaveBeenCalled(); expect(writeBatch).not.toHaveBeenCalled();
});

test("creating and renaming retain existing anonymous chat fields and limit titles", async () => {
  await expect(repository.createChat("owner", " New title ")).resolves.toEqual({ id: "created-chat" });
  expect(addDoc).toHaveBeenCalledWith(expect.objectContaining({ path: "guest_users/owner/chats" }), expect.objectContaining({ ownerId: "owner", title: "New title", counterpartyEmail: "synthetic-owner@example.invalid", createdAt: { syntheticTimestamp: true }, updatedAt: { syntheticTimestamp: true } }));
  await repository.renameChat("owner", "chat", "x".repeat(65));
  expect(updateDoc).toHaveBeenCalledWith(expect.objectContaining({ path: "guest_users/owner/chats/chat" }), { title: "x".repeat(60), updatedAt: { syntheticTimestamp: true } });
});

test("sending atomically writes message and summary in one batch", async () => {
  await expect(repository.sendMessage("owner", "chat", "  Hello\nworld  ")).resolves.toEqual({ id: "message-1" });
  expect(writeBatch).toHaveBeenCalledTimes(1); expect(writeBatch).toHaveBeenCalledWith(database);
  expect(batches[0].set).toHaveBeenCalledWith(expect.objectContaining({ path: "guest_users/owner/chats/chat/messages/message-1" }), { ownerId: "owner", senderId: "owner", senderType: "guest", text: "Hello\nworld", createdAt: { syntheticTimestamp: true } });
  expect(batches[0].update).toHaveBeenCalledWith(expect.objectContaining({ path: "guest_users/owner/chats/chat" }), { lastMessage: "Hello\nworld", updatedAt: { syntheticTimestamp: true } });
  expect(batches[0].commit).toHaveBeenCalledTimes(1); expect(addDoc).not.toHaveBeenCalled(); expect(updateDoc).not.toHaveBeenCalled();
});

test("a rejected send reports failure without separate message or summary writes", async () => {
  const commit = jest.fn().mockRejectedValue(new Error("permission-denied"));
  writeBatch.mockReturnValueOnce({ set: jest.fn(), update: jest.fn(), commit });
  await expect(repository.sendMessage("owner", "chat", "Keep draft")).rejects.toThrow("permission-denied");
  expect(commit).toHaveBeenCalledTimes(1); expect(addDoc).not.toHaveBeenCalled(); expect(updateDoc).not.toHaveBeenCalled();
});

test("long summaries are capped at the existing 80 characters", async () => {
  await repository.sendMessage("owner", "chat", "a".repeat(100));
  expect(batches[0].set.mock.calls[0][1].text).toHaveLength(100); expect(batches[0].update.mock.calls[0][1].lastMessage).toHaveLength(80);
});

test.each([0, 1, 400, 401, 805])("deletion safely chunks %i messages and removes parent only in final batch", async count => {
  const documents = Array.from({ length: count }, (_, index) => snapDoc(String(index), {})); getDocs.mockResolvedValueOnce(snapshot(documents));
  await repository.removeChat("owner", "chat");
  expect(getDocs).toHaveBeenCalledWith(expect.objectContaining({ path: "guest_users/owner/chats/chat/messages" }));
  expect(batches).toHaveLength(Math.max(1, Math.ceil(count / 400)));
  expect(batches.every(batch => batch.delete.mock.calls.length <= 401)).toBe(true);
  expect(batches.flatMap(batch => batch.delete.mock.calls).filter(([ref]) => ref.path === "guest_users/owner/chats/chat")).toHaveLength(1);
  expect(batches.at(-1).delete.mock.calls.at(-1)[0].path).toBe("guest_users/owner/chats/chat");
  expect(batches.flatMap(batch => batch.delete.mock.calls).length).toBe(count + 1);
  expect(batches.every(batch => batch.commit.mock.calls.length === 1)).toBe(true);
});

test("failure in an earlier deletion chunk prevents parent deletion and later batches", async () => {
  getDocs.mockResolvedValueOnce(snapshot(Array.from({ length: 805 }, (_, index) => snapDoc(String(index), {}))));
  const first = { delete: jest.fn(), commit: jest.fn().mockRejectedValue(new Error("offline")) }; writeBatch.mockReturnValueOnce(first);
  await expect(repository.removeChat("owner", "chat")).rejects.toThrow("offline");
  expect(writeBatch).toHaveBeenCalledTimes(1); expect(first.delete.mock.calls.some(([ref]) => ref.path === "guest_users/owner/chats/chat")).toBe(false);
});

test("invalid identifiers and empty content are rejected before any Firestore operation", async () => {
  expect(() => repository.subscribeChats("", jest.fn())).toThrow("Invalid owner UID");
  expect(() => repository.subscribeMessages("owner", "../other", jest.fn())).toThrow("Invalid chat ID");
  await expect(repository.sendMessage("owner", "chat", "   ")).rejects.toThrow("訊息不能留空");
  await expect(repository.createChat("owner", "  ")).rejects.toThrow("聊天名稱不能留空");
  expect(() => repository.renameChat("owner", "chat", " ")).toThrow("聊天名稱不能留空");
  expect(onSnapshot).not.toHaveBeenCalled(); expect(addDoc).not.toHaveBeenCalled(); expect(updateDoc).not.toHaveBeenCalled(); expect(writeBatch).not.toHaveBeenCalled();
});

test("member mode uses a separate UID workspace and reads the existing profile without initialization writes", () => {
  repository = createGuestChatRepository({ database, mode: "member" });
  const profile = jest.fn(), chats = jest.fn(); repository.subscribeProfile("google-owner", profile);
  expect(onSnapshot.mock.calls[0][0].path).toBe("users/google-owner");
  onSnapshot.mock.calls[0][1](snapDoc("google-owner", { nickname: "Member", uid: "untrusted-field" }));
  expect(profile).toHaveBeenCalledWith({ nickname: "Member", uid: "google-owner" });
  repository.subscribeChats("google-owner", chats);
  expect(onSnapshot.mock.calls[1][0].path).toBe("memberGuestWorkspaces/google-owner/chats");
  onSnapshot.mock.calls[1][1](snapshot([snapDoc("own", { ownerId: "google-owner" }), snapDoc("other", { ownerId: "other" })]));
  expect(chats).toHaveBeenLastCalledWith([{ id: "own", ownerId: "google-owner" }]);
  expect(addDoc).not.toHaveBeenCalled(); expect(updateDoc).not.toHaveBeenCalled(); expect(writeBatch).not.toHaveBeenCalled();
});

test("member create, rename, message and deletion stay exclusively under their UID", async () => {
  repository = createGuestChatRepository({ database, mode: "member" });
  await repository.createChat("google-owner", "Member chat");
  expect(addDoc.mock.calls[0][0].path).toBe("memberGuestWorkspaces/google-owner/chats");
  await repository.renameChat("google-owner", "first", "Updated");
  expect(updateDoc.mock.calls[0][0].path).toBe("memberGuestWorkspaces/google-owner/chats/first");
  repository.subscribeMessages("google-owner", "first", jest.fn());
  expect(onSnapshot.mock.calls[0][0].path).toBe("memberGuestWorkspaces/google-owner/chats/first/messages");
  await repository.sendMessage("google-owner", "first", "Member text");
  expect(batches[0].set.mock.calls[0][0].path).toBe("memberGuestWorkspaces/google-owner/chats/first/messages/message-1");
  expect(batches[0].set.mock.calls[0][1]).toEqual(expect.objectContaining({ ownerId: "google-owner", senderId: "google-owner", senderType: "member" }));
  await repository.removeChat("google-owner", "first");
  expect(getDocs.mock.calls[0][0].path).toBe("memberGuestWorkspaces/google-owner/chats/first/messages");
  expect(batches[1].delete.mock.calls[0][0].path).toBe("memberGuestWorkspaces/google-owner/chats/first");
});

test("member messages reject above 20,000 characters before writes and invalid modes cannot select arbitrary paths", async () => {
  repository = createGuestChatRepository({ database, mode: "member" });
  await expect(repository.sendMessage("google-owner", "first", "a".repeat(20001))).rejects.toThrow("20,000");
  expect(writeBatch).not.toHaveBeenCalled();
  await expect(repository.sendMessage("google-owner", "first", "a".repeat(20000))).resolves.toEqual({ id: "message-1" });
  expect(() => createGuestChatRepository({ database, mode: "users" })).toThrow("Invalid guest workspace mode");
});
