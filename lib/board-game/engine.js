// EVON Town v1: a local, deterministic rules engine. No Firebase, UI or timers.
// Offline results are NOT trusted multiplayer scores. A future server must own
// commands, randomness and membership; do not publish client saves as results.
export const RULESET = 2;
export const MAX_ROUNDS = 20;
export const START_CASH = 1500;
export const START_BONUS = 200;
export const PLAYER_COLORS = ["#6860ed", "#299b8e", "#e28f58", "#588ac5"];
const names = ["起點廣場", "微光書店", "晴天花房", "城市機遇", "河岸咖啡", "日光麵包", "林間小屋", "綠蔭餐館", "監獄／探訪", "海風旅店", "藍灣畫廊", "城市機遇", "星港市場", "月台唱片", "暮色影院", "晚霞工坊", "中央公園", "雲端工作室", "虹光商店", "城市機遇", "星河旅館", "湖畔劇院", "晨曦藝廊", "琥珀餐廳", "前往監獄", "霓虹商場", "流星音樂廳", "城市機遇", "天際飯店", "銀河中心", "光年大廈", "EVON 地標"];
const districts = ["#D76C54", "#368E98", "#E5B34D", "#586AAF"];
export const BOARD = names.map((name, index) => {
  const type = index === 0 ? "start" : index === 8 ? "jail" : index === 16 ? "park" : index === 24 ? "go-to-jail" : index % 8 === 3 ? "chance" : "property";
  const district = Math.floor(index / 8);
  const price = 180 + district * 60 + (index % 8) * 10;
  return Object.freeze({ id: index, name, type, district, color: districts[district], price: type === "property" ? price : 0, rent: type === "property" ? Math.round(price * .32) : 0 });
});

