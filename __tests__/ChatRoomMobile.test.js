import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import ChatRoom from "../components/ChatRoom";
import Feed from "../components/Feed";
import { auth } from "../lib/firebase";
import { onSnapshot, getDoc, updateDoc, addDoc, setDoc } from "firebase/firestore";
import { uploadToR2 } from "../lib/uploadToR2";
import { useRouter } from "next/router";
import { captureLessonMedia } from "../lib/englishMedia";
import { acceptFriendship } from "../lib/friendship";
import { subscribeToast } from "../lib/toast";

jest.mock("../lib/englishMedia", () => ({ ...jest.requireActual("../lib/englishMedia"), captureLessonMedia: jest.fn() }));
jest.mock("../lib/friendship", () => ({ ...jest.requireActual("../lib/friendship"), acceptFriendship: jest.fn(async () => {}) }));

jest.mock("next/router", () => {
  const router = { isReady: true, query: {}, push: jest.fn(), replace: jest.fn() };
  return { useRouter: () => router };
});
jest.mock("next/link", () => {
  return function MockLink({ href, children, ...props }) { return <a href={href} {...props}>{children}</a>; };
});
jest.mock("next/dynamic", () => (loader) => {
  if (loader.toString().includes("worker/WorkerMode")) return function WorkerWorkspace(props) {
    const Component = require("../components/worker/WorkerMode").default;
    return <Component {...props} />;
  };
  if (loader.toString().includes("english/EnglishMode")) return function EnglishWorkspace(props) {
    const Component = require("../components/english/EnglishMode").default;
    return <Component {...props} />;
  };
  if (loader.toString().includes("board-game/GameHub")) return function MockTown({active,onClose}) {
    return <div data-testid="town-game" data-active={String(active)} data-workspace-gesture-lock="true"><button onClick={onClose}>返回聊天</button></div>;
  };
  if (loader.toString().includes("AiChatRoom")) return function MockAiRoom() { return <div data-testid="ai-room">AI 測試內容</div>; };
  if (loader.toString().includes("GuestChatRoom")) return function MockGuestRoom({ user, embedded, active, onClose, memberProfile }) {
    return <div data-testid="member-guest" data-uid={user.uid} data-embedded={String(embedded)} data-active={String(active)} data-nickname={memberProfile?.nickname}>
      <div data-chat-composer><textarea aria-label="訪客測試輸入" /></div><button onClick={onClose}>關閉會員訪客分頁</button>
    </div>;
  };
  if (loader.toString().includes("MobileHomeList")) {
    return function MockHomeList(props) {
      const Component = require("../components/MobileHomeList").default;
      return <Component {...props} />;
    };
  }
  return () => null;
});
jest.mock("../lib/firebase", () => ({ db: {}, auth: { currentUser: { uid: "test-owner" }, signOut: jest.fn() } }));
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (_, callback) => { callback({ uid: "test-owner" }); return () => {}; } }));
jest.mock("../lib/accountSessions", () => ({
  restoreAccountSession: jest.fn(), beginAccountLogin: jest.fn(),
  logoutCurrentAccount: () => require("../lib/firebase").auth.signOut(),
}));
jest.mock("firebase/firestore", () => {
  let signalSequence = 0;
  return {
  doc: (parent, ...parts) => parent.kind === "collection" && !parts.length
    ? { parts: [...parent.parts, `signal-${++signalSequence}`], kind: "doc", id: `signal-${signalSequence}` }
    : { parts, kind: "doc", id: parts.at(-1) },
  collection: (_, ...parts) => ({ parts, kind: "collection" }),
  query: (ref, ...constraints) => ({ ...ref, constraints }), where: (field, operator, value) => ({ field, operator, value }), orderBy: () => ({}), limit: () => ({}), limitToLast: () => ({}),
  onSnapshot: jest.fn(), getDoc: jest.fn(), getDocs: async () => ({ docs: [] }),
  updateDoc: jest.fn(async () => {}), setDoc: jest.fn(async () => {}), addDoc: jest.fn(async () => ({ id: "sent" })), increment: () => ({}),
  deleteDoc: jest.fn(async () => {}),
  serverTimestamp: () => ({}), arrayUnion: () => ({}), arrayRemove: () => ({}),
}; });
jest.mock("../lib/uploadToR2", () => ({ uploadToR2: jest.fn(async () => "https://example.test/photo.png") }));
jest.mock("../components/doc-convert", () => ({ DocConvertRoomLazy: () => null }));
jest.mock("../components/UpgradeMembership", () => ({ __esModule: true, default: () => null, UpgradeHighlights: () => null }));
jest.mock("../components/CalendarMemo", () => function MockCalendar({ uid, onClose }) {
  const { useRef, useState } = require('react');
  const CalendarDayPopover = require('../components/CalendarDayPopover').default;
  const { createSchedule, newScheduleDraft } = require('../lib/calendarSchedule');
  const calendar = useRef(null);
  const [anchor, setAnchor] = useState(null);
  return <div ref={calendar} data-calendar-uid={uid}>日曆測試內容
    <header data-calendar-mobile-header data-calendar-sheet-handle><button type="button">排程</button><button type="button">選擇月份</button>{onClose && <button type="button" aria-label="關閉排程" onClick={onClose}>× 關閉</button>}</header>
    <button type="button" onClick={event => setAnchor(event.currentTarget)}>測試當日排程</button>
    {anchor && <CalendarDayPopover id="host-test-date" date="2026-10-16" anchor={anchor} calendar={calendar.current}
      items={[{ id: 'synthetic-task', ...createSchedule({ ...newScheduleDraft('2026-10-16'), title: '合成日期任務', timeZone: 'UTC' }, { uid }) }]}
      onDismiss={() => setAnchor(null)} />}
  </div>;
});
jest.mock("../components/AvatarCreator", () => function MockAvatarCreator({ onClose }) {
  return <div data-testid="avatar-creator"><button>男生</button><button>女生</button><button onClick={onClose}>儲存頭像</button></div>;
});
jest.mock("../components/PageNotes", () => () => null);
jest.mock("../components/ChatMoreMenu", () => function MockMore({onOpen,setters}) {
  return <><button onClick={() => onOpen(setters.setShowGuestMode)}>開啟訪客模式</button><button onClick={() => onOpen(setters.setCalendarOpen)}>開啟排程</button><button onClick={() => onOpen(setters.setShowTownGame)}>開啟小鎮遊戲</button><button onClick={() => onOpen(setters.setShowEnglishMode)}>開啟英語模式</button><button onClick={() => onOpen(setters.setShowWorkerMode)}>開啟工作者模式</button><button onClick={() => onOpen(setters.setShowCinema)}>開啟電影院</button><button onClick={() => onOpen(setters.setShowAudio)}>開啟音頻音樂</button></>;
});
jest.mock("../components/VocabRoom", () => () => null);
jest.mock("../components/SpanishRoom", () => () => null);
jest.mock("../components/SpanishCourseRoom", () => () => null);
jest.mock("../components/CustomVocabRoom", () => () => null);
jest.mock("../components/DictionaryRoom", () => () => null);
jest.mock("../components/GithubTrendingRoom", () => () => null);
jest.mock("../components/ProfileView", () => function MockProfile() {
  return <section data-testid="embedded-profile" />;
});
jest.mock("../components/VideoHub", () => () => null);
jest.mock("../components/ChannelProfileView", () => () => null);
jest.mock("../components/SpanishPronunciation", () => () => null);
jest.mock("../components/SpanishGrammar", () => () => null);
jest.mock("../components/SpanishVerbConjugator", () => () => null);
jest.mock("../components/SpanishMcqPractice", () => () => null);
jest.mock("../components/EnglishPronunciation", () => () => null);
jest.mock("../components/EnglishMcqPractice", () => () => null);
jest.mock("../components/IeltsBand4", () => () => null);
jest.mock("../components/ImageEditorRoom", () => () => null);
jest.mock("../components/AiCompanionCreator", () => () => null);
jest.mock("../components/EmojiStickerPicker", () => function MockEmojiPicker({ onInsertEmoji, onSendItem, isMobile }) {
  return <div data-testid="emoji-picker" data-mobile={String(isMobile)}><button onClick={() => onInsertEmoji("😊")}>測試表情</button><button onClick={() => onSendItem({ id: "test-sticker", type: "sticker", src: "/test.png" })}>測試貼圖</button></div>;
});
jest.mock("../components/FloatingAiChat", () => () => null);
jest.mock("../components/FloatingAudioPlayer", () => require("react").forwardRef(() => null));
jest.mock("../components/AudioRoom", () => function MockAudioRoom({ uid, onPlayAudioQueue }) {
  return <section data-testid="audio-room" data-uid={uid} data-has-queue-player={String(typeof onPlayAudioQueue === "function")}>音頻音樂測試內容</section>;
});
jest.mock("../components/VideoPlayer", () => () => null);
jest.mock("../components/SharePostModal", () => () => null);
jest.mock("../components/media-editor/MediaAttachPreview", () => () => null);

const profile = { nickname: "測試用戶", avatar: "😊", friends: ["test-friend"], status: "online" };
const friend = { nickname: "懶人很長的好友名稱測試", avatar: "😊", status: "away", statusText: "今天想聽音樂" };
const group = { id: "group-one", name: "213", avatar: "👥", members: ["test-owner"], createdBy: "test-owner" };
const post = { id: "post-one", userId: "test-owner", userNickname: "測試用戶", text: "測試動態內容", visibility: "public", likes: [], createdAt: new Date("2026-09-26") };
const snapshotDoc = (id, data) => ({ id, exists: () => !!data, data: () => data });
let dom, root, container;
let restoreCinemaPeers;

beforeEach(() => {
  dom = new JSDOM("<!doctype html><html><body><div id='test-root'></div></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.localStorage = dom.window.localStorage;
  global.HTMLElement = dom.window.HTMLElement;
  global.requestAnimationFrame = () => 1;
  global.cancelAnimationFrame = () => {};
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.innerWidth = 390;
  window.matchMedia = () => ({ matches: false });
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.HTMLElement.prototype.scrollTo = () => {};
  onSnapshot.mockImplementation((ref, callback) => {
    if (ref.kind === "doc") callback(snapshotDoc(ref.parts.at(-1), ref.parts[0] === "users" ? (ref.parts[1] === "test-friend" ? friend : profile) : undefined));
    else {
      const path = ref.parts.join("/");
      const rows = path === "groups" ? [group] : path === "posts" ? [post] : path === "hall_messages" ? [
        { id: "hall-one", senderId: "test-owner", text: "", imageUrl: "/test-wide-image.png", createdAt: new Date() },
        { id: "hall-two", senderId: "test-friend", sender: friend.nickname, text: "測試大廳訊息", createdAt: new Date() },
      ] : [];
      callback({ docs: rows.map(row => snapshotDoc(row.id, row)), docChanges: () => [], empty: !rows.length, size: rows.length });
    }
    return () => {};
  });
  getDoc.mockImplementation(async ref => snapshotDoc(ref.parts.at(-1), ref.parts[1] === "test-friend" ? friend : profile));
  container = document.getElementById("test-root");
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.localStorage;
  delete global.HTMLElement;
  delete global.requestAnimationFrame;
  delete global.cancelAnimationFrame;
  delete global.IS_REACT_ACT_ENVIRONMENT;
  jest.clearAllMocks();
  restoreCinemaPeers?.(); restoreCinemaPeers = null;
  useRouter().query = {};
});

async function renderChat() { await act(async () => root.render(<ChatRoom user={{ uid: "test-owner", email: "test@example.test" }} />)); }

const workerDialog = () => document.querySelector('[role="dialog"][aria-label="工作者模式"]');
async function openWorkerFromSidebar(isMobile) {
  if (isMobile) await openFeatureDrawer();
  const button = [...container.querySelectorAll('.cr-sidebar button')].find(element => element.textContent.includes('工作者模式'));
  await click(button);
  expect(workerDialog()).not.toBeNull();
  expect(container.contains(workerDialog())).toBe(false);
  if (isMobile) expect(container.querySelector('.cr-sidebar').style.transform).toBe('translateX(-100%)');
  return workerDialog().querySelector('iframe');
}
async function sendWorkerMessage(frame, origin = window.location.origin, source = frame.contentWindow) {
  await act(async () => window.dispatchEvent(new window.MessageEvent('message', {
    origin, source, data: { type: 'evon-worker:close' },
  })));
}

test.each([[1440, false], [375, true]])('worker close at %ipx releases its portal and keeps host navigation usable on repeated opens', async (width, isMobile) => {
  window.innerWidth = width;
  await renderChat();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const frame = await openWorkerFromSidebar(isMobile);
    expect(frame.getAttribute('src')).toBe('/worker');
    await sendWorkerMessage(frame, 'https://untrusted.example.test');
    expect(workerDialog()).not.toBeNull();
    await sendWorkerMessage(frame, window.location.origin, window);
    expect(workerDialog()).not.toBeNull();
    await sendWorkerMessage(frame);
    expect(workerDialog()).toBeNull();
    expect(document.querySelector('iframe[title="EVONCHAT 工作者模式"]')).toBeNull();

    if (isMobile) {
      await click([...container.querySelectorAll('.cr-tabbar button')].find(button => button.textContent === '首頁'));
      expect(container.querySelector('[aria-label="搜尋好友"]')).not.toBeNull();
      await click([...container.querySelectorAll('.cr-main button')].find(button => button.textContent.includes('# 公共大廳')));
      expect(container.querySelector('[data-conversation="hall"]')).not.toBeNull();
      await click(container.querySelector('.cr-mobile-topbar [aria-label="返回列表"]'));
      await openFeatureDrawer();
      await click([...container.querySelectorAll('.cr-sidebar button')].find(button => button.textContent === '開啟排程'));
      const calendar = document.querySelector('.cr-cal-open');
      expect(calendar.querySelector('[data-calendar-uid]').dataset.calendarUid).toBe('test-owner');
      await click([...calendar.querySelectorAll('button')].find(button => button.textContent.includes('關閉')));
      expect(document.querySelector('.cr-cal-open')).toBeNull();
    } else {
      await click(container.querySelector('[data-workspace-tabs="A"] button[title="對話"]'));
      expect(container.querySelector('[data-workspace-pane="conversations"]').style.display).toBe('flex');
      await click(container.querySelector('[data-workspace-tabs="B"] button[title="動態消息"]'));
      expect(container.querySelector('[data-workspace-pane="feed"]').style.display).toBe('flex');
      await click(container.querySelector('[data-schedule-entry="desktop"] button'));
      expect(container.querySelector('[data-workspace-pane="calendar"]').style.display).toBe('flex');
    }
  }
  expect(addDoc).not.toHaveBeenCalled();
}, 15000);

