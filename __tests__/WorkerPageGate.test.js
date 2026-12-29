import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { exitWorkerPage } from '../components/worker/WorkerPageChrome';
import WorkerPage from '../pages/worker';

// Exercise the real page and its auth/feature gate, not Firestore or the
// workspace implementation. The dynamic loader deliberately never executes.
const mockWorkspaceRender = jest.fn();
let mockWorkspaceLifecycle = [];
jest.mock('firebase/auth', () => ({ onAuthStateChanged: jest.fn() }));
jest.mock('../lib/firebase', () => ({ auth: { name: 'synthetic-auth' }, db: { name: 'synthetic-db' } }));
jest.mock('../components/worker/WorkerPageChrome', () => ({ WorkerDocumentHead: () => null, exitWorkerPage: jest.fn() }));
jest.mock('next/dynamic', () => {
  const React = require('react');
  return jest.fn(() => function MockWorkerWorkspace(props) {
    mockWorkspaceRender(props);
    React.useEffect(() => {
      const uid = props.identity.uid;
      mockWorkspaceLifecycle.push(`mount:${uid}`);
      return () => { mockWorkspaceLifecycle.push(`unmount:${uid}`); };
    }, []);
    return React.createElement('div', { 'data-worker-workspace': props.identity.uid }, props.identity.name);
  });
});

const flagName = 'NEXT_PUBLIC_WORKER_CLOUD_ENABLED';
const member = (uid = 'synthetic-owner-a', overrides = {}) => ({
  uid, isAnonymous: false, displayName: 'Synthetic owner', email: 'owner@example.invalid', ...overrides,
});
let dom, root, host, authListener, unsubscribe, originalFlag, originalFetch, mockFetch;

beforeEach(() => {
  originalFlag = process.env[flagName];
  process.env[flagName] = 'true';
  originalFetch = global.fetch;
  mockFetch = jest.fn(() => { throw new Error('Network is forbidden in the Worker page gate test'); });
  global.fetch = mockFetch;
  jest.clearAllMocks();
  mockWorkspaceLifecycle = [];
  authListener = null;
  unsubscribe = jest.fn();
  onAuthStateChanged.mockImplementation((_auth, listener) => { authListener = listener; return unsubscribe; });
  dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/worker', pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.getElementById('root');
  root = createRoot(host);
});

afterEach(async () => {
  try {
    if (root) await act(async () => root.unmount());
    expect(mockFetch).not.toHaveBeenCalled();
  } finally {
    dom.window.close();
    delete global.window;
    delete global.document;
    delete global.IS_REACT_ACT_ENVIRONMENT;
    if (originalFetch === undefined) delete global.fetch;
    else global.fetch = originalFetch;
    if (originalFlag === undefined) delete process.env[flagName];
    else process.env[flagName] = originalFlag;
  }
});

async function render(flag = 'true') {
  if (flag === undefined) delete process.env[flagName];
  else process.env[flagName] = flag;
  await act(async () => root.render(<WorkerPage />));
  expect(onAuthStateChanged).toHaveBeenCalledWith(auth, expect.any(Function));
}
async function authenticate(user) { await act(async () => authListener(user)); }
function expectNoWorkspace() {
  expect(host.querySelector('[data-worker-workspace]')).toBeNull();
  expect(mockWorkspaceRender).not.toHaveBeenCalled();
  expect(mockWorkspaceLifecycle).toEqual([]);
}

test.each(['true', 'false'])('flag %s waits for the auth listener without initializing the workspace', async flag => {
  await render(flag);
  expect(host.textContent).toContain('正在確認登入');
  expectNoWorkspace();
});

test.each([
  ['true', 'signed out', null],
  ['false', 'signed out', null],
  ['true', 'anonymous', member('synthetic-guest', { isAnonymous: true })],
  ['false', 'anonymous', member('synthetic-guest', { isAnonymous: true })],
])('flag %s and %s cannot load a private cloud workspace', async (flag, _description, user) => {
  await render(flag);
  await authenticate(user);
  expect(host.textContent).toContain('請先使用 EVONCHAT 帳號登入');
  expectNoWorkspace();
});

