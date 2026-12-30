import React, { act, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import { AudioQueuePlayer, PlaybackModeMenu } from "../components/AudioQueuePlayer";
import FloatingAudioPlayer from "../components/FloatingAudioPlayer";
import { setPlaybackMode, usePlaybackMode } from "../lib/useAudioPlayback";

const tracks = [0, 1, 2].map(i => ({ id: `t${i}`, text: `測試歌曲 ${i + 1}`, userNickname: "測試帳號", audioUrl: `/test-${i}.mp3` }));
let dom, root, host, handlers, play, pause, navigatorDescriptor;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost" });
  global.window = dom.window; global.document = dom.window.document;
  global.localStorage = dom.window.localStorage; global.IS_REACT_ACT_ENVIRONMENT = true;
  navigatorDescriptor = Object.getOwnPropertyDescriptor(global, "navigator");
  Object.defineProperty(global, "navigator", { value: dom.window.navigator, configurable: true });
  global.MediaMetadata = class { constructor(values) { Object.assign(this, values); } };
  handlers = {};
  Object.defineProperty(navigator, "mediaSession", { value: { setActionHandler: jest.fn((action, handler) => { handlers[action] = handler; }), setPositionState: jest.fn() }, configurable: true });
  const proto = dom.window.HTMLMediaElement.prototype;
  Object.defineProperties(proto, {
    paused: { configurable: true, get() { return this._paused !== false; } },
    ended: { configurable: true, get() { return this._ended || false; } },
    duration: { configurable: true, get() { return 90; } },
  });
  play = jest.spyOn(proto, "play").mockImplementation(function () { this._paused = false; this._ended = false; this.dispatchEvent(new window.Event("play")); return Promise.resolve(); });
  pause = jest.spyOn(proto, "pause").mockImplementation(function () { this._paused = true; this.dispatchEvent(new window.Event("pause")); });
  setPlaybackMode("sequence");
  host = document.getElementById("root"); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers(); jest.restoreAllMocks(); dom.window.close();
  if (navigatorDescriptor) Object.defineProperty(global, "navigator", navigatorDescriptor); else delete global.navigator;
  delete global.window; delete global.document; delete global.localStorage; delete global.MediaMetadata; delete global.IS_REACT_ACT_ENVIRONMENT;
});
const click = async selector => act(async () => host.querySelector(selector).click());
const pointer = (element, name, y) => {
  const event = new window.Event(name, { bubbles: true, cancelable: true });
  Object.assign(event, { clientY: y, pointerId: 1, pointerType: "touch", button: 0 });
  element.dispatchEvent(event);
};

test("tapping the second row stays at its original position; replay uses the same audio and position", async () => {
  const reorder = jest.fn();
  await act(async () => root.render(<AudioQueuePlayer tracks={tracks} onReorder={reorder} />));
  const row = host.querySelector('[data-audio-row="t1"]');
  await act(async () => { pointer(row.querySelector("button"), "pointerdown", 130); pointer(row.querySelector("button"), "pointerup", 130); });
  expect(row.style.top).toBe("68px");
  expect(row.style.touchAction).toBe("pan-y");
  expect(reorder).not.toHaveBeenCalled();
  await click('[aria-label="播放 測試歌曲 2"]');
  const audio = host.querySelector("audio"); audio.currentTime = 12;
  await click('[aria-label="暫停 測試歌曲 2"]');
  await click('[aria-label="播放 測試歌曲 2"]');
  expect(host.querySelector("audio")).toBe(audio);
  expect(audio.currentTime).toBe(12);
  expect(row.style.top).toBe("68px");
  expect(play).toHaveBeenCalledTimes(2);
  expect(navigator.mediaSession.playbackState).toBe("playing");
});

test("native repeat-one, sequence advance and lock-screen controls are wired", async () => {
  await act(async () => root.render(<AudioQueuePlayer tracks={tracks} />));
  await click('[aria-label="播放 測試歌曲 1"]');
  const audio = host.querySelector("audio");
  await click('[aria-label="單曲循環"]');
  expect(audio.loop).toBe(true);
  await act(async () => audio.dispatchEvent(new window.Event("ended")));
  expect(audio.getAttribute("src")).toBe("/test-0.mp3");
  await click('[aria-label="單曲循環"]');
  await act(async () => { audio.dispatchEvent(new window.Event("ended")); expect(audio.getAttribute("src")).toBe("/test-1.mp3"); });
  await act(async () => handlers.nexttrack());
  expect(audio.getAttribute("src")).toBe("/test-2.mp3");
  expect(handlers.nexttrack).toBeNull();
  await act(async () => handlers.previoustrack());
  await act(async () => handlers.seekto({ seekTime: 999 }));
  expect(audio.currentTime).toBe(90);
  await act(async () => handlers.pause());
  expect(navigator.mediaSession.playbackState).toBe("paused");
  await act(async () => handlers.play());
  expect(navigator.mediaSession.playbackState).toBe("playing");
  expect(navigator.mediaSession.metadata.title).toBe("測試歌曲 2");
});

