import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import BoardCanvas from "../components/board-game/BoardCanvas";
import { createTownScene } from "../components/board-game/townScene";
import { createGame } from "../lib/board-game/engine";

jest.mock("../components/board-game/townScene", () => ({ createTownScene: jest.fn() }));
let dom, root, container, scene, callbacks, onFlat, onSelect;
beforeEach(() => {
  dom = new JSDOM("<main></main>", { url: "http://localhost" });
  global.window = dom.window; global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.querySelector("main"); root = createRoot(container);
  scene = { update: jest.fn(), dispose: jest.fn() };
  onFlat = jest.fn(); onSelect = jest.fn();
  createTownScene.mockReset().mockImplementation((host, options) => {
    callbacks = options; options.onReady(); return scene;
  });
});
afterEach(async () => { await act(async () => root.unmount()); dom.window.close(); });
const render = async (props = {}) => act(async () => root.render(
  <BoardCanvas game={createGame({ ownerId: "canvas-test", seed: 9 })} active speed={1}
    selected={0} onSelect={onSelect} flat={false} onFlat={onFlat} reducedMotion={false} {...props} />
));

test("failed WebGL initialization offers a usable 2D fallback", async () => {
  createTownScene.mockImplementation(() => { throw new Error("No WebGL"); });
  await render();
  expect(container.querySelector('[role="alert"]').textContent).toContain("無法啟動 3D");
  await act(async () => container.querySelector('[role="alert"] button').click());
  expect(onFlat).toHaveBeenCalledWith(true);
  await render({ flat: true });
  expect(container.querySelector('[aria-label="2D 棋盤"]').querySelectorAll("button")).toHaveLength(32);
});

test("context loss releases the scene and keeps fallback available", async () => {
  await render();
  await act(async () => callbacks.onError("3D 顯示已暫停"));
  expect(scene.dispose).toHaveBeenCalled();
  expect(container.querySelector('[role="alert"]').textContent).toContain("使用 2D 棋盤繼續");
});

test("hidden pane disposes 3D and does not recreate it until resumed", async () => {
  await render(); expect(createTownScene).toHaveBeenCalledTimes(1);
  await render({ active: false }); expect(scene.dispose).toHaveBeenCalledTimes(1);
  expect(createTownScene).toHaveBeenCalledTimes(1);
  await render(); expect(createTownScene).toHaveBeenCalledTimes(2);
});

test("flat board remains keyboard-selectable without loading Three.js", async () => {
  await render({ flat: true });
  expect(createTownScene).not.toHaveBeenCalled();
  await act(async () => container.querySelector('[aria-label="2D 棋盤"] button').click());
  expect(onSelect).toHaveBeenCalledWith(0);
});
