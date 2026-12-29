import React, { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import FeedApp, { FeedComposerDialog, FeedToolbar } from "../components/Feed";
import { addDoc, onSnapshot } from "firebase/firestore";
import { uploadToR2 } from "../lib/uploadToR2";
import { toast } from "../lib/toast";

jest.mock("../lib/firebase", () => ({ auth: { currentUser: { uid: "me" } }, db: {} }));
jest.mock("firebase/firestore", () => ({
  collection: (_db, ...parts) => ({ path: parts.join("/") }),
  doc: (_db, ...parts) => ({ path: parts.join("/") }),
  query: ref => ref, orderBy: jest.fn(), onSnapshot: jest.fn(), addDoc: jest.fn(),
  updateDoc: jest.fn(), deleteDoc: jest.fn(), arrayUnion: jest.fn(), arrayRemove: jest.fn(),
  serverTimestamp: () => ({ serverTimestamp: true }),
}));
jest.mock("../lib/uploadToR2", () => ({ uploadToR2: jest.fn() }));
jest.mock("../lib/toast", () => ({ toast: jest.fn() }));
jest.mock("../components/PostComments", () => ({ Avatar: () => <span>avatar</span>, CommentSection: () => null }));
jest.mock("../components/ThemeToggle", () => () => null);
jest.mock("../components/MobileTabBarLayout", () => () => null);
jest.mock("../components/VideoPlayer", () => () => null);
jest.mock("../components/SharePostModal", () => () => null);
jest.mock("../components/media-editor/MediaAttachPreview", () => ({ media }) => (
  <div data-testid="media-preview">
    {media.imageFiles.map(file => <span key={file.name}>{file.name}</span>)}
    {media.audioFile && <span>{media.audioFile.name}</span>}
    {media.videoFile && <span>{media.videoFile.name}</span>}
  </div>
));

const profile = { uid: "me", nickname: "測試朋友", avatar: "😊", color: "#123456", friends: [] };
let dom, root, host;

beforeEach(() => {
  jest.clearAllMocks();
  dom = new JSDOM("<div id='root'></div><button id='outside'>outside</button>", { pretendToBeVisual: true, url: "http://localhost" });
  global.window = dom.window;
  global.document = dom.window.document;
  global.File = dom.window.File;
  global.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
  window.innerWidth = 390;
  window.innerHeight = 844;
  URL.createObjectURL = jest.fn(() => "blob:preview");
  URL.revokeObjectURL = jest.fn();
  host = document.getElementById("root");
  root = createRoot(host);
  onSnapshot.mockImplementation((ref, next) => {
    if (ref.path === "users/me") next({ exists: () => true, data: () => profile });
    else next({ docs: [], size: 0 });
    return () => {};
  });
  addDoc.mockResolvedValue({ id: "created-post" });
  uploadToR2.mockResolvedValue("/attached.jpg");
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks();
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.File;
  delete global.requestAnimationFrame;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

const renderFeed = async (props = {}) => { await act(async () => root.render(<FeedApp user={{ uid: "me" }} embedded {...props} />)); };
const click = async element => { expect(element).not.toBeNull(); await act(async () => Simulate.click(element)); };
const trigger = () => document.querySelector('button[aria-label="發布貼文"]');
const dialog = () => document.querySelector('[role="dialog"][aria-label="發布貼文"]');
const textarea = () => dialog().querySelector("textarea");
const send = () => [...dialog().querySelectorAll("button")].find(element => element.textContent === "發佈");
const openComposer = async () => click(trigger());
const changeText = async value => { await act(async () => Simulate.change(textarea(), { target: { value } })); };
const key = async (name, options = {}) => { await act(async () => document.activeElement.dispatchEvent(new window.KeyboardEvent("keydown", { key: name, bubbles: true, ...options }))); };

test("toolbar places optional sidebar, search, compact sorting and publish controls in one group", async () => {
  const onSearchChange = jest.fn(), onSortChange = jest.fn(), onCompose = jest.fn(), onOpenSidebar = jest.fn();
  await act(async () => root.render(<FeedToolbar searchQuery="" onSearchChange={onSearchChange} sortMode="latest" onSortChange={onSortChange} onCompose={onCompose} onOpenSidebar={onOpenSidebar} />));
  const search = host.querySelector('input[aria-label="搜尋貼文"]');
  const sort = host.querySelector('select[aria-label="貼文排序"]');
  expect([...sort.options].map(option => [option.value, option.textContent])).toEqual([["latest", "最新"], ["hot", "熱門"]]);
  expect(sort.parentElement).toBe(trigger().parentElement);
  expect(search.parentElement.parentElement).toBe(sort.parentElement);
  await act(async () => Simulate.change(search, { target: { value: "朋友" } }));
  await act(async () => Simulate.change(sort, { target: { value: "hot" } }));
  await click(trigger());
  await click(host.querySelector('button[aria-label="顯示左側功能頁"]'));
  expect(onSearchChange).toHaveBeenCalledWith("朋友");
  expect(onSortChange).toHaveBeenCalledWith("hot");
  expect(onCompose).toHaveBeenCalledTimes(1);
  expect(onOpenSidebar).toHaveBeenCalledTimes(1);
});

test("dialog is a body portal, traps keyboard focus, ignores IME Escape and restores the trigger and scrolling", async () => {
  await renderFeed();
  trigger().focus();
  document.body.style.overflow = "auto";
  expect(dialog()).toBeNull();
  await openComposer();
  const modal = dialog();
  expect(modal.parentElement.parentElement).toBe(document.body);
  expect(modal.parentElement.dataset.disableDrawerSwipe).toBe("true");
  expect(document.body.style.overflow).toBe("hidden");
  expect(document.activeElement).toBe(textarea());
  await key("Tab", { shiftKey: true });
  expect(document.activeElement.getAttribute("aria-label")).toBe("關閉發布視窗");
  await key("Tab", { shiftKey: true });
  expect(document.activeElement.textContent).toContain("加入圖片");
  await act(async () => document.getElementById("outside").focus());
  expect(document.activeElement).toBe(textarea());
  await key("Escape", { isComposing: true });
  expect(dialog()).toBe(modal);
  await key("Escape");
  expect(dialog()).toBeNull();
  expect(document.activeElement).toBe(trigger());
  expect(document.body.style.overflow).toBe("auto");
});

test("close button and backdrop retain text, attachments and the privacy choice for reopening", async () => {
  await renderFeed();
  await openComposer();
  await changeText("保留草稿 #生活分享");
  await click(dialog().querySelector('button[aria-label="貼文可見範圍"]'));
  await click([...document.querySelectorAll('[aria-label="選擇貼文可見範圍"] button')].find(element => element.textContent.includes("僅自己")));
  const file = new File(["jpeg"], "draft.jpg", { type: "image/jpeg" });
  await act(async () => Simulate.change(dialog().querySelector('input[type="file"]'), { target: { files: [file], value: "" } }));
  await click(dialog().querySelector('button[aria-label="關閉發布視窗"]'));
  await openComposer();
  expect(textarea().value).toBe("保留草稿 #生活分享");
  expect(dialog().textContent).toContain("draft.jpg");
  expect(dialog().querySelector('button[aria-label="貼文可見範圍"]').textContent).toContain("僅自己");
  await click(textarea());
  expect(dialog()).not.toBeNull();
  await click(dialog().parentElement);
  expect(dialog()).toBeNull();
  expect(addDoc).not.toHaveBeenCalled();
  expect(uploadToR2).not.toHaveBeenCalled();
});

test("Escape first dismisses the privacy popup and then dismisses the composer", async () => {
  await renderFeed();
  await openComposer();
  const privacy = dialog().querySelector('button[aria-label="貼文可見範圍"]');
  await click(privacy);
  expect(document.querySelector('[aria-label="選擇貼文可見範圍"]')).not.toBeNull();
  await key("Escape");
  expect(document.querySelector('[aria-label="選擇貼文可見範圍"]')).toBeNull();
  expect(document.activeElement).toBe(privacy);
  expect(dialog()).not.toBeNull();
  await key("Escape");
  expect(dialog()).toBeNull();
});

test("an in-progress upload survives dismissal, prevents duplicate publishing and closes after the original post succeeds", async () => {
  let finishUpload;
  uploadToR2.mockImplementation(() => new Promise(resolve => { finishUpload = resolve; }));
  await renderFeed();
  await openComposer();
  await changeText("發布原本的內容");
  await click(dialog().querySelector('button[aria-label="貼文可見範圍"]'));
  await click([...document.querySelectorAll('[aria-label="選擇貼文可見範圍"] button')].find(element => element.textContent.includes("好友可見")));
  const file = new File(["jpeg"], "upload.jpg", { type: "image/jpeg" });
  await act(async () => Simulate.change(dialog().querySelector('input[type="file"]'), { target: { files: [file], value: "" } }));
  const sendButton = send();
  await act(async () => { Simulate.click(sendButton); Simulate.click(sendButton); });
  expect(uploadToR2).toHaveBeenCalledTimes(1);
  expect(dialog().querySelector("fieldset").disabled).toBe(true);
  await click(dialog().querySelector('button[aria-label="關閉發布視窗"]'));
  await openComposer();
  expect(dialog().textContent).toContain("發佈中");
  expect(textarea().matches(":disabled")).toBe(true);
  expect(addDoc).not.toHaveBeenCalled();
  await act(async () => { finishUpload("/upload.jpg"); });
  expect(addDoc).toHaveBeenCalledTimes(1);
  expect(addDoc.mock.calls[0][1]).toMatchObject({
    userId: "me", text: "發布原本的內容", visibility: "friends", imageUrl: "/upload.jpg", imageUrls: ["/upload.jpg"],
    videoUrl: null, audioUrl: null, bookmarks: [], audioBookmarks: [], createdAt: { serverTimestamp: true },
  });
  expect(dialog()).toBeNull();
  await openComposer();
  expect(textarea().value).toBe("");
  expect(dialog().textContent).not.toContain("upload.jpg");
  expect(dialog().querySelector('button[aria-label="貼文可見範圍"]').textContent).toContain("公開");
});

test("IME confirmation and textarea Enter do not publish, while a failed upload keeps the draft for retry", async () => {
  await renderFeed();
  await openComposer();
  await changeText("中文輸入草稿");
  await act(async () => Simulate.compositionStart(textarea()));
  await click(send());
  await key("Enter", { isComposing: true });
  expect(addDoc).not.toHaveBeenCalled();
  await act(async () => Simulate.compositionEnd(textarea()));
  await key("Enter");
  expect(addDoc).not.toHaveBeenCalled();
  const file = new File(["mp3"], "draft.mp3", { type: "audio/mpeg" });
  await act(async () => Simulate.change(dialog().querySelector('input[type="file"]'), { target: { files: [file], value: "" } }));
  uploadToR2.mockRejectedValueOnce(new Error("network failure"));
  await click(send());
  expect(dialog()).not.toBeNull();
  expect(textarea().value).toBe("中文輸入草稿");
  expect(dialog().textContent).toContain("draft.mp3");
  expect(textarea().disabled).toBe(false);
  expect(toast).toHaveBeenCalledWith("網絡錯誤，請稍後再試");
  await click(send());
  expect(addDoc.mock.calls[0][1]).toMatchObject({ text: "中文輸入草稿", audioUrl: "/attached.jpg", imageUrls: [], videoUrl: null });
  expect(dialog()).toBeNull();
});

test("dialog adjusts to the visual viewport and releases its listeners and scroll lock when the feed unmounts", async () => {
  const viewport = new window.EventTarget();
  viewport.height = 460;
  viewport.offsetTop = 10;
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  await renderFeed();
  await openComposer();
  const overlay = dialog().parentElement;
  expect(overlay.style.getPropertyValue("--feed-viewport-height")).toBe("460px");
  viewport.height = 360;
  await act(async () => viewport.dispatchEvent(new window.Event("resize")));
  expect(overlay.style.getPropertyValue("--feed-viewport-height")).toBe("360px");
  await act(async () => root.render(<div>其他頁面</div>));
  expect(dialog()).toBeNull();
  expect(document.body.style.overflow).toBe("");
  await act(async () => viewport.dispatchEvent(new window.Event("resize")));
  expect(document.body.style.overflow).toBe("");
});

test("the pure dialog UI can preview synthetic content without mounting Feed's data listeners", async () => {
  const onClose = jest.fn();
  const triggerRef = createRef();
  triggerRef.current = document.getElementById("outside");
  await act(async () => root.render(<FeedComposerDialog open onClose={onClose} triggerRef={triggerRef}><textarea aria-label="預覽草稿" defaultValue="預覽內容" /></FeedComposerDialog>));
  expect(dialog().textContent).toContain("發布貼文");
  expect(document.activeElement.getAttribute("aria-label")).toBe("關閉發布視窗");
  expect(onSnapshot).not.toHaveBeenCalled();
  expect(addDoc).not.toHaveBeenCalled();
  await click(dialog().querySelector('button[aria-label="關閉發布視窗"]'));
  expect(onClose).toHaveBeenCalledTimes(1);
});
