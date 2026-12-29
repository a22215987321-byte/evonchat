export const SELF_NOTES_LABEL = "自己（筆記）";

// This contact exists only in the current account's UI. Never persist it in
// users.friends or copy profile identity/permission fields into it.
export function createSelfNotesContact(authUid, profile = {}) {
  if (typeof authUid !== "string" || !authUid.trim()) return null;
  const source = profile && typeof profile === "object" ? profile : {};
  const displayString = (value, fallback) => typeof value === "string" && value ? value : fallback;

  return {
    uid: authUid,
    nickname: SELF_NOTES_LABEL,
    isSelfNotes: true,
    avatar: displayString(source.avatar, "📝"),
    avatarImage: displayString(source.avatarImage, ""),
    color: displayString(source.color, "var(--accent)"),
  };
}

// The snapshot mapper must overwrite _hasPendingWrites AFTER spreading
// doc.data(), using doc.metadata.hasPendingWrites. Stored message fields are
// not proof that a write was acknowledged by Firestore.
export function getSelfNoteSaveState(msg, uid, conversationUid) {
  if (typeof uid !== "string" || !uid.trim() || conversationUid !== uid) return null;
  if (!msg || msg.senderId !== uid || msg.recalled) return null;
  if (msg._hasPendingWrites === true) return "saving";
  if (msg._hasPendingWrites === false) return "saved";
  return null;
}