test.each([[1440, false], [375, true]])('worker at %ipx retains iframe focus across host rerenders before closing', async (width, isMobile) => {
  window.innerWidth = width;
  await renderChat();
  const priorFocus = container.querySelector('button[aria-haspopup="dialog"]');
  await act(async () => priorFocus.focus());
  const frame = await openWorkerFromSidebar(isMobile);
  await act(async () => frame.focus());
  expect(document.activeElement).toBe(frame);
  await renderChat();
  expect(workerDialog().querySelector('iframe')).toBe(frame);
  expect(document.activeElement).toBe(frame);
  await sendWorkerMessage(frame);
  expect(workerDialog()).toBeNull();
  expect(document.activeElement).not.toBe(frame);
}, 15000);

test('calendar notification opens a scrollable mobile calendar overlay', async () => {
  useRouter().query = { calendar: '1' };
  await renderChat();
  const overlay = document.querySelector('.cr-cal-open');
  expect(overlay).not.toBeNull();
  expect(overlay.querySelector('[data-calendar-scroll]').style.overflowY).toBe('auto');
  expect(overlay.textContent).toContain('日曆測試內容');
  expect(useRouter().replace).toHaveBeenCalledWith('/', undefined, { shallow: true });
});

test('calendar notification activates the desktop calendar workspace', async () => {
  window.innerWidth = 1440;
  useRouter().query = { calendar: '1' };
  await renderChat();
  expect(container.querySelector('.cr-main').textContent).toContain('日曆測試內容');
  expect(document.querySelector('.cr-cal-open')).toBeNull();
});

// This tests ChatRoom's wiring. CalendarNavigation.test.js separately renders
// the real ChatMoreMenu so its actual schedule entry cannot be hidden by a mock.
test('mobile schedule entry opens the owner calendar overlay and closes the feature drawer', async () => {
  window.innerWidth = 375;
  await renderChat();
  await openFeatureDrawer();
  expect(container.querySelector('.cr-sidebar').style.transform).toBe('translateX(0px)');
  await click([...container.querySelectorAll('.cr-sidebar button')].find(button => button.textContent === '開啟排程'));
  const overlay = document.querySelector('.cr-cal-open');
  expect(overlay).not.toBeNull();
  expect(overlay.textContent).toContain('排程');
  expect(overlay.querySelector('[data-calendar-uid]').dataset.calendarUid).toBe('test-owner');
  expect(overlay.querySelector('[data-calendar-scroll]').style.overflowY).toBe('auto');
  expect(container.querySelector('.cr-sidebar').style.transform).toBe('translateX(-100%)');
  expect(container.querySelector('[data-workspace-pane="calendar"]')).toBeNull();
  await click([...overlay.querySelectorAll('button')].find(button => button.textContent.includes('關閉')));
  expect(document.querySelector('.cr-cal-open')).toBeNull();
});

test('mobile calendar scroll gestures stay inside the body portal and never activate the host drawer', async () => {
  window.innerWidth = 375;
  useRouter().query = { calendar: '1' };
  await renderChat();
  const overlay = document.querySelector('[data-calendar-mobile-overlay]');
  const scroller = overlay.querySelector('[data-calendar-scroll]');
  const header = overlay.querySelector('[data-calendar-mobile-header]');
  const pushState = jest.spyOn(window.history, 'pushState');
  expect(overlay.parentElement).toBe(document.body);
  expect(container.contains(overlay)).toBe(false);
  expect(scroller.contains(header)).toBe(true);
  expect(document.body.style.position).toBe('fixed');
  expect(document.body.style.overflow).toBe('hidden');
  const before = container.querySelector('.cr-sidebar').style.transform;
  await act(async () => {
    scroller.scrollTop = 420;
    Simulate.scroll(scroller);
    Simulate.pointerDown(scroller, { pointerType: 'touch', pointerId: 91, clientX: 100, clientY: 300 });
    Simulate.pointerMove(scroller, { pointerType: 'touch', pointerId: 91, clientX: 310, clientY: 340 });
    Simulate.pointerUp(scroller, { pointerType: 'touch', pointerId: 91, clientX: 310, clientY: 340 });
  });
  expect(overlay.classList.contains('cr-cal-open')).toBe(true);
  expect(scroller.scrollTop).toBe(420);
  expect(container.querySelector('.cr-sidebar').style.transform).toBe(before);
  expect(pushState).not.toHaveBeenCalled();
  await click(overlay.querySelector('[aria-label="關閉排程"]'));
  expect(document.querySelector('.cr-cal-open')).toBeNull();
  expect(document.body.style.position).toBe('');
  expect(document.body.style.overflow).toBe('');
});

test('mobile date-sheet portal text and blank space right swipes never open the host drawer', async () => {
  window.innerWidth = 375;
  useRouter().query = { calendar: '1' };
  await renderChat();
  const sidebar = container.querySelector('.cr-sidebar');
  sidebar.getBoundingClientRect = () => ({ left: 0, right: 320, top: 0, bottom: 844, width: 320, height: 844 });
  await click([...document.querySelectorAll('[data-calendar-mobile-overlay] button')].find(button => button.textContent === '測試當日排程'));
  const backdrop = document.querySelector('[data-calendar-sheet-backdrop]');
  const sheet = backdrop.querySelector('[data-calendar-day-sheet]');
  const pushState = jest.spyOn(window.history, 'pushState');
  expect(backdrop.parentElement).toBe(document.body);
  expect(container.contains(backdrop)).toBe(false);
  expect(backdrop.dataset.disableDrawerSwipe).toBe('true');
  const closedTransform = sidebar.style.transform;
  for (const target of [sheet.querySelector('strong'), sheet.querySelector('[data-calendar-day-items]'), backdrop]) {
    await act(async () => {
      Simulate.pointerDown(target, { pointerType: 'touch', pointerId: 92, clientX: 100, clientY: 300 });
      Simulate.pointerMove(target, { pointerType: 'touch', pointerId: 92, clientX: 330, clientY: 305 });
      Simulate.pointerUp(target, { pointerType: 'touch', pointerId: 92, clientX: 330, clientY: 305 });
    });
    expect(sidebar.style.transform).toBe(closedTransform);
    expect(document.querySelector('[data-calendar-day-sheet]')).toBe(sheet);
    expect(document.querySelector('.cr-cal-open')).not.toBeNull();
  }
  expect(pushState).not.toHaveBeenCalled();
  await click(sheet.querySelector('[aria-label="關閉日期排程"]'));
  expect(document.querySelector('[data-calendar-day-sheet]')).toBeNull();
  expect(document.querySelector('.cr-cal-open')).not.toBeNull();
});

test.each([
  ['inside a saved folder', { layout: ['folder:daily', 'audio'], folders: { daily: { name: '日常工具', open: false, items: ['calendar', 'dict'] } } }],
  ['missing from a saved layout', { layout: ['audio'], folders: {} }],
  ['already present in the reorderable list', { layout: ['audio', 'calendar'], folders: {} }],
])('desktop pins one schedule entry when calendar is %s', async (_label, savedLayout) => {
  window.innerWidth = 1440;
  localStorage.setItem('cr-sidebar-v1', JSON.stringify(savedLayout));
  await renderChat();
  const entries = () => [...container.querySelectorAll('button.fb')].filter(button => ['排程', '行事曆'].includes(button.children[1]?.firstElementChild?.textContent));
  const pinned = container.querySelector('[data-schedule-entry="desktop"]');
  expect(pinned).not.toBeNull();
  expect(pinned.previousElementSibling.textContent).toContain('對話');
  expect(pinned.previousElementSibling.previousElementSibling.textContent).toContain('動態消息');
  expect(entries()).toHaveLength(1);
  expect(pinned.contains(entries()[0])).toBe(true);
  expect(entries()[0].children[1].firstElementChild.textContent).toBe('排程');
  expect(entries()[0].textContent).toContain('行事曆・休假');

  if (savedLayout.folders.daily) {
    // The existing product intentionally hides its folder rail. A saved
    // calendar inside that inaccessible folder must still have a fixed entry.
    expect(container.querySelector('[title="日常工具（2 個功能）"]')).toBeNull();
    expect(JSON.parse(localStorage.getItem('cr-sidebar-v1')).folders.daily.items).toEqual(['calendar', 'dict']);
  }

  await act(async () => Simulate.pointerDown(container.querySelector('[data-workspace-block="B"]'), { button: 0 }));
  await click(entries()[0]);
  const calendar = container.querySelector('[data-workspace-pane="calendar"]');
  expect(calendar).not.toBeNull();
  expect(calendar.closest('[data-workspace-block]').dataset.workspaceBlock).toBe('B');
  expect(calendar.querySelector('[data-calendar-uid]').dataset.calendarUid).toBe('test-owner');
  expect(calendar.style.display).toBe('flex');
  expect(document.querySelector('.cr-cal-open')).toBeNull();
  await click(entries()[0]);
  expect(container.querySelectorAll('[data-workspace-pane="calendar"]')).toHaveLength(1);
  expect(entries()).toHaveLength(1);
});

test("English mode opens on mobile, reuses one private message composer and creates public English cinema rooms", async () => {
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  installCoastalMessageFixtures();
  await renderChat();
  await click([...container.querySelectorAll('.cr-sidebar button')].find(el => el.textContent === '開啟英語模式'));
  const mode = () => container.querySelector('[data-english-mode]');
  expect(mode()).not.toBeNull();
  await click([...mode().querySelectorAll('button')].find(el => el.textContent.includes('加入老師')));
  await click([...mode().querySelectorAll('[aria-pressed]')].find(el => el.textContent.includes(friend.nickname)));
  await click(mode().querySelector('[aria-label="關閉視窗"]'));
  await click([...mode().querySelectorAll('button')].find(el => el.textContent === '文字對話'));
  expect(container.querySelectorAll('[data-conversation="private:test-friend"]')).toHaveLength(1);
  expect(mode().querySelector('[data-chat-surface]').getAttribute('data-chat-appearance')).toBe('lesson');
  expect(container.querySelector('.cr-tabbar')).not.toBeNull();
  expect(container.querySelector('.cr-shell').hasAttribute('data-mobile-conversation')).toBe(false);
  expect(mode().querySelectorAll('.cr-message-body').length).toBeGreaterThan(0);
  expect(mode().querySelectorAll('.cr-message-timestamp')).toHaveLength(0);
  expect(mode().querySelectorAll('.cr-message-timestamp-outside')).toHaveLength(11);
  expect(container.querySelector('.cr-mobile-topbar')?.style.marginBottom || '').toBe('');
  expect([...mode().querySelectorAll('button')].find(el => el.textContent.includes('開始視訊')).disabled).toBe(true);
  await click(mode().querySelector('[aria-label="新增附件或表情"]'));
  expect(document.querySelector('[aria-label="附件與表情"]').parentElement.style.zIndex).toBe('2200');
  await click([...document.querySelectorAll('button')].find(el => el.textContent === '表情／貼圖'));
  expect(mode().querySelector('[data-testid="emoji-picker"]').dataset.mobile).toBe('true');
  const input = mode().querySelector(`input[placeholder="傳送訊息給 ${friend.nickname}..."]`);
  await act(async () => Simulate.change(input, { target: { value: 'English lesson message' } }));
  await act(async () => Simulate.keyDown(input, { key: 'Enter', nativeEvent: { isComposing: true } }));
  expect(addDoc).not.toHaveBeenCalled();
  await act(async () => Simulate.keyDown(input, { key: 'Enter' }));
  expect(addDoc).toHaveBeenCalledWith(expect.objectContaining({ parts: ['private_chats', 'test-friend_test-owner', 'messages'] }), expect.objectContaining({ text: 'English lesson message', senderId: 'test-owner' }));
  await click(mode().querySelector('[aria-label="返回老師列表"]'));
  await click([...mode().querySelectorAll('[role="tab"]')].find(el => el.textContent === '直播課堂'));
  await click([...mode().querySelectorAll('button')].find(el => el.textContent.includes('開直播課')));
  await act(async () => Simulate.change(mode().querySelector('#english-live-title'), { target: { value: 'English live lesson' } }));
  await act(async () => Simulate.submit(mode().querySelector('form')));
  expect(addDoc).toHaveBeenCalledWith(expect.objectContaining({ parts: ['cinemaRooms'] }), expect.objectContaining({ category: 'english', title: 'English live lesson', hostId: 'test-owner' }));
  expect(mode().querySelector('[aria-label="英語直播課堂"]')).not.toBeNull();
  expect([...mode().querySelectorAll('button')].some(el => el.textContent === '攝影機開課')).toBe(true);
  await click([...mode().querySelectorAll('button')].find(el => el.textContent === '結束直播'));
  await click(mode().querySelector('[aria-label="返回 EVONCHAT"]'));
  expect(mode()).toBeNull();
}, 20000);

