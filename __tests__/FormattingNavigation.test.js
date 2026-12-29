import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import ChatMoreMenu from "../components/ChatMoreMenu";
import FormattingNavItem from "../components/nav/FormattingNavItem";
import { filesInLibrary } from "../lib/projectFilesShared";

test("the three document libraries keep their own files and legacy AI favorites", () => {
  const rows = [
    { id: "project" }, { id: "favorite", library: "favorites" },
    { id: "legacy", source: "ai-answer" }, { id: "text", library: "formatting" },
    { id: "quoted-text", library: "formatting", source: "ai-answer" },
  ];
  expect(filesInLibrary(rows).map(row => row.id)).toEqual(["project"]);
  expect(filesInLibrary(rows, "favorites").map(row => row.id)).toEqual(["favorite", "legacy"]);
  expect(filesInLibrary(rows, "formatting").map(row => row.id)).toEqual(["text", "quoted-text"]);
});

test("desktop and mobile formatting entries open only the formatting library", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/" });
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  const root = createRoot(document.getElementById("root"));
  const setters = { setShowFormatting: jest.fn(), setShowFavorites: jest.fn(), setShowProjectFiles: jest.fn() };
  try {
    await act(async () => root.render(<FormattingNavItem onClick={() => setters.setShowFormatting(true)} />));
    await act(async () => document.querySelector("button").click());
    expect(setters.setShowFormatting).toHaveBeenCalledTimes(1);
    await act(async () => root.render(<ChatMoreMenu state={{ showFormatting: true }} setters={setters} onOpen={setter => setter(true)} />));
    const button = [...document.querySelectorAll("button")].find(el => el.textContent === "格式化");
    expect(button).toBeDefined(); expect(button.classList.contains("act")).toBe(true);
    expect(button.style.minHeight).toContain("44px");
    await act(async () => button.click());
    expect(setters.setShowFormatting).toHaveBeenCalledTimes(2);
    expect(setters.setShowFavorites).not.toHaveBeenCalled(); expect(setters.setShowProjectFiles).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount()); dom.window.close();
    delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT;
  }
});
