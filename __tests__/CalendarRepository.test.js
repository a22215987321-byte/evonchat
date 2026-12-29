import { collection, deleteDoc, doc, onSnapshot, query, runTransaction, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { createSchedule, newScheduleDraft } from '../lib/calendarSchedule';
import { applyCalendarLeaveChanges, calendarRepository, deleteCalendarSchedule, saveCalendarSchedule, saveCalendarSchedules, saveLegacyMemo, subscribeCalendar } from '../lib/calendarRepository';

jest.mock('../lib/firebase', () => ({ auth: { currentUser: null }, db: { synthetic: true } }));
jest.mock('firebase/firestore', () => ({ collection: jest.fn(), deleteDoc: jest.fn(), doc: jest.fn(), onSnapshot: jest.fn(),
  query: jest.fn(), runTransaction: jest.fn(), serverTimestamp: jest.fn(), setDoc: jest.fn(), where: jest.fn(), writeBatch: jest.fn() }));

const input = { title: 'English lesson', type: 'event', date: '2026-10-20', time: '10:00', durationMinutes: 60, allDay: false, timeZone: 'Asia/Hong_Kong' };
const now = Date.parse('2026-10-13T01:00:00Z');
const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
let records, tx, batch, nextId, changeBeforeTransaction, changeDuringTransactionRead, changeDuringTransactionWrite, transactionCommitError, changeDuringBatch, batchCommitError;
beforeEach(() => {
  jest.clearAllMocks(); jest.useFakeTimers(); jest.setSystemTime(now);
  records = new Map(); nextId = 0; changeBeforeTransaction = null; changeDuringTransactionRead = null; changeDuringTransactionWrite = null; transactionCommitError = null;
  batch = null; changeDuringBatch = null; batchCommitError = null;
  auth.currentUser = { uid: 'owner-a', isAnonymous: false };
  collection.mockImplementation((database, name) => ({ database, path: name, type: 'collection' }));
  doc.mockImplementation((databaseOrCollection, collectionName, id) => {
    const path = databaseOrCollection.type === 'collection' ? `${databaseOrCollection.path}/auto-${++nextId}` : `${collectionName}/${id}`;
    return { path, id: path.split('/').at(-1), type: 'document' };
  });
  serverTimestamp.mockReturnValue({ syntheticServerTimestamp: true });
  const write = (ref, value, options) => records.set(ref.path, options?.merge ? { ...records.get(ref.path), ...clone(value) } : clone(value));
  setDoc.mockImplementation(async (ref, value, options) => write(ref, value, options));
  deleteDoc.mockImplementation(async ref => { records.delete(ref.path); });
  runTransaction.mockImplementation(async (database, operation) => {
    changeBeforeTransaction?.();
    const writes = [];
    tx = {
      get: jest.fn(async ref => {
        if (writes.length) throw new Error('Transaction reads must precede writes');
        const value = clone(records.get(ref.path));
        changeDuringTransactionRead?.(ref);
        return { exists: () => value !== undefined, data: () => clone(value) };
      }),
      set: jest.fn((ref, value, options) => { writes.push(() => write(ref, value, options)); changeDuringTransactionWrite?.(); }),
      delete: jest.fn(ref => { writes.push(() => records.delete(ref.path)); changeDuringTransactionWrite?.(); }),
    };
    const value = await operation(tx);
    if (transactionCommitError) throw transactionCommitError;
    writes.forEach(apply => apply()); return value;
  });
  writeBatch.mockImplementation(() => {
    const writes = [];
    batch = {
      set: jest.fn((ref, value, options) => {
        writes.push(() => write(ref, value, options));
        changeDuringBatch?.();
      }),
      commit: jest.fn(async () => {
        if (batchCommitError) throw batchCommitError;
        writes.forEach(apply => apply());
      }),
    };
    return batch;
  });
  where.mockImplementation((field, operator, value) => ({ field, operator, value }));
  query.mockImplementation((source, ...constraints) => ({ source, constraints }));
});
afterEach(() => { jest.useRealTimers(); });

test('create uses its own generated document and validated owner schedule inside a transaction', async () => {
  const id = await saveCalendarSchedule('owner-a', input);
  expect(id).toBe('auto-1'); expect(collection).toHaveBeenCalledWith(db, 'memos'); expect(runTransaction).toHaveBeenCalledWith(db, expect.any(Function));
  expect(tx.get).not.toHaveBeenCalled(); expect(tx.set).toHaveBeenCalledWith(expect.objectContaining({ path: 'memos/auto-1' }), expect.objectContaining({ userId: 'owner-a', kind: 'schedule', title: input.title }), { merge: true });
  expect(records.get('memos/auto-1')).toMatchObject({ userId: 'owner-a', kind: 'schedule', reminders: [1440, 120], createdAtMs: now, updatedAt: { syntheticServerTimestamp: true } });
});
test('edit reads the prior owner document, preserves creation time and merges without dropping unrelated fields', async () => {
  const previous = createSchedule(input, { uid: 'owner-a', now: now - 3600000 });
  records.set('memos/existing-event', { ...previous, unrelated: 'preserve-me' });
  await expect(saveCalendarSchedule('owner-a', { ...input, title: 'Updated lesson', time: '12:00' }, 'existing-event')).resolves.toBe('existing-event');
  expect(tx.get).toHaveBeenCalledWith(expect.objectContaining({ path: 'memos/existing-event' }));
  expect(records.get('memos/existing-event')).toMatchObject({ userId: 'owner-a', createdAtMs: previous.createdAtMs, title: 'Updated lesson', time: '12:00', updatedAtMs: now, unrelated: 'preserve-me' });
  expect(records.get('memos/existing-event').startsAtMs).not.toBe(previous.startsAtMs);
});
test.each([null, { userId: 'owner-b', kind: 'schedule' }, { userId: 'owner-a', text: 'legacy memo' }])('missing, foreign or non-schedule prior document cannot be overwritten: %j', prior => {
  if (prior) records.set('memos/existing-event', prior);
  return expect(saveCalendarSchedule('owner-a', input, 'existing-event')).rejects.toThrow('排程已移除').then(() => {
    expect(tx.set).not.toHaveBeenCalled(); expect(records.get('memos/existing-event')).toEqual(prior || undefined);
  });
});
test.each([null, { uid: 'owner-b', isAnonymous: false }, { uid: 'owner-a', isAnonymous: true }])('unauthenticated, foreign and anonymous callers cannot write schedules: %j', user => {
  auth.currentUser = user;
  return expect(saveCalendarSchedule('owner-a', input)).rejects.toThrow('請重新登入').then(() => expect(runTransaction).not.toHaveBeenCalled());
});
test('auth is checked again when the transaction begins after an account switch', async () => {
  changeBeforeTransaction = () => { auth.currentUser = { uid: 'owner-b', isAnonymous: false }; };
  await expect(saveCalendarSchedule('owner-a', input)).rejects.toThrow('請重新登入'); expect(tx.set).not.toHaveBeenCalled(); expect(records.size).toBe(0);
});
test.each(['other/path', 123])('invalid edit id is rejected before a transaction: %s', id => {
  return expect(saveCalendarSchedule('owner-a', input, id)).rejects.toThrow('無效排程').then(() => expect(runTransaction).not.toHaveBeenCalled());
});
test('invalid schedule fields do not commit any transaction writes', async () => {
  await expect(saveCalendarSchedule('owner-a', { ...input, durationMinutes: 0 })).rejects.toThrow(); expect(tx.set).not.toHaveBeenCalled(); expect(records.size).toBe(0);
});
test('legacy memo keeps its independent user/date ID, trims text and merges existing data', async () => {
  records.set('memos/owner-a_2026-10-20', { userId: 'owner-a', unrelated: 'keep' });
  const eventId = await saveCalendarSchedule('owner-a', input);
  await saveLegacyMemo('owner-a', '2026-10-20', '  Personal note  ');
  expect(setDoc).toHaveBeenCalledWith(expect.objectContaining({ path: 'memos/owner-a_2026-10-20' }), expect.objectContaining({ userId: 'owner-a', date: '2026-10-20', text: 'Personal note' }), { merge: true });
  expect(records.get(`memos/${eventId}`).kind).toBe('schedule'); expect(records.get('memos/owner-a_2026-10-20')).toMatchObject({ text: 'Personal note', unrelated: 'keep' });
});
test('legacy auth and bounds fail before writing', async () => {
  await expect(saveLegacyMemo('owner-b', '2026-10-20', 'note')).rejects.toThrow('請重新登入');
  await expect(saveLegacyMemo('owner-a', 'not-a-date', 'note')).rejects.toThrow('備忘內容無效');
  await expect(saveLegacyMemo('owner-a', '2026-10-20', 'x'.repeat(10001))).rejects.toThrow('備忘內容無效'); expect(setDoc).not.toHaveBeenCalled();
});
test('delete checks the active UID and valid ID before calling Firestore', async () => {
  records.set('memos/owned-event', { userId: 'owner-a', kind: 'schedule' });
  await expect(deleteCalendarSchedule('owner-b', 'owned-event')).rejects.toThrow('請重新登入');
  await expect(deleteCalendarSchedule('owner-a', 'bad/path')).rejects.toThrow('無效排程');
  await expect(deleteCalendarSchedule('owner-a', '')).rejects.toThrow('無效排程'); expect(deleteDoc).not.toHaveBeenCalled();
  await deleteCalendarSchedule('owner-a', 'owned-event'); expect(deleteDoc).toHaveBeenCalledWith(expect.objectContaining({ path: 'memos/owned-event' })); expect(records.has('memos/owned-event')).toBe(false);
});
test('server permission rejection is propagated, not swallowed or retried with another identity', async () => {
  // The helper checks the active UID; document-level ownership is still enforced
  // by Firestore rules. This mock does not claim to validate the deployed rules.
  const permissionError = Object.assign(new Error('permission-denied'), { code: 'permission-denied' });
  deleteDoc.mockRejectedValueOnce(permissionError);
  await expect(deleteCalendarSchedule('owner-a', 'foreign-document')).rejects.toBe(permissionError); expect(deleteDoc).toHaveBeenCalledTimes(1);
});
test('subscription always uses the owner equality filter, authoritative document IDs and caller error callback', () => {
  const stop = jest.fn(); onSnapshot.mockReturnValueOnce(stop); const onItems = jest.fn(); const onError = jest.fn();
  expect(subscribeCalendar('owner-a', onItems, onError)).toBe(stop);
  expect(where).toHaveBeenCalledWith('userId', '==', 'owner-a');
  expect(query).toHaveBeenCalledWith(expect.objectContaining({ path: 'memos' }), { field: 'userId', operator: '==', value: 'owner-a' });
  expect(onSnapshot.mock.calls[0][2]).toBe(onError);
  onSnapshot.mock.calls[0][1]({ docs: [{ id: 'actual-id', data: () => ({ id: 'untrusted-field-id', userId: 'owner-a', title: 'Synthetic' }) }] });
  expect(onItems).toHaveBeenCalledWith([{ id: 'actual-id', userId: 'owner-a', title: 'Synthetic' }]);
});
test('missing subscription UID is a no-op and creates no listener', () => {
  const stop = subscribeCalendar(null, jest.fn()); expect(typeof stop).toBe('function'); stop(); expect(onSnapshot).not.toHaveBeenCalled(); expect(query).not.toHaveBeenCalled();
});

describe('atomic multi-date schedule creation', () => {
  const onDates = dates => dates.map(date => ({ ...input, date }));
  const consecutive = count => Array.from({ length: count }, (_, index) => new Date(Date.UTC(2026, 9, 20 + index)).toISOString().slice(0, 10));
  const expectNoWrites = () => {
    expect(writeBatch).not.toHaveBeenCalled();
    expect(runTransaction).not.toHaveBeenCalled();
    expect(setDoc).not.toHaveBeenCalled();
    expect(doc).not.toHaveBeenCalled();
  };

  test('the default repository exposes batch creation without replacing single-record editing', () => {
    expect(calendarRepository.saveCalendarSchedules).toBe(saveCalendarSchedules);
    expect(calendarRepository.saveCalendarSchedule).toBe(saveCalendarSchedule);
  });

  test('one batch creates distinct validated documents and returns IDs in input order', async () => {
    const dates = ['2026-10-22', '2026-10-20', '2026-10-21'];
    const drafts = onDates(dates);
    const unchanged = clone(drafts);
    const ids = await saveCalendarSchedules('owner-a', drafts);
    expect(ids).toEqual(['auto-1', 'auto-2', 'auto-3']);
    expect(writeBatch).toHaveBeenCalledTimes(1);
    expect(writeBatch).toHaveBeenCalledWith(db);
    expect(batch.commit).toHaveBeenCalledTimes(1);
    expect(batch.set).toHaveBeenCalledTimes(3);
    ids.forEach((id, index) => {
      expect(records.get(`memos/${id}`)).toEqual({ ...createSchedule(drafts[index], { uid: 'owner-a', now }), updatedAt: { syntheticServerTimestamp: true } });
      expect(batch.set.mock.calls[index]).toHaveLength(2);
    });
    expect(drafts).toEqual(unchanged);
    expect(runTransaction).not.toHaveBeenCalled();
    expect(setDoc).not.toHaveBeenCalled();
  });

  test('62 dates, including month boundaries, fit into exactly one atomic commit', async () => {
    const ids = await saveCalendarSchedules('owner-a', onDates(consecutive(62)));
    expect(ids).toHaveLength(62);
    expect(new Set(ids).size).toBe(62);
    expect(records.size).toBe(62);
    expect(writeBatch).toHaveBeenCalledTimes(1);
    expect(batch.commit).toHaveBeenCalledTimes(1);
    expect(records.get('memos/auto-62').date).toBe('2026-12-20');
  });

  test.each([undefined, null, {}, [], onDates(consecutive(63))])('empty, malformed or excessive batches are rejected before Firestore writes: %#', async drafts => {
    await expect(saveCalendarSchedules('owner-a', drafts)).rejects.toThrow('每次可新增 1–62 筆排程');
    expectNoWrites();
    expect(records.size).toBe(0);
  });

  test.each([null, undefined, [], 'invalid'])('a malformed later draft cannot partially save an earlier valid date: %j', async badDraft => {
    await expect(saveCalendarSchedules('owner-a', [input, badDraft])).rejects.toThrow('排程資料無效');
    expectNoWrites();
    expect(records.size).toBe(0);
  });

  test('sparse input arrays are rejected rather than silently skipping a selected date', async () => {
    const drafts = [input]; drafts.length = 2;
    await expect(saveCalendarSchedules('owner-a', drafts)).rejects.toThrow('排程資料無效');
    expectNoWrites();
  });

  test.each([
    { date: '2026-02-30' },
    { date: '2026-10-21', durationMinutes: 0 },
    { date: '2026-10-21', title: '' },
    { date: '2026-03-08', time: '02:30', timeZone: 'America/New_York' },
  ])('every draft is validated before any batch is allocated: %j', changes => {
    return expect(saveCalendarSchedules('owner-a', [input, { ...input, ...changes }])).rejects.toThrow().then(() => {
      expectNoWrites();
      expect(records.size).toBe(0);
    });
  });

  test('duplicate dates are rejected even when their time or title differs', async () => {
    await expect(saveCalendarSchedules('owner-a', [input, { ...input, time: '11:00', title: 'Another lesson' }])).rejects.toThrow('同一次新增不可包含重複日期');
    expectNoWrites();
    expect(records.size).toBe(0);
  });

  test('all-day leave uses each selected date and keeps existing same-day items and legacy memos', async () => {
    const legacy = { userId: 'owner-a', date: input.date, text: 'Keep this memo' };
    const existing = createSchedule(input, { uid: 'owner-a', now: now - 3600000 });
    records.set(`memos/owner-a_${input.date}`, legacy);
    records.set('memos/existing-event', existing);
    const ids = await saveCalendarSchedules('owner-a', onDates(['2026-10-20', '2026-10-21']).map(draft => ({ ...draft, title: 'Holiday', type: 'leave', allDay: true })));
    expect(records.get(`memos/owner-a_${input.date}`)).toEqual(legacy);
    expect(records.get('memos/existing-event')).toEqual(existing);
    for (const id of ids) expect(records.get(`memos/${id}`)).toMatchObject({ type: 'leave', allDay: true, time: '00:00', reminders: [1440, 120] });
    expect(records.size).toBe(4);
  });

  test.each([null, { uid: 'owner-b', isAnonymous: false }, { uid: 'owner-a', isAnonymous: true }])('a batch rejects missing, foreign or anonymous auth: %j', async user => {
    auth.currentUser = user;
    await expect(saveCalendarSchedules('owner-a', [input])).rejects.toThrow('請重新登入');
    expectNoWrites();
  });

  test('ownership is checked again before commit so an account change cannot commit a queued batch', async () => {
    changeDuringBatch = () => { auth.currentUser = { uid: 'owner-b', isAnonymous: false }; };
    await expect(saveCalendarSchedules('owner-a', onDates(['2026-10-20', '2026-10-21']))).rejects.toThrow('請重新登入');
    expect(batch.commit).not.toHaveBeenCalled();
    expect(records.size).toBe(0);
  });

  test('a failed commit propagates its error without partial writes or an automatic retry', async () => {
    const legacy = { userId: 'owner-a', date: input.date, text: 'Preserve existing data' };
    records.set(`memos/owner-a_${input.date}`, legacy);
    batchCommitError = Object.assign(new Error('permission-denied'), { code: 'permission-denied' });
    await expect(saveCalendarSchedules('owner-a', onDates(['2026-10-20', '2026-10-21']))).rejects.toBe(batchCommitError);
    expect(batch.commit).toHaveBeenCalledTimes(1);
    expect(writeBatch).toHaveBeenCalledTimes(1);
    expect([...records.entries()]).toEqual([[`memos/owner-a_${input.date}`, legacy]]);
  });
});

describe('atomic leave additions and removals', () => {
  const leave = (date = '2026-10-20', extra = {}) => ({
    ...createSchedule({ ...newScheduleDraft(date), title: '休假', type: 'leave', allDay: true }, { uid: 'owner-a', now }), ...extra,
  });
  const consecutive = count => Array.from({ length: count }, (_, index) => new Date(Date.UTC(2026, 9, 20 + index)).toISOString().slice(0, 10));
  const expectNoTransaction = () => {
    expect(runTransaction).not.toHaveBeenCalled(); expect(writeBatch).not.toHaveBeenCalled();
    expect(doc).not.toHaveBeenCalled(); expect(setDoc).not.toHaveBeenCalled(); expect(deleteDoc).not.toHaveBeenCalled();
  };

  test('repository exposes the leave transaction, and an empty change set is a no-op', async () => {
    expect(calendarRepository.applyCalendarLeaveChanges).toBe(applyCalendarLeaveChanges);
    await expect(applyCalendarLeaveChanges('owner-a', { addDates: [], remove: [] })).resolves.toEqual({ addedIds: [], removedIds: [] });
    await expect(applyCalendarLeaveChanges('owner-a')).resolves.toEqual({ addedIds: [], removedIds: [] });
    expectNoTransaction();
  });

  test('one transaction reads all removed leaves before atomically deleting and creating full-day leaves', async () => {
    records.set('memos/old-leave-a', leave()); records.set('memos/old-leave-b', leave());
    const task = createSchedule(input, { uid: 'owner-a', now });
    const memo = { userId: 'owner-a', date: input.date, text: 'Keep my memo' };
    const foreign = leave(input.date, { userId: 'owner-b' });
    records.set('memos/task', task); records.set('memos/memo', memo); records.set('memos/foreign', foreign);
    const changes = { addDates: ['2026-10-22', '2026-10-21'], remove: [{ id: 'old-leave-a', date: input.date }, { id: 'old-leave-b', date: input.date }] };
    const unchanged = clone(changes);
    const result = await applyCalendarLeaveChanges('owner-a', changes);
    expect(result).toEqual({ addedIds: ['auto-1', 'auto-2'], removedIds: ['old-leave-a', 'old-leave-b'] });
    expect(changes).toEqual(unchanged); expect(runTransaction).toHaveBeenCalledTimes(1);
    expect(tx.get).toHaveBeenCalledTimes(2); expect(tx.delete).toHaveBeenCalledTimes(2); expect(tx.set).toHaveBeenCalledTimes(2);
    const lastRead = Math.max(...tx.get.mock.invocationCallOrder);
    expect(Math.min(...tx.set.mock.invocationCallOrder, ...tx.delete.mock.invocationCallOrder)).toBeGreaterThan(lastRead);
    result.addedIds.forEach((id, index) => {
      expect(records.get(`memos/${id}`)).toEqual({ ...leave(changes.addDates[index]), updatedAt: { syntheticServerTimestamp: true } });
      expect(tx.set.mock.calls[index]).toHaveLength(2);
    });
    expect(records.has('memos/old-leave-a')).toBe(false); expect(records.has('memos/old-leave-b')).toBe(false);
    expect(records.get('memos/task')).toEqual(task); expect(records.get('memos/memo')).toEqual(memo); expect(records.get('memos/foreign')).toEqual(foreign);
    expect(writeBatch).not.toHaveBeenCalled(); expect(deleteDoc).not.toHaveBeenCalled(); expect(setDoc).not.toHaveBeenCalled();
  });

  test.each([
    { userId: 'owner-b' }, { type: 'event' }, { kind: 'memo' }, { date: '2026-10-19' },
  ])('foreign, task, memo or date-changed records abort every addition and deletion: %j', patch => {
    records.set('memos/valid-leave', leave()); records.set('memos/invalid-leave', leave(input.date, patch));
    const before = [...records.entries()].map(([id, value]) => [id, clone(value)]);
    return expect(applyCalendarLeaveChanges('owner-a', {
      addDates: ['2026-10-21'], remove: [{ id: 'invalid-leave', date: input.date }, { id: 'valid-leave', date: input.date }],
    })).rejects.toThrow('休假已變更').then(() => {
      expect(tx.get).toHaveBeenCalledTimes(2); expect(tx.set).not.toHaveBeenCalled(); expect(tx.delete).not.toHaveBeenCalled();
      expect([...records.entries()]).toEqual(before);
    });
  });

  test('a real legacy memo cannot be removed even when its date and owner match', async () => {
    const memo = { userId: 'owner-a', date: input.date, text: 'Legacy memo' }; records.set('memos/memo', memo);
    await expect(applyCalendarLeaveChanges('owner-a', { remove: [{ id: 'memo', date: input.date }] })).rejects.toThrow('休假已變更');
    expect(tx.delete).not.toHaveBeenCalled(); expect(records.get('memos/memo')).toEqual(memo);
  });

  test('already missing removals are safely ignored and a repeated removal remains a no-op', async () => {
    records.set('memos/leave', leave());
    const changes = { remove: [{ id: 'leave', date: input.date }, { id: 'already-missing', date: '2026-10-21' }] };
    await expect(applyCalendarLeaveChanges('owner-a', changes)).resolves.toEqual({ addedIds: [], removedIds: ['leave'] });
    expect(tx.delete).toHaveBeenCalledTimes(1);
    await expect(applyCalendarLeaveChanges('owner-a', changes)).resolves.toEqual({ addedIds: [], removedIds: [] });
    expect(tx.delete).not.toHaveBeenCalled(); expect(tx.set).not.toHaveBeenCalled(); expect(records.size).toBe(0);
  });

  test.each([null, [], 'invalid', { addDates: null }, { remove: null }, { addDates: {} }, { remove: {} }])('malformed change sets are rejected before Firestore: %j', async changes => {
    await expect(applyCalendarLeaveChanges('owner-a', changes)).rejects.toThrow('休假資料無效'); expectNoTransaction();
  });

  test.each(['2026-02-30', '2026-2-01', '2101-01-01', undefined, null, 20261020])('invalid later additions cannot partially save an earlier date: %j', async date => {
    await expect(applyCalendarLeaveChanges('owner-a', { addDates: ['2026-10-21', date] })).rejects.toThrow(); expectNoTransaction();
  });

  test.each(['2026-02-30', '2026-2-01', '2101-01-01', undefined, null, 20261020])('invalid removal dates cannot accompany valid additions: %j', async date => {
    await expect(applyCalendarLeaveChanges('owner-a', { addDates: ['2026-10-21'], remove: [{ id: 'leave', date }] })).rejects.toThrow(); expectNoTransaction();
  });

  test.each([null, undefined, [], 'invalid', { id: '', date: input.date }, { id: 123, date: input.date }, { id: 'other/path', date: input.date }, { id: '..', date: input.date }])('invalid removal records are rejected before allocating new document IDs: %j', async bad => {
    await expect(applyCalendarLeaveChanges('owner-a', { addDates: ['2026-10-21'], remove: [bad] })).rejects.toThrow('無效休假'); expectNoTransaction();
  });

  test('sparse date and removal arrays cannot silently omit a requested change', async () => {
    const addDates = ['2026-10-21']; addDates.length = 2;
    const remove = [{ id: 'leave', date: input.date }]; remove.length = 2;
    await expect(applyCalendarLeaveChanges('owner-a', { addDates })).rejects.toThrow();
    await expect(applyCalendarLeaveChanges('owner-a', { remove })).rejects.toThrow('無效休假'); expectNoTransaction();
  });

  test.each([
    [{ addDates: [input.date, input.date] }, '重複日期'],
    [{ remove: [{ id: 'leave', date: input.date }, { id: 'leave', date: '2026-10-21' }] }, '重複休假'],
    [{ addDates: [input.date], remove: [{ id: 'leave', date: input.date }] }, '同一日期不可同時'],
  ])('duplicate additions, duplicate IDs and contradictory changes are rejected: %#', async (changes, message) => {
    await expect(applyCalendarLeaveChanges('owner-a', changes)).rejects.toThrow(message); expectNoTransaction();
  });

  test('the 62-day cap counts distinct dates across both additions and removals', async () => {
    const dates = consecutive(63);
    await expect(applyCalendarLeaveChanges('owner-a', { addDates: dates.slice(0, 31), remove: dates.slice(31).map((date, index) => ({ id: `leave-${index}`, date })) })).rejects.toThrow('62 個日期');
    expectNoTransaction();
    const result = await applyCalendarLeaveChanges('owner-a', { addDates: dates.slice(0, 31), remove: dates.slice(31, 62).map((date, index) => ({ id: `leave-${index}`, date })) });
    expect(result.addedIds).toHaveLength(31); expect(tx.get).toHaveBeenCalledTimes(31); expect(records.size).toBe(31);
  });

  test('400 combined operations are allowed across repeated removal dates; 401 are rejected up front', async () => {
    const remove = Array.from({ length: 399 }, (_, index) => ({ id: `leave-${index}`, date: input.date }));
    const prior = leave(); remove.forEach(item => records.set(`memos/${item.id}`, clone(prior)));
    await expect(applyCalendarLeaveChanges('owner-a', { addDates: ['2026-10-21', '2026-10-22'], remove })).rejects.toThrow('400 筆休假');
    expectNoTransaction();
    const result = await applyCalendarLeaveChanges('owner-a', { addDates: ['2026-10-21'], remove });
    expect(result.removedIds).toHaveLength(399); expect(result.addedIds).toHaveLength(1);
    expect(tx.get).toHaveBeenCalledTimes(399); expect(tx.delete).toHaveBeenCalledTimes(399); expect(tx.set).toHaveBeenCalledTimes(1); expect(records.size).toBe(1);
  });

  test.each([null, { uid: 'owner-b', isAnonymous: false }, { uid: 'owner-a', isAnonymous: true }])('missing, switched and anonymous auth cannot modify leave: %j', async user => {
    auth.currentUser = user;
    await expect(applyCalendarLeaveChanges('owner-a', { addDates: [input.date] })).rejects.toThrow('請重新登入'); expectNoTransaction();
  });

  test.each(['before', 'during-read', 'during-write'])('an account switch %s aborts the whole transaction', async when => {
    const prior = leave(); records.set('memos/leave', prior);
    const switchAccount = () => { auth.currentUser = { uid: 'owner-b', isAnonymous: false }; };
    if (when === 'before') changeBeforeTransaction = switchAccount;
    if (when === 'during-read') changeDuringTransactionRead = switchAccount;
    if (when === 'during-write') changeDuringTransactionWrite = switchAccount;
    await expect(applyCalendarLeaveChanges('owner-a', { addDates: ['2026-10-21'], remove: [{ id: 'leave', date: input.date }] })).rejects.toThrow('請重新登入');
    expect([...records.entries()]).toEqual([['memos/leave', prior]]);
    if (when !== 'during-write') { expect(tx.set).not.toHaveBeenCalled(); expect(tx.delete).not.toHaveBeenCalled(); }
  });

  test('a server rejection rolls back staged deletions as well as additions, preserving the original error', async () => {
    const prior = leave(); records.set('memos/leave', prior);
    transactionCommitError = Object.assign(new Error('permission-denied'), { code: 'permission-denied' });
    await expect(applyCalendarLeaveChanges('owner-a', { addDates: ['2026-10-21'], remove: [{ id: 'leave', date: input.date }] })).rejects.toBe(transactionCommitError);
    expect(tx.delete).toHaveBeenCalledTimes(1); expect(tx.set).toHaveBeenCalledTimes(1);
    expect([...records.entries()]).toEqual([['memos/leave', prior]]); expect(runTransaction).toHaveBeenCalledTimes(1);
  });

  test('a Firestore callback retry reuses allocated addition IDs and revalidates the removed documents', async () => {
    records.set('memos/leave', leave());
    const transact = runTransaction.getMockImplementation();
    runTransaction.mockImplementationOnce(async (database, operation) => {
      transactionCommitError = new Error('synthetic retry');
      await expect(transact(database, operation)).rejects.toThrow('synthetic retry');
      expect(records.has('memos/leave')).toBe(true);
      transactionCommitError = null;
      return transact(database, operation);
    });
    const result = await applyCalendarLeaveChanges('owner-a', { addDates: ['2026-10-21'], remove: [{ id: 'leave', date: input.date }] });
    expect(result).toEqual({ addedIds: ['auto-1'], removedIds: ['leave'] });
    expect(doc).toHaveBeenCalledTimes(2); expect(records.size).toBe(1); expect(records.has('memos/auto-1')).toBe(true);
  });
});