function cinemaSignalingHarness(rooms = []) {
  const subscriptions = [], peers = [];
  const originalSnapshot = onSnapshot.getMockImplementation();
  const priorGlobals = [global.RTCPeerConnection, global.RTCSessionDescription, global.RTCIceCandidate];
  restoreCinemaPeers = () => {
    ["RTCPeerConnection", "RTCSessionDescription", "RTCIceCandidate"].forEach((name, index) => {
      if (priorGlobals[index] === undefined) delete global[name]; else global[name] = priorGlobals[index];
    });
  };
  global.RTCSessionDescription = class { constructor(data) { Object.assign(this, data); } };
  global.RTCIceCandidate = class { constructor(data) { Object.assign(this, data); } };
  global.RTCPeerConnection = class {
    constructor() {
      peers.push(this); this.remoteDescription = null;
      this.createOffer = jest.fn(async () => ({ type: "offer", sdp: `offer-${peers.length}` }));
      this.createAnswer = jest.fn(async () => ({ type: "answer", sdp: `answer-${peers.length}` }));
      this.setLocalDescription = jest.fn(async () => {});
      this.setRemoteDescription = jest.fn(async data => { this.remoteDescription = data; });
      this.addIceCandidate = jest.fn(async () => {}); this.addTrack = jest.fn(); this.close = jest.fn();
    }
  };
  const snapshot = rows => ({ docs: rows.map(row => snapshotDoc(row.id, row)), docChanges: () => rows.map(row => ({ type: "added", doc: snapshotDoc(row.id, row) })), empty: !rows.length, size: rows.length });
  onSnapshot.mockImplementation((ref, callback, ...rest) => {
    if (ref.parts[0] === "cinemaRooms" && ref.parts.length === 1) { callback(snapshot(rooms)); return () => {}; }
    if (ref.parts[0] === "cinemaRooms" && ref.parts[2] === "signals") {
      const subscription = { type: ref.constraints.find(item => item.field === "type")?.value, callback, unsubscribe: jest.fn() };
      subscriptions.push(subscription); return subscription.unsubscribe;
    }
    return originalSnapshot(ref, callback, ...rest);
  });
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  const emit = async (subscription, rows) => { await act(async () => subscription.callback(snapshot(rows))); };
  return { subscriptions, peers, emit };
}

async function openEnglishLive() {
  await renderChat();
  await click([...container.querySelectorAll('.cr-sidebar button')].find(el => el.textContent === '開啟英語模式'));
  await click([...container.querySelectorAll('[data-english-mode] [role="tab"]')].find(el => el.textContent === '直播課堂'));
}

test("public English viewers rejoin with a fresh offer and ignore old answers and ICE", async () => {
  const harness = cinemaSignalingHarness([{ id: "live-room", title: "English class", category: "english", isLive: true, hostId: "teacher", hostNickname: "Teacher" }]);
  await openEnglishLive();
  const join = () => click([...container.querySelectorAll('[data-english-mode] button')].find(el => el.textContent.includes('加入課堂')));
  await join();
  const offerWrites = () => setDoc.mock.calls.filter(([, value]) => value.type === "offer");
  const firstOfferId = offerWrites()[0][0].id;
  expect(offerWrites()[0][1].offerId).toBe(firstOfferId);
  const firstAnswer = harness.subscriptions.find(subscription => subscription.type === "answer");
  const firstIce = harness.subscriptions.find(subscription => subscription.type === "host-ice");
  const staleAnswer = { id: "stale-answer", offerId: "old-offer", data: { type: "answer", sdp: "stale" } };
  await harness.emit(firstAnswer, [staleAnswer, { id: "untagged-answer", data: { type: "answer", sdp: "legacy" } }]);
  expect(harness.peers[0].setRemoteDescription).not.toHaveBeenCalled();
  await harness.emit(firstIce, [{ id: "old-ice", offerId: "old-offer", data: { candidate: "old" } }, { id: "legacy-ice", data: { candidate: "legacy" } }, { id: "fresh-ice", offerId: firstOfferId, data: { candidate: "fresh" } }]);
  expect(harness.peers[0].addIceCandidate).not.toHaveBeenCalled();
  await harness.emit(firstAnswer, [staleAnswer, { id: "first-answer", offerId: firstOfferId, data: { type: "answer", sdp: "first" } }]);
  expect(harness.peers[0].setRemoteDescription).toHaveBeenCalledWith(expect.objectContaining({ sdp: "first" }));
  expect(harness.peers[0].addIceCandidate).toHaveBeenCalledWith(expect.objectContaining({ candidate: "fresh" }));
  expect(harness.peers[0].addIceCandidate).toHaveBeenCalledTimes(1);
  await click([...container.querySelectorAll('[data-english-mode] button')].find(el => el.textContent === '離開課堂'));
  expect(firstAnswer.unsubscribe).toHaveBeenCalledTimes(1);
  expect(firstIce.unsubscribe).toHaveBeenCalledTimes(1);
  await join();
  const secondOfferId = offerWrites()[1][0].id;
  expect(secondOfferId).not.toBe(firstOfferId);
  expect(harness.peers[0].close).toHaveBeenCalled();
  await harness.emit(firstAnswer, [{ id: "late-first-answer", offerId: firstOfferId, data: { type: "answer", sdp: "late" } }]);
  await harness.emit(harness.subscriptions.filter(subscription => subscription.type === "answer").at(-1), [{ id: "first-answer", offerId: firstOfferId, data: { type: "answer", sdp: "first" } }, { id: "second-answer", offerId: secondOfferId, data: { type: "answer", sdp: "second" } }]);
  expect(harness.peers[1].setRemoteDescription).toHaveBeenCalledTimes(1);
  expect(harness.peers[1].setRemoteDescription).toHaveBeenCalledWith(expect.objectContaining({ sdp: "second" }));
}, 20000);

test("ordinary cinema viewers still accept an older host's untagged answer and ICE", async () => {
  const harness = cinemaSignalingHarness([{ id: "legacy-room", title: "Legacy ordinary room", isLive: true, hostId: "teacher", hostNickname: "Teacher" }]);
  await renderChat();
  await click([...container.querySelectorAll('.cr-sidebar button')].find(el => el.textContent === '開啟電影院'));
  await click([...container.querySelectorAll('.cr-main button')].find(el => el.textContent === '加入'));
  const answerSubscription = harness.subscriptions.find(subscription => subscription.type === "answer");
  const iceSubscription = harness.subscriptions.find(subscription => subscription.type === "host-ice");
  await harness.emit(iceSubscription, [{ id: "legacy-ice", data: { candidate: "legacy" } }, { id: "other-session-ice", offerId: "another-offer", data: { candidate: "other" } }]);
  await harness.emit(answerSubscription, [{ id: "other-session-answer", offerId: "another-offer", data: { type: "answer", sdp: "other" } }, { id: "legacy-answer", data: { type: "answer", sdp: "legacy" } }]);
  expect(harness.peers[0].setRemoteDescription).toHaveBeenCalledWith(expect.objectContaining({ sdp: "legacy" }));
  expect(harness.peers[0].addIceCandidate).toHaveBeenCalledTimes(1);
  expect(harness.peers[0].addIceCandidate).toHaveBeenCalledWith(expect.objectContaining({ candidate: "legacy" }));
}, 20000);

test("public English hosts replace a rejoining viewer and accept legacy viewer ICE", async () => {
  const harness = cinemaSignalingHarness();
  const track = { stop: jest.fn() }, stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  captureLessonMedia.mockResolvedValue(stream);
  await openEnglishLive();
  await click([...container.querySelectorAll('[data-english-mode] button')].find(el => el.textContent.includes('開直播課')));
  await act(async () => Simulate.change(container.querySelector('#english-live-title'), { target: { value: 'English host class' } }));
  await act(async () => Simulate.submit(container.querySelector('[data-english-mode] form')));
  await click([...container.querySelectorAll('[data-english-mode] button')].find(el => el.textContent === '攝影機開課'));
  const hostOffers = harness.subscriptions.find(subscription => subscription.type === "offer");
  const offer = (id, offeredAt) => ({ id, offeredAt, viewerId: "viewer", offerId: id, data: { type: "offer", sdp: id } });
  await harness.emit(hostOffers, [offer("first-offer", 1), offer("current-offer", 2)]);
  expect(harness.peers).toHaveLength(1);
  expect(harness.peers[0].setRemoteDescription).toHaveBeenCalledWith(expect.objectContaining({ sdp: "current-offer" }));
  const oldIceSubscription = harness.subscriptions.find(subscription => subscription.type === "viewer-ice");
  await harness.emit(hostOffers, [offer("first-offer", 1), offer("current-offer", 2), offer("rejoined-offer", 3)]);
  expect(harness.peers[0].close).toHaveBeenCalledTimes(1);
  expect(oldIceSubscription.unsubscribe).toHaveBeenCalledTimes(1);
  const newIceSubscription = harness.subscriptions.filter(subscription => subscription.type === "viewer-ice").at(-1);
  await harness.emit(newIceSubscription, [{ id: "old-ice", offerId: "current-offer", data: { candidate: "old" } }, { id: "new-ice", offerId: "rejoined-offer", data: { candidate: "new" } }]);
  expect(harness.peers[1].addIceCandidate).toHaveBeenCalledTimes(1);
  expect(harness.peers[1].addIceCandidate).toHaveBeenCalledWith(expect.objectContaining({ candidate: "new" }));
  expect(addDoc).toHaveBeenCalledWith(expect.objectContaining({ parts: ["cinemaRooms", "sent", "signals"] }), expect.objectContaining({ type: "answer", offerId: "rejoined-offer" }));
  await harness.emit(hostOffers, [offer("rejoined-offer", 3), { id: "legacy-offer", offeredAt: 4, viewerId: "legacy-viewer", data: { type: "offer", sdp: "legacy" } }]);
  expect(harness.peers).toHaveLength(3);
  await harness.emit(harness.subscriptions.filter(subscription => subscription.type === "viewer-ice").at(-1), [{ id: "legacy-ice", data: { candidate: "legacy" } }]);
  expect(harness.peers[2].addIceCandidate).toHaveBeenCalledWith(expect.objectContaining({ candidate: "legacy" }));
}, 20000);

test("town game opens inside the mobile workspace without duplicate topbar, and returns to chat", async () => {
  await renderChat();
  await click([...container.querySelectorAll('.cr-sidebar button')].find(el=>el.textContent==='開啟小鎮遊戲'));
  expect(container.querySelector('[data-testid="town-game"]').dataset.active).toBe('true');
  expect(container.querySelector('.cr-mobile-topbar')).toBeNull();
  expect(container.querySelector('.cr-tabbar')).not.toBeNull();
  await click([...container.querySelectorAll('[data-testid="town-game"] button')][0]);
  expect(container.querySelector('[data-testid="town-game"]')).toBeNull();
  expect(container.querySelector('.cr-mobile-topbar')).toBeNull();
  expect(container.querySelector('.cr-main [aria-label="顯示左側功能頁"]')).not.toBeNull();
});

test("desktop game pauses when hidden or the other workspace is maximized", async () => {
  window.innerWidth=1440;
  await renderChat();
  await act(async()=>window.dispatchEvent(new window.Event('resize')));
  await click([...container.querySelectorAll('.cr-sidebar button')].find(el=>el.textContent.includes('大富翁 3D')));
  const game=()=>container.querySelector('[data-testid="town-game"]');
  expect(game().dataset.active).toBe('true');
  const conversations=container.querySelector('[data-workspace-tabs="A"] button[title="對話"]');
  await act(async()=>Simulate.doubleClick(conversations));
  expect(game().dataset.active).toBe('false');
  await act(async()=>Simulate.doubleClick(conversations));
  expect(game().dataset.active).toBe('true');
  await click(container.querySelector('[data-workspace-tabs="B"] button[title="動態消息"]'));
  expect(game().dataset.active).toBe('false');
  expect(container.querySelector('[data-workspace-pane="conversations"]')).not.toBeNull();
});
async function click(element) {
  expect(element).not.toBeNull();
  await act(async () => Simulate.click(element));
}
async function openFeatureDrawer() {
  container.querySelector('.cr-sidebar').getBoundingClientRect = () => ({ left: 0, right: 320, top: 0, bottom: 844, width: 320, height: 844 });
  await click(container.querySelector('.cr-main [aria-label="顯示左側功能頁"]'));
}
async function openGroup() {
  await click([...container.querySelectorAll(".cr-tabbar button")].find(el => el.textContent === "首頁"));
  await click([...container.querySelectorAll(".cr-main button.fb")].find(el => el.textContent.includes("213")));
}

test('member guest tab stays inside the desktop workspace and preserves the original AI assistant', async () => {
  window.innerWidth = 1440;
  await renderChat();
  const left = container.querySelector('.cr-sidebar'), right = container.querySelector('.cr-cal');
  const entry = () => [...container.querySelectorAll('.cr-sidebar button')].find(el => el.textContent === '訪客模式');
  await click(entry());
  const guest = () => container.querySelector('[data-testid="member-guest"]');
  expect(guest().closest('[data-workspace-block]').dataset.workspaceBlock).toBe('B');
  expect(guest().dataset).toMatchObject({ uid: 'test-owner', embedded: 'true', active: 'true', nickname: '測試用戶' });
  await click(entry());
  expect(container.querySelectorAll('[data-testid="member-guest"]')).toHaveLength(1);
  await click([...container.querySelectorAll('.cr-sidebar button')].find(el => el.textContent.includes('AI 助手')));
  expect(container.querySelector('[data-workspace-pane="aiChat"]')).not.toBeNull();
  expect(guest().dataset.active).toBe('false');
  await click(entry());
  await act(async () => Simulate.doubleClick(container.querySelector('[data-workspace-tabs="A"] button[title="對話"]')));
  expect(guest().dataset.active).toBe('false');
  await act(async () => Simulate.doubleClick(container.querySelector('[data-workspace-tabs="A"] button[title="對話"]')));
  expect(guest().dataset.active).toBe('true');
  await click(guest().querySelector('button'));
  expect(guest()).toBeNull();
  expect(container.querySelector('.cr-sidebar')).toBe(left);
  expect(container.querySelector('.cr-cal')).toBe(right);
  expect(container.querySelector('[data-workspace-pane="aiChat"]')).not.toBeNull();
  expect(auth.signOut).not.toHaveBeenCalled();
});

