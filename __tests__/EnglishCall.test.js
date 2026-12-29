import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import { onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import useEnglishCall from "../lib/useEnglishCall";
import { captureLessonMedia } from "../lib/englishMedia";

jest.mock("firebase/firestore", () => ({
  collection: (_, ...parts) => ({ parts, kind: "collection" }),
  doc: (parent, ...parts) => parts.length ? ({ parts, id: parts.at(-1), kind: "doc" }) : ({ parts: [...parent.parts, "call-test"], id: "call-test", kind: "doc" }),
  query: ref => ({ ...ref, kind: "query" }), where: () => ({}), serverTimestamp: () => ({}),
  onSnapshot: jest.fn(), setDoc: jest.fn(async () => {}), updateDoc: jest.fn(async () => {}), addDoc: jest.fn(async () => {}),
}));
jest.mock("../lib/englishMedia", () => ({ ...jest.requireActual("../lib/englishMedia"), captureLessonMedia: jest.fn() }));
let dom, root, value, stream, peers, listeners, unsubscribes;
const database = {};
function Harness({ enabled = true, uid = "student" }) { value = useEnglishCall({ db: database, uid, friendIds: ["teacher"], enabled }); return null; }
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost" }); global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  root = createRoot(document.getElementById("root")); listeners = []; unsubscribes = []; peers = [];
  stream = { getTracks: () => tracks }; const tracks = ["audio", "video"].map(kind => ({ kind, stop: jest.fn() }));
  captureLessonMedia.mockResolvedValue(stream);
  global.RTCPeerConnection = class {
    constructor() { this.addTrack = jest.fn(); this.close = jest.fn(); this.addIceCandidate = jest.fn(async () => {}); peers.push(this); }
    async createOffer() { return { type: "offer", sdp: "synthetic-offer" }; }
    async createAnswer() { return { type: "answer", sdp: "synthetic-answer" }; }
    async setLocalDescription(description) { this.localDescription = description; }
    async setRemoteDescription(description) { this.remoteDescription = description; }
  };
  onSnapshot.mockImplementation((ref, callback, error) => { listeners.push({ ref, callback, error }); const unsubscribe = jest.fn(); unsubscribes.push(unsubscribe); return unsubscribe; });
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close(); delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT; delete global.RTCPeerConnection; jest.clearAllMocks();
});
const render = async props => { await act(async () => root.render(<Harness {...props} />)); };
const snapshot = data => ({ exists: () => !!data, data: () => data });

test("feature disabled means no signaling reads, camera request or writes", async () => {
  await render({ enabled: false }); await act(async () => value.start("teacher"));
  expect(onSnapshot).not.toHaveBeenCalled(); expect(captureLessonMedia).not.toHaveBeenCalled(); expect(setDoc).not.toHaveBeenCalled();
});
test("caller only invites an existing friend, writes exactly two participants and handles an answer", async () => {
  await render(); await act(async () => value.start("stranger")); expect(setDoc).not.toHaveBeenCalled();
  await act(async () => value.start("teacher"));
  expect(setDoc).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ participants: ["student", "teacher"], status: "ringing", offer: { type: "offer", sdp: "synthetic-offer" } }));
  const listener = listeners.find(item => item.ref.kind === "doc");
  await act(async () => listener.callback(snapshot({ callerId: "student", status: "active", answer: { type: "answer", sdp: "synthetic-answer" } })));
  expect(peers[0].remoteDescription.type).toBe("answer");
  await act(async () => value.end());
  expect(peers[0].close).toHaveBeenCalled(); expect(stream.getTracks().every(track => track.stop.mock.calls.length === 1)).toBe(true);
  expect(updateDoc).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ status: "ended" }));
});
test("receiver requires explicit acceptance and expired invitations cannot open the camera", async () => {
  await render();
  const invitation = { id: "call-test", calleeId: "student", callerId: "teacher", status: "ringing", offer: { type: "offer", sdp: "offer" }, expiresAt: { toMillis: () => Date.now() + 60000 } };
  await act(async () => listeners[0].callback({ docs: [{ id: invitation.id, data: () => invitation }] }));
  expect(value.incoming).not.toBeNull(); expect(captureLessonMedia).not.toHaveBeenCalled();
  await act(async () => value.accept({ ...invitation, expiresAt: { toMillis: () => Date.now() - 1 } })); expect(captureLessonMedia).not.toHaveBeenCalled();
  await act(async () => value.accept(invitation));
  expect(updateDoc).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ status: "active", answer: { type: "answer", sdp: "synthetic-answer" } }));
});
test("early remote ICE waits for the answer, then is added without losing candidates", async () => {
  await render(); await act(async () => value.start("teacher"));
  const candidates = listeners.find(item => item.ref.parts.at(-1) === "candidates");
  await act(async () => candidates.callback({ docChanges: () => [{ type: "added", doc: { data: () => ({ senderId: "teacher", data: { candidate: "synthetic-ice" } }) } }] }));
  expect(peers[0].addIceCandidate).not.toHaveBeenCalled();
  await act(async () => listeners.find(item => item.ref.kind === "doc").callback(snapshot({ callerId: "student", status: "active", answer: { type: "answer", sdp: "answer" } })));
  expect(peers[0].addIceCandidate).toHaveBeenCalledWith({ candidate: "synthetic-ice" });
});
test("permission denial clears preparing state; cancellation during capture stops late tracks", async () => {
  await render(); captureLessonMedia.mockRejectedValueOnce({ name: "NotAllowedError" });
  await act(async () => value.start("teacher")); expect(value.call).toBeNull(); expect(value.error).toContain("權限");
  let resolveCapture, pending;
  captureLessonMedia.mockImplementationOnce(() => new Promise(resolve => { resolveCapture = resolve; }));
  await act(async () => { pending = value.start("teacher"); });
  await act(async () => value.end());
  await act(async () => { resolveCapture(stream); await pending; });
  expect(setDoc).not.toHaveBeenCalled(); expect(value.localStream).toBeNull(); expect(stream.getTracks().every(track => track.stop.mock.calls.length === 1)).toBe(true);
});
test("unmount unsubscribes signaling, closes peer and stops every media track", async () => {
  await render(); await act(async () => value.start("teacher"));
  await act(async () => root.unmount());
  expect(unsubscribes.every(unsubscribe => unsubscribe.mock.calls.length === 1)).toBe(true);
  expect(peers[0].close).toHaveBeenCalledTimes(1); expect(stream.getTracks().every(track => track.stop.mock.calls.length === 1)).toBe(true);
});
