import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import FloatingArenaGame from '../components/board-game/FloatingArenaGame';
import GameHub from '../components/board-game/GameHub';

jest.mock('next/dynamic', () => loader => {
  if (loader.toString().includes('FloatingArenaGame')) return require('../components/board-game/FloatingArenaGame').default;
  return function OtherGame({ onClose }) { return <button onClick={onClose}>其他遊戲返回</button>; };
});

let dom, root, container;
beforeEach(() => {
  dom = new JSDOM('<main></main>', { url: 'https://www.evonchat.com/' });
  global.window = dom.window; global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.querySelector('main'); root = createRoot(container);
});
afterEach(async () => { await act(async () => root.unmount()); dom.window.close(); });
const render = props => act(async () => root.render(<FloatingArenaGame {...props} />));

test('an inactive arena does not create an iframe or begin its model download', async () => {
  await render({ active: false });
  expect(container.querySelector('iframe')).toBeNull();
  await render({ active: true });
  const frame = container.querySelector('iframe');
  expect(frame.getAttribute('src')).toBe('/games/floating-arena-v1/index.html');
  expect(frame.title).toBe('浮空棋盤');
});

test('load synchronizes the current active state to the exact same origin', async () => {
  await render({ active: true });
  const frame = container.querySelector('iframe');
  const post = jest.spyOn(frame.contentWindow, 'postMessage').mockImplementation(() => {});
  await act(async () => Simulate.load(frame));
  expect(post).toHaveBeenLastCalledWith({ type: 'evonchat:game-active', active: true }, 'https://www.evonchat.com');
  await render({ active: false });
  await act(async () => Simulate.load(frame));
  expect(post).toHaveBeenLastCalledWith({ type: 'evonchat:game-active', active: false }, 'https://www.evonchat.com');
  expect(post.mock.calls.every(([, origin]) => origin !== '*')).toBe(true);
});

test('inactive and resumed views preserve the same iframe instead of reloading the game', async () => {
  await render({ active: true });
  const frame = container.querySelector('iframe');
  const post = jest.spyOn(frame.contentWindow, 'postMessage').mockImplementation(() => {});
  await render({ active: false });
  expect(container.querySelector('iframe')).toBe(frame);
  expect(post).toHaveBeenLastCalledWith({ type: 'evonchat:game-active', active: false }, 'https://www.evonchat.com');
  await render({ active: true });
  expect(container.querySelector('iframe')).toBe(frame);
  expect(post).toHaveBeenLastCalledWith({ type: 'evonchat:game-active', active: true }, 'https://www.evonchat.com');
});

test('the game centre opens the arena only when selected and return removes its context', async () => {
  const close = jest.fn();
  const props = { active: true, onClose: close, user: { uid: 'test-member' } };
  await act(async () => root.render(<GameHub {...props} />));
  expect(container.querySelector('iframe')).toBeNull();
  const entry = container.querySelector('[aria-label="開始遊玩浮空棋盤"]');
  expect(entry).not.toBeNull();
  expect(entry.querySelector('img').getAttribute('src')).toBe('/games/floating-arena-v1/cover.jpg');
  expect(entry.textContent).not.toMatch(/自動存檔|傷害|勝負/);
  expect(entry.textContent).toBe('浮空棋盤');
  await act(async () => entry.click());
  const frame = container.querySelector('iframe');
  expect(frame).not.toBeNull();
  expect(container.querySelector('[data-disable-drawer-swipe="true"]')).not.toBeNull();
  await act(async () => container.querySelector('button').click());
  expect(container.querySelector('iframe')).toBeNull();
  expect(frame.isConnected).toBe(false);
  expect(document.activeElement).toBe(container.querySelector('[aria-label="開始遊玩浮空棋盤"]'));
  expect(close).not.toHaveBeenCalled();
});

test('opening the arena in an inactive workspace delays model loading until activation', async () => {
  await act(async () => root.render(<GameHub active={false} />));
  await act(async () => container.querySelector('[aria-label="開始遊玩浮空棋盤"]').click());
  expect(container.querySelector('iframe')).toBeNull();
  await act(async () => root.render(<GameHub active={true} />));
  expect(container.querySelector('iframe')).not.toBeNull();
});