test('mobile member guest opens from the feature menu and hides navigation while typing', async () => {
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  await renderChat();
  await openFeatureDrawer();
  await click([...container.querySelectorAll('.cr-sidebar button')].find(el => el.textContent === '開啟訪客模式'));
  const guest = container.querySelector('[data-testid="member-guest"]');
  expect(guest.dataset.active).toBe('true');
  expect(container.querySelector('.cr-mobile-topbar')).toBeNull();
  expect(container.querySelector('.cr-main').contains(guest)).toBe(true);
  const input = guest.querySelector('textarea');
  await act(async () => input.focus());
  expect(container.querySelector('.cr-tabbar').hidden).toBe(true);
  await click(guest.querySelector('button'));
  expect(container.querySelector('[data-testid="member-guest"]')).toBeNull();
  expect(container.querySelector('.cr-main [aria-label="顯示左側功能頁"]')).not.toBeNull();
  expect(auth.signOut).not.toHaveBeenCalled();
});

test("embedded feed removes the global topbar and preserves search and dropdown sorting", async () => {
  await renderChat();
  expect(container.querySelector(".cr-mobile-topbar")).toBeNull();
  expect(container.querySelector('.cr-tabbar')).not.toBeNull();
  expect(container.querySelector('.cr-shell').hasAttribute('data-mobile-conversation')).toBe(false);
  expect(container.querySelector('.cr-main [aria-label="開啟日曆"]')).toBeNull();
  expect(container.querySelector('.cr-main [aria-label="設定選單"]')).toBeNull();
  expect(container.textContent).not.toContain("看看朋友近況");
  expect(container.textContent).toContain("測試動態內容");
  const search = container.querySelector('[aria-label="搜尋貼文"]');
  expect(search).not.toBeNull();
  await act(async () => Simulate.change(search, { target: { value: "不存在的字" } }));
  expect(container.textContent).not.toContain("測試動態內容");
  const sort = container.querySelector('select[aria-label="貼文排序"]');
  expect([...sort.options].map(option => option.textContent)).toEqual(["最新", "熱門"]);
  await act(async () => Simulate.change(sort, { target: { value: "hot" } }));
  expect(sort.value).toBe("hot");
  expect([...container.querySelectorAll("button")].some(button => button.textContent === "最新" || button.textContent === "熱門")).toBe(false);
});

test.each(["feed", "home"])("mobile %s root opens the existing feature drawer without a second header", async page => {
  await renderChat();
  if (page === "home") await click([...container.querySelectorAll('.cr-tabbar button')].find(button => button.textContent === '首頁'));
  expect(container.querySelector('.cr-mobile-topbar')).toBeNull();
  expect(container.querySelectorAll('.cr-main [aria-label="顯示左側功能頁"]')).toHaveLength(1);
  const pushState = jest.spyOn(window.history, 'pushState');
  await openFeatureDrawer();
  expect(container.querySelector('.cr-sidebar').style.transform).toBe('translateX(0px)');
  expect(pushState).toHaveBeenCalledWith({ evonDrawer: true }, '');
  await click(container.querySelector('.cr-sidebar-backdrop'));
  expect(container.querySelector('.cr-sidebar').style.transform).toBe('translateX(-100%)');
  expect(container.querySelector('.cr-mobile-topbar')).toBeNull();
});

test("embedded feed opens the composer outside the translated pane and retains dismissed drafts", async () => {
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  await renderChat();
  const trigger = container.querySelector('button[aria-haspopup="dialog"]');
  expect(document.querySelector('[role="dialog"][aria-label="發布貼文"]')).toBeNull();
  await click(trigger);
  const dialog = document.querySelector('[role="dialog"][aria-label="發布貼文"]');
  expect(dialog).not.toBeNull();
  expect(container.contains(dialog)).toBe(false);
  expect(dialog.closest('[data-disable-drawer-swipe="true"]')).not.toBeNull();
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  await act(async () => Simulate.change(dialog.querySelector('[aria-label="貼文內容"]'), { target: { value: '尚未發布的草稿' } }));
  await click(dialog.querySelector('[aria-label="關閉發布視窗"]'));
  expect(document.querySelector('[role="dialog"][aria-label="發布貼文"]')).toBeNull();
  expect(addDoc).not.toHaveBeenCalled();
  await click(trigger);
  expect(document.querySelector('[role="dialog"][aria-label="發布貼文"] [aria-label="貼文內容"]').value).toBe('尚未發布的草稿');
});

test("mobile home places friend search in its first toolbar and preserves filtering", async () => {
  await renderChat();
  await click([...container.querySelectorAll('.cr-tabbar button')].find(button => button.textContent === '首頁'));
  const home = container.querySelector('[data-mobile-home-list]');
  const toolbar = home.firstElementChild;
  expect(toolbar.hasAttribute('data-mobile-home-toolbar')).toBe(true);
  const search = toolbar.querySelector('[aria-label="搜尋好友"]');
  expect(search).not.toBeNull();
  expect(toolbar.querySelectorAll('button')).toHaveLength(1);
  expect(toolbar.querySelector('[aria-label="顯示左側功能頁"]')).not.toBeNull();
  expect(home.querySelector('[aria-label="開啟日曆"]')).toBeNull();
  expect(home.querySelector('[aria-label="設定選單"]')).toBeNull();
  expect(home.textContent).toContain(friend.nickname);
  await act(async () => Simulate.change(search, { target: { value: '無此好友' } }));
  expect(home.textContent).not.toContain(friend.nickname);
});

test("mobile audio entry opens the existing collection player and closes its feature drawer", async () => {
  await renderChat();
  await openFeatureDrawer();
  await click([...container.querySelectorAll('.cr-sidebar button')].find(button => button.textContent === '開啟音頻音樂'));
  const audio = container.querySelector('[data-testid="audio-room"]');
  expect(audio).not.toBeNull();
  expect(audio.dataset.uid).toBe('test-owner');
  expect(audio.dataset.hasQueuePlayer).toBe('true');
  expect(container.querySelector('.cr-sidebar').style.transform).toBe('translateX(-100%)');
  expect(container.querySelector('.cr-tabbar')).not.toBeNull();
  await click([...container.querySelectorAll('.cr-tabbar button')].find(button => button.textContent === '首頁'));
  expect(container.querySelector('[data-testid="audio-room"]')).toBeNull();
  expect(container.querySelector('[aria-label="搜尋好友"]')).not.toBeNull();
});

test("mobile embedded profile hides the global bar and keeps bottom navigation usable", async () => {
  await renderChat();
  const author = [...container.querySelectorAll('.cr-main button')].find(el => el.textContent.startsWith('測試用戶'));
  await click(author);
  expect(container.querySelector('[data-testid="embedded-profile"]')).not.toBeNull();
  expect(container.querySelector('.cr-mobile-topbar')).toBeNull();
  expect(container.querySelector('.cr-tabbar')).not.toBeNull();
  await click([...container.querySelectorAll('.cr-tabbar button')].find(el => el.textContent === '首頁'));
  expect(container.querySelector('[data-testid="embedded-profile"]')).toBeNull();
  expect(container.querySelector('.cr-mobile-topbar')).toBeNull();
  expect(container.querySelector('[aria-label="搜尋好友"]')).not.toBeNull();
});

test("mobile group has just one identity row with the same info/avatar/calendar/settings controls, with logout inside settings", async () => {
  await renderChat();
  await openGroup();
  expect(container.querySelectorAll(".cr-group-avatar")).toHaveLength(1);
  expect(container.querySelectorAll(".cr-chat-header")).toHaveLength(0);
  const header = container.querySelector(".cr-mobile-topbar");
  expect(header.textContent).toContain("213");
  expect(header.textContent).toContain("1 位成員");
  expect(header.querySelectorAll('input[type="file"]')).toHaveLength(1);
  const upload = header.querySelector('input[type="file"]');
  const fileClick = jest.spyOn(upload, "click").mockImplementation(() => {});
  await click(header.querySelector('[aria-label="更換群組頭像"]'));
  expect(fileClick).toHaveBeenCalledTimes(1);
  await click(header.querySelector('[aria-label="開啟日曆"]'));
  expect(document.querySelector(".cr-cal-open")).not.toBeNull();
  await click(document.querySelector('[aria-label="關閉排程"]'));
  await click(header.querySelector('[aria-label="查看群組資訊"]'));
  expect(container.textContent).toContain("群組設定");
  expect(header.querySelector('[aria-label="登出"]')).toBeNull();
  await click(header.querySelector('[aria-label="設定選單"]'));
  await click([...document.querySelectorAll("button")].find(el => el.textContent.trim() === "🚪 登出"));
  expect(auth.signOut).toHaveBeenCalledTimes(1);
});

test("the same group controls move back to the thread header on desktop without duplicates", async () => {
  await renderChat();
  await openGroup();
  window.innerWidth = 1440;
  await act(async () => window.dispatchEvent(new window.Event("resize")));
  expect(container.querySelectorAll(".cr-group-avatar")).toHaveLength(1);
  expect(container.querySelector(".cr-mobile-topbar .cr-group-avatar")).toBeNull();
  expect(container.querySelector(".cr-chat-header .cr-group-avatar")).not.toBeNull();
  expect(container.querySelector(".cr-chat-header").textContent).toContain("1 位成員");
});

test("standalone feed retains its mobile navigation, composer, search and sort", async () => {
  await act(async () => root.render(<Feed user={{ uid: "test-owner" }} />));
  expect(container.querySelector(".feed-mobile-topnav").textContent).toContain("動態消息");
  expect(container.textContent).not.toContain("看看朋友近況");
  expect(container.querySelector("textarea")).not.toBeNull();
  expect(container.querySelector('[aria-label="搜尋貼文"]')).not.toBeNull();
  expect(container.querySelector('select[aria-label="貼文排序"]')).not.toBeNull();
  expect(container.querySelector('[aria-haspopup="dialog"]')).not.toBeNull();
  expect(container.querySelector(".cr-tabbar")).not.toBeNull();
});

test("mobile AI tab removes the duplicate global toolbar without expanding account access", async () => {
  await renderChat();
  await click([...container.querySelectorAll(".cr-tabbar button")].find(el => el.textContent === "AI 助手"));
  expect(container.querySelector(".cr-mobile-topbar")).toBeNull();
  expect(container.textContent).toContain("此功能暫時僅限管理員帳號使用");
  expect(container.querySelector('[data-testid="ai-room"]')).toBeNull();
  expect(container.querySelector('.cr-tabbar[data-ai-glass="true"]')).toBeNull();
  expect(container.querySelector('.cr-shell').hasAttribute('data-mobile-conversation')).toBe(false);
  expect(container.querySelector('.cr-tabbar [aria-current="page"]').textContent).toBe("AI 助手");
  await click([...container.querySelectorAll(".cr-tabbar button")].find(el => el.textContent === "首頁"));
  expect(container.querySelector(".cr-mobile-topbar")).toBeNull();
  expect(container.querySelector('[aria-label="搜尋好友"]')).not.toBeNull();
});

test("AI deep link opens the existing permitted room and can return home", async () => {
  useRouter().query = { view: "ai" };
  await act(async () => root.render(<ChatRoom user={{ uid: "test-owner", email: "a22215987321@gmail.com" }} />));
  expect(container.querySelector('[data-testid="ai-room"]')).not.toBeNull();
  expect(container.querySelector(".cr-mobile-topbar")).toBeNull();
  expect(container.querySelector(".cr-ai-glass-active")).not.toBeNull();
  expect(container.querySelector('.cr-tabbar[data-ai-glass="true"]')).not.toBeNull();
  expect(container.querySelector('.cr-shell').hasAttribute('data-mobile-conversation')).toBe(false);
  expect(useRouter().replace).toHaveBeenCalledWith("/", undefined, { shallow: true });
  await click([...container.querySelectorAll(".cr-tabbar button")].find(el => el.textContent === "首頁"));
  expect(container.querySelector(".cr-mobile-topbar")).toBeNull();
  expect(container.querySelector('[aria-label="搜尋好友"]')).not.toBeNull();
  expect(container.querySelector('[data-testid="ai-room"]')).toBeNull();
  expect(container.querySelector(".cr-ai-glass-active")).toBeNull();
  expect(container.querySelector('.cr-tabbar[data-ai-glass="true"]')).toBeNull();
});

async function openHall() {
  await click([...container.querySelectorAll(".cr-tabbar button")].find(el => el.textContent === "首頁"));
  await click([...container.querySelectorAll(".cr-main button")].find(el => el.textContent.includes("# 公共大廳")));
}

const coastalRooms = [
  ['hall', 'hall', ['hall_messages']],
  ['private', 'private:test-friend', ['private_chats', 'test-friend_test-owner', 'messages']],
  ['group', 'group:group-one', ['groups', 'group-one', 'messages']],
];
function installCoastalMessageFixtures() {
  const originalSnapshot = onSnapshot.getMockImplementation();
  const createdAt = new Date('2026-10-25T06:00:00Z');
  const incoming = { senderId: 'test-friend', sender: friend.nickname, createdAt };
  const outgoing = { senderId: 'test-owner', sender: profile.nickname, createdAt };
  const rows = [
    { id: 'coastal-outgoing', ...outgoing, text: 'Coastal outgoing text' },
    { id: 'coastal-incoming', ...incoming, text: 'Coastal incoming text' },
    { id: 'coastal-image', ...outgoing, text: '', imageUrl: '/coastal-test-photo.png' },
    { id: 'coastal-video', ...incoming, text: '', videoUrl: '/coastal-test-video.mp4' },
    { id: 'coastal-file', ...incoming, text: '', fileUrl: 'https://example.test/coastal-notes.pdf', fileName: 'Coastal notes.pdf', fileSize: 256 },
    { id: 'coastal-document', ...incoming, text: '', type: 'shared_doc', docId: 'synthetic-coastal-guide', docName: 'Coastal guide', docNote: 'Synthetic document card' },
    { id: 'coastal-emoji', ...outgoing, text: '😊', type: 'emoji' },
    { id: 'coastal-sticker', ...incoming, text: 'Synthetic coastal sticker', type: 'sticker', stickerId: 'coastal-test-sticker', stickerSrc: '/coastal-test-sticker.png' },
    { id: 'coastal-post', ...incoming, text: '', type: 'post_share', sharedPost: { id: 'coastal-post', userId: 'test-friend', userNickname: friend.nickname, text: 'Synthetic shared post' } },
    { id: 'coastal-recalled-outgoing', ...outgoing, text: 'Outgoing content must remain hidden', recalled: true },
    { id: 'coastal-recalled-incoming', ...incoming, text: 'Incoming content must remain hidden', recalled: true },
  ].map((row, index) => ({ ...row, createdAt: new Date(createdAt.getTime() + index * 6 * 60 * 1000) }));
  onSnapshot.mockImplementation((ref, callback) => {
    if (ref.kind === 'collection' && coastalRooms.some(([, , path]) => path.join('/') === ref.parts.join('/'))) {
      callback({ docs: rows.map(row => snapshotDoc(row.id, row)), docChanges: () => [], empty: false, size: rows.length });
      return () => {};
    }
    return originalSnapshot(ref, callback);
  });
}
function messageTextWithoutTimestamp(node) {
  const content = node.cloneNode(true);
  content.querySelectorAll('.cr-message-timestamp, .cr-message-timestamp-outside').forEach(timestamp => timestamp.remove());
  return content.textContent.trim();
}
async function openCoastalRoom(room, width) {
  await renderChat();
  if (width < 768) {
    await click([...container.querySelectorAll('.cr-tabbar button')].find(node => node.textContent === '首頁'));
    const target = room === 'hall' ? '# 公共大廳' : room === 'private' ? friend.nickname : group.name;
    await click([...container.querySelectorAll('.cr-main button')].find(node => node.textContent.includes(target)));
  } else if (room !== 'hall') {
    const target = room === 'private' ? friend.nickname : group.name;
    await click([...container.querySelectorAll('.cr-cal button.fb')].find(node => node.textContent.includes(target)));
  }
}

