import { runTransaction } from "firebase/firestore";
import { acceptFriendship, linkNewAccountFriendship } from "../lib/friendship";
import { linkOwnerToNewUser } from "../lib/autoFriend";

jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../lib/admin", () => ({ OWNER_EMAIL: "owner@example.test" }));
jest.mock("firebase/firestore", () => ({
  doc: (_, ...parts) => ({ path: parts.join("/") }),
  runTransaction: jest.fn(),
  serverTimestamp: () => ({ serverTimestamp: true }),
  arrayUnion: value => ({ union: value }),
  arrayRemove: value => ({ remove: value }),
}));

const ownPath = "users/a-viewer", friendPath = "users/z-friend";
const chatPath = "private_chats/a-viewer_z-friend";
let records, transaction, committed;
beforeEach(() => {
  jest.clearAllMocks();
  records = new Map([
    [ownPath, { friends: [], pendingIn: ["z-friend"] }],
    [friendPath, { friends: [], pendingOut: ["a-viewer"] }],
  ]);
  committed = false;
  transaction = {
    get: jest.fn(async ref => ({ exists: () => records.has(ref.path), data: () => records.get(ref.path) })),
    update: jest.fn(), set: jest.fn(),
  };
  runTransaction.mockImplementation(async (_, work) => { await work(transaction); committed = true; });
});

test("new acceptance commits both friend lists and a shared server timestamp with merge", async () => {
  records.set(chatPath, { lastMessage: "保留訊息", unreadCount: { "a-viewer": 3 } });
  await acceptFriendship("a-viewer", "z-friend");
  expect(committed).toBe(true);
  expect(transaction.update.mock.calls).toEqual([
    [{ path: ownPath }, { friends: { union: "z-friend" }, pendingIn: { remove: "z-friend" } }],
    [{ path: friendPath }, { friends: { union: "a-viewer" }, pendingOut: { remove: "a-viewer" } }],
  ]);
  expect(transaction.set).toHaveBeenCalledWith({ path: chatPath }, { friendshipStartedAt: { serverTimestamp: true } }, { merge: true });
  expect(Math.max(...transaction.get.mock.invocationCallOrder)).toBeLessThan(Math.min(...transaction.update.mock.invocationCallOrder));
});

test("repeated acceptance retains the original friendship date", async () => {
  records.set(ownPath, { friends: ["z-friend"], pendingIn: [] });
  records.set(chatPath, { friendshipStartedAt: new Date("2026-09-01T09:00:00Z") });
  await acceptFriendship("a-viewer", "z-friend");
  expect(transaction.set).not.toHaveBeenCalled();
  expect(transaction.update).toHaveBeenCalledTimes(2);
});

test("existing legacy friends are not assigned today's date", async () => {
  records.set(ownPath, { friends: ["z-friend"], pendingIn: [] });
  await acceptFriendship("a-viewer", "z-friend");
  expect(transaction.set).not.toHaveBeenCalled();
});

test("a preserved earlier friendship date survives a new pending request", async () => {
  records.set(chatPath, { friendshipStartedAt: { seconds: 1720000000 } });
  await acceptFriendship("a-viewer", "z-friend");
  expect(transaction.set).not.toHaveBeenCalled();
});

test("an expired invitation causes no writes", async () => {
  records.set(ownPath, { friends: [], pendingIn: [] });
  await expect(acceptFriendship("a-viewer", "z-friend")).rejects.toThrow("好友邀請已失效");
  expect(transaction.update).not.toHaveBeenCalled();
  expect(transaction.set).not.toHaveBeenCalled();
  expect(committed).toBe(false);
});

test("failure while reading the shared document leaves both friend lists untouched", async () => {
  transaction.get.mockImplementation(async ref => {
    if (ref.path === chatPath) throw new Error("permission-denied");
    return { exists: () => true, data: () => records.get(ref.path) };
  });
  await expect(acceptFriendship("a-viewer", "z-friend")).rejects.toThrow("permission-denied");
  expect(transaction.update).not.toHaveBeenCalled();
  expect(committed).toBe(false);
});

test.each([["", "z-friend"], ["a-viewer", "a-viewer"], ["a/viewer", "z-friend"]])("invalid identity %s / %s cannot create a relationship", async (myUid, friendUid) => {
  await expect(acceptFriendship(myUid, friendUid)).rejects.toThrow("好友資料無效");
  expect(runTransaction).not.toHaveBeenCalled();
});

test("new-account owner link records the registration's confirmed server time", async () => {
  const createdAt = new Date("2026-10-12T08:15:00Z");
  records.set(ownPath, { friends: ["z-friend"], createdAt });
  await linkOwnerToNewUser("z-friend", "a-viewer");
  expect(transaction.update).toHaveBeenCalledWith({ path: friendPath }, { friends: { union: "a-viewer" } });
  expect(transaction.set).toHaveBeenCalledWith({ path: chatPath }, { friendshipStartedAt: createdAt }, { merge: true });
});

test("repeated automatic linking cannot backfill a legacy friendship", async () => {
  records.set(ownPath, { friends: ["z-friend"], createdAt: new Date("2025-01-01T00:00:00Z") });
  records.set(friendPath, { friends: ["a-viewer"] });
  await linkNewAccountFriendship("a-viewer", "z-friend");
  expect(transaction.set).not.toHaveBeenCalled();
});

test("an unresolved account creation timestamp is never replaced with today's date", async () => {
  records.set(ownPath, { friends: ["z-friend"], createdAt: null });
  await linkNewAccountFriendship("a-viewer", "z-friend");
  expect(transaction.set).not.toHaveBeenCalled();
  expect(transaction.update).toHaveBeenCalledTimes(1);
});

test("automatic linking cannot assign a date to an unrelated account", async () => {
  records.set(ownPath, { friends: [], createdAt: new Date() });
  await expect(linkNewAccountFriendship("a-viewer", "z-friend")).rejects.toThrow("預設好友尚未建立");
  expect(transaction.update).not.toHaveBeenCalled();
});

test("automatic registration linking retains the prior nonblocking error behavior", async () => {
  runTransaction.mockRejectedValue(new Error("offline"));
  await expect(linkOwnerToNewUser("z-friend", "a-viewer")).resolves.toBeUndefined();
});
