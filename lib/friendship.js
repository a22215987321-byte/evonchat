import { arrayRemove, arrayUnion, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { chatIdFor } from "./chatSummary";
import { getFriendshipDate } from "./friendshipDate";

function references(myUid, friendUid) {
  if (typeof myUid !== "string" || typeof friendUid !== "string" || !myUid || !friendUid
    || myUid === friendUid || myUid.includes("/") || friendUid.includes("/")) {
    throw new Error("好友資料無效");
  }
  return {
    mine: doc(db, "users", myUid),
    friend: doc(db, "users", friendUid),
    chat: doc(db, "private_chats", chatIdFor(myUid, friendUid)),
  };
}

// Keep the two friends lists and the first accepted time in one commit.
// An existing friend with no date is legacy data, not a new friendship today.
export async function acceptFriendship(myUid, friendUid) {
  const refs = references(myUid, friendUid);
  return runTransaction(db, async transaction => {
    const ownSnapshot = await transaction.get(refs.mine);
    const chatSnapshot = await transaction.get(refs.chat);
    if (!ownSnapshot.exists()) throw new Error("找不到你的帳號資料");
    const own = ownSnapshot.data();
    const existingFriend = (own.friends || []).includes(friendUid);
    if (!existingFriend && !(own.pendingIn || []).includes(friendUid)) throw new Error("好友邀請已失效");
    const startedAt = chatSnapshot.exists() ? chatSnapshot.data().friendshipStartedAt : null;

    transaction.update(refs.mine, { friends: arrayUnion(friendUid), pendingIn: arrayRemove(friendUid) });
    transaction.update(refs.friend, { friends: arrayUnion(myUid), pendingOut: arrayRemove(myUid) });
    if (!existingFriend && startedAt == null) {
      transaction.set(refs.chat, { friendshipStartedAt: serverTimestamp() }, { merge: true });
    }
  });
}

// Only the new-account registration flow calls this. Its own document already
// contains the default owner friendship and a server-confirmed createdAt.
// If both sides were already friends, leave any unknown historical date alone.
export async function linkNewAccountFriendship(newUid, ownerUid) {
  const refs = references(newUid, ownerUid);
  return runTransaction(db, async transaction => {
    const ownSnapshot = await transaction.get(refs.mine);
    const ownerSnapshot = await transaction.get(refs.friend);
    const chatSnapshot = await transaction.get(refs.chat);
    if (!ownSnapshot.exists() || !ownerSnapshot.exists()) throw new Error("找不到好友帳號");
    const own = ownSnapshot.data(), owner = ownerSnapshot.data();
    if (!(own.friends || []).includes(ownerUid)) throw new Error("預設好友尚未建立");
    const existingFriend = (owner.friends || []).includes(newUid);
    const startedAt = chatSnapshot.exists() ? chatSnapshot.data().friendshipStartedAt : null;
    const registeredAt = getFriendshipDate(own.createdAt);

    transaction.update(refs.friend, { friends: arrayUnion(newUid) });
    if (!existingFriend && startedAt == null && registeredAt) {
      transaction.set(refs.chat, { friendshipStartedAt: registeredAt }, { merge: true });
    }
  });
}