test.each(coastalRooms)('mobile %s conversation removes the bottom navigation and returning to the list restores it', async (room, key) => {
  window.innerWidth = 375;
  await openCoastalRoom(room, 375);
  expect(container.querySelector(`[data-conversation="${key}"]`)).not.toBeNull();
  expect(container.querySelector('.cr-tabbar')).toBeNull();
  expect(container.querySelector('.cr-shell').getAttribute('data-mobile-conversation')).toBe('true');

  await click(container.querySelector('.cr-mobile-topbar [aria-label="返回列表"]'));
  expect(container.querySelector(`[data-conversation="${key}"]`)).toBeNull();
  expect(container.querySelector('[data-mobile-home-list]')).not.toBeNull();
  expect(container.querySelector('.cr-tabbar')).not.toBeNull();
  expect(container.querySelector('.cr-tabbar [aria-current="page"]').textContent).toBe('首頁');
  expect(container.querySelector('.cr-shell').hasAttribute('data-mobile-conversation')).toBe(false);
  expect(addDoc).not.toHaveBeenCalled();
});

test.each([375, 1440].flatMap(width => coastalRooms.map(room => [width, ...room])))('coastal chat at %ipx keeps %s message directions, media, unframed cards and original send/actions', async (width, room, key, path) => {
  window.innerWidth = width;
  installCoastalMessageFixtures();
  await openCoastalRoom(room, width);
  const scroller = container.querySelector(`[data-conversation="${key}"]`);
  expect(scroller).not.toBeNull();
  const surface = scroller.closest('[data-chat-surface]');
  expect(surface.getAttribute('data-chat-appearance')).toBe('coastal-teal');
  const bodies = [...scroller.querySelectorAll('.cr-message-body')];
  for (const [text, direction] of [['Coastal outgoing text', 'outgoing'], ['Coastal incoming text', 'incoming']]) {
    const body = bodies.find(node => messageTextWithoutTimestamp(node) === text);
    expect(body).toBeTruthy();
    expect(body.getAttribute('data-message-direction')).toBe(direction);
    expect(body.parentElement.closest('[data-message-direction]').getAttribute('data-message-direction')).toBe(direction);
    expect(body.hasAttribute('data-unframed')).toBe(false);
  }
  // Every synthetic message is six minutes after its predecessor, so every
  // message should display exactly one time. Framed messages keep that time
  // inside their bubble; attachment/sticker/emoji cards retain outside times.
  for (const body of bodies) {
    const row = body.parentElement.closest('[data-message-direction]');
    const unframed = body.getAttribute('data-unframed') === 'true';
    expect(row.querySelectorAll('.cr-message-timestamp, .cr-message-timestamp-outside')).toHaveLength(1);
    expect(body.querySelectorAll('.cr-message-timestamp')).toHaveLength(unframed ? 0 : 1);
    expect(row.querySelectorAll('.cr-message-timestamp-outside')).toHaveLength(unframed ? 1 : 0);
    expect(row.querySelector('.cr-message-timestamp, .cr-message-timestamp-outside').textContent.trim()).not.toBe('');
  }
  const image = scroller.querySelector('img[src="/coastal-test-photo.png"]');
  const video = scroller.querySelector('video[src="/coastal-test-video.mp4"]');
  expect(image.style.maxWidth).toBe('min(260px, 100%)');
  expect(video.controls).toBe(true);
  expect(video.style.maxWidth).toBe('min(260px, 100%)');
  expect(image.closest('.cr-message-body').dataset.messageDirection).toBe('outgoing');
  expect(video.closest('.cr-message-body').dataset.messageDirection).toBe('incoming');
  const file = scroller.querySelector('a[download="Coastal notes.pdf"]');
  expect(file.href).toBe('https://example.test/coastal-notes.pdf');
  expect(file.getAttribute('rel')).toBe('noopener noreferrer');
  expect(file.closest('.cr-message-body').dataset.unframed).toBe('true');
  expect(file.closest('.cr-message-body').dataset.messageDirection).toBe('incoming');
  const documentCard = [...scroller.querySelectorAll('button.cr-file-card')].find(node => node.textContent.includes('Coastal guide'));
  expect(documentCard.closest('.cr-message-body').dataset.unframed).toBe('true');
  expect(scroller.querySelector('[data-sticker-message="coastal-test-sticker"]').closest('.cr-message-body').dataset.unframed).toBe('true');
  const emoji = bodies.find(node => messageTextWithoutTimestamp(node) === '😊');
  expect(emoji.dataset.unframed).toBe('true');
  expect(emoji.dataset.messageDirection).toBe('outgoing');
  expect(scroller.querySelector('a[href="/profile/test-friend?post=coastal-post"]').closest('.cr-message-body').dataset.unframed).toBe('true');
  const recalled = [...scroller.querySelectorAll('[data-message-direction]')].filter(node => messageTextWithoutTimestamp(node) === '此訊息已撤回');
  expect(recalled.map(node => node.dataset.messageDirection).sort()).toEqual(['incoming', 'outgoing']);
  for (const row of recalled) {
    expect(row.querySelectorAll('.cr-message-timestamp')).toHaveLength(0);
    expect(row.querySelectorAll('.cr-message-timestamp-outside')).toHaveLength(1);
  }
  expect(scroller.textContent).not.toContain('content must remain hidden');

  const incomingBody = bodies.find(node => messageTextWithoutTimestamp(node) === 'Coastal incoming text');
  await act(async () => Simulate.doubleClick(incomingBody));
  const reaction = incomingBody.parentElement.querySelector('[data-reaction-option]');
  expect(reaction).not.toBeNull();
  const reactionEmoji = reaction.getAttribute('data-reaction-option');
  await click(reaction);
  expect(updateDoc).toHaveBeenCalledWith(expect.objectContaining({ parts: [...path, 'coastal-incoming'] }), { [`reactions.${reactionEmoji}`]: {} });

  const composer = surface.querySelector('.cr-input-bar');
  expect(composer.textContent).not.toContain('私訊只有你們兩人看得到');
  expect(composer.textContent).not.toContain('雙方都可以撤回訊息');
  const fileInput = composer.querySelector('input[type="file"]');
  const fileClick = jest.spyOn(fileInput, 'click').mockImplementation(() => {});
  await click(composer.querySelector('[aria-label="新增附件或表情"]'));
  await click([...document.querySelectorAll('button')].find(node => node.textContent === '圖片／影片／檔案'));
  expect(fileClick).toHaveBeenCalledTimes(1);
  await click(composer.querySelector('[aria-label="新增附件或表情"]'));
  await click([...document.querySelectorAll('button')].find(node => node.textContent === '表情／貼圖'));
  await click([...composer.querySelectorAll('button')].find(node => node.textContent === '測試表情'));
  const input = composer.querySelector('input[type="text"]');
  expect(input.value).toBe('😊');
  await act(async () => Simulate.change(input, { target: { value: `Coastal ${room} send 😊` } }));
  await click(composer.querySelector('button.sb'));
  expect(addDoc).toHaveBeenLastCalledWith(expect.objectContaining({ parts: path }), expect.objectContaining({ text: `Coastal ${room} send 😊`, senderId: 'test-owner' }));
  expect(input.value).toBe('');
  expect(scroller.closest('[data-chat-surface]')).toBe(surface);
}, 15000);

test.each([375, 1440])('coastal chat at %ipx retains saved background selection, water variants and removing the background without losing the draft', async width => {
  window.innerWidth = width;
  await renderChat();
  if (width < 768) await openHall();
  const surface = container.querySelector('[data-conversation="hall"]').closest('[data-chat-surface]');
  const input = surface.querySelector('.cr-input-bar input[type="text"]');
  await act(async () => Simulate.change(input, { target: { value: 'Keep the current coastal draft' } }));
  const settings = () => container.querySelector(width < 768 ? '.cr-mobile-topbar [aria-label="設定選單"]' : '.cr-sidebar [aria-label="設定選單"]');
  await click(settings());
  await click(document.querySelector('[aria-label="選擇聊天背景"] button[aria-label^="🌊 水世界"]'));
  expect(localStorage.getItem('chatWorld')).toBe('water');
  expect(document.documentElement.style.getPropertyValue('--chat-world-transparent')).toBe('transparent');
  expect(document.documentElement.style.getPropertyValue('--chat-world-no-image')).toBe('none');
  const variants = document.querySelector('[role="group"][aria-label="選擇🌊 水世界款式"]');
  await click(variants.querySelector('button[aria-label^="小怪物"]'));
  expect(localStorage.getItem('chatWorldVariant:water')).toBe('monster');
  expect(document.documentElement.style.getPropertyValue('--chat-world-bg')).toBe('url(/worlds/water-monster.png)');
  expect(surface.getAttribute('data-chat-appearance')).toBe('coastal-teal');
  expect(surface.querySelector('.cr-input-bar input[type="text"]')).toBe(input);
  expect(input.value).toBe('Keep the current coastal draft');
  await click(settings());
  await click(document.querySelector('[aria-label="選擇聊天背景"] button[aria-label^="🚫 無背景"]'));
  expect(localStorage.getItem('chatWorld')).toBe('none');
  for (const property of ['--chat-world-bg', '--chat-world-transparent', '--chat-world-no-image']) expect(document.documentElement.style.getPropertyValue(property)).toBe('');
  expect(input.value).toBe('Keep the current coastal draft');
  expect(addDoc).not.toHaveBeenCalled();
});

test("mobile lobby has one header, constrained media, and one combined composer entry", async () => {
  await renderChat();
  await openHall();
  const header = container.querySelector(".cr-mobile-topbar");
  expect(header.textContent).toContain("公共大廳");
  expect(header.querySelectorAll("button")).toHaveLength(4); // back, avatar/details, calendar, settings
  expect(header.querySelectorAll('[data-collapsible-header="true"]')).toHaveLength(1);
  expect(header.querySelector('[aria-label="顯示對話資訊"]').getAttribute('aria-expanded')).toBe('true');
  expect(container.querySelectorAll(".cr-chat-header")).toHaveLength(0);
  expect(container.querySelectorAll('[data-conversation="hall"]')).toHaveLength(1);
  expect(container.querySelector('.cr-chat-panel img[alt="圖片"]').style.maxWidth).toBe("min(260px, 100%)");
  expect(container.textContent).toContain("測試大廳訊息");
  expect(container.querySelectorAll('[aria-label="新增附件或表情"]')).toHaveLength(1);
  expect(container.querySelector('button[title="表情/手勢"]')).toBeNull();
  const input = container.querySelector('.cr-input-bar input[type="file"]');
  const fileClick = jest.spyOn(input, "click").mockImplementation(() => {});
  await click(container.querySelector('[aria-label="新增附件或表情"]'));
  await click([...document.querySelectorAll("button")].find(el => el.textContent === "圖片／影片／檔案"));
  expect(fileClick).toHaveBeenCalledTimes(1);
  await click(container.querySelector('[aria-label="新增附件或表情"]'));
  await click([...document.querySelectorAll("button")].find(el => el.textContent === "表情／貼圖"));
  await click([...document.querySelectorAll("button")].find(el => el.textContent === "測試表情"));
  expect(container.querySelector('.cr-input-bar input[type="text"]').value).toBe("😊");
  await click(header.querySelector('[aria-label="返回列表"]'));
  expect(container.querySelector('.cr-chat-panel')).toBeNull();
});

