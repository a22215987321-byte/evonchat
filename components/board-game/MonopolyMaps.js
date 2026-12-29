import { useEffect, useId, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Dice5, X } from 'lucide-react';
import { TILES, INSTITUTIONS, CARDS, createTycoonState, reduceTycoon } from '../../lib/board-game/capitalTycoon';
import styles from './MonopolyMaps.module.css';
const art=name=>`/games/capital-tycoon/${name}.svg`;
const currency=n=>`$${Math.abs(n).toLocaleString('en-US')}`;
const compact=n=>`$${Math.abs(n)/1000}K`;
const cardById=id=>CARDS.find(c=>c.id===id);
const originalTitle = '金融風暴：資本大亨';

function MarketDashboard({rate=2.5,market=100,history=[100]}) {
 const uid=useId().replace(/:/g,'');
 const values=history.length>1?history:[100,...history],low=Math.min(80,...values)-5,high=Math.max(120,...values)+5;
 const points=values.map((v,i)=>`${8+i/(values.length-1)*224},${64-(v-low)/(high-low)*52}`).join(' '),change=market-100;
 return <div className={styles.dashboard}>
  <section className={styles.gauge} data-tycoon-tracker="rate" aria-label={`市場水溫與利率 ${rate}%，範圍 0 至 5%`}><div className={styles.metricTitle}>市場水溫／利率 <span>TRACKER</span></div>
   <svg viewBox="0 0 240 108" aria-hidden="true"><path d="M28 94A92 76 0 0 1 212 94" fill="none" stroke="#1c485b" strokeWidth="17"/><path d="M28 94A92 76 0 0 1 73 28" fill="none" stroke="#53aa97" strokeWidth="17"/><path d="M73 28A92 76 0 0 1 167 28" fill="none" stroke="#d6bb78" strokeWidth="17"/><path d="M167 28A92 76 0 0 1 212 94" fill="none" stroke="#c66c60" strokeWidth="17"/>
    {[0,1,2,3,4,5].map(v=>{const a=Math.PI+v/5*Math.PI;return <g key={v}><line x1={120+84*Math.cos(a)} y1={94+70*Math.sin(a)} x2={120+98*Math.cos(a)} y2={94+82*Math.sin(a)} stroke="#f0dfae" strokeWidth="1.3"/><text x={120+69*Math.cos(a)} y={96+53*Math.sin(a)} textAnchor="middle" fill="#c4d3d8" fontSize="11">{v}%</text></g>})}
    <g className={styles.needle} style={{transform:`rotate(${-90+rate/5*180}deg)`}}><path d="M117 94L120 23L123 94Z" fill="#f6df9d"/></g><circle cx="120" cy="94" r="5" fill="#fff0c4"/>
   </svg><output className={styles.rateValue}>{Number(rate.toFixed(2))}<small>%</small></output><span className={styles.scaleLabel}>0% — 5%</span>
  </section>
  <section className={styles.chart} data-tycoon-tracker="market" aria-label={`牛市熊市指數 ${market}`}><div className={styles.metricTitle}>牛市／熊市指數</div><div className={styles.marketValue}><strong>{market}</strong><span data-up={change>=0}>{change>=0?'+':''}{change}%</span></div>
   <svg viewBox="0 0 240 76" aria-hidden="true"><defs><linearGradient id={uid} x1="0" x2="0" y1="0" y2="1"><stop stopColor="#65c0ae" stopOpacity=".4"/><stop offset="1" stopColor="#65c0ae" stopOpacity="0"/></linearGradient></defs>{[16,38,60].map(y=><path key={y} d={`M8 ${y}H232`} stroke="#7492a12b" strokeWidth="1"/>)}<polygon points={`8,74 ${points} 232,74`} fill={`url(#${uid})`}/><polyline points={points} fill="none" stroke={change>=0?'#74cbb7':'#e89985'} strokeWidth="2.2" strokeLinejoin="round"/></svg><div className={styles.chartLegend}><span>熊市</span><span>牛市</span></div>
  </section>
 </div>;
}

function Deck({kind,onDraw,disabled,thumbnail}) {
 const swan=kind==='swan',face=<><span className={styles.deckEmblem}><img src={art(swan?'swan':'policy')} alt="" draggable={false}/></span><strong>{swan?'黑天鵝卡':'政策卡'}</strong><span>{swan?'BLACK SWAN':'POLICY'}</span><i aria-hidden="true"/></>;
 const props={className:`${styles.deck} ${swan?styles.swanDeck:styles.policyDeck}`,'data-tycoon-deck':kind};
 return thumbnail?<div {...props}>{face}</div>:<button {...props} type="button" onClick={()=>onDraw(kind)} disabled={disabled} aria-label={`抽取${swan?'黑天鵝卡':'政策卡'}`}>{face}</button>;
}

