import { CARDS, INSTITUTIONS, TILES, createTycoonState, reduceTycoon } from '../lib/board-game/capitalTycoon';

const act = (state, type, extra = {}) => reduceTycoon(state, { type, revision: state.revision, ...extra });
const acknowledge = state => act(state, 'ACK_EVENT', { instanceId: state.pending.instanceId });
const finish = state => act(state.phase === 'event' ? acknowledge(state) : state, 'END_TURN');
const landOn = (tileId, seed = 12345, turn = 0) => {
  const state = createTycoonState(seed); state.turn = turn;
  const roll = act(state, 'ROLL').dice;
  state.players[turn].position = (tileId - roll + 28) % 28;
  return [state, act(state, 'ROLL')];
};

test('strict8×8 ring has28 distinctcells, fourcorners and6 standards peredge', () => {
  expect(TILES).toHaveLength(28);
  expect(new Set(TILES.map(tile => `${tile.row},${tile.col}`)).size).toBe(28);
  expect(TILES.every(tile => (tile.row === 1 || tile.row === 8 || tile.col === 1 || tile.col === 8)
    && tile.row >= 1 && tile.row <= 8 && tile.col >= 1 && tile.col <= 8)).toBe(true);
  expect(TILES.filter(tile => tile.type === 'corner').map(({id,row,col}) => [id,row,col]))
    .toEqual([[0,1,1],[7,1,8],[14,8,8],[21,8,1]]);
  for (const side of [0,1,2,3]) expect(TILES.slice(side * 7 + 1,side * 7 + 7)).toHaveLength(6);
  expect(TILES.every(tile => tile.name && tile.english && tile.art && tile.color && tile.amount > 0)).toBe(true);
  for (let i = 0; i < TILES.length; i += 1) {
    const current = TILES[i], next = TILES[(i + 1) % TILES.length];
    expect(Math.abs(current.row - next.row) + Math.abs(current.col - next.col)).toBe(1);
  }
});

test('four institutions start at own headquarters with separatefunds and emptyhands', () => {
  const a = createTycoonState(), b = createTycoonState();
  expect(a.players.map(player => player.position)).toEqual([0,7,14,21]);
  expect(a.players.map(player => player.cash)).toEqual([2000000,2000000,2000000,2000000]);
  expect(a.players.map(player => player.english)).toEqual(['FED','GOVT','EXCHANGE','BROKER']);
  a.players[0].hand.push({cardId:'test'});
  expect(a.players.slice(1).every(player => player.hand.length === 0)).toBe(true);
  expect(b.players.every(player => player.hand.length === 0)).toBe(true);
  expect(Object.isFrozen(INSTITUTIONS[0])).toBe(true);
});

test('roll is deterministic, immutable and rejectsdoubleclick, stalerevision and invalidphases', () => {
  const state = createTycoonState(81345), original = JSON.stringify(state), command = { type:'ROLL', revision:0 };
  const next = reduceTycoon(state, command);
  expect(next).toEqual(reduceTycoon(createTycoonState(81345), command));
  expect(JSON.stringify(state)).toBe(original);
  expect(next.dice).toBeGreaterThanOrEqual(1); expect(next.dice).toBeLessThanOrEqual(6);
  expect(next.players[0].position).toBe(next.dice);
  expect(reduceTycoon(next, command)).toBe(next);
  expect(act(next,'ROLL')).toBe(next);
  expect(act(state,'END_TURN')).toBe(state);
  expect(act(state,'ACK_EVENT',{instanceId:'fake'})).toBe(state);
  expect(act(state,'MISSING')).toBe(state);
});

test.each(['swan','policy'])('landing on%s opens same cardflow as centralpile without applyingeffect early', deck => {
  const tile = TILES.find(item => item.type === deck), [state, next] = landOn(tile.id);
  expect(next.phase).toBe('event'); expect(next.pending.source).toBe('tile');
  expect(CARDS.find(card => card.id === next.pending.cardId).deck).toBe(deck);
  expect(next.players[0].cash).toBe(state.players[0].cash);
  expect(next.players[0].hand).toHaveLength(0);
  expect(act(next,'END_TURN')).toBe(next);
  expect(act(next,'DRAW',{deck})).toBe(next);
});

test('acknowledgement resolves once, records independentcard instance and cannotsteal anotherplayerspending', () => {
  const start = createTycoonState(), event = act(start,'DRAW',{deck:'swan'}), original = JSON.stringify(event);
  const command = {type:'ACK_EVENT', revision:event.revision, instanceId:event.pending.instanceId};
  const settled = reduceTycoon(event,command);
  expect(JSON.stringify(event)).toBe(original);
  expect(settled.players[0].cash).toBe(1500000);
  expect(settled.rate).toBe(2); expect(settled.market).toBe(82); expect(settled.history).toEqual([100,82]);
  expect(settled.players[0].hand).toEqual([{cardId:'financial-crash',instanceId:event.pending.instanceId}]);
  expect(settled.pending).toBeNull(); expect(settled.phase).toBe('end');
  expect(reduceTycoon(settled,command)).toBe(settled);
  expect(act(settled,'ACK_EVENT',{instanceId:command.instanceId})).toBe(settled);
  expect(act(event,'ACK_EVENT',{instanceId:'wrong'})).toBe(event);
  const wrongOwner = {...event,turn:1}; expect(act(wrongOwner,'ACK_EVENT',{instanceId:command.instanceId})).toBe(wrongOwner);
});

