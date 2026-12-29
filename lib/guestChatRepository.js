import { addDoc, collection, doc, getDocs, onSnapshot, orderBy, query, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "./firebase";
import { OWNER_EMAIL } from "./admin";

function segment(value, label) {
  if (typeof value !== "string" || !value.trim() || value.includes("/") || value === "." || value === "..") throw new Error(`Invalid ${label}`);
  return value;
}

function chatTitle(value) {
  const title = typeof value === "string" ? value.trim() : "";
  if (!title) throw new Error("聊天名稱不能留空");
  return title.slice(0, 60);
}

// Member workspaces have their own path; anonymous visitor records never move.
// Authentication and member profiles are read-only from this repository.
export function createGuestChatRepository({ database = db, mode = "guest" } = {}) {
  if (mode !== "guest" && mode !== "member") throw new Error("Invalid guest workspace mode");
  const member = mode === "member";
  const profileRef = uid => doc(database, member ? "users" : "guest_users", segment(uid, "owner UID"));
  const workspaceRef = uid => doc(database, member ? "memberGuestWorkspaces" : "guest_users", segment(uid, "owner UID"));
  const chatsRef = uid => collection(workspaceRef(uid), "chats");
  const chatRef = (uid, chatId) => doc(chatsRef(uid), segment(chatId, "chat ID"));
  const messagesRef = (uid, chatId) => collection(chatRef(uid, chatId), "messages");
  const records = (snapshot, uid) => snapshot.docs.filter(item => item.data().ownerId === uid).map(item => ({ ...item.data(), id: item.id }));

  return {
    subscribeProfile(uid, onProfile, onError) {
      return onSnapshot(profileRef(uid), snapshot => onProfile(snapshot.exists() && (member || snapshot.data().ownerId === uid) ? { ...snapshot.data(), uid: snapshot.id } : null), onError);
    },
    subscribeChats(uid, onChats, onError) {
      // An empty collection is valid. Subscribing must never recreate a deleted
      // last conversation or write data as a side effect of a snapshot.
      return onSnapshot(query(chatsRef(uid), orderBy("updatedAt", "desc")), snapshot => onChats(records(snapshot, uid)), onError);
    },
    subscribeMessages(uid, chatId, onMessages, onError) {
      return onSnapshot(query(messagesRef(uid, chatId), orderBy("createdAt")), snapshot => onMessages(records(snapshot, uid)), onError);
    },
    async createChat(uid, title = "新聊天") {
      const reference = await addDoc(chatsRef(uid), {
        ownerId: uid,
        counterpartyEmail: OWNER_EMAIL,
        title: chatTitle(title),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { id: reference.id };
    },
    renameChat(uid, chatId, title) {
      return updateDoc(chatRef(uid, chatId), { title: chatTitle(title), updatedAt: serverTimestamp() });
    },
    async removeChat(uid, chatId) {
      const parent = chatRef(uid, chatId);
      const snapshot = await getDocs(messagesRef(uid, chatId));
      // Leave the parent present until the final batch succeeds. A failed chunk
      // can be retried against the remaining messages without losing the chat.
      for (let start = 0; start < snapshot.docs.length; start += 400) {
        const batch = writeBatch(database);
        snapshot.docs.slice(start, start + 400).forEach(message => batch.delete(message.ref));
        if (start + 400 >= snapshot.docs.length) batch.delete(parent);
        await batch.commit();
      }
      if (!snapshot.docs.length) {
        const batch = writeBatch(database);
        batch.delete(parent);
        await batch.commit();
      }
    },
    async sendMessage(uid, chatId, value) {
      const text = typeof value === "string" ? value.trim() : "";
      if (!text) throw new Error("訊息不能留空");
      if (member && [...text].length > 20000) throw new Error("訊息上限 20,000 字元");
      const parent = chatRef(uid, chatId);
      const message = doc(messagesRef(uid, chatId));
      const batch = writeBatch(database);
      batch.set(message, { ownerId: uid, senderId: uid, senderType: member ? "member" : "guest", text, createdAt: serverTimestamp() });
      batch.update(parent, { updatedAt: serverTimestamp(), lastMessage: text.slice(0, 80) });
      // Both writes succeed or neither does. A summary-write failure cannot
      // leave an already-sent message behind and turn the UI retry into a copy.
      await batch.commit();
      return { id: message.id };
    },
  };
}

export const guestChatRepository = createGuestChatRepository();
export const memberGuestChatRepository = createGuestChatRepository({ mode: "member" });