test("long press initializes drag at the correct row, supports cancel, then commits only a completed drag", async () => {
  jest.useFakeTimers();
  const reorder = jest.fn();
  await act(async () => root.render(<AudioQueuePlayer tracks={tracks} onReorder={reorder} />));
  const handle = host.querySelector('[aria-label="長按排序 測試歌曲 2"]');
  await act(async () => pointer(handle, "pointerdown", 100));
  expect(host.querySelector('[data-audio-row="t1"]').style.top).toBe("68px");
  await act(async () => jest.advanceTimersByTime(350));
  expect(host.querySelector('[data-audio-row="t1"]').style.top).toBe("68px");
  await act(async () => pointer(handle, "pointermove", 168));
  await act(async () => pointer(handle, "pointercancel", 168));
  expect(reorder).not.toHaveBeenCalled();
  expect(host.querySelector('[data-audio-row="t1"]').style.top).toBe("68px");
  await act(async () => pointer(handle, "pointerdown", 100));
  await act(async () => jest.advanceTimersByTime(350));
  await act(async () => pointer(handle, "pointermove", 168));
  await act(async () => pointer(handle, "pointerup", 168));
  expect(reorder.mock.calls[0][0].map(t => t.id)).toEqual(["t0", "t2", "t1"]);
  expect(play).not.toHaveBeenCalled();
  await act(async () => root.render(<AudioQueuePlayer tracks={[...tracks]} onReorder={reorder} />));
  expect(host.querySelector('[data-audio-row="t1"]').style.top).toBe("136px");
});

test("quick swipe on sort handle cancels the hold and does not reorder or play", async () => {
  jest.useFakeTimers(); const reorder = jest.fn();
  await act(async () => root.render(<AudioQueuePlayer tracks={tracks} onReorder={reorder} />));
  const handle = host.querySelector('[aria-label="長按排序 測試歌曲 3"]');
  await act(async () => { pointer(handle, "pointerdown", 180); pointer(handle, "pointermove", 160); });
  await act(async () => jest.advanceTimersByTime(500));
  await act(async () => pointer(handle, "pointerup", 160));
  expect(host.querySelector('[data-audio-row="t2"]').style.top).toBe("136px");
  expect(reorder).not.toHaveBeenCalled(); expect(play).not.toHaveBeenCalled();
});

test("reordering or rerendering cannot reload or restart the current source", async () => {
  await act(async () => root.render(<AudioQueuePlayer tracks={tracks} />));
  await click('[aria-label="播放 測試歌曲 2"]');
  const audio = host.querySelector("audio"); audio.currentTime = 24;
  await act(async () => root.render(<AudioQueuePlayer tracks={[tracks[1], tracks[0], tracks[2]]} />));
  expect(audio.currentTime).toBe(24); expect(play).toHaveBeenCalledTimes(1);
  await act(async () => audio.dispatchEvent(new window.Event("ended")));
  expect(audio.getAttribute("src")).toBe("/test-0.mp3");
});

test("a rejected play is visible and a second explicit tap retries", async () => {
  play.mockRejectedValueOnce(new Error("NotAllowedError"));
  await act(async () => root.render(<AudioQueuePlayer tracks={tracks} />));
  await click('[aria-label="播放 測試歌曲 1"]');
  expect(host.querySelector('[role="alert"]').textContent).toContain("請返回此頁再按播放");
  await click('[aria-label="播放 測試歌曲 1"]');
  expect(host.querySelector('[role="alert"]')).toBeNull();
  expect(play).toHaveBeenCalledTimes(2);
});

test("floating player is mounted before the first click; close, reopen and second song reuse it", async () => {
  function Harness() {
    const ref = useRef(null), [queue, setQueue] = useState([]);
    return <><button id="start" onClick={() => { setQueue(tracks); ref.current.playQueue(tracks, 1); }}>start</button>
      <FloatingAudioPlayer ref={ref} tracks={queue} onClose={() => setQueue([])} /></>;
  }
  await act(async () => root.render(<Harness />));
  const audio = host.querySelector("audio");
  expect(host.querySelector('[data-floating-audio]')).toBeNull();
  await click("#start");
  expect(audio.volume).toBe(1); // Missing saved volume must not become Number(null) === 0.
  expect(audio.getAttribute("src")).toBe("/test-1.mp3");
  await click('[aria-label="下一首"]');
  expect(audio.getAttribute("src")).toBe("/test-2.mp3");
  await click('[aria-label="關閉"]');
  expect(handlers.play).toBeNull();
  await click("#start");
  expect(host.querySelector("audio")).toBe(audio);
  expect(navigator.mediaSession.playbackState).toBe("playing");
});

test("playback mode menus share the actual player state", async () => {
  function Menu() { const [mode, change] = usePlaybackMode(); return <PlaybackModeMenu value={mode} onChange={change} />; }
  await act(async () => root.render(<><Menu /><AudioQueuePlayer tracks={tracks} /></>));
  await click('[aria-label="播放 測試歌曲 1"]');
  await click('[aria-label="播放模式"]');
  const option = [...document.querySelectorAll('[role="menuitemradio"]')].find(el => el.textContent.includes("單曲循環"));
  await act(async () => option.click());
  expect(host.querySelector("audio").loop).toBe(true);
  expect(host.querySelector('[aria-label="播放模式"]').textContent).toContain("單曲循環");
});

test("background playback avoids display:none and keeps mediaSession playing across track transitions", async () => {
  const states = [];
  let state = "none";
  Object.defineProperty(navigator.mediaSession, "playbackState", {
    configurable: true,
    get() { return state; },
    set(next) { state = next; states.push(next); },
  });
  await act(async () => root.render(<AudioQueuePlayer tracks={tracks} />));
  const audio = host.querySelector("audio");
  expect(audio.style.display).not.toBe("none");
  expect(audio.getAttribute("preload")).toBe("auto");
  await click('[aria-label="播放 測試歌曲 1"]');
  states.length = 0;
  await act(async () => audio.dispatchEvent(new window.Event("ended")));
  expect(audio.getAttribute("src")).toBe("/test-1.mp3");
  expect(states).not.toContain("paused");
  expect(navigator.mediaSession.playbackState).toBe("playing");
});
