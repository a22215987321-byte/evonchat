import React, {act} from "react";
import {createRoot} from "react-dom/client";
import {JSDOM} from "jsdom";
import TownGame from "../components/board-game/TownGame";
import {createGame} from "../lib/board-game/engine";
import {saveKey} from "../lib/board-game/storage";
jest.mock("../components/board-game/BoardCanvas",()=>function Board({active}) {return <div data-testid="board" data-active={String(active)}/>;});
let dom,root,container,locks;
beforeEach(()=>{
  dom=new JSDOM("<!doctype html><html><body><main></main></body></html>",{url:"http://localhost",pretendToBeVisual:true});
  global.window=dom.window;global.document=dom.window.document;
  Object.defineProperty(global,"navigator",{configurable:true,value:dom.window.navigator});
  global.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});
  locks=new Set();
  navigator.locks={request:async(name,options,callback)=>{
    if(locks.has(name))return callback(null);
    locks.add(name);try{return await callback({name});}finally{locks.delete(name);}
  }};
  container=document.querySelector("main");root=createRoot(container);
});
afterEach(async()=>{await act(async()=>root.unmount());dom.window.close();});
const render=async(props={})=>act(async()=>root.render(<TownGame user={{uid:"ui-test"}} profile={{nickname:"測試玩家"}} {...props}/>));
const button=text=>[...container.querySelectorAll("button")].find(b=>b.textContent.includes(text));
const click=async b=>act(async()=>b.click());
test("character choice, start and a repeated click do not duplicate a roll",async()=>{
  await render();await click(button("女主角"));await click(button("開始新旅程"));
  expect(container.textContent).toContain("輪到你");
  const before=JSON.parse(window.localStorage.getItem(saveKey("ui-test")));expect(before.players[0].character).toBe("female");
  const roll=button("擲骰子");await act(async()=>{roll.click();roll.click();});
  const after=JSON.parse(window.localStorage.getItem(saveKey("ui-test")));expect(after.revision).toBe(1);
  expect(container.dataset.townRevision).not.toBe("2");
});
test("saved game restores and a different UID never sees its state",async()=>{
  const saved=createGame({ownerId:"ui-test",name:"原玩家",character:"female",seed:88});saved.players[0].cash=789;
  window.localStorage.setItem(saveKey("ui-test"),JSON.stringify(saved));await render();expect(container.textContent).toContain("$789");
  await render({user:{uid:"second-account"}});expect(button("開始新旅程")).toBeTruthy();expect(container.textContent).not.toContain("$789");
  expect(JSON.parse(window.localStorage.getItem(saveKey("ui-test"))).players[0].cash).toBe(789);
});
test("inactive pane releases lock and stops scene; resuming restores",async()=>{
  await render();await click(button("開始新旅程"));expect(locks.size).toBe(1);
  await render({active:false});expect(container.querySelector('[data-testid="board"]').dataset.active).toBe("false");expect(locks.size).toBe(0);
  await render({active:true});expect(locks.size).toBe(1);expect(button("擲骰子")).toBeTruthy();
});
test("second tab cannot start or overwrite a locked save",async()=>{
  locks.add(saveKey("ui-test"));await render();expect(container.textContent).toContain("另一個分頁");expect(button("開始新旅程").disabled).toBe(true);
  expect(window.localStorage.getItem(saveKey("ui-test"))).toBeNull();
});
test("rules dialog closes on Escape; surrender requires confirmation",async()=>{
  await render();await click(button("開始新旅程"));
  await click(container.querySelector('[aria-label="遊戲規則"]'));expect(container.querySelector('[role="dialog"]')).toBeTruthy();
  await act(async()=>container.querySelector('[role="dialog"]').dispatchEvent(new window.KeyboardEvent("keydown",{key:"Escape",bubbles:true})));
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  await click(button("結束本局"));await click(button("取消"));expect(container.querySelector('[data-town-phase]').dataset.townPhase).not.toBe("finished");
  await click(button("結束本局"));await click(button("確認"));expect(container.querySelector('[data-town-phase]').dataset.townPhase).toBe("finished");expect(button("再玩一局")).toBeTruthy();
});
test("without Web Locks game is playable in memory without unsafe writes",async()=>{
  navigator.locks=undefined;await render();await click(button("開始新旅程"));expect(button("擲骰子")).toBeTruthy();
  expect(window.localStorage.getItem(saveKey("ui-test"))).toBeNull();expect(container.textContent).toContain("只在本分頁保留");
});

test("jailed player can pay bail once and then roll normally",async()=>{
  const saved=createGame({ownerId:"ui-test",seed:88});saved.players[0].position=8;saved.players[0].jailedTurns=1;
  window.localStorage.setItem(saveKey("ui-test"),JSON.stringify(saved));await render();
  expect(button("擲骰嘗試出獄")).toBeTruthy();
  const bail=button("支付 $100 保釋金");await act(async()=>{bail.click();bail.click();});
  const updated=JSON.parse(window.localStorage.getItem(saveKey("ui-test")));
  expect(updated.players[0].cash).toBe(1400);expect(updated.players[0].jailedTurns).toBe(0);
  expect(button("支付 $100 保釋金")).toBeUndefined();expect(button("擲骰子")).toBeTruthy();
});

test("resuming loads a newer match even when its revision is lower",async()=>{
  const original=createGame({ownerId:"ui-test",seed:50});original.revision=30;
  window.localStorage.setItem(saveKey("ui-test"),JSON.stringify(original));await render();
  await render({active:false});
  const replacement=createGame({ownerId:"ui-test",seed:72});replacement.players[0].cash=654;
  window.localStorage.setItem(saveKey("ui-test"),JSON.stringify(replacement));
  await render({active:true});expect(container.textContent).toContain('$654');
  expect(container.querySelector('[data-town-revision]').dataset.townRevision).toBe('0');
});
