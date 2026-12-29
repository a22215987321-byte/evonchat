import { collection, doc, getDocFromServer, getDocsFromServer, query, where, writeBatch, serverTimestamp } from "firebase/firestore";
import { auth } from "./firebase";
import { byteLen, DEFAULT_PROJECT_ID, FILE_MAX_BYTES, PROJECT_CAPACITY_BYTES } from "./projectFilesShared";

// Stable across conversation reloads and retries; no answer text appears in a path.
export async function aiAnswerId(uid, question, answer) {
  const bytes = new TextEncoder().encode(JSON.stringify([uid, question, answer]));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return `ai_${Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("")}`;
}

export function aiAnswerContent(question, answer) {
  return `# AI 收藏\n\n## 問題\n\n${question}\n\n## 回答\n\n${answer}\n`;
}

export async function saveAiAnswer({ db, user, question, answer, plainText }) {
  const uid = user?.uid;
  if (!uid || auth.currentUser?.uid !== uid) throw new Error("請先登入後再收藏");
  if (typeof answer !== "string" || !answer.trim()) throw new Error("這則回答沒有可收藏的文字");
  const content = aiAnswerContent(question, answer);
  const size = byteLen(content);
  const noteText = `AI 收藏\n${question}\n\n${plainText || answer}`;
  if (size > FILE_MAX_BYTES || byteLen(noteText) > FILE_MAX_BYTES) {
    throw new Error("這則回答超過單份檔案的 512 KB 上限，未儲存");
  }
  const id = await aiAnswerId(uid, question, answer);
  const chatId = `${uid}_${uid}`;
  const noteRef = doc(db, "private_chats", chatId, "messages", id);
  // Owner-filtered query also works when the deterministic file does not exist:
  // projectFiles read rules require an existing resource owned by this user.
  const [files, note] = await Promise.all([
    getDocsFromServer(query(collection(db, "projectFiles"), where("uid", "==", uid), where("projectId", "==", DEFAULT_PROJECT_ID))),
    getDocFromServer(noteRef),
  ]);
  const existingFile = files.docs.find(file => file.id === id);
  if (existingFile && note.exists()) return { id, alreadySaved: true };
  const used = files.docs.reduce((total, file) => {
    const value = file.data();
    return total + (Number.isFinite(value.size) && value.size >= 0 ? value.size : byteLen(value.content || ""));
  }, 0);
  if (!existingFile && used + size > PROJECT_CAPACITY_BYTES) {
    throw new Error("收藏與專案檔案共用空間不足（上限 5 MB），請先清理檔案再收藏");
  }
  let profile = {};
  if (!note.exists()) {
    const snapshot = await getDocFromServer(doc(db, "users", uid));
    if (snapshot.exists()) profile = snapshot.data();
  }
  if (auth.currentUser?.uid !== uid) throw new Error("登入狀態已變更，請重新收藏");
  const batch = writeBatch(db);
  if (!existingFile) {
    const title = String(question || "AI 回答").replace(/[\\/:*?"<>|\r\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 48);
    batch.set(doc(db, "projectFiles", id), {
      uid, projectId: DEFAULT_PROJECT_ID, library: "favorites", name: `AI 收藏－${title || "回答"}.md`, folder: "",
      content, size, source: "ai-answer", createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  if (!note.exists()) {
    batch.set(noteRef, {
      senderId: uid, sender: profile.nickname || user.displayName || "我", avatar: profile.avatar || "👤",
      senderAvatarImage: profile.avatarImage || "", text: noteText, source: "ai-answer", createdAt: serverTimestamp(),
    });
    batch.set(doc(db, "private_chats", chatId), {
      lastMessage: noteText.slice(0, 50), lastMessageAt: serverTimestamp(), lastSenderId: uid,
      unreadCount: { [uid]: 0 },
    }, { merge: true });
  }
  // Both destinations succeed or roll back together. Existing edited copies are
  // left intact; retrying can restore a missing copy without duplicating the other.
  await batch.commit();
  return { id, alreadySaved: false };
}
