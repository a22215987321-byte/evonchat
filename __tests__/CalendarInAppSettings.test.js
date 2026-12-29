import { useEffect, useState } from 'react';
import { CALENDAR_IN_APP_SETTINGS_EVENT, calendarInAppNotificationsEnabled, setCalendarInAppNotificationsEnabled } from '../lib/calendarInAppSettings';
import ScheduleNotificationSettings from '../components/ScheduleNotificationSettings';

jest.mock('react', () => ({ ...jest.requireActual('react'), useEffect: jest.fn(), useState: jest.fn() }));
jest.mock('lucide-react', () => ({ Bell: () => null, BellOff: () => null }));

let descriptors, storage, events, win, forbidden;
beforeEach(() => {
  descriptors = new Map(['window', 'navigator', 'Notification', 'PushManager', 'fetch', 'CustomEvent'].map(key => [key, Object.getOwnPropertyDescriptor(global, key)]));
  const define = (key, value) => Object.defineProperty(global, key, { configurable: true, writable: true, value });
  storage = new Map(); events = new Map();
  forbidden = jest.fn(() => { throw new Error('No OS or network API may be used'); });
  win = {
    localStorage: { getItem: jest.fn(key => storage.get(key) ?? null), setItem: jest.fn((key, value) => storage.set(key, String(value))) },
    addEventListener: jest.fn((name, handler) => { if (!events.has(name)) events.set(name, new Set()); events.get(name).add(handler); }),
    removeEventListener: jest.fn((name, handler) => events.get(name)?.delete(handler)),
    dispatchEvent: jest.fn(event => { for (const handler of events.get(event.type) || []) handler(event); return true; }),
  };
  define('window', win); define('navigator', { serviceWorker: { getRegistration: forbidden, register: forbidden } });
  define('Notification', { requestPermission: forbidden }); define('PushManager', forbidden); define('fetch', forbidden);
  define('CustomEvent', class { constructor(type, options) { this.type = type; this.detail = options?.detail; } });
  useState.mockReset(); useEffect.mockReset();
});
afterEach(() => {
  expect(forbidden).not.toHaveBeenCalled();
  for (const [key, descriptor] of descriptors) { if (descriptor) Object.defineProperty(global, key, descriptor); else delete global[key]; }
});

function renderSettings(props) {
  const slots = []; const cleanup = []; let cursor = 0; let runEffects = true;
  useState.mockImplementation(initial => {
    const index = cursor++;
    if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
    return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
  });
  useEffect.mockImplementation(effect => { if (runEffects) cleanup.push(effect()); });
  const render = () => { cursor = 0; const result = ScheduleNotificationSettings(props); runEffects = false; return result; };
  let tree = render();
  const refresh = () => { tree = render(); return tree; };
  refresh();
  return {
    get button() { refresh(); return tree.props.children[0]; },
    get error() { refresh(); return tree.props.children[1]; },
    cleanup() { cleanup.forEach(fn => fn?.()); },
  };
}

