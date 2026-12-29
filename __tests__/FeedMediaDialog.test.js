import React, { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import MediaAttachPreview, { MediaDialog } from "../components/media-editor/MediaAttachPreview";

// These UI tests never load Firebase, upload code or the real canvas editors.
jest.mock("../lib/useMediaAttachments", () => ({ MAX_POST_IMAGES: 9 }));
jest.mock("../lib/generateSubtitles", () => ({ generateSubtitles: jest.fn() }));
jest.mock("../lib/toast", () => ({ toast: jest.fn() }));
jest.mock("../components/media-editor/index", () => ({
  PhotoEditorLazy: ({ onCancel, onExport }) => <div>
    <button onClick={onCancel}>返回圖片編輯</button>
    <input aria-label="圖片工具" />
    <button onClick={() => onExport(new window.Blob(["edited"], { type: "image/jpeg" }))}>完成圖片編輯</button>
  </div>,
  VideoEditorLazy: ({ onCancel, onExport }) => <div>
    <button onClick={onCancel}>返回影片編輯</button>
    <button onClick={() => onExport(new window.Blob(["edited"], { type: "video/mp4" }))}>完成影片編輯</button>
  </div>,
}));

let dom, root, host;
beforeEach(() => {
  dom = new JSDOM("<div id='root'></div><button id='outside'>outside</button>", { pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.File = dom.window.File;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  URL.createObjectURL = jest.fn(() => "blob:edited");
  host = document.getElementById("root");
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.File;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});
const click = async element => { expect(element).not.toBeNull(); await act(async () => Simulate.click(element)); };
const key = async (name, options = {}) => {
  const event = new window.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...options });
  await act(async () => document.activeElement.dispatchEvent(event));
  return event;
};
const nested = label => host.querySelector(`[role="dialog"][aria-label="${label}"]`);
const media = overrides => ({
  imageFiles: [], imagePreviews: [], videoFile: null, videoPreview: null, audioFile: null, audioPreview: null,
  fileRef: { current: null }, subtitles: null, setSubtitles: jest.fn(),
  removeImage: jest.fn(), replaceImage: jest.fn(), removeVideo: jest.fn(), replaceVideo: jest.fn(), removeAudio: jest.fn(),
  ...overrides,
});
const renderPreview = async attachments => {
  await act(async () => root.render(<section role="dialog" aria-label="發布貼文">
    <button id="composer-control">發布器控制項</button>
    <MediaAttachPreview media={attachments} />
  </section>));
};

test("photo editor autofocus, Tab and Escape stay inside the nested dialog and return to its edit button", async () => {
  const attachments = media({ imageFiles: [new File(["original"], "photo.jpg", { type: "image/jpeg" })], imagePreviews: ["blob:photo"] });
  await renderPreview(attachments);
  const opener = host.querySelector('button[aria-label="編輯圖片"]');
  opener.focus();
  const closeComposer = jest.fn();
  const parentKey = event => { if (event.key === "Escape" && event.target.closest('[role="dialog"]')?.getAttribute("aria-label") === "發布貼文") closeComposer(); };
  document.addEventListener("keydown", parentKey, true);
  try {
    await click(opener);
    const buttons = [...nested("編輯圖片").querySelectorAll("button")];
    expect(document.activeElement).toBe(buttons[0]);
    await key("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(buttons[1]);
    await key("Tab");
    expect(document.activeElement).toBe(buttons[0]);
    await act(async () => document.getElementById("composer-control").focus());
    expect(document.activeElement).toBe(buttons[0]);
    await key("Escape", { isComposing: true });
    expect(nested("編輯圖片")).not.toBeNull();
    await key("Escape");
    expect(nested("編輯圖片")).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(closeComposer).not.toHaveBeenCalled();
    expect(attachments.replaceImage).not.toHaveBeenCalled();
  } finally { document.removeEventListener("keydown", parentKey, true); }
});

test("lazy dialog focuses its wrapper until a button mounts and changing callbacks preserves current tool focus", async () => {
  const triggerRef = createRef();
  triggerRef.current = document.getElementById("outside");
  triggerRef.current.focus();
  const firstClose = jest.fn(), latestClose = jest.fn();
  await act(async () => root.render(<MediaDialog label="編輯預覽" triggerRef={triggerRef} onClose={firstClose}><div>載入中</div></MediaDialog>));
  expect(document.activeElement).toBe(nested("編輯預覽"));
  await act(async () => root.render(<MediaDialog label="編輯預覽" triggerRef={triggerRef} onClose={firstClose}><input /><button>返回</button></MediaDialog>));
  expect(document.activeElement.textContent).toBe("返回");
  const tool = nested("編輯預覽").querySelector("input");
  await act(async () => tool.focus());
  await act(async () => root.render(<MediaDialog label="編輯預覽" triggerRef={triggerRef} onClose={latestClose}><input /><button>返回</button><span>工具已更新</span></MediaDialog>));
  expect(document.activeElement).toBe(tool);
  expect((await key("Tab")).defaultPrevented).toBe(false);
  await key("Escape");
  expect(firstClose).not.toHaveBeenCalled();
  expect(latestClose).toHaveBeenCalledTimes(1);
  await act(async () => root.render(<div />));
  expect(document.activeElement).toBe(triggerRef.current);
});

test("lightbox preserves content click behavior, dismisses with Escape or backdrop and restores its thumbnail", async () => {
  const attachments = media({ videoFile: new File(["video"], "clip.mp4", { type: "video/mp4" }), videoPreview: "blob:video" });
  await renderPreview(attachments);
  const thumbnail = host.querySelector("video").parentElement;
  await click(thumbnail);
  expect(document.activeElement.getAttribute("aria-label")).toBe("關閉預覽");
  await click(nested("媒體預覽").querySelector("video"));
  expect(nested("媒體預覽")).not.toBeNull();
  await key("Escape");
  expect(nested("媒體預覽")).toBeNull();
  expect(document.activeElement).toBe(thumbnail);
  await click(thumbnail);
  await click(nested("媒體預覽"));
  expect(nested("媒體預覽")).toBeNull();
  expect(attachments.removeVideo).not.toHaveBeenCalled();
});

test("photo and video exports retain the original replacement file names, types and callback arguments", async () => {
  const photo = media({ imageFiles: [new File(["photo"], "original.png", { type: "image/png" })], imagePreviews: ["blob:photo"] });
  await renderPreview(photo);
  await click(host.querySelector('button[aria-label="編輯圖片"]'));
  await click([...nested("編輯圖片").querySelectorAll("button")].find(button => button.textContent === "完成圖片編輯"));
  expect(photo.replaceImage).toHaveBeenCalledWith(0, expect.objectContaining({ name: "original-edited.jpg", type: "image/jpeg" }), "blob:edited");
  expect(nested("編輯圖片")).toBeNull();

  const video = media({ videoFile: new File(["video"], "original.mov", { type: "video/quicktime" }), videoPreview: "blob:video" });
  await renderPreview(video);
  await click(host.querySelector('button[aria-label="剪輯影片"]'));
  await click([...nested("剪輯影片").querySelectorAll("button")].find(button => button.textContent === "完成影片編輯"));
  expect(video.replaceVideo).toHaveBeenCalledWith(expect.objectContaining({ name: "original-edited.mp4", type: "video/mp4" }), "blob:edited");
  expect(nested("剪輯影片")).toBeNull();
});
