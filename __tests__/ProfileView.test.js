import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import ProfileView from '../components/ProfileView';
import { onSnapshot, updateDoc, getDocs } from 'firebase/firestore';
import profileStyles from '../components/ProfileView.module.css';
import { acceptFriendship } from '../lib/friendship';

jest.mock('next/router', () => ({ useRouter: () => ({ isReady: true, query: {} }) }));
jest.mock('next/link', () => function Link({ href, children, ...props }) { return <a href={href} {...props}>{children}</a>; });
jest.mock('../lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('../lib/friendship', () => ({ acceptFriendship: jest.fn(async () => {}) }));
jest.mock('firebase/auth', () => ({ onAuthStateChanged: (_, cb) => { cb({ uid: 'viewer' }); return () => {}; } }));
jest.mock('firebase/firestore', () => ({
  doc: (_, ...parts) => ({ parts }), collection: (_, ...parts) => ({ parts }), query: ref => ref,
  where: () => ({}), orderBy: () => ({}), onSnapshot: jest.fn(),
  getDocs: jest.fn(async () => ({ docs: [] })), updateDoc: jest.fn(async () => {}),
  addDoc: jest.fn(), serverTimestamp: () => ({}),
  arrayUnion: value => ({ add: value }), arrayRemove: value => ({ remove: value }),
}));
jest.mock('../components/Feed', () => ({ MediaBookmarkMenu: () => null }));
jest.mock('../components/ThemeToggle', () => () => null);
jest.mock('../components/MyStickersPanel', () => () => null);
jest.mock('../components/VideoPlayer', () => () => null);
jest.mock('../components/ImageCropModal', () => () => null);
jest.mock('../components/MobileTabBarLayout', () => () => null);
jest.mock('../components/ProfileAvatar', () => () => <div data-avatar />);
jest.mock('../lib/notificationSound', () => ({ getNotificationVolume: () => 70 }));

let dom, root, container;
const profile = { uid: 'friend', nickname: '晴天', status: 'offline', statusText: '愛琪琪',
  friends: ['viewer'], createdAt: new Date(2025, 0, 1), subscribers: [] };
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  global.window = dom.window; global.document = dom.window.document;
  global.localStorage = dom.window.localStorage; global.IS_REACT_ACT_ENVIRONMENT = true;
  window.innerWidth = 390;
  getDocs.mockResolvedValue({ docs: [] });
  onSnapshot.mockImplementation((ref, cb) => {
    cb({ id: ref.parts[1], exists: () => true, data: () => ref.parts[1] === 'friend' ? profile : { nickname: '我', friends: ['friend'] } });
    return () => {};
  });
  container = document.getElementById('root'); root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close(); jest.clearAllMocks();
  delete global.window; delete global.document; delete global.localStorage; delete global.IS_REACT_ACT_ENVIRONMENT;
});

test.each([true, false])('profile has plain status and no cover return button (embedded: %s)', async embedded => {
  await act(async () => root.render(<ProfileView uid="friend" embedded={embedded} />));
  const status = container.querySelector('[data-profile-status]');
  expect(status.textContent).toBe('愛琪琪');
  expect(status.previousElementSibling.querySelector('h1').textContent).toBe('晴天');
  expect(status.querySelector('span')).toBeNull();
  expect(container.querySelector('[data-profile-back]')).toBeNull();
  expect(container.querySelector('[aria-label="返回動態消息"], [aria-label="返回聊天室"]')).toBeNull();
  expect(container.querySelector('.pp-avatar-row').style.marginTop).toBe('');
  expect(container.querySelector('.pp-avatar-row').style.alignItems).toBe('flex-start');
});

test('compact profile keeps subscription/message/more actions and four stats', async () => {
  await act(async () => root.render(<ProfileView uid="friend" embedded />));
  const actions = container.querySelector('[data-profile-actions]');
  expect(actions.querySelector('a').getAttribute('href')).toBe('/?chat=friend');
  const subscribe = [...actions.querySelectorAll('button')].find(b => b.textContent.includes('訂閱'));
  await act(async () => subscribe.click());
  expect(updateDoc).toHaveBeenCalledWith({ parts: ['users', 'friend'] }, { subscribers: { add: 'viewer' } });
  expect(container.querySelector('[data-profile-stats]').children).toHaveLength(4);
  expect(container.querySelector('[data-profile-stats]').textContent).toContain('2025/01');
  await act(async () => actions.querySelector('[aria-label="更多選項"]').click());
  expect(actions.textContent).toContain('檢舉');
  expect(actions.textContent).toContain('封鎖');
});

test('accepting a profile invitation uses the atomic friendship operation', async () => {
  onSnapshot.mockImplementation((ref, cb) => {
    cb({ id: ref.parts[1], exists: () => true, data: () => ref.parts[1] === 'friend'
      ? { ...profile, friends: [], pendingOut: ['viewer'] }
      : { nickname: '我', friends: [], pendingIn: ['friend'] } });
    return () => {};
  });
  await act(async () => root.render(<ProfileView uid="friend" embedded />));
  const accept = [...container.querySelectorAll('button')].find(button => button.textContent.includes('接受好友邀請'));
  expect(accept).toBeDefined();
  await act(async () => accept.click());
  expect(acceptFriendship).toHaveBeenCalledWith('viewer', 'friend');
  expect(updateDoc).not.toHaveBeenCalled();
});

test.each([true, false])('profile post separators use a local theme-aware class without inline border overrides (embedded: %s)', async embedded => {
  getDocs.mockResolvedValue({ docs: [
    { id: 'synthetic-first', data: () => ({ text: 'Synthetic first post', visibility: 'public', pinned: true }) },
    { id: 'synthetic-second', data: () => ({ text: 'Synthetic second post', visibility: 'public' }) },
  ] });
  await act(async () => root.render(<ProfileView uid="friend" embedded={embedded} />));
  const posts = container.querySelectorAll('[id^="post-synthetic-"]');
  expect(posts).toHaveLength(2);
  posts.forEach(post => {
    expect(post.classList.contains(profileStyles.profilePost)).toBe(true);
    expect(post.style.borderBottom).toBe('');
    expect(post.style.borderBottomColor).toBe('');
  });
  expect(container.querySelector('#post-synthetic-first').style.background).toBe('var(--panel-alt)');
  expect(container.querySelector('#post-synthetic-second').style.background).toBe('transparent');
});