test('valid accounts default to enabled; missing/empty UID is disabled', () => {
  expect(calendarInAppNotificationsEnabled('owner-a')).toBe(true);
  for (const uid of [null, undefined, '', '   ', 3]) expect(calendarInAppNotificationsEnabled(uid)).toBe(false);
});
test('settings remain isolated by UID and broadcast only a local settings event', () => {
  expect(setCalendarInAppNotificationsEnabled('owner-a', false)).toBe(false);
  expect(storage.get('evonchat:calendar-in-app:owner-a')).toBe('disabled');
  expect(calendarInAppNotificationsEnabled('owner-a')).toBe(false); expect(calendarInAppNotificationsEnabled('owner-b')).toBe(true);
  expect(win.dispatchEvent).toHaveBeenLastCalledWith(expect.objectContaining({ type: CALENDAR_IN_APP_SETTINGS_EVENT, detail: { uid: 'owner-a', enabled: false } }));
  expect(setCalendarInAppNotificationsEnabled('owner-a', true)).toBe(true); expect(calendarInAppNotificationsEnabled('owner-a')).toBe(true);
});
test('invalid setters do not alter storage or dispatch events', () => {
  expect(setCalendarInAppNotificationsEnabled(null, false)).toBe(false);
  expect(() => setCalendarInAppNotificationsEnabled('owner-a', 'false')).toThrow(TypeError);
  expect(win.localStorage.setItem).not.toHaveBeenCalled(); expect(win.dispatchEvent).not.toHaveBeenCalled();
});
test('missing browser and unavailable storage degrade safely without network access', () => {
  delete global.window;
  expect(calendarInAppNotificationsEnabled('owner-a')).toBe(true); expect(setCalendarInAppNotificationsEnabled('owner-a', false)).toBe(false);
  global.window = win; win.localStorage.getItem.mockImplementation(() => { throw new Error('blocked'); });
  expect(calendarInAppNotificationsEnabled('owner-a')).toBe(true);
  win.localStorage.setItem.mockImplementation(() => { throw new Error('full'); });
  expect(() => setCalendarInAppNotificationsEnabled('owner-a', false)).toThrow('full'); expect(win.dispatchEvent).not.toHaveBeenCalled();
});
test('saved preference can be read again after a new settings mount', () => {
  setCalendarInAppNotificationsEnabled('owner-a', false);
  const view = renderSettings({ uid: 'owner-a' }); expect(view.button.props['aria-pressed']).toBe(false);
  expect(view.button.props['aria-label']).toBe('啟用站內提醒'); view.cleanup();
  const reopened = renderSettings({ uid: 'owner-a' }); expect(reopened.button.props['aria-pressed']).toBe(false); reopened.cleanup();
});
test('normal toggle updates aria, title and same-tab state without permission or push calls', () => {
  const view = renderSettings({ uid: 'owner-a' }); expect(view.button.props['aria-pressed']).toBe(true);
  expect(view.button.props.title).toBe('關閉站內提醒'); view.button.props.onClick();
  expect(view.button.props['aria-pressed']).toBe(false); expect(view.button.props.title).toBe('啟用站內提醒');
  setCalendarInAppNotificationsEnabled('owner-a', true); expect(view.button.props['aria-pressed']).toBe(true);
  view.cleanup(); expect(events.get(CALENDAR_IN_APP_SETTINGS_EVENT).size).toBe(0); expect(events.get('storage').size).toBe(0);
});
test('storage events synchronize another tab and storage clear restores default', () => {
  const view = renderSettings({ uid: 'owner-a' }); storage.set('evonchat:calendar-in-app:owner-a', 'disabled');
  win.dispatchEvent({ type: 'storage', key: 'evonchat:calendar-in-app:owner-b' }); expect(view.button.props['aria-pressed']).toBe(true);
  win.dispatchEvent({ type: 'storage', key: 'evonchat:calendar-in-app:owner-a' }); expect(view.button.props['aria-pressed']).toBe(false);
  storage.clear(); win.dispatchEvent({ type: 'storage', key: null }); expect(view.button.props['aria-pressed']).toBe(true); view.cleanup();
});
test('preview can toggle but never reads or modifies the actual UID preference', () => {
  storage.set('evonchat:calendar-in-app:owner-a', 'disabled');
  const view = renderSettings({ uid: 'owner-a', preview: true }); expect(view.button.props['aria-pressed']).toBe(true);
  view.button.props.onClick(); expect(view.button.props['aria-pressed']).toBe(false);
  view.button.props.onClick(); expect(view.button.props['aria-pressed']).toBe(true);
  expect(storage.get('evonchat:calendar-in-app:owner-a')).toBe('disabled');
  expect(win.localStorage.getItem).not.toHaveBeenCalled(); expect(win.localStorage.setItem).not.toHaveBeenCalled(); expect(win.dispatchEvent).not.toHaveBeenCalled(); view.cleanup();
});
test.each([false, true])('no UID keeps the settings button disabled, including preview=%s', preview => {
  const view = renderSettings({ uid: null, preview }); expect(view.button.props.disabled).toBe(true); expect(view.button.props['aria-pressed']).toBe(false);
  view.button.props.onClick(); expect(win.localStorage.setItem).not.toHaveBeenCalled(); view.cleanup();
});
test('failed save reports a local error without pretending the setting was changed', () => {
  const view = renderSettings({ uid: 'owner-a' }); win.localStorage.setItem.mockImplementation(() => { throw new Error('quota'); });
  view.button.props.onClick(); expect(view.button.props['aria-pressed']).toBe(true);
  expect(view.error.props.role).toBe('status'); expect(view.error.props.children).toBe('無法儲存提醒設定，請重試'); view.cleanup();
});
