import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import CalendarReminderHost from '../components/CalendarReminderHost';
import { auth } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { subscribeCalendar } from '../lib/calendarRepository';
import { createSchedule } from '../lib/calendarSchedule';
import { calendarInAppNotificationsEnabled, setCalendarInAppNotificationsEnabled } from '../lib/calendarInAppSettings';

jest.mock('../lib/firebase', () => ({ auth: { currentUser: null } }));
jest.mock('firebase/auth', () => ({ onAuthStateChanged: jest.fn() }));
jest.mock('../lib/calendarRepository', () => ({ subscribeCalendar: jest.fn() }));

const NOW = Date.UTC(2027, 0, 15, 9, 0);
const MINUTE = 60000;
const OWNER = 'calendar-dom-owner';
let dom, container, root, globals, visibility, authListener, stopAuth, records, subscriptions, os;
const user = uid => ({ uid, isAnonymous: false });
const flush = async () => { for (let step = 0; step < 6; step++) await Promise.resolve(); };
const put = (key, value) => Object.defineProperty(global, key, { configurable: true, writable: true, value });

function schedule(id, { owner = OWNER, title = id, lead = 120, dueOffset = 0, createdAt = NOW - 3 * 86400000 } = {}) {
  const start = NOW + (lead + dueOffset) * MINUTE;
  return { ...createSchedule({ title, date: new Date(start).toISOString().slice(0, 10), type: 'event',
    time: new Date(start).toISOString().slice(11, 16), timeZone: 'UTC', durationMinutes: 60, allDay: false },
  { uid: owner, now: createdAt }), id };
}
function cards() { return [...container.querySelectorAll('[aria-label="排程通知"] strong')].map(title => title.parentElement); }
function titles() { return cards().map(card => card.querySelector('strong').textContent); }
function placement(card) { return card.closest('[data-calendar-reminder-placement]')?.dataset.calendarReminderPlacement; }
async function mount() { await act(async () => { root.render(<CalendarReminderHost />); await flush(); }); }
async function advance(ms) { await act(async () => { jest.advanceTimersByTime(ms); await flush(); }); }
async function changeUser(value) { await act(async () => { auth.currentUser = value; authListener(value); await flush(); }); }
async function snapshot(values, uid = OWNER) {
  await act(async () => { records.set(uid, values); subscriptions.filter(item => item.uid === uid).at(-1)?.next(values); await flush(); });
}
async function changeVisibility(value) {
  await act(async () => { visibility = value; document.dispatchEvent(new window.Event('visibilitychange')); await flush(); });
}

beforeEach(() => {
  globals = new Map(['window', 'document', 'navigator', 'localStorage', 'CustomEvent', 'Notification', 'fetch', 'IS_REACT_ACT_ENVIRONMENT'].map(key => [key, Object.getOwnPropertyDescriptor(global, key)]));
  dom = new JSDOM('<!doctype html><head></head><body><div id="root"></div></body>', { url: 'http://localhost', pretendToBeVisual: true });
  put('window', dom.window); put('document', dom.window.document); put('navigator', dom.window.navigator);
  put('CustomEvent', dom.window.CustomEvent);
  put('localStorage', dom.window.localStorage); put('IS_REACT_ACT_ENVIRONMENT', true);
  jest.useFakeTimers({ now: NOW });
  visibility = 'visible';
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1280 });
  window.matchMedia = jest.fn(query => ({ matches: query === '(pointer: coarse)' && window.innerWidth < 768 }));
  os = { requestPermission: jest.fn(), showNotification: jest.fn(), getRegistration: jest.fn(), postMessage: jest.fn(),
    swAdd: jest.fn(), swRemove: jest.fn(), register: jest.fn(), fetch: jest.fn() };
  const notification = Object.assign(jest.fn(), { permission: 'granted', requestPermission: os.requestPermission });
  put('Notification', notification); window.Notification = notification;
  put('fetch', os.fetch); window.fetch = os.fetch;
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {
    getRegistration: os.getRegistration, register: os.register, controller: { postMessage: os.postMessage },
    addEventListener: os.swAdd, removeEventListener: os.swRemove,
  } });
  os.getRegistration.mockResolvedValue({ active: { postMessage: os.postMessage }, showNotification: os.showNotification });
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: jest.fn(async (_, callback) => callback()) } });
  const sheet = document.createElement('style');
  sheet.textContent = fs.readFileSync(path.join(process.cwd(), 'components/CalendarReminderHost.module.css'), 'utf8');
  document.head.appendChild(sheet);
  auth.currentUser = user(OWNER); stopAuth = jest.fn(); records = new Map(); subscriptions = [];
  onAuthStateChanged.mockImplementation((_, callback) => { authListener = callback; callback(auth.currentUser); return stopAuth; });
  subscribeCalendar.mockImplementation((uid, next, error) => {
    const unsubscribe = jest.fn(); subscriptions.push({ uid, next, error, unsubscribe }); next(records.get(uid) || []); return unsubscribe;
  });
  container = document.getElementById('root'); root = createRoot(container);
});
afterEach(async () => {
  try {
    await act(async () => { root.unmount(); await flush(); });
    // In-app reminders must never touch OS permission, push, service workers or HTTP.
    for (const operation of Object.values(os)) expect(operation).not.toHaveBeenCalled();
    expect(Notification).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers(); dom.window.close(); jest.clearAllMocks();
    for (const [key, descriptor] of globals) { if (descriptor) Object.defineProperty(global, key, descriptor); else delete global[key]; }
  }
});

