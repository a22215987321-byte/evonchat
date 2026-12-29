import { collection, deleteDoc, doc, onSnapshot, query, runTransaction, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore';
import { auth, db } from './firebase';
import { createSchedule, newScheduleDraft, zonedDateTime } from './calendarSchedule';

function assertOwner(uid) {
  if (!uid || auth.currentUser?.uid !== uid || auth.currentUser?.isAnonymous) throw new Error('請重新登入');
}
export function subscribeCalendar(uid, onItems, onError = () => {}) {
  if (!uid) return () => {};
  return onSnapshot(query(collection(db, 'memos'), where('userId', '==', uid)), snap => {
    onItems(snap.docs.map(record => ({ ...record.data(), id: record.id })));
  }, onError);
}
export async function saveCalendarSchedule(uid, input, id) {
  assertOwner(uid);
  if (id && (typeof id !== 'string' || id.includes('/'))) throw new Error('無效排程');
  const ref = id ? doc(db, 'memos', id) : doc(collection(db, 'memos'));
  await runTransaction(db, async tx => {
    assertOwner(uid);
    const previous = id ? await tx.get(ref) : null;
    if (id && (!previous.exists() || previous.data().userId !== uid || previous.data().kind !== 'schedule')) throw new Error('排程已移除，請重新選擇');
    const data = createSchedule(input, { uid, existing: previous?.data() });
    tx.set(ref, { ...data, updatedAt: serverTimestamp() }, { merge: true });
  });
  return ref.id;
}
export async function saveCalendarSchedules(uid, inputs) {
  assertOwner(uid);
  if (!Array.isArray(inputs) || inputs.length < 1 || inputs.length > 62) throw new Error('每次可新增 1–62 筆排程');
  const now = Date.now();
  const dates = new Set();
  const schedules = [];
  // Validate the entire selection before allocating any Firestore writes.
  // A later invalid date must not leave earlier dates partially saved.
  for (const input of inputs) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('排程資料無效');
    const data = createSchedule(input, { uid, now });
    if (dates.has(data.date)) throw new Error('同一次新增不可包含重複日期');
    dates.add(data.date);
    schedules.push(data);
  }
  assertOwner(uid);
  const source = collection(db, 'memos');
  const refs = schedules.map(() => doc(source));
  const batch = writeBatch(db);
  schedules.forEach((data, index) => {
    batch.set(refs[index], { ...data, updatedAt: serverTimestamp() });
  });
  assertOwner(uid);
  await batch.commit();
  return refs.map(ref => ref.id);
}
export async function applyCalendarLeaveChanges(uid, changes = {}) {
  assertOwner(uid);
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw new Error('休假資料無效');
  const { addDates = [], remove = [] } = changes;
  if (!Array.isArray(addDates) || !Array.isArray(remove)) throw new Error('休假資料無效');
  if (addDates.length + remove.length > 400) throw new Error('每次最多可變更 400 筆休假');
  const now = Date.now(), addedDates = new Set(), affectedDates = new Set(), removeIds = new Set();
  const schedules = [];
  for (const date of addDates) {
    // Validate every date before allocating references or starting a transaction.
    const data = createSchedule({ ...newScheduleDraft(date), date, title: '休假', type: 'leave', allDay: true }, { uid, now });
    if (addedDates.has(date)) throw new Error('同一次新增不可包含重複日期');
    addedDates.add(date); affectedDates.add(date); schedules.push(data);
  }
  const removals = [];
  for (const item of remove) {
    if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.id !== 'string' || !item.id.trim()
      || item.id.includes('/') || item.id === '.' || item.id === '..') throw new Error('無效休假');
    if (removeIds.has(item.id)) throw new Error('同一次取消不可包含重複休假');
    if (addedDates.has(item.date)) throw new Error('同一日期不可同時新增與取消休假');
    if (!affectedDates.has(item.date)) zonedDateTime(item.date, '00:00', 'UTC');
    affectedDates.add(item.date); removeIds.add(item.id); removals.push({ id: item.id, date: item.date });
  }
  if (affectedDates.size > 62) throw new Error('每次最多可變更 62 個日期');
  if (!schedules.length && !removals.length) return { addedIds: [], removedIds: [] };
  assertOwner(uid);
  const source = collection(db, 'memos');
  // Allocate new IDs once so Firestore transaction retries reuse the same IDs.
  const additions = schedules.map(data => ({ ref: doc(source), data }));
  const deletions = removals.map(item => ({ ...item, ref: doc(db, 'memos', item.id) }));
  return runTransaction(db, async tx => {
    assertOwner(uid);
    const snapshots = await Promise.all(deletions.map(item => tx.get(item.ref)));
    assertOwner(uid);
    const existing = deletions.filter((item, index) => {
      const snapshot = snapshots[index];
      if (!snapshot.exists()) return false;
      const previous = snapshot.data();
      if (previous.userId !== uid || previous.kind !== 'schedule' || previous.type !== 'leave' || previous.date !== item.date) {
        throw new Error('休假已變更，請重新選擇');
      }
      return true;
    });
    // All reads and ownership/type/date checks finish before either kind of write.
    existing.forEach(item => tx.delete(item.ref));
    additions.forEach(({ ref, data }) => tx.set(ref, { ...data, updatedAt: serverTimestamp() }));
    assertOwner(uid);
    return { addedIds: additions.map(item => item.ref.id), removedIds: existing.map(item => item.id) };
  });
}
export async function deleteCalendarSchedule(uid, id) {
  assertOwner(uid);
  if (!id || id.includes('/')) throw new Error('無效排程');
  await deleteDoc(doc(db, 'memos', id));
}
export async function saveLegacyMemo(uid, date, text) {
  assertOwner(uid);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof text !== 'string' || text.length > 10000) throw new Error('備忘內容無效');
  await setDoc(doc(db, 'memos', `${uid}_${date}`), { userId: uid, date, text: text.trim(), updatedAt: serverTimestamp() }, { merge: true });
}
export const calendarRepository = { subscribeCalendar, saveCalendarSchedule, saveCalendarSchedules, applyCalendarLeaveChanges, deleteCalendarSchedule, saveLegacyMemo };