test('central draw stays oncurrenttile and can onlyoccur once perturn', () => {
  const start = createTycoonState(), drawn = act(start,'DRAW',{deck:'policy'}), settled = acknowledge(drawn);
  expect(drawn.players.map(player => player.position)).toEqual(start.players.map(player => player.position));
  expect(settled.players[0].cash).toBe(2100000); // No stationarystartbonus.
  expect(act(settled,'DRAW',{deck:'swan'})).toBe(settled);
  expect(act(settled,'ROLL')).toBe(settled);
  expect(act(start,'DRAW',{deck:'wrong'})).toBe(start);
});

test('turn advances throughfour institutions; repeating an old event doesnotaffect newturn', () => {
  let state = createTycoonState(); const order = [];
  for (let i = 0; i < 8; i += 1) {
    order.push(state.turn); const pending = act(state,'DRAW',{deck:'policy'});
    const ack = {type:'ACK_EVENT',revision:pending.revision,instanceId:pending.pending.instanceId};
    state = finish(pending);
    expect(state.phase).toBe('ready'); expect(state.dice).toBeNull();
    expect(reduceTycoon(state,ack)).toBe(state);
  }
  expect(order).toEqual([0,1,2,3,0,1,2,3]);
  expect(state.players.map(player=>player.hand.length)).toEqual([2,2,2,2]);
  expect(state.players.map(player=>player.cash)).toEqual([2200000,2200000,2200000,2200000]);
  const instances = state.players.flatMap(player=>player.hand.map(card=>card.instanceId));
  expect(new Set(instances).size).toBe(8);
});

test('everyrequested swancard cycles through with its own effect andillustration', () => {
  let state = createTycoonState(); const titles = [], arts = [];
  for (let i = 0; i < 3; i += 1) {
    state = act(state,'DRAW',{deck:'swan'});
    const card = CARDS.find(item=>item.id===state.pending.cardId); titles.push(card.title); arts.push(card.art);
    const before = state.players[state.turn].cash, resolved = acknowledge(state);
    expect(resolved.players[state.turn].cash).toBe(before+card.cashDelta);
    expect(card.description).toContain('$500K'); state = act(resolved,'END_TURN');
  }
  expect(titles).toEqual(['金融海嘯','惡性通脹','交易所宕機']);
  expect(arts).toEqual(['crash','inflation','outage']);
});

test('lowfunds andboundedrate/index reflectactualapplied deltas, history staysbounded', () => {
  let state = createTycoonState(); state.players[0].cash=20000; state.rate=.1; state.market=5;
  const next = acknowledge(act(state,'DRAW',{deck:'swan'}));
  expect(next.players[0].cash).toBe(0); expect(next.rate).toBe(0); expect(next.market).toBe(0);
  expect(next.lastResult).toMatchObject({cashDelta:-20000,rateDelta:-.1,indexDelta:-5});
  state = createTycoonState(); state.rate=4.8; state.deckCursor.swan=1;
  expect(acknowledge(act(state,'DRAW',{deck:'swan'})).rate).toBe(5);
  state = createTycoonState(); state.market=198;
  expect(acknowledge(act(state,'DRAW',{deck:'policy'})).market).toBe(200);
  for(let i=0;i<20;i+=1) state=finish(act(state,'DRAW',{deck:'policy'}));
  expect(state.history).toHaveLength(12); expect(state.history.every(value=>value<=200&&value>=0)).toBe(true);
});

test('ordinary events apply exactprintedamount withappropriatecashdirection', () => {
  for(const type of ['stamp','bond','ipo','margin','bank']) {
    const tile=TILES.find(item=>item.type===type),[state,next]=landOn(tile.id,12345,1);
    expect(next.phase).toBe('end'); expect(next.pending).toBeNull();
    expect(next.players[1].cash).toBe(state.players[1].cash+tile.cashDelta);
    expect(Math.abs(tile.cashDelta)).toBe(tile.amount);
    expect(next.lastResult.description).toBe(tile.description);
  }
});

test('passingownheadquarters paysonebonus; startingthere orpassinganother headquarters doesnot', () => {
  for(let turn=0;turn<4;turn+=1){
    const start = INSTITUTIONS[turn].start,[before,next]=landOn(start,12345,turn);
    expect(next.players[turn].cash).toBe(before.players[turn].cash+200000);
    const other=INSTITUTIONS[(turn+1)%4].start,[otherBefore,otherNext]=landOn(other,12345,turn);
    expect(otherNext.players[turn].cash).toBe(otherBefore.players[turn].cash);
  }
  const start=createTycoonState(), moved=act(start,'ROLL'),tile=TILES[moved.players[0].position];
  expect(moved.players[0].cash).toBe(start.players[0].cash+(tile.type==='swan'||tile.type==='policy'?0:tile.cashDelta));
});

test('nonsensical actions andmalformed states are harmless noops; invalidseed normalizes', () => {
  const state=createTycoonState(); expect(reduceTycoon(state,null)).toBe(state);
  expect(reduceTycoon(null,{type:'ROLL',revision:0})).toBeNull();
  expect(reduceTycoon(state,{type:'ROLL'})).toBe(state);
  const invalid={...state,players:[]};expect(act(invalid,'ROLL')).toBe(invalid);
  expect(createTycoonState(0).seed).toBe(12345);expect(createTycoonState(NaN).seed).toBe(12345);
});