test.each([375, 1280])('uses a simple white in-page card at %ipx without any OS API', async width => {
  window.innerWidth = width;
  records.set(OWNER, [schedule('Lesson', { title: 'English lesson' })]); await mount();
  expect(calendarInAppNotificationsEnabled(OWNER)).toBe(true);
  expect(titles()).toEqual(['English lesson']);
  const card = cards()[0];
  expect(window.getComputedStyle(card).backgroundColor).toBe('rgb(255, 255, 255)');
  expect(card.querySelector('time').textContent).toContain('11:00');
  expect(card.querySelectorAll('button')).toHaveLength(1);
  expect(card.querySelector('button').getAttribute('aria-label')).toBe('關閉排程通知');
  expect(card.querySelector('p, input, a')).toBeNull();
  expect(placement(card)).toBe('login');
  const titleStyle = window.getComputedStyle(card.querySelector('strong'));
  const timeStyle = window.getComputedStyle(card.querySelector('time'));
  expect(titleStyle.fontSize).toBe('22px');
  expect(titleStyle.fontWeight).toBe('800');
  expect(timeStyle.fontSize).toBe('16px');
  expect(parseFloat(titleStyle.fontSize)).toBeGreaterThan(parseFloat(timeStyle.fontSize));
  expect(window.getComputedStyle(card.querySelector('button')).width).toBe('44px');
  await act(async () => card.querySelector('button').click());
  expect(cards()).toHaveLength(0);
});

test.each([1440, 120])('shows the due %i-minute reminder, not one minute early', async lead => {
  records.set(OWNER, [schedule(`Lead ${lead}`, { lead, dueOffset: 1, createdAt: lead === 120 ? NOW - 60 * MINUTE : NOW - 3 * 86400000 })]); await mount();
  expect(cards()).toHaveLength(0);
  await advance(45000); expect(cards()).toHaveLength(0);
  await advance(15000); expect(titles()).toEqual([`Lead ${lead}`]);
  expect(placement(cards()[0])).toBe('live');
});

test('an empty initial cache snapshot does not consume the centered login batch', async () => {
  await mount(); expect(cards()).toHaveLength(0);
  expect(container.querySelector('[data-calendar-reminder-placement]')).toBeNull();
  await advance(30000);
  await snapshot([schedule('Delayed initial records')]);
  expect(titles()).toEqual(['Delayed initial records']);
  expect(placement(cards()[0])).toBe('login');
});

test('a reminder that becomes due after login stays in the live corner even if the first records arrive late', async () => {
  await mount();
  const value = schedule('Newly due', { dueOffset: 1, createdAt: NOW - 60 * MINUTE });
  await advance(60000); await snapshot([value]);
  expect(titles()).toEqual(['Newly due']);
  expect(placement(cards()[0])).toBe('live');
});

test('login reminders and later newly-due reminders keep their separate positions', async () => {
  jest.setSystemTime(NOW - 6000);
  const initial = schedule('At login', { dueOffset: -1 });
  const later = schedule('After login', { createdAt: NOW - 60 * MINUTE });
  records.set(OWNER, [initial, later]); await mount();
  expect(titles()).toEqual(['At login']);
  await advance(6000); await snapshot([initial, later]);
  expect(titles()).toEqual(['At login', 'After login']);
  expect(cards().map(placement)).toEqual(['login', 'live']);
  expect(container.querySelectorAll('[aria-label="排程通知"]')).toHaveLength(1);
});

test('does not issue reminders that were already due when the event was created', async () => {
  records.set(OWNER, [schedule('Created too late', { dueOffset: -5, createdAt: NOW - MINUTE })]);
  await mount(); await advance(15000); expect(cards()).toHaveLength(0);
});

test('does not issue a reminder for an already-started or invalid event', async () => {
  records.set(OWNER, [schedule('Already started', { dueOffset: -121 }), { kind: 'schedule', id: 'invalid' }]);
  await mount(); expect(cards()).toHaveLength(0);
});

test('hidden pages remain silent and becoming visible recovers the latest overdue reminder only', async () => {
  visibility = 'hidden';
  // Both the prior-day and two-hour reminders are old, but the event is still in the future.
  records.set(OWNER, [schedule('Welcome back', { dueOffset: -20 })]); await mount();
  await advance(15000); expect(cards()).toHaveLength(0);
  await changeVisibility('visible'); expect(titles()).toEqual(['Welcome back']);
  expect(cards()).toHaveLength(1);
});

