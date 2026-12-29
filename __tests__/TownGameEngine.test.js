import { applyCommand, BOARD, botCommand, createGame, forfeitGame, MAX_ROUNDS, netWorth, rankings, rentFor, tilePosition, validateSave } from "../lib/board-game/engine";
import { readGame, saveKey, writeGame } from "../lib/board-game/storage";
const newGame = seed => createGame({ ownerId: "test-owner", name: "測試玩家", seed: seed || 9173 });
const cmd = (s,type,extra={}) => applyCommand(s,{type,actor:s.players[s.turn].id,revision:s.revision,...extra});

describe("EVON Town rules",()=>{
  test("32 unique perimeter spaces and no overlapping corners",()=>{
    expect(BOARD).toHaveLength(32);
    expect(new Set(BOARD.map(t=>JSON.stringify(tilePosition(t.id)))).size).toBe(32);
    expect(tilePosition(32)).toEqual(tilePosition(0));
  });
  test("new game is a valid, per-owner save",()=>{
    const s=newGame(); expect(validateSave(s,"test-owner")).toBe(true); expect(validateSave(s,"another-owner")).toBe(false);
    expect(s.players.map(p=>p.cash)).toEqual([1500,1500,1500]);
  });
  test("roll is deterministic, immutable and rejects stale/double commands",()=>{
    const s=newGame(), original=JSON.stringify(s), action={type:"ROLL",actor:"human",revision:0};
    const next=applyCommand(s,action);
    expect(JSON.stringify(s)).toBe(original);
    expect(applyCommand(newGame(),action)).toEqual(next);
    expect(applyCommand(next,action)).toBe(next);
    expect(next.movement.steps).toBe(next.dice[0]+next.dice[1]);
    expect(next.players[0].position).toBe(next.movement.steps);
    expect(next.dice.every(v=>v>=1&&v<=6)).toBe(true);
  });
  test("wrong actor/illegal phase/unknown commands are rejected",()=>{
    const s=newGame();
    ["BUY","END_TURN","PASS","MAGIC"].forEach(type=>expect(cmd(s,type)).toBe(s));
    expect(cmd(s,"ROLL",{actor:"bot-0"})).toBe(s);
  });
  test("crossing start pays once",()=>{
    const s=newGame();s.players[0].position=31;const n=cmd(s,"ROLL");
    expect(n.log.filter(e=>e.text.includes("經過起點，領取"))).toHaveLength(1);
    expect(n.players[0].cash).toBeGreaterThanOrEqual(1500+200-180);
  });
  test("buy, skip, insufficient cash and rent transfer",()=>{
    const s=newGame();s.players[0].position=1;s.phase="purchase";
    const bought=cmd(s,"BUY");
    expect(bought.properties[1].owner).toBe("human");expect(bought.players[0].cash).toBe(1500-BOARD[1].price);
    expect(bought.phase).toBe("end");
    expect(cmd(s,"PASS").properties[1].owner).toBeNull();
    const poor=structuredClone(s);poor.players[0].cash=0;expect(cmd(poor,"BUY")).toBe(poor);
    // Deterministically own the destination of the next roll as the other player.
    const raw=newGame(991),destination=cmd(raw,"ROLL").players[0].position;
    expect(BOARD[destination].type).toBe("property");
    raw.properties[destination]={owner:"bot-0",level:1};
    const paid=cmd(raw,"ROLL"), rent=rentFor(raw,destination);
    expect(paid.players[0].cash).toBe(1500-rent);expect(paid.players[1].cash).toBe(1500+rent);
  });
  test("upgrades capped at one per turn and two per property; selling resets deed",()=>{
    const s=newGame();s.properties[1]={owner:"human",level:0};
    const upgraded=cmd(s,"UPGRADE",{tile:1});expect(upgraded.properties[1].level).toBe(1);expect(upgraded.players[0].cash).toBe(1380);
    expect(cmd(upgraded,"UPGRADE",{tile:1})).toBe(upgraded);
    expect(cmd(upgraded,"UPGRADE",{tile:2})).toBe(upgraded);
    const sold=cmd(upgraded,"SELL",{tile:1});expect(sold.properties[1]).toEqual({owner:null,level:0});
    expect(sold.players[0].cash).toBe(1380+Math.floor((BOARD[1].price+120)/2));
  });
  test("debt sells property, bankruptcy credits only actual paid money",()=>{
    const s=newGame(991), destination=cmd(s,"ROLL").players[0].position;
    s.properties[destination]={owner:"bot-0",level:2};s.players[0].cash=1;
    s.properties[31]={owner:"human",level:0};
    const sale=Math.floor(BOARD[31].price/2),rent=rentFor(s,destination),n=cmd(s,"ROLL");
    expect(n.properties[31].owner).toBeNull();expect(n.players[1].cash).toBe(1500+Math.min(1+sale,rent));
    expect(n.players.every(p=>p.cash>=0)).toBe(true);
    if(1+sale<rent){expect(n.players[0].bankrupt).toBe(true);expect(n.turn).not.toBe(0);}
    expect(validateSave(n,"test-owner")).toBe(true);
  });
  test("last solvent player wins",()=>{
    const s=createGame({ownerId:"test-owner",seed:991,botCount:1});
    const destination=cmd(s,"ROLL").players[0].position;s.players[0].cash=0;s.properties[destination]={owner:"bot-0",level:2};
    const n=cmd(s,"ROLL");expect(n.phase).toBe("finished");expect(n.winners).toEqual(["bot-0"]);expect(n.endReason).toBe("last-standing");
    expect(cmd(n,"ROLL")).toBe(n);
  });
  test("go-to-jail sends player to prison without a start bonus",()=>{
    const s=newGame(991),steps=cmd(s,"ROLL").movement.steps;
    s.players[0].position=24-steps;
    const n=cmd(s,"ROLL");expect(n.players[0].position).toBe(8);expect(n.players[0].jailedTurns).toBe(1);
    expect(n.players[0].cash).toBe(1500);expect(n.movement.teleport).toBe(true);expect(n.movement.to).toBe(8);
    expect(validateSave(n,"test-owner")).toBe(true);
  });
  test("ordinary jail landing is only a visit",()=>{
    const s=newGame(991),steps=cmd(s,"ROLL").movement.steps;s.players[0].position=(8-steps+32)%32;
    const n=cmd(s,"ROLL");expect(n.players[0].position).toBe(8);expect(n.players[0].jailedTurns).toBe(0);
  });
  test("bail is charged once and keeps the roll available",()=>{
    const s=newGame();s.players[0].position=8;s.players[0].jailedTurns=1;
    const n=cmd(s,"BAIL");expect(n.players[0].cash).toBe(1400);expect(n.players[0].jailedTurns).toBe(0);
    expect(n.phase).toBe("roll");expect(cmd(n,"BAIL")).toBe(n);
    s.players[0].cash=99;expect(cmd(s,"BAIL")).toBe(s);
  });
  test("prison releases doubles and cannot stall beyond two waiting turns",()=>{
    const seeds=Array.from({length:100},(_,i)=>i+1);
    const double=seeds.find(seed=>{const d=cmd(newGame(seed),"ROLL").dice;return d[0]===d[1];});
    const regular=seeds.find(seed=>{const d=cmd(newGame(seed),"ROLL").dice;return d[0]!==d[1] && BOARD[8+d[0]+d[1]].type==="property";});
    const s=newGame(double);s.players[0].position=8;s.players[0].jailedTurns=1;
    const released=cmd(s,"ROLL");expect(released.players[0].jailedTurns).toBe(0);expect(released.players[0].cash).toBe(1500);
    let waiting=newGame(regular);waiting.players[0].position=8;waiting.players[0].jailedTurns=1;
    for(let attempt=1;attempt<=3;attempt++){
      waiting.phase="roll";waiting.seed=regular;waiting=cmd(waiting,"ROLL");
      if(attempt<3){expect(waiting.players[0].position).toBe(8);expect(waiting.phase).toBe("end");expect(waiting.movement).toBeNull();}
    }
    expect(waiting.players[0].jailedTurns).toBe(0);expect(waiting.players[0].cash).toBe(1400);
    expect(validateSave(waiting,"test-owner")).toBe(true);
  });
  test("round cap settles total assets and supports a tie",()=>{
    const s=newGame();s.round=MAX_ROUNDS;s.turn=2;s.phase="end";
    const n=cmd(s,"END_TURN");expect(n.phase).toBe("finished");expect(n.winners).toEqual(["human","bot-0","bot-1"]);
    expect(validateSave(n,"test-owner")).toBe(true);
    s.properties[1]={owner:"human",level:1};expect(netWorth(s,s.players[0])).toBe(1500+BOARD[1].price+120);
    expect(rankings(s)[0].id).toBe("human");
  });
  test("surrender is local, immutable, terminal and repeat-safe",()=>{
    const s=newGame();s.properties[1]={owner:"human",level:1};const n=forfeitGame(s);
    expect(s.players[0].bankrupt).toBe(false);expect(n.properties[1].owner).toBeNull();expect(n.phase).toBe("finished");
    expect(n.winners).not.toContain("human");expect(forfeitGame(n)).toBe(n);expect(validateSave(n,"test-owner")).toBe(true);
  });
  test("1000 seeded full games terminate with valid states and solvent winners",()=>{
    const outcomes=new Set();let bankruptcies=0;
    for(let seed=1;seed<=1000;seed++){
      let s=createGame({ownerId:"test-owner",seed,botCount:1+(seed%3)}),count=0;
      while(s.phase!=="finished"&&count++<500){
        const next=applyCommand(s,botCommand(s));expect(next).not.toBe(s);s=next;
        expect(validateSave(s,"test-owner")).toBe(true);
      }
      expect(s.phase).toBe("finished");expect(count).toBeLessThan(500);
      expect(s.winners.length).toBeGreaterThan(0);expect(s.players.every(p=>p.cash>=0)).toBe(true);
      outcomes.add(s.endReason);bankruptcies+=s.players.filter(p=>p.bankrupt).length;
    }
    expect(outcomes.has("round-limit")).toBe(true);expect(bankruptcies).toBeGreaterThan(0);
  },30000);
});
describe("local saves",()=>{
  let memory,storage;
  beforeEach(()=>{memory={};storage={getItem:key=>memory[key]??null,setItem:(key,value)=>{memory[key]=value;}};});
  test("round trip and account isolation",()=>{
    const s=newGame();expect(writeGame(storage,"test-owner",s)).toBe(true);expect(readGame(storage,"test-owner").game).toEqual(s);
    expect(readGame(storage,"other-user").game).toBeNull();expect(writeGame(storage,"other-user",s)).toBe(false);
  });
  test("corrupt, future-version and oversized saves do not crash",()=>{
    for(const raw of ["{",JSON.stringify({...newGame(),ruleset:100}),"x".repeat(120001)]){
      memory[saveKey("test-owner")]=raw;expect(readGame(storage,"test-owner").game).toBeNull();expect(readGame(storage,"test-owner").warning).toBeTruthy();
    }
  });
  test("quota failures are surfaced, not silently saved",()=>{
    expect(writeGame({setItem:()=>{throw new Error("quota");}},"test-owner",newGame())).toBe(false);
  });
  test("v1 save migrates without losing cash, property or progress",()=>{
    const old=newGame();old.ruleset=1;old.players.forEach(p=>delete p.jailedTurns);
    old.players[0].cash=978;old.properties[1]={owner:"human",level:2};old.round=9;
    memory[saveKey("test-owner")]=JSON.stringify(old);
    const loaded=readGame(storage,"test-owner");expect(loaded.warning).toBe("");
    expect(loaded.game.players[0].cash).toBe(978);expect(loaded.game.properties[1].level).toBe(2);expect(loaded.game.round).toBe(9);
    expect(loaded.game.players.every(p=>p.jailedTurns===0)).toBe(true);expect(loaded.game.ruleset).toBe(2);
  });
  test("reject invalid values and corrupted ownership",()=>{
    const s=newGame();s.players[0].cash=-1;expect(validateSave(s,"test-owner")).toBe(false);
    const n=newGame();n.properties[1]={owner:"intruder",level:0};expect(validateSave(n,"test-owner")).toBe(false);
  });
});
