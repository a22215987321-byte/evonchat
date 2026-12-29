import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import ChatMoreMenu from '../components/ChatMoreMenu';

// Deliberately use the real menu, ScheduleNavItem and NavItem. A ChatRoom-only
// test with a mocked menu cannot catch an entry omitted from the actual UI.
let dom, root, host;
beforeEach(() => {
  dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.getElementById('root');
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

function scheduleButtons() {
  return [...host.querySelectorAll('button')].filter(button => button.children[1]?.firstElementChild?.textContent === '排程');
}

test('the real mobile menu exposes one schedule entry and opens the calendar setter', async () => {
  const setCalendarOpen = jest.fn();
  const setShowWorkerMode = jest.fn();
  const open = jest.fn(setter => setter(true));
  await act(async () => root.render(<ChatMoreMenu state={{ calendarOpen: false }} setters={{ setCalendarOpen, setShowWorkerMode }} onOpen={open} />));
  expect(scheduleButtons()).toHaveLength(1);
  const button = scheduleButtons()[0];
  expect(button).toBe(host.querySelector('button'));
  expect(button.textContent).toContain('行事曆・休假');
  expect(button.style.minHeight).toContain('44px');
  expect(button.classList.contains('act')).toBe(false);
  await act(async () => button.click());
  expect(open).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledWith(setCalendarOpen);
  expect(setCalendarOpen).toHaveBeenCalledWith(true);
  expect(setShowWorkerMode).not.toHaveBeenCalled();
});

test('the real mobile schedule entry reflects calendar overlay state without invoking navigation on render', async () => {
  const open = jest.fn();
  const setters = { setCalendarOpen: jest.fn() };
  await act(async () => root.render(<ChatMoreMenu state={{ calendarOpen: true }} setters={setters} onOpen={open} />));
  expect(scheduleButtons()).toHaveLength(1);
  expect(scheduleButtons()[0].classList.contains('act')).toBe(true);
  await act(async () => root.render(<ChatMoreMenu state={{ calendarOpen: false }} setters={setters} onOpen={open} />));
  expect(scheduleButtons()[0].classList.contains('act')).toBe(false);
  expect(open).not.toHaveBeenCalled();
  expect(setters.setCalendarOpen).not.toHaveBeenCalled();
});

test('mobile favorites opens the dedicated library, independently of project files', async () => {
  const setters = { setShowFavorites: jest.fn(), setShowProjectFiles: jest.fn() };
  const onOpen = jest.fn(setter => setter(true));
  await act(async () => root.render(<ChatMoreMenu state={{ showFavorites: true }} setters={setters} onOpen={onOpen} />));
  const favorite = [...host.querySelectorAll('button')].find(button => button.children[1]?.firstElementChild?.textContent === '收藏');
  expect(favorite).toBeDefined();
  expect(favorite.classList.contains('act')).toBe(true);
  await act(async () => favorite.click());
  expect(setters.setShowFavorites).toHaveBeenCalledWith(true);
  expect(setters.setShowProjectFiles).not.toHaveBeenCalled();
});
