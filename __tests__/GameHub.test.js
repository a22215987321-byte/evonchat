import React,{act} from "react";
import {createRoot} from "react-dom/client";
import {JSDOM} from "jsdom";
import GameHub from "../components/board-game/GameHub";
import StockTableRoom from "../components/board-game/StockTableRoom";
jest.mock("next/dynamic",()=>()=>function Game({user,profile,active,onClose}) {
  return <div data-testid="game" data-uid={user?.uid} data-active={String(active)}>{profile?.nickname || "配對遊戲"}<button onClick={onClose}>返回遊戲列表</button></div>;
});
test("screw matching is available for guests and returns to the catalogue",async()=>{
  await act(async()=>root.render(<GameHub user={{uid:"guest-screw"}} profile={{nickname:"訪客"}}/>));
  const entry=container.querySelector('[aria-label="開始遊玩擰螺絲配對"]');expect(entry).not.toBeNull();expect(entry.textContent).toBe("擰螺絲配對");
  await act(async()=>entry.click());expect(container.querySelector('[data-testid="game"]').dataset.uid).toBe("guest-screw");
  await act(async()=>container.querySelector("button").click());expect(container.querySelector('[aria-label="開始遊玩擰螺絲配對"]')).not.toBeNull();
  expect([...container.querySelectorAll('[data-game-id]')].map(tile=>tile.dataset.gameId)).toEqual(["arena","wordloom","breakfast","screw"]);
});
let dom,root,container;
test("Wordloom is accessible in the shared guest/member game hub",async()=>{
  await act(async()=>root.render(<GameHub user={{uid:"guest-wordloom"}} active={true}/>));
  const entry=container.querySelector('[aria-label="Play Wordloom"]');expect(entry).not.toBeNull();
  await act(async()=>entry.click());expect(container.querySelector('[data-testid="game"]').dataset.active).toBe("true");
  await act(async()=>container.querySelector("button").click());expect(container.querySelector('[aria-label="Play Wordloom"]')).not.toBeNull();
});
test("four-direction Breakfast Trails opens separately from Wordloom",async()=>{
  await act(async()=>root.render(<GameHub user={{uid:"guest-breakfast"}} active={true}/>));
  const entry=container.querySelector('[aria-label="Play Breakfast Trails"]');expect(entry).not.toBeNull();
  expect(entry.textContent).toBe("Breakfast Trails");
  await act(async()=>entry.click());expect(container.querySelector('[data-testid="game"]')).not.toBeNull();
  await act(async()=>container.querySelector("button").click());
  expect(container.querySelector('[aria-label="Play Wordloom"]')).not.toBeNull();
  expect(container.querySelector('[aria-label="Play Breakfast Trails"]')).not.toBeNull();
});
beforeEach(()=>{dom=new JSDOM("<main></main>",{url:"http://localhost"});global.window=dom.window;global.document=dom.window.document;global.IS_REACT_ACT_ENVIRONMENT=true;container=document.querySelector("main");root=createRoot(container);});
afterEach(async()=>{await act(async()=>root.unmount());dom.window.close();});
test("麻雀股票 lobby opens the ten-slot library and resumes each map after leaving battle", async () => {
  const onClose = jest.fn();
  await act(async () => root.render(<StockTableRoom onClose={onClose} />));
  const lobby = () => container.querySelector('[data-stock-lobby]');
  const enter = async text => {
    const button = [...lobby().querySelectorAll('button')].find(item => item.textContent === text);
    await act(async () => button.click());
  };
  expect(container.querySelector('[data-monopoly-map]')).toBeNull();
  await enter('卡片庫');
  expect(container.querySelectorAll('[data-card-slot]')).toHaveLength(10);
  expect(container.querySelectorAll('[data-card-id]')).toHaveLength(4);
  await act(async () => container.querySelector('[aria-label="返回玩家大廳"]').click());
  expect(document.activeElement.textContent).toBe('卡片庫');
  await enter('開始戰鬥');
  const panel = () => container.querySelector('[data-stock-map-panel]:not([hidden])');
  const changeMap = async id => {
    const select = panel().querySelector('select');
    select.value = id;
    await act(async () => select.dispatchEvent(new window.Event('change', {bubbles:true})));
  };
  const cash = () => Number(panel().querySelector('[data-tycoon-cash]').dataset.tycoonCash);
  expect(panel().querySelector('h1').textContent).toBe('麻雀股票');
  expect(panel().dataset.stockMapPanel).toBe('engraved');
  await act(async () => [...panel().querySelectorAll('button')].find(button => button.textContent === '擲骰').click());
  const balance = cash();
  expect(balance).not.toBe(2000000);
  await changeMap('atlas');
  expect(panel().dataset.stockMapPanel).toBe('atlas');
  expect(cash()).toBe(2000000);
  await changeMap('engraved');
  expect(cash()).toBe(balance);
  expect(document.activeElement).toBe(panel().querySelector('select'));
  await act(async () => root.render(<StockTableRoom active={false} onClose={onClose} />));
  await act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', {key:'Escape'})));
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => root.render(<StockTableRoom onClose={onClose} />));
  await act(async () => panel().querySelector('[aria-label="返回玩家大廳"]').click());
  expect(lobby()).not.toBeNull();
  expect(onClose).not.toHaveBeenCalled();
  await enter('開始戰鬥');
  expect(cash()).toBe(balance);
  await act(async () => panel().querySelector('[aria-label="返回玩家大廳"]').click());
  await act(async () => lobby().querySelector('[aria-label="返回功能選單"]').click());
  expect(onClose).toHaveBeenCalledTimes(1);
});