export function tilePosition(index) {
  const i = ((index % 32) + 32) % 32;
  if (i <= 8) return { x: 4 - i, z: 4 };
  if (i <= 16) return { x: -4, z: 12 - i };
  if (i <= 24) return { x: i - 20, z: -4 };
  return { x: 4, z: i - 28 };
}
const clone = value => JSON.parse(JSON.stringify(value));
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
function random(state) {
  let x = state.seed | 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  state.seed = x >>> 0;
  return state.seed / 4294967296;
}
function log(state, text) {
  state.log = [...state.log.slice(-39), { id: state.revision + ":" + state.logSerial++, text, round: state.round }];
}
export const ownedTiles = (state, playerId) => BOARD.filter(t => state.properties[t.id]?.owner === playerId);
export const netWorth = (state, player) => player.bankrupt ? 0 : player.cash + ownedTiles(state, player.id).reduce((sum, t) => sum + t.price + state.properties[t.id].level * 120, 0);
export function rentFor(state, index) {
  const tile = BOARD[index], deed = state.properties[index];
  if (!tile || tile.type !== "property" || !deed?.owner) return 0;
  const complete = BOARD.filter(t => t.type === "property" && t.district === tile.district).every(t => state.properties[t.id]?.owner === deed.owner);
  return Math.round(tile.rent * (1 + deed.level) * (complete ? 1.5 : 1) * (1 + Math.floor((state.round - 1) / 5) * .25));
}
export function rankings(state) {
  return [...state.players].sort((a, b) => Number(a.bankrupt) - Number(b.bankrupt) || netWorth(state, b) - netWorth(state, a));
}
function finish(state, reason) {
  state.phase = "finished";
  state.endReason = reason;
  const ranked = rankings(state), best = netWorth(state, ranked[0]);
  state.winners = ranked.filter(p => !p.bankrupt && netWorth(state, p) === best).map(p => p.id);
  log(state, reason === "last-standing" ? "只剩一位玩家，對局結束。" : reason === "forfeit" ? "你已結束本局，按剩餘玩家資產結算。" : "已達 20 回合，按現金與土地原值結算；同資產並列。" );
}
function sell(state, player, tile) {
  const deed = state.properties[tile.id];
  const value = Math.floor((tile.price + deed.level * 120) / 2);
  player.cash += value;
  state.properties[tile.id] = { owner: null, level: 0 };
  log(state, `${player.name} 變賣${tile.name}，收回 $${value}。`);
}
function pay(state, payer, amount, recipientId, reason) {
  // Debt liquidation is deterministic and cannot leave a negative balance.
  for (const tile of ownedTiles(state, payer.id).sort((a, b) => a.price - b.price)) {
    if (payer.cash >= amount) break;
    sell(state, payer, tile);
  }
  const paid = Math.min(payer.cash, amount);
  payer.cash -= paid;
  const recipient = state.players.find(p => p.id === recipientId && !p.bankrupt);
  if (recipient) recipient.cash += paid;
  log(state, `${payer.name}${reason} $${paid}${recipient ? ` → ${recipient.name}` : ""}。`);
  if (paid < amount) {
    payer.bankrupt = true;
    log(state, `${payer.name} 無力支付剩餘 $${amount - paid}，宣告破產。`);
    if (state.players.filter(p => !p.bankrupt).length === 1) finish(state, "last-standing");
  }
}
export function createGame({ ownerId, name = "你", character = "male", seed, botCount = 2 }) {
  if (typeof ownerId !== "string" || !ownerId || ownerId.length > 160) throw new Error("Missing game owner");
  if (!integer(seed, 1, 4294967295)) throw new Error("A non-zero random seed is required");
  const count = integer(botCount, 1, 3) ? botCount : 2;
  const players = [{ id: "human", name: String(name).slice(0, 30) || "你", character: character === "female" ? "female" : "male", bot: false }, ...["小晴", "阿森", "小藍"].slice(0, count).map((n, i) => ({ id: `bot-${i}`, name: n, character: i % 2 === 0 ? "female" : "male", bot: true }))].map((p, i) => ({ ...p, color: PLAYER_COLORS[i], cash: START_CASH, position: 0, bankrupt: false, jailedTurns: 0 }));
  return { ruleset: RULESET, ownerId, seed, players, properties: Object.fromEntries(BOARD.filter(t => t.type === "property").map(t => [t.id, { owner: null, level: 0 }])), turn: 0, turnSerial: 0, round: 1, phase: "roll", revision: 0, logSerial: 1, log: [{ id: "0:0", round: 1, text: "歡迎來到 EVON 小鎮。每人 $1,500，經過起點領取 $200。" }], dice: [1, 1], movement: null, winners: [], endReason: null };
}