export function MonopolyBoard({variant='engraved',thumbnail=false,state,onDraw,active=true,title=originalTitle}) {
 const current=state||createTycoonState();
 return <div className={`${styles.board} ${thumbnail?styles.thumbnail:''}`} data-board-art={variant} data-tycoon-board="8x8">
  {TILES.map(tile=>{const corner=tile.type==='corner',institution=corner?INSTITUTIONS.find(p=>p.start===tile.id):null,here=thumbnail?[]:current.players.filter(p=>p.position===tile.id);
   return <div key={tile.id} className={`${styles.tile} ${corner?styles.corner:''}`} data-tycoon-tile={tile.id} data-tile-type={tile.type} style={{gridRow:tile.row,gridColumn:tile.col,'--tile-color':tile.color}} aria-label={corner?`玩家${INSTITUTIONS.indexOf(institution)+1}：${tile.name} ${tile.english}，起點 START`:`${tile.name} ${tile.english} ${compact(tile.amount)}`}>
    {corner?<><span className={styles.playerLabel}>玩家 {INSTITUTIONS.indexOf(institution)+1}</span><img src={art(tile.art)} alt="" draggable={false}/><strong>{tile.name}</strong><span className={styles.institutionEnglish}>{tile.english}</span><b className={styles.start}>起點 <span>START</span></b></>:<><span className={styles.colorBar}/><div className={styles.tileContent}><strong>{tile.name}</strong><span className={styles.tileEnglish}>{tile.english}</span><img src={art(tile.art)} alt="" draggable={false}/></div><b className={styles.price}>{compact(tile.amount)}</b></>}
    {!!here.length&&<div className={styles.tokens}>{here.map(p=><span key={p.id} style={{background:p.color}} className={p.id===current.players[current.turn].id?styles.currentToken:''} aria-label={`${p.name}所在格`}/>)}</div>}
   </div>;
  })}
  <div className={styles.center} data-tycoon-center="information">
    <img className={styles.mapArt} data-tycoon-map-art={variant} src={art(variant==='atlas'?'table-map-atlas':'table-map-engraved')}
      alt={variant==='atlas'?'金融城街區與運河地圖':'海港街道與碼頭地圖'} draggable={false} />
    <header className={styles.title}><h1>{title}</h1>{title===originalTitle && <div>CAPITAL TYCOON</div>}</header>
    <div className={styles.decks}>
      <Deck kind="swan" onDraw={onDraw} disabled={!active||current.phase!=='ready'} thumbnail={thumbnail} />
      <Deck kind="policy" onDraw={onDraw} disabled={!active||current.phase!=='ready'} thumbnail={thumbnail} />
    </div>
  </div>
 </div>;
}

function CardDialog({card,pending,onClose}) {
 const ref=useRef(null),closeRef=useRef(onClose),titleId=useId();closeRef.current=onClose;
 useEffect(()=>{const previous=document.activeElement;ref.current?.focus();const handler=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeRef.current();}if(e.key==='Tab'){const buttons=[...ref.current.querySelectorAll('button')];if(e.shiftKey&&(document.activeElement===buttons[0]||document.activeElement===ref.current)){e.preventDefault();buttons.at(-1)?.focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0]?.focus();}}};const overflow=document.body.style.overflow;document.body.style.overflow='hidden';document.addEventListener('keydown',handler,true);return()=>{document.body.style.overflow=overflow;document.removeEventListener('keydown',handler,true);if(previous?.isConnected)previous.focus();};},[]);
 return createPortal(<div className={styles.scrim} onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section className={styles.eventCard} role="dialog" aria-modal="true" aria-labelledby={titleId} data-tycoon-card-dialog={card.id} tabIndex={-1} ref={ref}>
  <div className={styles.cardTop}><span>{card.deck==='swan'?'BLACK SWAN':'POLICY'}</span><button type="button" onClick={onClose} aria-label={pending?'確認效果並關閉':'關閉卡片'}><X size={21}/></button></div><header className={styles.cardTitle}><h2 id={titleId}>{card.title}</h2><span>{card.english}</span></header><div className={styles.cardArt}><img src={art(card.art)} alt=""/></div>
  <div className={styles.cardEffect}><span className={styles.effectLabel}>卡片效果</span><p>{card.description}</p><div className={styles.effectNumbers}><b>{card.cashDelta>=0?'+':'−'}{compact(card.cashDelta)}</b><span>利率 {card.rateDelta>=0?'+':''}{card.rateDelta}%</span><span>指數 {card.indexDelta>=0?'+':''}{card.indexDelta}</span></div><button type="button" className={styles.confirmCard} onClick={onClose}>{pending?'結算並加入手牌':'關閉'}</button></div>
 </section></div>,document.body);
}

function Banknotes({cash}) {
 let left=cash;const notes=[500000,100000,10000,1000].map(value=>{const count=Math.floor(left/value);left-=count*value;return {value,count};}).filter(x=>x.count);
 return <div className={styles.banknotes} aria-label={`紙鈔籌碼，合計 ${currency(cash)}`}>{notes.map(({value,count})=><div className={styles.banknote} key={value} data-note={value}><span>EVON RESERVE</span><b>{compact(value)}</b><small>×{count}</small></div>)}</div>;
}