test('actual mobile lobby and private headers collapse after ten seconds and reopen without losing the thread', async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] });
  const currentHeader = () => container.querySelector('.cr-mobile-topbar [data-collapsible-header="true"]');
  const collapseCurrentHeader = async () => {
    const card = currentHeader();
    expect(card).not.toBeNull();
    expect(card.dataset.expanded).toBe('true');
    await act(async () => jest.advanceTimersByTime(9999));
    expect(card.dataset.expanded).toBe('true');
    await act(async () => jest.advanceTimersByTime(1));
    expect(card.dataset.expanded).toBe('false');
    expect(card.querySelector('[data-header-details]').getAttribute('aria-hidden')).toBe('true');
    expect(card.querySelector('[data-header-details]').hasAttribute('inert')).toBe(true);
    return card;
  };
  try {
    await renderChat();
    await openHall();
    const hallHeader = await collapseCurrentHeader();
    expect(container.querySelector('[data-conversation="hall"]')).not.toBeNull();
    await click(hallHeader.querySelector('[aria-label="顯示對話資訊"]'));
    expect(hallHeader.dataset.expanded).toBe('true');
    expect(hallHeader.querySelector('[data-header-details]').hasAttribute('inert')).toBe(false);
    await click(container.querySelector('.cr-mobile-topbar [aria-label="返回列表"]'));
    await click([...container.querySelectorAll('.cr-main button.fb')].find(element => element.textContent.includes(friend.nickname)));
    const privateHeader = await collapseCurrentHeader();
    expect(container.querySelector('[data-conversation="private:test-friend"]')).not.toBeNull();
    await click(privateHeader.querySelector('[aria-label="顯示對話資訊"]'));
    expect(privateHeader.dataset.expanded).toBe('true');
    expect(container.querySelector('a[href="/profile/test-friend"]')).toBeNull();
    await click(privateHeader.querySelector('[aria-label="顯示對話資訊"]'));
    expect(container.querySelector('a[href="/profile/test-friend"]').textContent).toBe('查看個人檔案');
  } finally {
    // Unmount while the fake clock is still active so every component can
    // cancel its own handles. Keep the root valid for the normal suite cleanup.
    await act(async () => root.render(null));
    jest.clearAllTimers();
    jest.useRealTimers();
  }
});

test("private chat merges avatar/status into the mobile header and retains profile access", async () => {
  await renderChat();
  await click([...container.querySelectorAll(".cr-tabbar button")].find(el => el.textContent === "首頁"));
  await click([...container.querySelectorAll(".cr-main button.fb")].find(el => el.textContent.includes(friend.nickname)));
  const header = container.querySelector(".cr-mobile-topbar");
  expect(header.textContent).toContain(friend.nickname);
  expect(header.textContent).not.toContain("離開");
  expect(header.textContent).toContain("今天想聽音樂");
  expect(header.querySelectorAll('[aria-label="查看好友資訊"]')).toHaveLength(1);
  expect(container.querySelector(".cr-chat-header")).toBeNull();
  expect(container.querySelectorAll('[aria-label="新增附件或表情"]')).toHaveLength(1);
  await click(header.querySelector('[aria-label="查看好友資訊"]'));
  expect(container.querySelector('a[href="/profile/test-friend"]').textContent).toBe("查看個人檔案");
  await click(container.querySelector('[aria-label="返回"]'));
  expect(container.querySelector('[data-conversation="private:test-friend"]')).not.toBeNull();
  window.innerWidth = 1440;
  await act(async () => window.dispatchEvent(new window.Event("resize")));
  expect(container.querySelector('.cr-chat-header [aria-label="查看好友資訊"]')).not.toBeNull();
  expect(container.querySelector('.cr-mobile-topbar [aria-label="查看好友資訊"]')).toBeNull();
  expect(container.querySelector('.cr-sidebar').style.transform).toBe('');
  window.innerWidth = 390;
  await act(async () => window.dispatchEvent(new window.Event("resize")));
  expect(container.querySelector('.cr-sidebar').style.transform).toBe('translateX(-100%)');
});

test.each(['返回', '關閉好友資料'])('mobile friend details has one compact control row and %s restores the same conversation', async action => {
  await renderChat();
  await click([...container.querySelectorAll('.cr-tabbar button')].find(button => button.textContent === '首頁'));
  await click([...container.querySelectorAll('.cr-main button.fb')].find(button => button.textContent.includes(friend.nickname)));
  const input = container.querySelector('.cr-input-bar input[type="text"]');
  await act(async () => Simulate.change(input, { target: { value: '保留這段草稿' } }));
  await click(container.querySelector('.cr-mobile-topbar [aria-label="查看好友資訊"]'));
  expect(container.querySelector('.cr-mobile-topbar')).toBeNull();
  expect(container.querySelectorAll('[data-friend-info-header]')).toHaveLength(1);
  const controls = container.querySelector('[data-friend-info-header]');
  expect(controls.querySelectorAll('button')).toHaveLength(2);
  expect(controls.textContent).not.toContain('個人資料');
  expect(controls.textContent).not.toContain(friend.nickname);
  expect(controls.querySelector('[aria-label="開啟日曆"]')).toBeNull();
  expect(controls.querySelector('[aria-label="設定選單"]')).toBeNull();
  await click(controls.querySelector(`[aria-label="${action}"]`));
  expect(container.querySelector('[data-friend-info-header]')).toBeNull();
  expect(container.querySelectorAll('.cr-mobile-topbar')).toHaveLength(1);
  expect(container.querySelector('.cr-mobile-topbar [aria-label="開啟日曆"]')).not.toBeNull();
  expect(container.querySelector('.cr-mobile-topbar [aria-label="設定選單"]')).not.toBeNull();
  expect(container.querySelector('[data-conversation="private:test-friend"]')).not.toBeNull();
  expect(container.querySelector('.cr-input-bar input[type="text"]').value).toBe('保留這段草稿');
});

test("cancelled native scrolling restores the drawer without navigating or opening it", async () => {
  await renderChat();
  await openHall();
  const pushState = jest.spyOn(window.history, "pushState");
  const shell = container.querySelector(".cr-shell");
  await act(async () => Simulate.pointerDown(shell, { pointerId: 1, pointerType: "touch", clientX: 100, clientY: 300 }));
  await act(async () => Simulate.pointerMove(shell, { pointerId: 1, clientX: 240, clientY: 310 }));
  await act(async () => Simulate.pointerCancel(shell, { pointerId: 1 }));
  expect(pushState).not.toHaveBeenCalled();
  expect(container.querySelector(".cr-main").style.transform).toBe("translateX(0px)");
  expect(container.querySelector('[data-conversation="hall"]')).not.toBeNull();
});

test.each([390, 1440])("friend invitation entries share the sage palette and retain both actions at %ipx", async width => {
  window.innerWidth = width;
  const defaultSnapshot = onSnapshot.getMockImplementation();
  onSnapshot.mockImplementation((ref, callback) => {
    if (ref.kind === "doc" && ref.parts.join("/") === "users/test-owner") {
      callback(snapshotDoc("test-owner", { ...profile, pendingIn: ["test-invite"] }));
      return () => {};
    }
    return defaultSnapshot(ref, callback);
  });
  await renderChat();
  if (width < 768) await click([...container.querySelectorAll(".cr-tabbar button")].find(el => el.textContent.startsWith("首頁")));
  const entries = [...container.querySelectorAll(".cr-friend-invite")];
  expect(entries).toHaveLength(2);
  const banner = container.querySelector(".cr-friend-invite-banner");
  expect(window.getComputedStyle(banner).textAlign).toBe("left");
  expect(window.getComputedStyle(banner).justifyContent).toBe("flex-start");
  for (const entry of entries) {
    const style = window.getComputedStyle(entry);
    expect(style.backgroundColor).toBe("rgb(229, 242, 233)");
    expect(style.color).toBe("rgb(54, 94, 70)");
    await click(entry);
    expect(container.querySelector(".cr-sheet h3").textContent).toBe("好友邀請 (1)");
    await click(container.querySelector(".cr-sheet .cr-close-btn"));
  }
  expect(banner.textContent).not.toContain("點擊查看");
});

test.each([false, true])('accepting a friend invitation delegates to the timestamp transaction and reports failures (reject=%s)', async reject => {
  const defaultSnapshot = onSnapshot.getMockImplementation();
  onSnapshot.mockImplementation((ref, callback) => {
    if (ref.kind === 'doc' && ref.parts.join('/') === 'users/test-owner') {
      callback(snapshotDoc('test-owner', { ...profile, pendingIn: ['test-invite'] }));
      return () => {};
    }
    return defaultSnapshot(ref, callback);
  });
  await renderChat();
  await click([...container.querySelectorAll('.cr-tabbar button')].find(button => button.textContent.startsWith('首頁')));
  await click(container.querySelector('.cr-friend-invite-banner'));
  const messages = [], unsubscribe = subscribeToast(item => messages.push(item));
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  if (reject) acceptFriendship.mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'permission-denied' }));
  try {
    await click([...document.querySelectorAll('.cr-sheet button')].find(button => button.textContent === '接受'));
    expect(acceptFriendship).toHaveBeenCalledWith('test-owner', 'test-invite');
    expect(acceptFriendship).toHaveBeenCalledTimes(1);
    if (reject) expect(messages).toEqual([expect.objectContaining({ message: '未能接受好友邀請，請重試', type: 'error' })]);
    else expect(messages).toHaveLength(0);
  } finally {
    unsubscribe();
    log.mockRestore();
  }
});

test.each([390, 1440])("profile avatar options start collapsed and backdrop dismissal does not save at %ipx", async width => {
  window.innerWidth = width;
  useRouter().query = { view: "editProfile" };
  await renderChat();
  const dialog = container.querySelector('[role="dialog"][aria-label="個人資料設定"]');
  const toggle = dialog.querySelector('[aria-controls="profile-default-avatar"]');
  const options = dialog.querySelector('#profile-default-avatar');
  expect(toggle.parentElement.className).toBe('cr-profile-avatar-actions');
  expect(toggle.previousElementSibling.textContent).toContain('上傳頭像圖片');
  expect(toggle.textContent).toBe("預設頭像");
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(options.hidden).toBe(true);
  await click(toggle);
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(options.hidden).toBe(false);
  await click(options.querySelector('button'));
  expect(container.contains(dialog)).toBe(true);
  await click([...options.querySelectorAll('button')].find(button => button.textContent === '儲存頭像'));
  expect(options.hidden).toBe(true);
  expect(container.contains(dialog)).toBe(true);
  await act(async () => Simulate.change(dialog.querySelector('#profile-nickname'), { target: { value: '未儲存的暱稱' } }));
  updateDoc.mockClear();
  await click(dialog);
  expect(container.contains(dialog)).toBe(true);
  await click(container.querySelector('.cr-profile-overlay'));
  expect(container.querySelector('[role="dialog"][aria-label="個人資料設定"]')).toBeNull();
  expect(updateDoc).not.toHaveBeenCalled();
});

test("profile settings can close with Escape and still save explicitly", async () => {
  useRouter().query = { view: "editProfile" };
  await renderChat();
  const dialog = container.querySelector('[role="dialog"][aria-label="個人資料設定"]');
  updateDoc.mockClear();
  await act(async () => Simulate.keyDown(dialog, { key: 'Escape' }));
  expect(container.contains(dialog)).toBe(false);
  expect(updateDoc).not.toHaveBeenCalled();
  await openFeatureDrawer();
  await click(container.querySelector('.cr-sidebar [aria-label="設定選單"]'));
  await click([...document.querySelectorAll('button')].find(button => button.textContent.trim() === '👤 個人資料設定'));
  const reopened = container.querySelector('[role="dialog"][aria-label="個人資料設定"]');
  await act(async () => Simulate.change(reopened.querySelector('#profile-nickname'), { target: { value: '已儲存的暱稱' } }));
  await click([...reopened.querySelectorAll('button')].find(button => button.textContent === '儲存設定'));
  expect(updateDoc).toHaveBeenCalledWith(expect.objectContaining({ parts: ['users', 'test-owner'] }), expect.objectContaining({ nickname: '已儲存的暱稱' }));
  expect(container.contains(reopened)).toBe(false);
});

test("empty groups keep the heading and create action without the old placeholder", async () => {
  window.innerWidth = 1440;
  const defaultSnapshot = onSnapshot.getMockImplementation();
  onSnapshot.mockImplementation((ref, callback) => {
    if (ref.kind === 'collection' && ref.parts.join('/') === 'groups') {
      callback({ docs: [], docChanges: () => [], empty: true, size: 0 });
      return () => {};
    }
    return defaultSnapshot(ref, callback);
  });
  await renderChat();
  expect(container.textContent).toContain('群組 0');
  expect(container.textContent).not.toContain('還沒有群組');
  await click(container.querySelector('[title="建立群組"]'));
  expect(container.textContent).toContain('群組名稱');
});

async function renderTwoFriends() {
  window.innerWidth = 1440;
  const second = { ...friend, nickname: '第二位好友' };
  const originalSnapshot = onSnapshot.getMockImplementation();
  const listeners = new Map();
  const unsubscribers = new Map();
  onSnapshot.mockImplementation((ref, callback) => {
    const path = ref.parts.join('/');
    if (path === 'users/test-owner') {
      callback(snapshotDoc('test-owner', { ...profile, friends: ['test-friend', 'second-friend'] }));
      return () => {};
    }
    if (path.startsWith('private_chats/')) {
      listeners.set(path, callback);
      if (ref.kind === 'doc') callback(snapshotDoc(ref.parts[1], { unreadCount: { 'test-owner': 2 } }));
      else callback({ docs: [snapshotDoc('message', { senderId: ref.parts[1].split('_')[0], text: `專屬訊息 ${ref.parts[1]}` })], docChanges: () => [] });
      const unsubscribe = jest.fn();
      unsubscribers.set(path, unsubscribe);
      return unsubscribe;
    }
    return originalSnapshot(ref, callback);
  });
  getDoc.mockImplementation(async ref => snapshotDoc(ref.parts.at(-1), ref.parts[1] === 'second-friend' ? second : ref.parts[1] === 'test-friend' ? friend : profile));
  await renderChat();
  return { listeners, unsubscribers };
}
const friendButton = name => [...container.querySelectorAll('.cr-cal button.fb')].find(el => el.textContent.includes(name));
const privatePane = id => container.querySelector(`[data-workspace-pane="private:${id}"]`);
const draftInput = id => privatePane(id).querySelector('.cr-input-bar input[type="text"]');
async function typeDraft(id, value) { await act(async () => Simulate.change(draftInput(id), { target: { value } })); }