// expectedRevision makes stale/double commands no-ops. Never mutate input.
export function applyCommand(input, command) {
  if (!input || !command || input.phase === "finished" || command.revision !== input.revision) return input;
  const current = input.players[input.turn];
  if (command.actor !== current.id || current.bankrupt) return input;
  const tile = BOARD[current.position];
  if (command.type === "ROLL" && input.phase !== "roll") return input;
  if (command.type === "BAIL" && (input.phase !== "roll" || !current.jailedTurns || current.cash < 100)) return input;
  if (["BUY", "PASS"].includes(command.type) && input.phase !== "purchase") return input;
  if (command.type === "BUY" && (tile.type !== "property" || input.properties[tile.id].owner || current.cash < tile.price)) return input;
  if (command.type === "END_TURN" && input.phase !== "end") return input;
  if (["UPGRADE", "SELL"].includes(command.type)) {
    const deed = input.properties[command.tile];
    if (!["roll", "end"].includes(input.phase) || !deed || deed.owner !== current.id) return input;
    if (command.type === "UPGRADE" && (deed.level >= 2 || current.cash < 120 || input.upgradedTurn === input.turnSerial)) return input;
  }
  if (!["ROLL", "BUY", "PASS", "END_TURN", "UPGRADE", "SELL", "BAIL"].includes(command.type)) return input;
  const state = clone(input), player = state.players[state.turn];
  state.revision++;
  if (command.type === "ROLL") {
    state.dice = [1 + Math.floor(random(state) * 6), 1 + Math.floor(random(state) * 6)];
    let mayMove = true;
    state.movement = null;
    if (player.jailedTurns) {
      if (state.dice[0] === state.dice[1]) {
        player.jailedTurns = 0; log(state, `${player.name} 擲出雙骰相同，免費出獄。`);
      } else if (player.jailedTurns < 3) {
        player.jailedTurns++; mayMove = false; state.phase = "end";
        log(state, `${player.name} 擲出 ${state.dice.join(" + ")}，繼續留在監獄（已等候 ${player.jailedTurns - 1}/2 回合）。`);
      } else {
        player.jailedTurns = 0; pay(state, player, 100, null, "支付保釋金");
        mayMove = !player.bankrupt;
      }
    }
    if (mayMove) {
    const steps = state.dice[0] + state.dice[1], from = player.position;
    player.position = (from + steps) % BOARD.length;
    state.movement = { revision: state.revision, playerId: player.id, from, to: player.position, steps };
    state.phase = "end";
    if (from + steps >= BOARD.length) { player.cash += START_BONUS; log(state, `${player.name} 經過起點，領取 $${START_BONUS}。`); }
    const target = BOARD[player.position];
    log(state, `${player.name} 擲出 ${state.dice.join(" + ")}，來到${target.name}。`);
    if (target.type === "property") {
      const owner = state.properties[target.id].owner;
      if (!owner) state.phase = "purchase";
      else if (owner !== player.id) pay(state, player, rentFor(state, target.id), owner, "支付租金");
    } else if (target.type === "go-to-jail") {
      player.position = 8; player.jailedTurns = 1;
      state.movement.to = 8; state.movement.teleport = true;
      log(state, `${player.name} 被送往監獄，不經過起點；下回合可擲雙骰出獄或支付 $100 保釋金。`);
    }
    else if (target.type === "chance") {
      const events = [{ value: 160, text: "獲得創意獎金" }, { value: -100, text: "支付維修費用" }, { value: 100, text: "收到小鎮回饋" }, { value: -160, text: "支付街區整修費" }];
      const event = events[Math.floor(random(state) * events.length)];
      if (event.value > 0) { player.cash += event.value; log(state, `${player.name}${event.text} $${event.value}。`); }
      else pay(state, player, -event.value, null, event.text);
    }
    }
  } else if (command.type === "BAIL") {
    player.cash -= 100; player.jailedTurns = 0;
    log(state, `${player.name} 支付 $100 保釋金，現在可以正常擲骰。`);
  } else if (command.type === "BUY") {
    player.cash -= tile.price;
    state.properties[tile.id] = { owner: player.id, level: 0 };
    state.phase = "end";
    log(state, `${player.name} 買下${tile.name}，支付 $${tile.price}。`);
  } else if (command.type === "PASS") {
    state.phase = "end";
    log(state, `${player.name} 暫不購入${tile.name}。`);
  } else if (command.type === "UPGRADE") {
    player.cash -= 120; state.properties[command.tile].level++;
    state.upgradedTurn = state.turnSerial;
    log(state, `${player.name} 升級${BOARD[command.tile].name}，支付 $120。`);
  } else if (command.type === "SELL") sell(state, player, BOARD[command.tile]);
  else if (command.type === "END_TURN") {
    let next = state.turn;
    do { next = (next + 1) % state.players.length; if (next === 0) state.round++; } while (state.players[next].bankrupt);
    state.turn = next;
    state.turnSerial = (state.turnSerial || 0) + 1;
    state.phase = "roll";
    if (state.round > MAX_ROUNDS) { state.round = MAX_ROUNDS; finish(state, "round-limit"); }
  }
  // A bankrupt current player still needs to advance to the next survivor.
  if (state.phase !== "finished" && state.players[state.turn].bankrupt) {
    let next = state.turn;
    do { next = (next + 1) % state.players.length; if (next === 0) state.round++; } while (state.players[next].bankrupt);
    state.turn = next; state.turnSerial = (state.turnSerial || 0) + 1; state.phase = "roll";
    if (state.round > MAX_ROUNDS) { state.round = MAX_ROUNDS; finish(state, "round-limit"); }
  }
  return state;
}

