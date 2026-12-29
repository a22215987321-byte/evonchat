// Local four-player tabletop rules. No accounts, persistence, clocks or network.
// Amounts are fictional game currency; cards in a hand are a record, not reusable effects.
const freezeItems = items => Object.freeze(items.map(item => Object.freeze(item)));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const roundRate = value => Math.round(clamp(value, 0, 5) * 100) / 100;

export const INSTITUTIONS = freezeItems([
  { id: 'fed', name: '美聯儲', english: 'FED', color: '#A83F39', start: 0, art: 'fed' },
  { id: 'govt', name: '政府', english: 'GOVT', color: '#256693', start: 7, art: 'govt' },
  { id: 'exchange', name: '交易所', english: 'EXCHANGE', color: '#247562', start: 14, art: 'exchange' },
  { id: 'broker', name: '券商', english: 'BROKER', color: '#C6A047', start: 21, art: 'broker' },
]);

const EVENT_TYPES = {
  stamp: { name: '印花稅', english: 'Stamp Duty', art: 'stamp', sign: -1, rateDelta: 0, indexDelta: -1 },
  bond: { name: '國債', english: 'Bond', art: 'bond', sign: 1, rateDelta: -.25, indexDelta: 2 },
  ipo: { name: 'IPO上市', english: 'IPO', art: 'ipo', sign: 1, rateDelta: 0, indexDelta: 4 },
  margin: { name: '融資', english: 'Margin', art: 'margin', sign: -1, rateDelta: .25, indexDelta: -2 },
  bank: { name: '商業銀行', english: 'Bank', art: 'bank', sign: 1, rateDelta: 0, indexDelta: 1 },
  swan: { name: '黑天鵝', english: 'Black Swan', art: 'swan', sign: 0, rateDelta: 0, indexDelta: 0 },
  policy: { name: '政策', english: 'Policy', art: 'policy', sign: 0, rateDelta: 0, indexDelta: 0 },
};
// Each rail has six ordinary cells. Four corners plus24 cells =28.
const RAILS = [
  [['stamp',100000], ['bond',300000], ['ipo',500000], ['margin',100000], ['bank',100000], ['swan',500000]],
  [['stamp',100000], ['policy',100000], ['ipo',500000], ['bank',300000], ['bond',300000], ['swan',500000]],
  [['stamp',100000], ['margin',300000], ['bank',100000], ['policy',100000], ['ipo',500000], ['swan',500000]],
  [['bond',300000], ['stamp',100000], ['bank',100000], ['margin',300000], ['policy',100000], ['swan',500000]],
];

function perimeterPosition(id) {
  if (id <= 7) return { row: 1, col: id + 1 };
  if (id <= 14) return { row: id - 6, col: 8 };
  if (id <= 21) return { row: 8, col: 22 - id };
  return { row: 29 - id, col: 1 };
}

function eventDescription(type, amount) {
  const money = `$${amount / 1000}K`;
  if (type === 'swan') return '抽取一張黑天鵝卡，按卡片說明結算。';
  if (type === 'policy') return '抽取一張政策卡，按卡片說明結算。';
  if (type === 'stamp') return `繳付印花稅 ${money}，市場指數下跌1點。資金不足時扣至0。`;
  if (type === 'bond') return `收取國債收益 ${money}，利率下調0.25個百分點，市場指數上升2點。`;
  if (type === 'ipo') return `收取上市收益 ${money}，市場指數上升4點。`;
  if (type === 'margin') return `繳付融資成本 ${money}，利率上調0.25個百分點，市場指數下跌2點。資金不足時扣至0。`;
  return `收取銀行收益 ${money}，市場指數上升1點。`;
}

export const TILES = freezeItems(Array.from({ length: 28 }, (_, id) => {
  const side = Math.floor(id / 7), institution = INSTITUTIONS[side];
  if (id % 7 === 0) return {
    id, ...perimeterPosition(id), type: 'corner', name: institution.name, english: institution.english,
    amount: 200000, color: institution.color, art: institution.art, institutionId: institution.id,
    cashDelta: 0, rateDelta: 0, indexDelta: 0,
    description: '經過或停在自己的大本營，收取 $200K；其他大本營不另發資金。',
  };
  const [type, amount] = RAILS[side][id % 7 - 1], event = EVENT_TYPES[type];
  return {
    id, ...perimeterPosition(id), type, name: event.name, english: event.english, amount,
    color: institution.color, art: event.art, cashDelta: amount * event.sign,
    rateDelta: event.rateDelta, indexDelta: event.indexDelta, description: eventDescription(type, amount),
  };
}));

export const CARDS = freezeItems([
  { id: 'financial-crash', deck: 'swan', title: '金融海嘯', english: 'FINANCIAL CRISIS', art: 'crash',
    description: '資產急跌，支付 $500K。市場指數下跌18點，利率下調0.5個百分點。資金不足時扣至0。',
    cashDelta: -500000, rateDelta: -.5, indexDelta: -18 },
  { id: 'hyperinflation', deck: 'swan', title: '惡性通脹', english: 'HYPERINFLATION', art: 'inflation',
    description: '營運成本急升，支付 $500K。市場指數下跌12點，利率上調1個百分點。資金不足時扣至0。',
    cashDelta: -500000, rateDelta: 1, indexDelta: -12 },
  { id: 'exchange-outage', deck: 'swan', title: '交易所宕機', english: 'EXCHANGE OUTAGE', art: 'outage',
    description: '交易系統停擺，支付 $500K。市場指數下跌10點，利率不變。資金不足時扣至0。',
    cashDelta: -500000, rateDelta: 0, indexDelta: -10 },
  { id: 'liquidity-support', deck: 'policy', title: '流動性支持', english: 'LIQUIDITY SUPPORT', art: 'policy',
    description: '獲得 $100K 流動資金。利率下調0.5個百分點，市場指數上升8點。',
    cashDelta: 100000, rateDelta: -.5, indexDelta: 8 },
  { id: 'tax-relief', deck: 'policy', title: '稅務寬減', english: 'TAX RELIEF', art: 'policy',
    description: '獲得 $100K 稅務回贈。市場指數上升5點，利率不變。',
    cashDelta: 100000, rateDelta: 0, indexDelta: 5 },
  { id: 'confidence-plan', deck: 'policy', title: '信心重建', english: 'CONFIDENCE PLAN', art: 'policy',
    description: '獲得 $100K 市場支援。市場指數上升10點，利率下調0.25個百分點。',
    cashDelta: 100000, rateDelta: -.25, indexDelta: 10 },
]);

