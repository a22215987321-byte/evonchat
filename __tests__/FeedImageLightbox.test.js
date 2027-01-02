import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import { PostCard } from "../components/Feed";

jest.mock("next/router", () => ({ useRouter: () => ({}) }));
jest.mock("next/link", () => ({ __esModule: true, default: ({ href, children, ...rest }) => <a href={href} {...rest}>{children}</a> }));
jest.mock("../lib/firebase", () => ({ auth: { currentUser: { uid: "me" } }, db: {} }));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  addDoc: jest.fn(),
  onSnapshot: jest.fn(() => () => {}),
  query: jest.fn(),
  orderBy: jest.fn(),
  doc: jest.fn(),
  updateDoc: jest.fn(),
  deleteDoc: jest.fn(),
  arrayUnion: jest.fn(),
  arrayRemove: jest.fn(),
  serverTimestamp: jest.fn(),
}));

let dom, root, host;
beforeEach(() => {
  dom = new JSDOM("<div id='root'></div>", { pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.getElementById("root");
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

const post = {
  id: "p1",
  userId: "u1",
  userNickname: "測試者",
  userAvatar: "😊",
  text: "雙圖測試",
  imageUrls: ["/img-1.jpg", "/img-2.jpg"],
  likes: [],
  bookmarks: [],
  createdAt: new Date("2027-01-03"),
};

test("clicking a feed image opens a centered portal lightbox, navigates images, and closes on backdrop or Escape", async () => {
  await act(async () => root.render(<PostCard post={post} myUid="me" />));

  const secondTile = host.querySelector('[aria-label="放大檢視第 2 張圖片"]');
  expect(secondTile).not.toBeNull();

  await act(async () => Simulate.click(secondTile));

  const dialog = document.body.querySelector('[role="dialog"][aria-label="圖片放大預覽"]');
  expect(dialog).not.toBeNull();
  expect(dialog.querySelector("img").getAttribute("src")).toBe("/img-2.jpg");
  expect(dialog.textContent).toContain("2 / 2");

  // Navigate to previous image
  const prevBtn = dialog.querySelector('[aria-label="上一張圖片"]');
  await act(async () => Simulate.click(prevBtn));
  expect(dialog.querySelector("img").getAttribute("src")).toBe("/img-1.jpg");
  expect(dialog.textContent).toContain("1 / 2");

  // Clicking the image itself does NOT close the lightbox
  await act(async () => Simulate.click(dialog.querySelector("img")));
  expect(document.body.querySelector('[role="dialog"][aria-label="圖片放大預覽"]')).not.toBeNull();

  // Clicking backdrop closes lightbox
  await act(async () => Simulate.click(dialog));
  expect(document.body.querySelector('[role="dialog"][aria-label="圖片放大預覽"]')).toBeNull();

  // Single image opens and closes on Escape
  await act(async () => root.render(<PostCard post={{ ...post, imageUrls: ["/only.jpg"] }} myUid="me" />));
  const singleImg = host.querySelector('img[alt="貼文圖片"]');
  await act(async () => Simulate.click(singleImg));
  expect(document.body.querySelector('[role="dialog"][aria-label="圖片放大預覽"] img').getAttribute("src")).toBe("/only.jpg");
  await act(async () => {
    document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  });
  expect(document.body.querySelector('[role="dialog"][aria-label="圖片放大預覽"]')).toBeNull();
});