test('dismissed cards do not repeat on polling, identical snapshots or a host remount', async () => {
  const value = schedule('Only once'); records.set(OWNER, [value]); await mount();
  await act(async () => cards()[0].querySelector('button').click());
  await advance(15000); await snapshot([value]); expect(cards()).toHaveLength(0);
  await act(async () => root.unmount()); root = createRoot(container);
  await mount(); expect(cards()).toHaveLength(0);
});

test('cards auto-close at twelve seconds and overflow reminders are retained for the next poll', async () => {
  records.set(OWNER, ['First', 'Second', 'Third', 'Fourth'].map(id => schedule(id))); await mount();
  expect(titles()).toEqual(['First', 'Second', 'Third']);
  await advance(11999); expect(cards()).toHaveLength(3);
  await advance(1); expect(cards()).toHaveLength(0);
  await advance(3000); expect(titles()).toEqual(['Fourth']);
  expect(placement(cards()[0])).toBe('login');
});

test('the setting is enabled by default and disabled users see no reminders', async () => {
  expect(calendarInAppNotificationsEnabled(OWNER)).toBe(true);
  setCalendarInAppNotificationsEnabled(OWNER, false);
  records.set(OWNER, [schedule('Disabled reminder')]); await mount();
  expect(cards()).toHaveLength(0); await advance(15000); expect(cards()).toHaveLength(0);
});

test('turning the setting off clears active cards and re-enabling delivers unseen reminders only', async () => {
  const first = schedule('Already shown'); records.set(OWNER, [first]); await mount();
  expect(titles()).toEqual(['Already shown']);
  await act(async () => setCalendarInAppNotificationsEnabled(OWNER, false));
  expect(cards()).toHaveLength(0);
  await snapshot([first, schedule('New while off')]); expect(cards()).toHaveLength(0);
  await act(async () => { setCalendarInAppNotificationsEnabled(OWNER, true); await flush(); });
  expect(titles()).toEqual(['New while off']);
});

test('account switching clears cards, ignores stale subscriptions and isolates owner records', async () => {
  records.set(OWNER, [schedule('Private A')]); await mount(); expect(titles()).toEqual(['Private A']);
  const old = subscriptions[0]; await changeUser(user('owner-b'));
  expect(old.unsubscribe).toHaveBeenCalledTimes(1); expect(cards()).toHaveLength(0);
  await act(async () => { old.next([schedule('Stale A')]); await flush(); }); expect(cards()).toHaveLength(0);
  await snapshot([schedule('Wrong owner'), schedule('Private B', { owner: 'owner-b' })], 'owner-b');
  expect(titles()).toEqual(['Private B']);
  expect(placement(cards()[0])).toBe('login');
  const current = subscriptions.at(-1); await changeUser(null);
  expect(cards()).toHaveLength(0); expect(current.unsubscribe).toHaveBeenCalledTimes(1);
  await act(async () => { current.next([schedule('Late B', { owner: 'owner-b' })]); await flush(); });
  expect(cards()).toHaveLength(0);
});

test('one account disabling reminders does not disable another account', async () => {
  setCalendarInAppNotificationsEnabled(OWNER, false);
  records.set(OWNER, [schedule('A disabled')]); records.set('owner-b', [schedule('B enabled', { owner: 'owner-b' })]);
  await mount(); expect(cards()).toHaveLength(0);
  await changeUser(user('owner-b')); expect(titles()).toEqual(['B enabled']);
});

test.each([null, { uid: 'anonymous-user', isAnonymous: true }])('does not subscribe when the session is unauthenticated or anonymous: %j', async session => {
  auth.currentUser = session; await mount();
  expect(subscribeCalendar).not.toHaveBeenCalled(); expect(cards()).toHaveLength(0);
});

test('a delayed reminder cannot cross an account switch', async () => {
  const queued = [];
  navigator.locks.request.mockImplementation((_, callback) => new Promise(resolve => queued.push(async () => resolve(await callback()))));
  records.set(OWNER, [schedule('Delayed A')]); await mount();
  expect(queued).toHaveLength(1);
  await changeUser(user('owner-b'));
  await act(async () => { for (const finish of queued) await finish(); await flush(); });
  expect(cards()).toHaveLength(0);
});

test('a failed subscription clears pending records and cleanup releases subscriptions and timers', async () => {
  records.set(OWNER, [schedule('Future', { dueOffset: 1, createdAt: NOW - 60 * MINUTE })]); await mount();
  await act(async () => subscriptions[0].error(new Error('Synthetic backend failure')));
  await advance(60000); expect(cards()).toHaveLength(0);
  await act(async () => root.unmount());
  expect(stopAuth).toHaveBeenCalledTimes(1); expect(subscriptions[0].unsubscribe).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
  root = createRoot(container);
});
