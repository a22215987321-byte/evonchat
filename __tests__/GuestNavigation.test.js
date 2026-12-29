import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import ChatMoreMenu from "../components/ChatMoreMenu";
import GuestModeNavItem from "../components/nav/GuestModeNavItem";

test("member guest entries open their own tab without replacing AI", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/" });
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  const root = createRoot(document.getElementById("root"));
  const setters = { setShowGuestMode: jest.fn(), setShowAiChat: jest.fn() };
  try {
    await act(async () => root.render(<GuestModeNavItem onClick={() => setters.setShowGuestMode(true)} />));
    await act(async () => document.querySelector("button").click());
    expect(setters.setShowGuestMode).toHaveBeenCalledTimes(1);
    await act(async () => root.render(<ChatMoreMenu state={{ showGuestMode: true }} setters={setters} onOpen={setter => setter(true)} />));
    const guest = [...document.querySelectorAll("button")].find(el => el.textContent === "訪客模式");
    expect(guest.classList.contains("act")).toBe(true);
    expect(guest.style.minHeight).toContain("44px");
    await act(async () => guest.click());
    expect(setters.setShowGuestMode).toHaveBeenCalledTimes(2);
    expect(setters.setShowAiChat).not.toHaveBeenCalled();
    expect([...document.querySelectorAll("button")].some(el => el.textContent.includes("AI 助手"))).toBe(true);
  } finally {
    await act(async () => root.unmount()); dom.window.close();
    delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT;
  }
});
