import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import MonopolyMaps, { MonopolyBoard } from '../components/board-game/MonopolyMaps';

let dom, root, container;
const button = (name, scope = document) => [...scope.querySelectorAll('button')]
  .find(node => node.getAttribute('aria-label') === name || node.textContent.trim() === name);
const cash = () => Number(container.querySelector('[data-tycoon-cash]').dataset.tycoonCash);
const dialog = () => document.querySelector('[data-tycoon-card-dialog]');
const click = async node => { expect(node).toBeTruthy(); await act(async () => node.click()); };
const key = async (name, target = document.activeElement, extra = {}) => {
  await act(async () => target.dispatchEvent(new window.KeyboardEvent('keydown', {
    key: name, bubbles: true, cancelable: true, ...extra,
  })));
};
const acknowledge = async () => click(button('結算並加入手牌'));

beforeEach(() => {
  dom = new JSDOM('<main></main>', { url: 'http://localhost' });
  global.window = dom.window; global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.querySelector('main'); root = createRoot(container);
});
afterEach(async () => { await act(async () => root.unmount()); dom.window.close(); });

test.each(['engraved', 'atlas'])('%s renders the strict8×8 ring and completefinancialcell content', async variant => {
  await act(async () => root.render(<MonopolyMaps variant={variant} />));
  const tiles = [...container.querySelectorAll('[data-tycoon-tile]')];
  expect(tiles).toHaveLength(28);
  const positions = tiles.map(node => [Number(node.style.gridRow), Number(node.style.gridColumn)]);
  expect(new Set(positions.map(pair => pair.join(','))).size).toBe(28);
  expect(positions.every(([row,col]) => [1,8].includes(row) || [1,8].includes(col))).toBe(true);
  const corners = tiles.filter(node => node.dataset.tileType === 'corner');
  expect(corners.map(node => node.dataset.tycoonTile)).toEqual(['0','7','14','21']);
  expect(corners.map(node => [node.style.gridRow,node.style.gridColumn])).toEqual([['1','1'],['1','8'],['8','8'],['8','1']]);
  ['美聯儲 FED','政府 GOVT','交易所 EXCHANGE','券商 BROKER'].forEach((name,index) => {
    expect(corners[index].getAttribute('aria-label')).toContain(name);
    expect(corners[index].textContent).toContain(`玩家 ${index+1}`);
    expect(corners[index].textContent).toContain('起點 START');
    expect(corners[index].querySelector('img').getAttribute('src')).toMatch(/^\/games\/capital-tycoon\//);
  });
  const ordinary = tiles.filter(node => node.dataset.tileType !== 'corner');
  expect(ordinary).toHaveLength(24);
  for(const edge of [({row})=>row===1,({row})=>row===8,({col})=>col===1,({col})=>col===8]) {
    expect(ordinary.filter(node=>edge({row:Number(node.style.gridRow),col:Number(node.style.gridColumn)}))).toHaveLength(6);
  }
  for(const tile of ordinary) {
    expect(tile.firstElementChild.tagName).toBe('SPAN');
    const content=tile.querySelector('div');
    expect(content.querySelector('strong').textContent.length).toBeGreaterThan(0);
    expect(content.querySelector('span').textContent).toMatch(/[A-Za-z]/);
    expect(content.querySelector('img')).not.toBeNull();
    expect(tile.querySelector('b').textContent).toMatch(/^\$(100|300|500)K$/);
  }
  expect(container.querySelector('[data-tycoon-center="information"]').textContent).toContain('金融風暴：資本大亨');
  expect(container.textContent).toContain('CAPITAL TYCOON');
  expect(container.querySelector('[data-tycoon-tracker="rate"]').getAttribute('aria-label')).toContain('2.5%');
  expect(container.querySelector('[data-tycoon-tracker="market"]').getAttribute('aria-label')).toContain('100');
  expect(container.querySelector('canvas,iframe,[data-player-corner]')).toBeNull();
});

test('swan draw opens independentdialog, settlesexactlyonce andupdatescash,tracker,chart andhand', async () => {
  await act(async () => root.render(<MonopolyMaps />));
  const beforeChart=container.querySelector('[data-tycoon-tracker="market"] polyline').getAttribute('points');
  const draw=button('抽取黑天鵝卡');
  await act(async()=>{draw.click();draw.click();});
  expect(dialog()).not.toBeNull(); expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(dialog().getAttribute('aria-modal')).toBe('true');
  expect(dialog().querySelector('h2').textContent).toBe('金融海嘯');
  expect(dialog().querySelector('img').getAttribute('src')).toBe('/games/capital-tycoon/crash.svg');
  expect(dialog().textContent).toContain('支付 $500K');
  expect(cash()).toBe(2000000);
  expect(button('擲骰').disabled).toBe(true); expect(button('下一位').disabled).toBe(true);
  const confirm=button('結算並加入手牌');
  await act(async()=>{confirm.click();confirm.click();});
  expect(dialog()).toBeNull(); expect(cash()).toBe(1500000);
  expect(container.querySelectorAll('[data-tycoon-hand] button')).toHaveLength(1);
  expect(container.querySelector('[data-tycoon-tracker="rate"]').getAttribute('aria-label')).toContain('2%');
  expect(container.querySelector('[data-tycoon-tracker="market"]').getAttribute('aria-label')).toContain('82');
  expect(container.querySelector('[data-tycoon-tracker="market"] polyline').getAttribute('points')).not.toBe(beforeChart);
  expect(button('下一位').disabled).toBe(false);
});

test('reviewingorclosingheldcardsneverapplies theirfinancialeffect again', async () => {
  await act(async () => root.render(<MonopolyMaps />));
  await click(button('抽取黑天鵝卡')); await acknowledge();
  for(let i=0;i<2;i+=1){
    await click(button('查看手牌：金融海嘯'));
    expect(dialog().textContent).toContain('金融海嘯');
    expect(button('結算並加入手牌')).toBeUndefined();
    if(i===0)await click(button('關閉卡片'));else await key('Escape');
    expect(dialog()).toBeNull(); expect(cash()).toBe(1500000);
    expect(container.querySelectorAll('[data-tycoon-hand] button')).toHaveLength(1);
  }
});

test('Escape settlesoneopen cardwithoutclosinggame, restoresfocus/scroll andremoveslisteners', async () => {
  const onClose=jest.fn(); document.body.style.overflow='scroll';
  await act(async()=>root.render(<MonopolyMaps onClose={onClose}/>));
  const draw=button('抽取政策卡');draw.focus(); await click(draw);
  expect(document.activeElement).toBe(dialog());expect(document.body.style.overflow).toBe('hidden');
  const controls=[...dialog().querySelectorAll('button')];
  controls.at(-1).focus();await key('Tab');expect(document.activeElement).toBe(controls[0]);
  await key('Tab',document.activeElement,{shiftKey:true});expect(document.activeElement).toBe(controls.at(-1));
  await key('Escape');
  expect(dialog()).toBeNull();expect(cash()).toBe(2100000);expect(onClose).not.toHaveBeenCalled();
  expect(document.body.style.overflow).toBe('scroll');
  await key('Escape',window);expect(onClose).toHaveBeenCalledTimes(1);
  await act(async()=>root.render(null));await key('Escape',window);expect(onClose).toHaveBeenCalledTimes(1);
});

test('outsideclicksettles pendingeventonce; currentplayer fundsandhandremainindependent afterturnchange', async () => {
  await act(async()=>root.render(<MonopolyMaps/>));
  await click(button('抽取政策卡'));
  const outside=dialog().parentElement;
  await act(async()=>outside.dispatchEvent(new window.MouseEvent('mousedown',{bubbles:true})));
  expect(dialog()).toBeNull();expect(cash()).toBe(2100000);
  expect(container.querySelector('[data-tycoon-hand]').dataset.tycoonHand).toBe('fed');
  await click(button('下一位'));
  expect(cash()).toBe(2000000);expect(container.querySelector('[data-tycoon-hand]').dataset.tycoonHand).toBe('govt');
  expect(container.querySelectorAll('[data-tycoon-hand] button')).toHaveLength(0);
  expect(button('擲骰').disabled).toBe(false);
});

test('inactivegamecannotroll/draw/advance; pendingcard resumeswithout prematurefund changes', async () => {
  const props={active:false,onClose:jest.fn()};
  await act(async()=>root.render(<MonopolyMaps {...props}/>));
  for(const name of ['擲骰','下一位','抽取黑天鵝卡','抽取政策卡']){
    const control=button(name);expect(control.disabled).toBe(true);await click(control);
  }
  expect(cash()).toBe(2000000);expect(dialog()).toBeNull();await key('Escape',window);expect(props.onClose).not.toHaveBeenCalled();
  await act(async()=>root.render(<MonopolyMaps {...props} active/>));await click(button('抽取黑天鵝卡'));
  await act(async()=>root.render(<MonopolyMaps {...props}/>));
  expect(dialog()).toBeNull();expect(cash()).toBe(2000000);expect(document.body.style.overflow).not.toBe('hidden');
  await act(async()=>root.render(<MonopolyMaps {...props} active/>));
  expect(dialog().querySelector('h2').textContent).toBe('金融海嘯');await acknowledge();expect(cash()).toBe(1500000);
});

test('real dicedmovement landingonBlackSwan automatically openscardwithoutclickingthepile', async () => {
  await act(async()=>root.render(<MonopolyMaps/>));
  // Default deterministicseed reaches FED's BlackSwan cell13 on the13th turn.
  for(let turn=1;turn<=13;turn+=1){
    await click(button('擲骰'));
    if(turn<13){if(dialog())await acknowledge();await click(button('下一位'));}
  }
  expect(dialog().querySelector('h2').textContent).toBe('金融海嘯');
  expect(container.querySelector('[data-tycoon-tile="13"] [aria-label="美聯儲所在格"]')).not.toBeNull();
  const before=cash();await acknowledge();expect(cash()).toBe(before-500000);
});

test('cataloguethumbnailscontainno nestedinteractive controls', async () => {
  await act(async()=>root.render(<button><MonopolyBoard thumbnail variant="atlas"/></button>));
  const outer=container.querySelector('button');
  expect(outer.querySelectorAll('button,input,select,a')).toHaveLength(0);
  expect(outer.querySelectorAll('[data-tycoon-tile]')).toHaveLength(28);
  expect(outer.querySelectorAll('[data-tycoon-deck]')).toHaveLength(2);
});