const seats = ['south', 'west', 'north', 'east'];
function PlayerSeat({ player, index, isCurrent }) {
  return <div className={styles.seat} data-seat={seats[index]} data-active={isCurrent}
    aria-label={`玩家 ${index+1}，${player.name}，持有資金 ${currency(player.cash)}${isCurrent?'，目前回合':''}`}
    aria-current={isCurrent ? 'true' : undefined} style={{'--player-color':player.color}}>
    <div className={styles.portrait}>
      <img src={`/games/evon-town-2d/player-${index+1}.svg`} alt="" draggable={false} />
      <span aria-hidden="true">{index+1}</span>
    </div>
    <div className={styles.seatInfo}>
      <strong>{player.name}</strong>
      <span className={styles.balance}>{currency(player.cash)}</span>
      <span className={styles.shortBalance}>{player.cash/10000}萬</span>
    </div>
  </div>;
}

export default function MonopolyMaps({variant='engraved',active=true,onClose,title=originalTitle,backLabel='返回遊戲列表',toolbar}) {
 const [state,dispatch]=useReducer(reduceTycoon,undefined,()=>createTycoonState()),[viewCard,setViewCard]=useState(null);
 const player=state.players[state.turn],pending=state.pending,card=pending?cardById(pending.cardId):viewCard?cardById(viewCard):null;
 const send=action=>{if(active)dispatch({...action,revision:state.revision});};
 const closeCard=()=>{if(pending)send({type:'ACK_EVENT',instanceId:pending.instanceId});else setViewCard(null);};
 useEffect(()=>{if(!active||!onClose||card)return;const key=e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();onClose();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[active,onClose,card]);
 return <section className={styles.root} data-monopoly-map={variant} aria-label={title} data-workspace-gesture-lock="true" data-disable-drawer-swipe="true">
  <div className={styles.topbar}>{onClose&&<button type="button" className={styles.back} onClick={onClose} aria-label={backLabel}><ArrowLeft size={20}/></button>}<span className={styles.turnLabel}><i style={{background:player.color}}/>玩家 {state.turn+1} · {player.name}</span><span className={styles.turnStatus} role="status">{pending?'事件待結算':state.phase==='end'?'本回合已完成':'輪到你了'}</span>{toolbar}</div>
  <div className={styles.tableArea}>
    <div className={styles.table} data-tycoon-table="four-seats">
      <div className={styles.felt}>
        {state.players.map((item,index) => <PlayerSeat key={item.id} player={item} index={index} isCurrent={state.turn===index} />)}
        <div className={styles.boardStage}>
          <MonopolyBoard variant={variant} state={state} onDraw={deck=>send({type:'DRAW',deck})} active={active} title={title}/>
        </div>
      </div>
    </div>
    <aside className={styles.playerArea} aria-label="目前玩家資金與手牌">
      <div className={styles.wallet}>
        <div><span className={styles.sectionLabel}>持有資金</span><strong data-tycoon-cash={player.cash}>{currency(player.cash)}</strong></div>
        <div className={styles.turnControls}>
          <span className={styles.diceValue} aria-label={state.dice?`骰子點數 ${state.dice}`:'尚未擲骰'}>{state.dice||<Dice5 size={22}/>}</span>
          <button type="button" className={styles.roll} disabled={!active||state.phase!=='ready'} onClick={()=>send({type:'ROLL'})}><Dice5 size={18}/>擲骰</button>
          <button type="button" className={styles.endTurn} disabled={!active||state.phase!=='end'} onClick={()=>{setViewCard(null);send({type:'END_TURN'});}}>下一位<ArrowRight size={16}/></button>
        </div>
      </div>
      {state.lastResult&&<div className={styles.result} role="status">{state.lastResult.title} · {state.lastResult.cashDelta>=0?'+':'−'}{compact(state.lastResult.cashDelta)}</div>}
      <div className={styles.drawers}>
        <details className={styles.drawer}>
          <summary>手牌 <b>{player.hand.length}</b></summary>
          <Banknotes cash={player.cash}/>
          <div className={styles.hand} data-tycoon-hand={player.id}>
            {player.hand.length ? player.hand.map(entry => {
              const c=cardById(entry.cardId);
              return <button className={styles.handCard} key={entry.instanceId} type="button" onClick={()=>setViewCard(c.id)} aria-label={`查看手牌：${c.title}`}>
                <img src={art(c.art)} alt=""/><strong>{c.title}</strong><span>{c.deck==='swan'?'黑天鵝卡':'政策卡'}</span>
              </button>;
            }) : <div className={styles.emptyHand}>尚未持有卡片</div>}
          </div>
        </details>
        <details className={styles.drawer}>
          <summary>市場 <b>{state.rate}%</b></summary>
          <MarketDashboard rate={state.rate} market={state.market} history={state.history}/>
        </details>
      </div>
    </aside>
  </div>
  {active&&card&&<CardDialog card={card} pending={!!pending} onClose={closeCard}/>}
 </section>;
}
