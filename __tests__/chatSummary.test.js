import { increment, setDoc, updateDoc } from "firebase/firestore";
import { bumpPrivateChatSummary, bumpGroupChatSummary } from "../lib/chatSummary";

jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({
  doc: (_, ...parts) => ({ path: parts.join("/") }),
  setDoc: jest.fn(async () => undefined),
  updateDoc: jest.fn(async () => undefined),
  serverTimestamp: () => ({ syntheticServerTimestamp: true }),
  increment: jest.fn(value => ({ syntheticIncrement: value })),
}));

beforeEach(() => jest.clearAllMocks());

test("saving a self note keeps the only unread count at zero without an increment", async () => {
  await bumpPrivateChatSummary("synthetic-self", "synthetic-self", "A note");

  expect(increment).not.toHaveBeenCalled();
  expect(setDoc).toHaveBeenCalledWith(
    { path: "private_chats/synthetic-self_synthetic-self" },
    {
      lastMessage: "A note", lastMessageAt: { syntheticServerTimestamp: true },
      lastSenderId: "synthetic-self", unreadCount: { "synthetic-self": 0 },
    },
    { merge: true },
  );
});

test("a conversation with another person still increments only the recipient's unread count", async () => {
  await bumpPrivateChatSummary("synthetic-self", "synthetic-peer", "A message");

  expect(increment).toHaveBeenCalledTimes(1);
  expect(increment).toHaveBeenCalledWith(1);
  expect(setDoc).toHaveBeenCalledWith(
    { path: "private_chats/synthetic-peer_synthetic-self" },
    expect.objectContaining({ unreadCount: { "synthetic-self": 0, "synthetic-peer": { syntheticIncrement: 1 } } }),
    { merge: true },
  );
});

test("group summaries retain the existing per-recipient unread behavior", async () => {
  await bumpGroupChatSummary("synthetic-self", ["synthetic-self", "synthetic-peer"], "synthetic-group", "A group message");

  expect(updateDoc).toHaveBeenCalledWith(
    { path: "groups/synthetic-group" },
    expect.objectContaining({ unreadCount: { "synthetic-self": 0, "synthetic-peer": { syntheticIncrement: 1 } } }),
  );
});