export function createTycoonState(seed = 12345) {
  return {
    players: INSTITUTIONS.map(item => ({ ...item, position: item.start, cash: 2000000, hand: [] })),
    turn: 0, phase: 'ready', pending: null, rate: 2.5, market: 100, history: [100], dice: null,
    revision: 0, seed: Number.isInteger(seed) && seed > 0 && seed <= 0xffffffff ? seed >>> 0 : 12345,
    deckCursor: { swan: 0, policy: 0 }, lastResult: null,
  };
}

function copyState(state) {
  return { ...state, players: state.players.map(player => ({ ...player, hand: [...player.hand] })),
    history: [...state.history], deckCursor: { ...state.deckCursor }, pending: state.pending && { ...state.pending } };
}

function applyEffect(state, effect, source) {
  const player = state.players[state.turn];
  const cashBefore = player.cash, rateBefore = state.rate, marketBefore = state.market;
  player.cash = clamp(player.cash + effect.cashDelta, 0, Number.MAX_SAFE_INTEGER);
  state.rate = roundRate(state.rate + effect.rateDelta);
  state.market = clamp(state.market + effect.indexDelta, 0, 200);
  state.history = [...state.history, state.market].slice(-12);
  state.lastResult = {
    title: effect.title || effect.name, description: effect.description, source, playerId: player.id,
    cashDelta: player.cash - cashBefore, rateDelta: Math.round((state.rate - rateBefore) * 100) / 100,
    indexDelta: state.market - marketBefore,
  };
}

function openCard(state, deck, source) {
  const cards = CARDS.filter(card => card.deck === deck), cursor = state.deckCursor[deck];
  const card = cards[cursor % cards.length];
  state.deckCursor[deck] = cursor + 1;
  state.pending = { cardId: card.id, instanceId: `${deck}-${cursor}-${state.revision + 1}`,
    source, playerId: state.players[state.turn].id };
  state.phase = 'event';
}

function isUsableState(state) {
  return state && Number.isInteger(state.revision) && state.revision >= 0
    && Number.isInteger(state.turn) && state.turn >= 0 && state.turn < 4
    && Array.isArray(state.players) && state.players.length === 4
    && state.players.every(player => player && Array.isArray(player.hand) && Number.isFinite(player.cash)
      && player.cash >= 0 && Number.isInteger(player.position) && player.position >= 0 && player.position < 28)
    && Number.isFinite(state.rate) && state.rate >= 0 && state.rate <= 5
    && Number.isFinite(state.market) && Array.isArray(state.history) && state.deckCursor
    && ['swan', 'policy'].every(deck => Number.isSafeInteger(state.deckCursor[deck]) && state.deckCursor[deck] >= 0);
}

// Revision+phase guards make repeated clicks and stale modal callbacks no-ops.
export function reduceTycoon(state, action) {
  if (!isUsableState(state) || !action || action.revision !== state.revision) return state;
  if (action.type === 'ROLL') {
    if (state.phase !== 'ready' || state.pending) return state;
    const next = copyState(state), player = next.players[next.turn];
    let random = next.seed | 0;
    random ^= random << 13; random ^= random >>> 17; random ^= random << 5;
    next.seed = random >>> 0;
    next.dice = 1 + Math.floor(next.seed / 0x100000000 * 6);
    const ownStart = INSTITUTIONS[next.turn].start;
    for (let step = 1; step <= next.dice; step += 1) {
      if ((player.position + step) % 28 === ownStart) player.cash = Math.min(Number.MAX_SAFE_INTEGER, player.cash + 200000);
    }
    player.position = (player.position + next.dice) % 28;
    const tile = TILES[player.position];
    if (tile.type === 'swan' || tile.type === 'policy') openCard(next, tile.type, 'tile');
    else { applyEffect(next, tile, 'tile'); next.phase = 'end'; }
    next.revision += 1;
    return next;
  }
  if (action.type === 'DRAW') {
    if (state.phase !== 'ready' || state.pending || !['swan','policy'].includes(action.deck)) return state;
    const next = copyState(state); openCard(next, action.deck, 'deck'); next.revision += 1; return next;
  }
  if (action.type === 'ACK_EVENT') {
    if (state.phase !== 'event' || !state.pending || state.pending.instanceId !== action.instanceId
      || state.pending.playerId !== state.players[state.turn].id) return state;
    const card = CARDS.find(item => item.id === state.pending.cardId);
    if (!card) return state;
    const next = copyState(state);
    applyEffect(next, card, next.pending.source);
    next.players[next.turn].hand.push({ cardId: card.id, instanceId: next.pending.instanceId });
    next.pending = null; next.phase = 'end'; next.revision += 1;
    return next;
  }
  if (action.type === 'END_TURN') {
    if (state.phase !== 'end' || state.pending) return state;
    const next = copyState(state);
    next.turn = (next.turn + 1) % 4; next.phase = 'ready'; next.dice = null; next.lastResult = null;
    next.revision += 1; return next;
  }
  return state;
}