test('multiple friend tabs isolate messages, drafts, sends and subscriptions without replacing the hall', async () => {
  const { unsubscribers } = await renderTwoFriends();
  await click(friendButton(friend.nickname));
  await typeDraft('test-friend', '給第一位好友');
  await click(friendButton('第二位好友'));
  await typeDraft('second-friend', '給第二位好友');
  expect(privatePane('test-friend').textContent).toContain('專屬訊息 test-friend_test-owner');
  expect(privatePane('test-friend').textContent).not.toContain('專屬訊息 second-friend');
  expect(container.querySelector('[data-workspace-pane="conversations"] [data-conversation="hall"]')).not.toBeNull();
  await click(friendButton(friend.nickname));
  expect(container.querySelectorAll(`[data-workspace-tabs] button[title="${friend.nickname}"]`)).toHaveLength(1);
  expect(draftInput('test-friend').value).toBe('給第一位好友');
  expect(draftInput('second-friend').value).toBe('給第二位好友');
  await click(privatePane('test-friend').querySelector('.sb'));
  expect(addDoc).toHaveBeenLastCalledWith(expect.objectContaining({ parts: ['private_chats', 'test-friend_test-owner', 'messages'] }), expect.objectContaining({ text: '給第一位好友' }));
  expect(draftInput('test-friend').value).toBe('');
  expect(draftInput('second-friend').value).toBe('給第二位好友');
  await click(container.querySelector(`[aria-label="關閉${friend.nickname}"]`));
  expect(privatePane('test-friend')).toBeNull();
  expect(draftInput('second-friend').value).toBe('給第二位好友');
  expect(unsubscribers.get('private_chats/test-friend_test-owner/messages')).toHaveBeenCalledTimes(1);
  expect(unsubscribers.get('private_chats/second-friend_test-owner/messages')).not.toHaveBeenCalled();
});

test('moving a friend tab to the second block preserves its draft and marks only visible chats read', async () => {
  const { listeners } = await renderTwoFriends();
  await click(friendButton(friend.nickname));
  await typeDraft('test-friend', '移動後保留');
  await click(friendButton('第二位好友'));
  setDoc.mockClear();
  await act(async () => listeners.get('private_chats/test-friend_test-owner')(snapshotDoc('summary', { unreadCount: { 'test-owner': 3 } })));
  expect(setDoc.mock.calls.some(([ref]) => ref.parts[1] === 'test-friend_test-owner')).toBe(false);
  const tab = container.querySelector(`[data-workspace-tabs="A"] button[title="${friend.nickname}"]`);
  const target = container.querySelector('[data-workspace-tabs="B"] .cr-blocktabs');
  target.getBoundingClientRect = () => ({ left: 400, right: 700, top: 0, bottom: 60, width: 300, height: 60 });
  await act(async () => { Simulate.mouseDown(tab, { button: 0, clientX: 50, clientY: 20, stopPropagation() {} }); await new Promise(resolve => setTimeout(resolve, 520)); });
  await act(async () => document.dispatchEvent(new window.MouseEvent('mousemove', { clientX: 600, clientY: 30 })));
  await act(async () => document.dispatchEvent(new window.MouseEvent('mouseup', { clientX: 600, clientY: 30 })));
  expect(privatePane('test-friend').closest('[data-workspace-block]').dataset.workspaceBlock).toBe('B');
  expect(privatePane('second-friend').style.display).toBe('flex');
  expect(draftInput('test-friend').value).toBe('移動後保留');
  expect(setDoc.mock.calls.some(([ref]) => ref.parts[1] === 'test-friend_test-owner')).toBe(true);
  await click(privatePane('test-friend').querySelector('.sb'));
  expect(addDoc).toHaveBeenLastCalledWith(expect.objectContaining({ parts: ['private_chats', 'test-friend_test-owner', 'messages'] }), expect.objectContaining({ text: '移動後保留' }));
});

test('in-flight attachments and stickers stay addressed to their original friend after another tab opens', async () => {
  await renderTwoFriends();
  await click(friendButton(friend.nickname));
  let finishUpload;
  uploadToR2.mockImplementationOnce(() => new Promise(resolve => { finishUpload = resolve; }));
  await act(async () => Simulate.change(privatePane('test-friend').querySelector('input[type="file"]'), { target: { files: [{ name: 'photo.png', type: 'image/png', size: 100 }], value: 'photo.png' } }));
  await click(friendButton('第二位好友'));
  await act(async () => finishUpload('https://example.test/photo.png'));
  expect(addDoc).toHaveBeenLastCalledWith(expect.objectContaining({ parts: ['private_chats', 'test-friend_test-owner', 'messages'] }), expect.objectContaining({ imageUrl: 'https://example.test/photo.png' }));
  await click(friendButton(friend.nickname));
  await click(privatePane('test-friend').querySelector('[aria-label="新增附件或表情"]'));
  await click([...document.querySelectorAll('button')].find(el => el.textContent.includes('表情／貼圖')));
  await click([...privatePane('test-friend').querySelectorAll('button')].find(el => el.textContent === '測試貼圖'));
  expect(addDoc).toHaveBeenLastCalledWith(expect.objectContaining({ parts: ['private_chats', 'test-friend_test-owner', 'messages'] }), expect.objectContaining({ stickerId: 'test-sticker' }));
  await click(friendButton('第二位好友'));
  expect(container.textContent).not.toContain('測試貼圖');
});

test('maximized hall tabs start hidden, reveal on upward wheel anywhere, hide downward, and restore in split view', async () => {
  window.innerWidth = 1440;
  await renderChat();
  const tab = container.querySelector('[data-workspace-tabs="A"] button[title="對話"]');
  const tabs = container.querySelector('[data-workspace-tabs="A"]');
  const hall = container.querySelector('[data-conversation="hall"]');
  expect(tabs.hidden).toBe(false);
  await act(async () => Simulate.doubleClick(tab));
  expect(tabs.hidden).toBe(true);
  const composer = container.querySelector('[data-workspace-pane="conversations"] input[type="text"]');
  await act(async () => Simulate.wheel(composer, { deltaY: -30, deltaX: 0 }));
  expect(tabs.hidden).toBe(true);
  await act(async () => Simulate.touchStart(hall, { touches: [{ clientY: 200 }] }));
  await act(async () => Simulate.touchMove(hall, { touches: [{ clientY: 240 }] }));
  expect(tabs.hidden).toBe(false);
  await act(async () => Simulate.touchMove(hall, { touches: [{ clientY: 180 }] }));
  expect(tabs.hidden).toBe(true);
  await act(async () => Simulate.touchEnd(hall));
  hall.scrollTop = 400;
  await act(async () => Simulate.scroll(hall));
  expect(tabs.hidden).toBe(true);
  await act(async () => Simulate.wheel(hall, { deltaY: -30, deltaX: 0 }));
  expect(tabs.hidden).toBe(false);
  hall.scrollTop = 600; // resizing/pinning must not undo the reveal
  await act(async () => Simulate.scroll(hall));
  expect(tabs.hidden).toBe(false);
  await act(async () => Simulate.wheel(hall, { deltaY: 30, deltaX: 0 }));
  expect(tabs.hidden).toBe(true);
  await act(async () => Simulate.focus(container.querySelector('[aria-label="顯示分頁列"]')));
  expect(tabs.hidden).toBe(false);
  await act(async () => Simulate.doubleClick(tab));
  expect(tabs.hidden).toBe(false);
  await act(async () => Simulate.wheel(hall, { deltaY: 30, deltaX: 0 }));
  expect(tabs.hidden).toBe(false);
});

test('failed private sends restore only that friend draft', async () => {
  await renderTwoFriends();
  await click(friendButton(friend.nickname));
  await typeDraft('test-friend', '保留失敗訊息');
  await click(friendButton('第二位好友'));
  await typeDraft('second-friend', '另一個草稿');
  addDoc.mockRejectedValueOnce(new Error('test network failure'));
  await click(privatePane('test-friend').querySelector('.sb'));
  expect(draftInput('test-friend').value).toBe('保留失敗訊息');
  expect(draftInput('second-friend').value).toBe('另一個草稿');
});

function selfNotesSnapshot(rows) {
  const docs = rows.map(({ pendingWrites, ...row }) => ({
    ...snapshotDoc(row.id, row),
    ...(typeof pendingWrites === 'boolean' ? { metadata: { hasPendingWrites: pendingWrites } } : {}),
  }));
  return { docs, docChanges: () => [], empty: docs.length === 0, size: docs.length };
}
function installSelfNotesFixtures({ rowsByUid = {}, friendRows } = {}) {
  const originalSnapshot = onSnapshot.getMockImplementation();
  const subscriptions = new Map();
  const owners = ['test-owner', 'other-owner'];
  onSnapshot.mockImplementation((ref, ...args) => {
    const path = ref.parts.join('/');
    const owner = owners.find(uid => path === `private_chats/${uid}_${uid}/messages`);
    if (ref.kind === 'collection' && owner) {
      // Only self-note listeners use the options overload. Keep all existing
      // non-self mock paths and callback signatures unchanged.
      const callback = typeof args[0] === 'function' ? args[0] : args[1];
      const options = typeof args[0] === 'function' ? undefined : args[0];
      const unsubscribe = jest.fn();
      const subscription = { callback, options, unsubscribe };
      subscriptions.set(owner, subscription);
      callback(selfNotesSnapshot(rowsByUid[owner] || []));
      return unsubscribe;
    }
    if (friendRows && ref.kind === 'collection' && path === 'private_chats/test-friend_test-owner/messages') {
      const callback = typeof args[0] === 'function' ? args[0] : args[1];
      callback(selfNotesSnapshot(friendRows));
      return () => {};
    }
    return originalSnapshot(ref, ...args);
  });
  return {
    subscriptions,
    emit: (uid, rows) => subscriptions.get(uid).callback(selfNotesSnapshot(rows)),
  };
}
const selfNotesThread = () => container.querySelector('[data-self-notes-conversation="true"]');
const selfNotesInput = () => selfNotesThread()?.querySelector('textarea[aria-label="筆記內容"]');
const selfNotesSend = () => selfNotesThread()?.querySelector('button[aria-label="傳送筆記"]');
async function showSelfNotesList(width) {
  if (width < 768 && !container.querySelector('[data-mobile-home-list]')) {
    const back = container.querySelector('.cr-mobile-topbar [aria-label="返回列表"]');
    await click(back || [...container.querySelectorAll('.cr-tabbar button')].find(node => node.textContent === '首頁'));
  }
  return container.querySelector(width < 768 ? '[data-mobile-home-list]' : '.cr-cal');
}
async function openSelfNotes(width = 1440) {
  const list = await showSelfNotesList(width);
  const entry = list.querySelector('[data-self-notes-entry]');
  expect(entry).not.toBeNull();
  await click(entry);
  expect(selfNotesThread()).not.toBeNull();
  return selfNotesThread();
}
function expectNoFriendListWrites() {
  for (const calls of [updateDoc.mock.calls, setDoc.mock.calls]) {
    expect(calls.some(([ref, data]) => ref.parts?.[0] === 'users' && Object.keys(data || {}).some(key => key === 'friends' || key.startsWith('friends.')))).toBe(false);
  }
}

test.each([375, 1440])('self notes at %ipx are a fixed virtual entry, not a friend or group invitation candidate', async width => {
  window.innerWidth = width;
  installSelfNotesFixtures();
  await renderChat();
  const list = await showSelfNotesList(width);
  const entries = [...list.querySelectorAll('[data-self-notes-entry]')];
  expect(entries).toHaveLength(1);
  expect(entries[0].textContent).toContain('自己（筆記）');
  expect([...list.querySelectorAll('.cr-nav-hdr-label')].some(node => node.textContent === '好友 1')).toBe(true);
  await click(entries[0]);
  expect(selfNotesThread()).not.toBeNull();
  expect(selfNotesThread().matches('[data-chat-surface]') || !!selfNotesThread().querySelector('[data-chat-surface]')).toBe(true);
  expect(container.querySelector('[data-conversation="private:test-owner"]')).not.toBeNull();
  const reopenedList = await showSelfNotesList(width);
  await click(reopenedList.querySelector('[title="建立群組"]'));
  const dialog = container.querySelector('.cr-modal-full');
  expect(dialog.textContent).toContain(friend.nickname);
  expect(dialog.textContent).not.toContain('自己（筆記）');
  expect(dialog.textContent).not.toContain(profile.nickname);
  expect(profile.friends).toEqual(['test-friend']);
  expectNoFriendListWrites();
  expect(addDoc).not.toHaveBeenCalled();
});

test.each([375, 1440])('self notes at %ipx preserve multiline Enter and save only to the owner self-chat without auto replies or unread increments', async width => {
  window.innerWidth = width;
  const harness = installSelfNotesFixtures();
  await renderChat(); await openSelfNotes(width);
  expect(harness.subscriptions.get('test-owner').options).toEqual({ includeMetadataChanges: true });
  expect(selfNotesThread().querySelector('.cr-input-bar').textContent).not.toContain('只有你自己可查看');
  expect(selfNotesThread().querySelector('.cr-input-bar').textContent).not.toContain('藍色雙勾表示已儲存');
  const input = selfNotesInput();
  expect(input).not.toBeNull();
  await act(async () => Simulate.change(input, { target: { value: 'First note line\nSecond note line' } }));
  const preventDefault = jest.fn();
  await act(async () => Simulate.keyDown(input, { key: 'Enter', shiftKey: false, preventDefault }));
  expect(preventDefault).not.toHaveBeenCalled();
  expect(input.value).toBe('First note line\nSecond note line');
  expect(addDoc).not.toHaveBeenCalled();
  await click(selfNotesSend());
  expect(addDoc).toHaveBeenCalledTimes(1);
  expect(addDoc).toHaveBeenCalledWith(expect.objectContaining({ parts: ['private_chats', 'test-owner_test-owner', 'messages'] }),
    expect.objectContaining({ senderId: 'test-owner', text: 'First note line\nSecond note line' }));
  expect(input.value).toBe('');
  const summaries = setDoc.mock.calls.filter(([ref]) => ref.parts?.join('/') === 'private_chats/test-owner_test-owner');
  for (const [, data] of summaries) expect(Object.values(data.unreadCount || {}).every(value => value === 0)).toBe(true);
  expectNoFriendListWrites();
});

