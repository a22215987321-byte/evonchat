import { doc, onSnapshot, updateDoc, FieldPath, deleteField } from 'firebase/firestore';
import { db } from './firebase';
import { formatFriendshipSince } from './friendshipDate';

export const friendshipRepository = {
  subscribe(myUid, friendUid, onValue, onError) {
    const chatId = [myUid, friendUid].sort().join('_');
    return onSnapshot(doc(db, 'private_chats', chatId), snapshot => {
      onValue(snapshot.exists() ? snapshot.data()?.friendshipStartedAt ?? null : null);
    }, onError);
  },
  async saveDate(myUid, friendUid, date) {
    if (!myUid || !friendUid || myUid === friendUid) throw new Error('Invalid friendship');
    if (date !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !formatFriendshipSince(date))) {
      throw new Error('Invalid friendship date');
    }
    // An optional date chosen by this account never changes the friend's copy
    // or the shared server-recorded acceptance timestamp.
    await updateDoc(doc(db, 'users', myUid), new FieldPath('friendSinceDates', friendUid), date === null ? deleteField() : date);
  },
};
