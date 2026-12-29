import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import FriendshipSince from '../components/FriendshipSince';
import { friendshipRepository } from '../lib/friendshipRepository';
import { onSnapshot, updateDoc, deleteField } from 'firebase/firestore';

jest.mock('../lib/firebase', () => ({ db: {} }));
jest.mock('../lib/useCalendarClock', () => () => Date.parse('2026-11-02T12:00:00Z'));
jest.mock('firebase/firestore', () => ({
  doc: (_, ...parts) => ({ parts }),
  FieldPath: class FieldPath { constructor(...segments) { this.segments = segments; } },
  onSnapshot: jest.fn(),
  updateDoc: jest.fn(async () => {}),
  deleteField: jest.fn(() => ({ deleteField: true })),
}));

const NOW = Date.parse('2026-11-02T12:00:00Z');
let dom, root, container, repository, listeners, values, personalDates, clock;
beforeEach(() => {
  jest.clearAllMocks();
  clock = jest.spyOn(Date, 'now').mockReturnValue(NOW);
  dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document; global.HTMLElement = dom.window.HTMLElement;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.getElementById('root'); root = createRoot(container);
  listeners = []; values = new Map(); personalDates = {};
  repository = {
    subscribe: jest.fn((owner, friend, next, error) => {
      const listener = { owner, friend, next, error, unsubscribe: jest.fn() };
      listeners.push(listener); next(values.get(`${owner}:${friend}`) ?? null);
      return listener.unsubscribe;
    }),
    saveDate: jest.fn(async (owner, friend, value) => {
      personalDates[owner] ||= {};
      if (value === null) delete personalDates[owner][friend];
      else personalDates[owner][friend] = value;
    }),
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close(); clock.mockRestore();
  for (const key of ['window', 'document', 'HTMLElement', 'IS_REACT_ACT_ENVIRONMENT']) delete global[key];
});

const render = async (props = {}) => act(async () => root.render(<FriendshipSince myUid="owner" friendUid="friend"
  myProfile={{ friends: ['friend', 'second'], friendSinceDates: personalDates.owner }} repository={repository} {...props} />));
const button = label => [...container.querySelectorAll('button')].find(node => (node.getAttribute('aria-label') || node.textContent.trim()) === label);
const click = async node => { expect(node).toBeTruthy(); await act(async () => Simulate.click(node)); };
const changeDate = async value => act(async () => Simulate.change(container.querySelector('input[type="date"]'), { target: { value } }));
const submit = async () => act(async () => Simulate.submit(container.querySelector('form')));
const text = () => container.textContent;

test('old friendships show no fabricated date and do not silently write a new date', async () => {
  await render();
  expect(text()).toContain('認識時間'); expect(text()).toContain('未有記錄');
  expect(container.querySelector('time')).toBeNull();
  expect(repository.saveDate).not.toHaveBeenCalled();
});

test('a server timestamp renders the Hong Kong date and actual elapsed calendar days', async () => {
  values.set('owner:friend', { seconds: Date.parse('2026-10-08T16:00:00Z') / 1000 });
  await render();
  expect(container.querySelector('time').textContent).toBe('2026/10/09');
  expect(container.querySelector('time').dateTime).toBe('2026-10-08T16:00:00.000Z');
  expect(text()).toContain('已認識 24 天');
});

test('setting an unknown date saves only the current account and survives reopening from profile data', async () => {
  await render(); await click(button('設定認識日期'));
  expect(container.querySelector('input').value).toBe('');
  expect(container.querySelector('input').max).toBe('2026-11-02');
  await changeDate('2026-10-15'); await submit();
  expect(repository.saveDate).toHaveBeenCalledWith('owner', 'friend', '2026-10-15');
  expect(container.querySelector('form')).toBeNull();
  expect(text()).toContain('2026/10/15'); expect(text()).toContain('已認識 18 天');
  await act(async () => root.render(null)); await render();
  expect(text()).toContain('2026/10/15');
  expect(personalDates).toEqual({ owner: { friend: '2026-10-15' } });
});

test('cancelling an edit preserves the stored date and writes nothing', async () => {
  personalDates.owner = { friend: '2026-10-01' };
  await render(); await click(button('設定認識日期')); await changeDate('2026-10-20');
  await click(button('取消'));
  expect(text()).toContain('2026/10/01'); expect(repository.saveDate).not.toHaveBeenCalled();
});

test('clearing a personal override restores the server date without changing the shared record', async () => {
  values.set('owner:friend', '2026-10-09'); personalDates.owner = { friend: '2026-09-01', second: '2026-08-01' };
  await render(); expect(text()).toContain('2026/09/01');
  await click(button('設定認識日期')); await click(button('清除'));
  expect(repository.saveDate).toHaveBeenCalledWith('owner', 'friend', null);
  expect(text()).toContain('2026/10/09'); expect(values.get('owner:friend')).toBe('2026-10-09');
  expect(personalDates.owner).toEqual({ second: '2026-08-01' });
});

test('clearing an old friendship override returns to unknown instead of inventing today', async () => {
  personalDates.owner = { friend: '2026-09-01' };
  await render(); await click(button('設定認識日期')); await click(button('清除'));
  expect(text()).toContain('未有記錄'); expect(container.querySelector('time')).toBeNull();
});

test('a failed read is explicit and still permits setting a personally known date', async () => {
  repository.subscribe.mockImplementationOnce((owner, friend, next, error) => { error(new Error('offline')); return jest.fn(); });
  await render(); expect(text()).toContain('暫時無法讀取');
  expect(container.querySelector('time')).toBeNull(); expect(repository.saveDate).not.toHaveBeenCalled();
  await click(button('設定認識日期')); await changeDate('2026-10-01'); await submit();
  expect(text()).toContain('2026/10/01');
});

test('a failed write retains the draft and existing date until a successful retry', async () => {
  values.set('owner:friend', '2026-10-09');
  repository.saveDate.mockRejectedValueOnce(new Error('permission-denied'));
  await render(); await click(button('設定認識日期')); await changeDate('2026-09-01'); await submit();
  expect(container.querySelector('[role="alert"]').textContent).toContain('儲存失敗');
  expect(container.querySelector('input').value).toBe('2026-09-01');
  expect(personalDates.owner).toBeUndefined(); expect(values.get('owner:friend')).toBe('2026-10-09');
  await submit(); expect(container.querySelector('form')).toBeNull(); expect(text()).toContain('2026/09/01');
});

test('future dates are rejected before any write even if form validation is bypassed', async () => {
  await render(); await click(button('設定認識日期')); await changeDate('2026-11-03'); await submit();
  expect(repository.saveDate).not.toHaveBeenCalled();
  expect(container.querySelector('[role="alert"]').textContent).toContain('今天或之前');
});

test('changing friends drops the previous date and ignores a late previous subscription callback', async () => {
  values.set('owner:friend', '2026-10-09');
  await render(); const old = listeners[0];
  await render({ friendUid: 'second' });
  expect(old.unsubscribe).toHaveBeenCalledTimes(1); expect(text()).toContain('未有記錄');
  await act(async () => old.next('2026-08-01'));
  expect(text()).not.toContain('2026/08/01'); expect(text()).not.toContain('2026/10/09');
});

test('a different account does not inherit the previous account personal date', async () => {
  personalDates.owner = { friend: '2026-10-01' };
  await render(); expect(text()).toContain('2026/10/01'); const old = listeners[0];
  await render({ myUid: 'other', myProfile: { friends: ['friend'] } });
  expect(old.unsubscribe).toHaveBeenCalledTimes(1); expect(text()).toContain('未有記錄');
  expect(text()).not.toContain('2026/10/01');
  await act(async () => old.next('2026-09-01'));
  expect(container.querySelector('time')).toBeNull();
});

test('self notes render no friendship field, subscribe nothing, and expose no edit action', async () => {
  await render({ friendUid: 'owner' });
  expect(container.innerHTML).toBe(''); expect(repository.subscribe).not.toHaveBeenCalled();
});

test('contacts outside the saved friend list cannot edit a personal recognition date', async () => {
  await render({ myProfile: { friends: [] } });
  expect(button('設定認識日期')).toBeUndefined();
});

test('repository reads only the sorted private conversation date and distinguishes no record', () => {
  const next = jest.fn(), fail = jest.fn(), unsubscribe = jest.fn();
  onSnapshot.mockReturnValue(unsubscribe);
  expect(friendshipRepository.subscribe('z-owner', 'a-friend', next, fail)).toBe(unsubscribe);
  const [reference, callback, onError] = onSnapshot.mock.calls[0];
  expect(reference.parts).toEqual(['private_chats', 'a-friend_z-owner']); expect(onError).toBe(fail);
  callback({ exists: () => true, data: () => ({ friendshipStartedAt: '2026-10-09', lastMessage: 'not exposed' }) });
  expect(next).toHaveBeenLastCalledWith('2026-10-09');
  callback({ exists: () => false }); expect(next).toHaveBeenLastCalledWith(null);
});

test('repository saves one owner field with an escaped friend key and never touches the peer or shared date', async () => {
  await friendshipRepository.saveDate('owner', 'friend.with.dot', '2026-10-09');
  expect(updateDoc).toHaveBeenCalledTimes(1);
  const [reference, field, value] = updateDoc.mock.calls[0];
  expect(reference.parts).toEqual(['users', 'owner']);
  expect(field.segments).toEqual(['friendSinceDates', 'friend.with.dot']); expect(value).toBe('2026-10-09');
});

test('repository clears just the owner override via deleteField', async () => {
  await friendshipRepository.saveDate('owner', 'friend', null);
  expect(deleteField).toHaveBeenCalledTimes(1);
  expect(updateDoc).toHaveBeenCalledWith({ parts: ['users', 'owner'] }, expect.objectContaining({ segments: ['friendSinceDates', 'friend'] }), { deleteField: true });
});

test.each(['2026-02-30', '2026-11-03', 'not a date', '', '2026-10-01T00:00:00Z'])('repository refuses invalid or future personal date %s', async value => {
  await expect(friendshipRepository.saveDate('owner', 'friend', value)).rejects.toThrow('Invalid friendship date');
  expect(updateDoc).not.toHaveBeenCalled();
});

test.each([['', 'friend'], ['owner', ''], ['owner', 'owner']])('repository refuses invalid owner/friend identity %s/%s', async (owner, friend) => {
  await expect(friendshipRepository.saveDate(owner, friend, '2026-10-09')).rejects.toThrow('Invalid friendship');
  expect(updateDoc).not.toHaveBeenCalled();
});