test('self-note saved ticks follow explicit snapshot metadata and never treat unknown metadata as saved', async () => {
  window.innerWidth = 1440;
  const note = { id: 'self-metadata', senderId: 'test-owner', text: 'Check self-note metadata', createdAt: new Date('2026-10-25T08:00:00Z') };
  const harness = installSelfNotesFixtures({ rowsByUid: { 'test-owner': [{ ...note, pendingWrites: true }] } });
  await renderChat(); await openSelfNotes();
  expect(selfNotesThread().querySelector('[aria-label="已儲存"]')).toBeNull();
  expect(selfNotesThread().querySelector('[aria-label="儲存中"]')).not.toBeNull();
  await act(async () => harness.emit('test-owner', [{ ...note, pendingWrites: false }]));
  expect(selfNotesThread().querySelectorAll('[aria-label="已儲存"]')).toHaveLength(1);
  expect(selfNotesThread().querySelector('[aria-label="儲存中"]')).toBeNull();
  await act(async () => harness.emit('test-owner', [note]));
  expect(selfNotesThread().querySelector('[aria-label="已儲存"]')).toBeNull();
  expect(selfNotesThread().textContent).toContain(note.text);
});

test('ordinary friend messages do not receive self-note saved ticks from metadata', async () => {
  window.innerWidth = 1440;
  installSelfNotesFixtures({ friendRows: [{ id: 'ordinary-message', senderId: 'test-friend', text: 'Ordinary friend message', pendingWrites: false }] });
  await renderChat(); await click(friendButton(friend.nickname));
  expect(privatePane('test-friend').textContent).toContain('Ordinary friend message');
  expect(privatePane('test-friend').querySelector('[aria-label="已儲存"]')).toBeNull();
  expect(privatePane('test-friend').querySelector('[aria-label="儲存中"]')).toBeNull();
  expect(privatePane('test-friend').querySelector('[data-self-notes-conversation="true"]')).toBeNull();
});

test('a failed self-note save restores its multiline draft without claiming it was saved', async () => {
  window.innerWidth = 1440;
  installSelfNotesFixtures();
  await renderChat(); await openSelfNotes();
  await act(async () => Simulate.change(selfNotesInput(), { target: { value: 'Keep failed note\nKeep its second line' } }));
  addDoc.mockRejectedValueOnce(new Error('Synthetic self-note save failure'));
  await click(selfNotesSend());
  expect(selfNotesInput().value).toBe('Keep failed note\nKeep its second line');
  expect(selfNotesThread().querySelector('[aria-label="已儲存"]')).toBeNull();
  expect(addDoc).toHaveBeenCalledTimes(1);
});

test('self-note account switches detach old listeners and cannot display old messages or drafts for the new owner', async () => {
  window.innerWidth = 1440;
  const harness = installSelfNotesFixtures({ rowsByUid: {
    'test-owner': [{ id: 'first-note', senderId: 'test-owner', text: 'First owner private note', pendingWrites: false }],
    'other-owner': [{ id: 'second-note', senderId: 'other-owner', text: 'Second owner private note', pendingWrites: false }],
  } });
  await renderChat(); await openSelfNotes();
  expect(selfNotesThread().textContent).toContain('First owner private note');
  await act(async () => Simulate.change(selfNotesInput(), { target: { value: 'First owner unsaved draft' } }));
  const firstSubscription = harness.subscriptions.get('test-owner');
  await act(async () => root.render(<ChatRoom user={{ uid: 'other-owner', email: 'other@example.test' }} />));
  expect(firstSubscription.unsubscribe).toHaveBeenCalledTimes(1);
  await openSelfNotes();
  expect(container.querySelector('[data-conversation="private:other-owner"]')).not.toBeNull();
  expect(selfNotesThread().textContent).toContain('Second owner private note');
  expect(selfNotesThread().textContent).not.toContain('First owner private note');
  expect(selfNotesInput().value).toBe('');
  await act(async () => firstSubscription.callback(selfNotesSnapshot([{ id: 'late-note', senderId: 'test-owner', text: 'Late previous-owner note', pendingWrites: false }])));
  expect(selfNotesThread().textContent).not.toContain('Late previous-owner note');
  expect(selfNotesInput().value).toBe('');
  expectNoFriendListWrites();
});

const workspaceIds = () => [...container.querySelectorAll('[data-workspace-block]')].map(element => element.dataset.workspaceBlock);
const workspacePaneBlock = key => container.querySelector(`[data-workspace-pane="${key}"]`)?.closest('[data-workspace-block]')?.dataset.workspaceBlock;
const workspaceTabKeys = () => [...container.querySelectorAll('[data-workspace-pane]')].map(element => element.dataset.workspacePane);
const workspaceSettingsMenu = () => document.querySelector('[aria-label="設定"] .workspace-layout-settings');
async function openWorkspaceSettings() {
  if (!workspaceSettingsMenu()) await click(container.querySelector('.cr-sidebar [aria-label="設定選單"]'));
  expect(workspaceSettingsMenu()).not.toBeNull();
}
async function selectWorkspaceLayout(layout) {
  await openWorkspaceSettings();
  const radio = workspaceSettingsMenu().querySelector(`input[type="radio"][value="${layout}"]`);
  expect(radio).not.toBeNull();
  await act(async () => Simulate.change(radio, { target: { value: layout, checked: true } }));
}
async function setRetainedWorkspaceTabs(checked) {
  await openWorkspaceSettings();
  const checkbox = workspaceSettingsMenu().querySelector('input[type="checkbox"]');
  expect(checkbox).not.toBeNull();
  await act(async () => Simulate.change(checkbox, { target: { checked } }));
}
async function closeWorkspaceSettings() {
  await act(async () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
}

test('actual desktop settings switch single, split and quad layouts without changing either sidebar', async () => {
  window.innerWidth = 1440;
  await renderChat();
  const leftSidebar = container.querySelector('.cr-sidebar');
  const rightSidebar = container.querySelector('.cr-cal');
  expect(workspaceIds()).toEqual(['A', 'B']);
  await openWorkspaceSettings();
  expect(workspaceSettingsMenu().textContent).toContain('保留分頁功能');
  expect(workspaceSettingsMenu().querySelector('input[type="checkbox"]').checked).toBe(true);
  expect(workspaceSettingsMenu().querySelector('input[value="split"]').checked).toBe(true);
  await selectWorkspaceLayout('single');
  expect(workspaceIds()).toEqual(['A']);
  expect(workspacePaneBlock('conversations')).toBe('A');
  expect(workspacePaneBlock('feed')).toBe('A');
  expect(container.querySelector('.cr-main').style.gridTemplateColumns).toBe('minmax(0, 1fr)');
  await selectWorkspaceLayout('split');
  expect(workspaceIds()).toEqual(['A', 'B']);
  await selectWorkspaceLayout('quad');
  expect(workspaceIds()).toEqual(['A', 'B', 'C', 'D']);
  expect(container.querySelector('.cr-main').style.gridTemplateRows).toBe('repeat(2, minmax(0, 1fr))');
  expect(container.querySelector('.cr-main').style.gridTemplateColumns).toBe('repeat(2, minmax(0, 1fr))');
  expect(container.querySelector('.cr-sidebar')).toBe(leftSidebar);
  expect(container.querySelector('.cr-cal')).toBe(rightSidebar);
  expect(workspaceSettingsMenu().querySelector('input[value="quad"]').checked).toBe(true);
  await closeWorkspaceSettings();
  expect(workspaceSettingsMenu()).toBeNull();
});

test('quad pane pointer and keyboard focus route sidebar features into C and D', async () => {
  window.innerWidth = 1440;
  await renderChat();
  await selectWorkspaceLayout('quad');
  await closeWorkspaceSettings();
  await act(async () => Simulate.pointerDown(container.querySelector('[data-workspace-block="C"]'), { button: 0 }));
  await click([...container.querySelectorAll('.cr-sidebar button')].find(element => element.textContent.includes('行事曆')));
  expect(workspacePaneBlock('calendar')).toBe('C');
  expect(container.querySelector('[data-workspace-block="C"]').textContent).toContain('日曆測試內容');
  // Exercise the focus-capture path as well as the pointer path used for C.
  const paneD = container.querySelector('[data-workspace-block="D"]');
  await act(async () => Simulate.focus(paneD));
  await click([...container.querySelectorAll('.cr-sidebar button')].find(element => element.textContent.includes('音頻')));
  expect(workspacePaneBlock('audio')).toBe('D');
  expect(container.querySelector('[data-workspace-block="D"] [data-testid="audio-room"]')).not.toBeNull();
  await act(async () => Simulate.pointerDown(container.querySelector('[data-workspace-block="C"]'), { button: 0 }));
  await click([...container.querySelectorAll('.cr-sidebar button')].find(element => element.textContent.includes('音頻')));
  expect(workspacePaneBlock('audio')).toBe('D'); // Existing tabs activate, never duplicate.
  expect(workspaceTabKeys().filter(key => key === 'audio')).toHaveLength(1);
});

test('single, split and quad migration preserve opened private conversation tabs and selected content', async () => {
  await renderTwoFriends();
  await click(friendButton(friend.nickname));
  await click(friendButton('第二位好友'));
  const originalKeys = workspaceTabKeys();
  expect(originalKeys).toEqual(expect.arrayContaining(['conversations', 'feed', 'private:test-friend', 'private:second-friend']));
  await selectWorkspaceLayout('quad');
  await closeWorkspaceSettings();
  await act(async () => Simulate.pointerDown(container.querySelector('[data-workspace-block="D"]'), { button: 0 }));
  await click([...container.querySelectorAll('.cr-sidebar button')].find(element => element.textContent.includes('音頻')));
  await selectWorkspaceLayout('split');
  expect(workspacePaneBlock('audio')).toBe('B');
  expect(container.querySelector('[data-workspace-pane="audio"]').style.display).toBe('flex');
  await selectWorkspaceLayout('single');
  expect(workspacePaneBlock('audio')).toBe('A');
  expect(container.querySelector('[data-workspace-pane="audio"]').style.display).toBe('flex');
  for (const layout of ['quad', 'split', 'single']) {
    await selectWorkspaceLayout(layout);
    const keys = workspaceTabKeys();
    expect(keys).toHaveLength(originalKeys.length + 1);
    expect(new Set(keys)).toEqual(new Set([...originalKeys, 'audio']));
    expect(privatePane('test-friend').textContent).toContain('專屬訊息 test-friend_test-owner');
    expect(privatePane('second-friend').textContent).toContain('專屬訊息 second-friend_test-owner');
  }
  await closeWorkspaceSettings();
  await click(friendButton(friend.nickname));
  expect(privatePane('test-friend').style.display).toBe('flex');
  expect(container.querySelectorAll(`[data-workspace-tabs] button[title="${friend.nickname}"]`)).toHaveLength(1);
});

test('unchecking retained tabs removes all strips and reveal controls even after upward scrolling', async () => {
  window.innerWidth = 1440;
  await renderChat();
  await act(async () => Simulate.doubleClick(container.querySelector('[data-workspace-tabs="A"] button[title="對話"]')));
  expect(container.querySelector('[data-workspace-tabs="A"]').hidden).toBe(true);
  await setRetainedWorkspaceTabs(false);
  expect(container.querySelector('[data-workspace-tabs]')).toBeNull();
  expect(container.querySelector('[aria-label="顯示分頁列"]')).toBeNull();
  await closeWorkspaceSettings();
  const hall = container.querySelector('[data-conversation="hall"]');
  await act(async () => Simulate.wheel(hall, { deltaY: -60, deltaX: 0 }));
  await act(async () => Simulate.keyDown(hall, { key: 'Home' }));
  expect(container.querySelector('[data-workspace-tabs]')).toBeNull();
  expect(container.querySelector('[aria-label="顯示分頁列"]')).toBeNull();
  expect(workspaceTabKeys()).toEqual(expect.arrayContaining(['conversations', 'feed']));
  await setRetainedWorkspaceTabs(true);
  expect(container.querySelector('[data-workspace-tabs="A"]')).not.toBeNull();
  expect(container.querySelector('[aria-label="顯示分頁列"]')).not.toBeNull();
});

test('workspace preferences persist per UID across remount and do not overwrite another account', async () => {
  window.innerWidth = 1440;
  await renderChat();
  await selectWorkspaceLayout('quad');
  await setRetainedWorkspaceTabs(false);
  expect(JSON.parse(localStorage.getItem('cr-workspace-view:test-owner'))).toEqual({ layout: 'quad', keepTabs: false });
  expect(localStorage.getItem('cr-workspace-view:other-owner')).toBeNull();
  await act(async () => root.unmount());
  root = createRoot(container);
  await renderChat();
  expect(workspaceIds()).toEqual(['A', 'B', 'C', 'D']);
  expect(container.querySelector('[data-workspace-tabs]')).toBeNull();
  await act(async () => root.render(<ChatRoom user={{ uid: 'other-owner', email: 'other@example.test' }} />));
  expect(workspaceIds()).toEqual(['A', 'B']);
  expect(container.querySelector('[data-workspace-tabs]')).not.toBeNull();
  await selectWorkspaceLayout('single');
  expect(JSON.parse(localStorage.getItem('cr-workspace-view:other-owner'))).toEqual({ layout: 'single', keepTabs: true });
  expect(JSON.parse(localStorage.getItem('cr-workspace-view:test-owner'))).toEqual({ layout: 'quad', keepTabs: false });
  await act(async () => root.render(<ChatRoom user={{ uid: 'test-owner', email: 'test@example.test' }} />));
  expect(workspaceIds()).toEqual(['A', 'B', 'C', 'D']);
  expect(container.querySelector('[data-workspace-tabs]')).toBeNull();
});

test.each(['{broken JSON', '{"layout":"unknown","keepTabs":null}'])('corrupt workspace preference %s safely restores default split panes', async stored => {
  window.innerWidth = 1440;
  localStorage.setItem('cr-workspace-view:test-owner', stored);
  await renderChat();
  expect(workspaceIds()).toEqual(['A', 'B']);
  expect(container.querySelectorAll('[data-workspace-tabs]')).toHaveLength(2);
  expect(workspaceTabKeys()).toEqual(['conversations', 'feed']);
});
