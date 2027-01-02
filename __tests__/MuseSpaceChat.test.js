import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import MuseSpaceChat from "../components/MuseSpaceChat";

let userSnapshotCb = null;
const mockOnSnapshot = jest.fn((ref, cb) => {
  if (ref?.__kind === "userDoc") {
    userSnapshotCb = cb;
    cb({ exists: () => true, data: () => ({ mcpTokenVersion: ref.__ver ?? 0 }) });
  } else {
    cb({ docs: [] });
  }
  return () => {};
});

jest.mock("../lib/firebase", () => ({
  auth: { currentUser: { uid: "u1" } },
  db: {},
}));
jest.mock("firebase/firestore", () => ({
  addDoc: jest.fn(),
  collection: jest.fn(() => ({ __kind: "messagesCol" })),
  doc: jest.fn((_db, col, id) => ({ __kind: col === "users" ? "userDoc" : "other", id })),
  getDoc: jest.fn(async () => ({ exists: () => true, data: () => ({ mcpTokenVersion: 0 }) })),
  updateDoc: jest.fn(),
  limitToLast: jest.fn(),
  onSnapshot: (...args) => mockOnSnapshot(...args),
  orderBy: jest.fn(),
  query: jest.fn(() => ({ __kind: "messagesQuery" })),
  serverTimestamp: jest.fn(),
}));

let dom, root, host;
beforeEach(() => {
  userSnapshotCb = null;
  mockOnSnapshot.mockClear();
  dom = new JSDOM("<div id='root'></div>", { pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLElement.prototype.scrollIntoView = jest.fn();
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

test("blurs Muse pane with centered + button when API is not connected, opens API modal on click, and clears blur once connected", async () => {
  await act(async () => root.render(<MuseSpaceChat uid="u1" myProfile={{ nickname: "測試", mcpTokenVersion: 0 }} isMobile={false} />));

  const musePane = host.querySelector('[data-muse-pane="api"]');
  expect(musePane.getAttribute("data-muse-api-connected")).toBe("false");
  expect(musePane.querySelector("[data-muse-pane-inner]").style.filter).toBe("blur(4px)");

  const plusBtn = musePane.querySelector("[data-muse-api-connect-btn]");
  expect(plusBtn).not.toBeNull();

  // Click + -> opens Muse MCP Connector modal
  await act(async () => Simulate.click(plusBtn));
  const modal = document.body.querySelector('[role="dialog"][aria-label="Muse MCP 連接器設定"]');
  expect(modal).not.toBeNull();

  // Simulate Firestore updating mcpTokenVersion > 0 after key generation
  await act(async () => {
    userSnapshotCb?.({ exists: () => true, data: () => ({ mcpTokenVersion: 1798915000000 }) });
  });

  expect(musePane.getAttribute("data-muse-api-connected")).toBe("true");
  expect(musePane.querySelector("[data-muse-pane-inner]").style.filter).toBe("none");
  expect(musePane.querySelector("[data-muse-api-connect-btn]")).toBeNull();
});