export function forfeitGame(input) {
  if (!input || input.phase === "finished") return input;
  const state = clone(input);
  state.revision++;
  state.players[0].bankrupt = true;
  state.players[0].cash = 0;
  ownedTiles(state, "human").forEach(t => { state.properties[t.id] = { owner: null, level: 0 }; });
  finish(state, "forfeit");
  return state;
}

export function botCommand(state) {
  const player = state.players[state.turn];
  const base = { revision: state.revision, actor: player.id };
  if (state.phase === "roll") return { ...base, type: "ROLL" };
  if (state.phase === "purchase") return { ...base, type: player.cash >= BOARD[player.position].price + 180 ? "BUY" : "PASS" };
  if (state.phase === "end") {
    const best = ownedTiles(state, player.id).filter(t => state.properties[t.id].level < 2).sort((a, b) => b.rent - a.rent)[0];
    if (best && player.cash >= 650 && state.upgradedTurn !== state.turnSerial) return { ...base, type: "UPGRADE", tile: best.id };
    return { ...base, type: "END_TURN" };
  }
  return null;
}

export function validateSave(state, ownerId) {
  if (!state || state.ruleset !== RULESET || state.ownerId !== ownerId || !integer(state.seed, 1, 4294967295)) return false;
  if (!Array.isArray(state.players) || state.players.length < 2 || state.players.length > 4 || !integer(state.turn, 0, state.players.length - 1)) return false;
  if (!integer(state.round, 1, MAX_ROUNDS) || !integer(state.revision, 0, 100000) || !integer(state.logSerial, 1, 100000)) return false;
  if (!["roll", "purchase", "end", "finished"].includes(state.phase)) return false;
  if (!state.players.every((p, i) => p.id === (i === 0 ? "human" : `bot-${i - 1}`) && p.bot === (i > 0) && typeof p.name === "string" && p.name.length <= 30 && ["male", "female"].includes(p.character) && p.color === PLAYER_COLORS[i] && typeof p.bankrupt === "boolean" && integer(p.cash, 0, 1000000) && integer(p.position, 0, 31) && integer(p.jailedTurns, 0, 3) && (!p.jailedTurns || p.position === 8))) return false;
  if (!state.properties || Object.keys(state.properties).length !== BOARD.filter(t => t.type === "property").length) return false;
  if (!BOARD.filter(t => t.type === "property").every(t => { const d = state.properties[t.id]; return d && (d.owner === null || state.players.some(p => p.id === d.owner && !p.bankrupt)) && integer(d.level, 0, 2) && (d.owner !== null || d.level === 0); })) return false;
  if (!Array.isArray(state.log) || state.log.length > 40 || !state.log.every(e => typeof e.text === "string" && e.text.length <= 300 && typeof e.id === "string" && integer(e.round, 1, MAX_ROUNDS))) return false;
  if (!Array.isArray(state.dice) || state.dice.length !== 2 || !state.dice.every(d => integer(d, 1, 6))) return false;
  if (state.movement && (!integer(state.movement.from, 0, 31) || !integer(state.movement.to, 0, 31) || !integer(state.movement.steps, 2, 12) || !state.players.some(p => p.id === state.movement.playerId) || !integer(state.movement.revision, 1, state.revision))) return false;
  if (state.turnSerial !== undefined && !integer(state.turnSerial, 0, 1000)) return false;
  if (state.upgradedTurn !== undefined && !integer(state.upgradedTurn, 0, 1000)) return false;
  if (state.phase !== "finished" && state.players[state.turn].bankrupt) return false;
  if (state.phase === "purchase" && (BOARD[state.players[state.turn].position].type !== "property" || state.properties[state.players[state.turn].position].owner)) return false;
  if (!Array.isArray(state.winners) || state.winners.some(id => !state.players.some(p => p.id === id && !p.bankrupt))) return false;
  if (state.phase === "finished" && (!["last-standing", "round-limit", "forfeit"].includes(state.endReason) || state.winners.length === 0)) return false;
  return true;
}