test('enabled non-anonymous membership passes the authenticated identity and database to the workspace', async () => {
  await render();
  await authenticate(member());
  expect(host.querySelector('[data-worker-workspace]').getAttribute('data-worker-workspace')).toBe('synthetic-owner-a');
  expect(mockWorkspaceRender).toHaveBeenLastCalledWith({ db, identity: { uid: 'synthetic-owner-a', name: 'Synthetic owner', email: 'owner@example.invalid' } });
  expect(mockWorkspaceLifecycle).toEqual(['mount:synthetic-owner-a']);
  expect(host.textContent).not.toContain('正在確認登入');
});

test('missing optional display name and email use the existing safe identity fallbacks', async () => {
  await render();
  await authenticate(member('synthetic-owner-a', { displayName: null, email: null }));
  expect(mockWorkspaceRender).toHaveBeenLastCalledWith({ db, identity: { uid: 'synthetic-owner-a', name: '我的工作區', email: '' } });
});

test.each(['false', 'TRUE', '1', ''])('a signed-in member stays blocked when the flag is %j', async flag => {
  await render(flag);
  await authenticate(member());
  expect(host.textContent).toContain('雲端功能須先合併並驗證 Firebase');
  expect(host.textContent).toContain('現在不會寫入或覆蓋你的資料');
  expectNoWorkspace();
});

test('an absent flag defaults to blocked instead of enabling private storage', async () => {
  delete process.env[flagName];
  await act(async () => root.render(<WorkerPage />));
  await authenticate(member());
  expect(host.textContent).toContain('雲端功能須先合併並驗證 Firebase');
  expectNoWorkspace();
});

test('the UID key remounts on account changes but does not remount for the same account', async () => {
  await render();
  await authenticate(member());
  await authenticate(member('synthetic-owner-a', { displayName: 'Updated name' }));
  expect(host.textContent).toBe('Updated name');
  expect(mockWorkspaceLifecycle).toEqual(['mount:synthetic-owner-a']);
  await authenticate(member('synthetic-owner-b', { displayName: 'Second owner', email: 'second@example.invalid' }));
  expect(mockWorkspaceLifecycle).toEqual(['mount:synthetic-owner-a', 'unmount:synthetic-owner-a', 'mount:synthetic-owner-b']);
  expect(host.querySelectorAll('[data-worker-workspace]')).toHaveLength(1);
  expect(host.querySelector('[data-worker-workspace]').getAttribute('data-worker-workspace')).toBe('synthetic-owner-b');
  expect(host.textContent).toBe('Second owner');
  expect(mockWorkspaceRender).toHaveBeenLastCalledWith({ db, identity: { uid: 'synthetic-owner-b', name: 'Second owner', email: 'second@example.invalid' } });
  expect(onAuthStateChanged).toHaveBeenCalledTimes(1);
});

test.each([
  ['signing out', null],
  ['switching to anonymous', member('synthetic-guest', { isAnonymous: true })],
])('%s unmounts the private workspace and restores the login gate', async (_description, nextUser) => {
  await render();
  await authenticate(member());
  await authenticate(nextUser);
  expect(mockWorkspaceLifecycle).toEqual(['mount:synthetic-owner-a', 'unmount:synthetic-owner-a']);
  expect(host.querySelector('[data-worker-workspace]')).toBeNull();
  expect(host.textContent).toContain('請先使用 EVONCHAT 帳號登入');
});

test('leaving the page unsubscribes from auth and unmounts its workspace', async () => {
  await render();
  await authenticate(member());
  await act(async () => root.unmount());
  root = null;
  expect(unsubscribe).toHaveBeenCalledTimes(1);
  expect(mockWorkspaceLifecycle).toEqual(['mount:synthetic-owner-a', 'unmount:synthetic-owner-a']);
});

test('the blocked-page return action uses the existing EVONCHAT exit handler', async () => {
  await render('false');
  await authenticate(member());
  await act(async () => host.querySelector('button').click());
  expect(exitWorkerPage).toHaveBeenCalledTimes(1);
  expectNoWorkspace();
});
