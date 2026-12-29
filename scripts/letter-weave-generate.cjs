/*
 * Letter Weave authoring helper. It builds a full-board path first, partitions
 * the path by answer length, and only then fills letters. Candidate boards must
 * give every answer exactly one legal eight-neighbour path.
 *
 * Run: node scripts/letter-weave-generate.cjs [breakfast|woodland|packing|all|validate]
 * The script writes only to stdout. Curated puzzle data lives in puzzles.ts.
 */
const ROWS = 8;
const COLS = 6;
const SIZE = ROWS * COLS;
const normalize = word => word.replace(/[^A-Z]/g, '');
const neighbours = Array.from({ length: SIZE }, (_, i) => {
  const r = Math.floor(i / COLS), c = i % COLS;
  const result = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) result.push(nr * COLS + nc);
  }
  return result;
});
let seed = 18743;
function random() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
}
const pick = items => items[Math.floor(random() * items.length)];
function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function fullBoardPath() {
  let path = Array.from({ length: SIZE }, (_, i) => {
    const row = Math.floor(i / COLS), col = i % COLS;
    return row * COLS + (row % 2 ? COLS - col - 1 : col);
  });
  // A backbite reverses a prefix and reconnects it to the old endpoint;
  // adjacency and coverage are therefore preserved without using any letters.
  for (let turn = 0; turn < 300; turn++) {
    if (random() < 0.5) path.reverse();
    const candidates = neighbours[path[0]].filter(cell => path.indexOf(cell) > 1);
    if (!candidates.length) continue;
    const index = path.indexOf(pick(candidates));
    path = [...path.slice(0, index).reverse(), ...path.slice(index)];
  }
  return path;
}
function pathsFor(grid, word, limit = Infinity) {
  const letters = normalize(word);
  const found = [];
  const used = new Uint8Array(SIZE);
  const path = [];
  function visit(cell, offset) {
    if (found.length >= limit || used[cell] || grid[cell] !== letters[offset]) return;
    used[cell] = 1; path.push(cell);
    if (offset === letters.length - 1) found.push([...path]);
    else for (const next of neighbours[cell]) visit(next, offset + 1);
    path.pop(); used[cell] = 0;
  }
  for (let i = 0; i < SIZE; i++) visit(i, 0);
  return found;
}
function spansBoard(path) {
  const rows = path.map(cell => Math.floor(cell / COLS));
  const cols = path.map(cell => cell % COLS);
  return (Math.min(...rows) === 0 && Math.max(...rows) === ROWS - 1)
    || (Math.min(...cols) === 0 && Math.max(...cols) === COLS - 1);
}
const definitions = [
  {
    id: 'breakfast', themeClue: 'The morning menu',
    answers: [
      ['BREAKFAST', '早餐', 'break（打破）＋ fast（禁食）：結束一夜未進食的狀態。'],
      ['CROISSANT', '可頌；牛角麵包', '法語借詞；沒有常用、適合拆解的英語詞根或詞綴。'],
      ['PANCAKE', '鬆餅；薄煎餅', 'pan（平底鍋）＋ cake（糕餅）。'],
      ['WAFFLE', '格子鬆餅', '沒有常用、適合拆解的英語詞根或詞綴。'],
      ['YOGURT', '優格；乳酪', '沒有常用、適合拆解的英語詞根或詞綴。'],
      ['BACON', '培根；煙肉', '沒有常用、適合拆解的英語詞根或詞綴。'],
      ['MUFFIN', '瑪芬；鬆糕', '沒有常用、適合拆解的英語詞根或詞綴。'],
    ],
  },
  {
    id: 'woodland', themeClue: 'Neighbors in the woods',
    answers: [
      ['FOREST LIFE', '森林裡的生命', 'forest（森林）＋ life（生命）：名詞組成的片語。'],
      ['SQUIRREL', '松鼠', '沒有常用、適合拆解的英語詞根或詞綴。'],
      ['RABBIT', '兔子', '沒有常用、適合拆解的英語詞根或詞綴。'],
      ['BADGER', '獾', '沒有常用、適合拆解的英語詞根或詞綴。'],
      ['HEDGEHOG', '刺蝟', 'hedge（樹籬）＋ hog（豬）；兩個字合成動物名稱。'],
      ['DEER', '鹿', '沒有常用、適合拆解的英語詞根或詞綴；單複數同形。'],
      ['INSECT', '昆蟲', '沒有常用、適合初學者拆解的英語詞綴，可整字記憶。'],
    ],
  },
  {
    id: 'packing', themeClue: "Don't leave home without them",
    answers: [
      ['PACKING LIST', '行李打包清單', 'pack（打包）＋ -ing ＋ list（清單）。'],
      ['PASSPORT', '護照', '現代英語中通常整字記憶，沒有常用、適合拆解的詞綴。'],
      ['HEADPHONES', '耳機', 'head（頭）＋ phone（聲音相關詞素）＋ -s；通常用複數。'],
      ['TICKET', '車票；機票', '沒有常用、適合拆解的英語詞根或詞綴。'],
      ['CAMERA', '相機', '沒有常用、適合拆解的英語詞根或詞綴。'],
      ['CHARGER', '充電器', 'charge（充電）＋ -er（執行某種功能的人或物）。'],
    ],
  },
];
const extraWords = `ABLE ACNE ACORN ACRE ACTOR AGENT AGREE AIRY ALAS ALSO AMEN AMONG AMPLE ANGEL ANGLE ANGRY ANKLE ANTS ANEW AREA ARMY ARTS ASHES ATOM AUNT AWAY AXIS BABY BACK BAKE BALD BALL BAND BANK BARE BARK BARN BASE BATH BEAD BEAM BEAN BEAR BEAT BEEF BEEN BEER BELL BELT BEND BEST BIRD BITE BLOW BLUE BOAR BOAT BODY BOLD BONE BOOK BOOM BORN BOSS BOTH BOWL BRAG BRAN BROW BURN BURY BUSY CAFE CAGE CAKE CALF CALL CALM CAME CAMP CANE CAPE CARD CARE CART CASE CASH CAST CATS CAVE CELL CHAT CHEF CHEW CHIN CHIP CHOP CITE CITY CLAM CLAP CLAY CLIP CLUB CLUE COAL COAT COIN COLD COME COOK COOL COPE COPY CORE CORN COST COVE CRAB CROP CROW CUBE CURE CURL CUTE DARE DARK DART DASH DATA DATE DAWN DAYS DEAD DEAF DEAL DEAR DEBT DECK DEED DEEP DEER DELI DENY DESK DICE DIET DINE DIRT DISH DIVE DOCK DOES DONE DOOR DOSE DOWN DRAW DREW DROP DRUM DUAL DUCK DULL DUNE DUSK DUST DUTY EACH EARN EARS EASE EAST EASY EATS ECHO EDGE EDIT ELSE EMIT ENVY EVEN EVER EVIL EXIT FACE FACT FADE FAIL FAIR FAKE FALL FAME FANG FARE FARM FAST FATE FEAR FEAT FEED FEEL FEET FELL FELT FERN FILE FILL FILM FIND FINE FIRE FIRM FISH FIST FITS FIVE FLAG FLAP FLAT FLAW FLEA FLED FLEE FLEW FLIP FLOW FOAM FOLD FOLK FOND FOOD FOOL FOOT FORD FORE FORK FORM FORT FOUL FOUR FREE FROG FROM FUEL FULL FUND FUSE FUSS GAIN GALE GAME GANG GAPE GATE GAVE GEAR GEMS GERM GIFT GIRL GIVE GLAD GLEE GLOW GLUE GOAL GOAT GOES GOLD GOLF GONE GOOD GOWN GRAB GRAM GREW GRIN GRIP GROW GULF GUST HAIR HALF HALL HALO HAND HANG HARD HARE HARM HARP HATE HAVE HAWK HAZE HEAD HEAL HEAP HEAR HEAT HEEL HELD HELP HERE HERO HIDE HIGH HIKE HILL HINT HIRE HIVE HOLD HOLE HOME HOOD HOOK HOPE HORN HOST HOUR HUGE HUNT HURT IDEA IDLE INCH INTO IRIS IRON ITEM JACK JAIL JARS JAWS JEAN JEEP JOIN JOKE JOLT JUMP JUNE JURY JUST KEEN KEEP KEPT KICK KIND KING KISS KITE KNEE KNEW KNIT KNOT KNOW LACE LACK LADY LAID LAKE LAMB LAMP LAND LANE LAST LATE LAWN LAZY LEAD LEAF LEAK LEAN LEAP LEFT LEND LENS LESS LIAR LICE LIED LIFE LIFT LIKE LIME LINE LION LIST LIVE LOAD LOAF LOAN LOCK LOFT LOGO LONE LONG LOOK LOOP LOOSE LORD LOSE LOSS LOST LOUD LOVE LUCK LUMP LUNG MADE MAIL MAIN MAKE MALE MALT MANY MARE MARK MASK MASS MATE MATH MAZE MEAL MEAN MEAT MEET MELT MENU MICE MILD MILE MILK MILL MIND MINE MINT MISS MIST MOAN MODE MOLD MOLE MOOD MOON MORE MOST MOTH MOVE MUCH MULE MUSE MUST MYTH NAIL NAME NAVY NEAR NEAT NECK NEED NEST NEWS NEXT NICE NINE NODE NONE NOON NORM NOSE NOTE NOUN OATH OATS OBEY ODDS ONCE ONES ONLY ONTO OPEN ORAL ORES OVAL OVER OWLS PACE PACK PAGE PAID PAIL PAIN PAIR PALE PALM PANE PARK PART PASS PAST PATH PEAK PEAR PEAS PEAT PEEL PEEK PEER PEST PICK PIER PILE PILL PINE PINK PIPE PLAN PLAY PLOT PLUM PLUS POEM POET POKE POLE POND POOL POOR PORE PORK PORT POSE POST POUR PRAY PREY PULL PURE PUSH QUIT QUIZ RACE RACK RAFT RAGE RAID RAIL RAIN RAKE RANK RARE RASH RATE RAYS READ REAL REAP REAR REED REEF REEL REIN RENT REST RICE RICH RIDE RIFT RING RIPE RISE RISK ROAD ROAM ROAR ROBE ROCK RODE ROLE ROLL ROOF ROOM ROOT ROPE ROSE ROWS RUBY RUDE RUIN RULE RUSH RUST SACK SAFE SAGE SAID SAIL SAKE SALE SALT SAME SAND SANE SANG SANK SAVE SCAN SCAR SEAL SEAM SEAT SEED SEEK SEEM SEEN SELF SELL SEND SENT SHED SHIN SHIP SHOE SHOP SHOT SHOW SHUT SICK SIDE SIGH SIGN SILK SING SINK SITE SIZE SKIN SKIP SLAM SLAP SLIM SLIP SLOW SLUG SNAP SNOW SOAK SOAP SOAR SOCK SODA SOFA SOFT SOIL SOLD SOLE SOME SONG SOON SORE SORT SOUL SOUR SPAN SPIN SPIT SPOT STAR STAY STEM STEP STEW STIR STOP SUCH SUIT SUNG SURE SWAM SWAN SWAP SWIM TACK TAIL TAKE TALE TALK TALL TAME TANK TAPE TASK TASTE TEAM TEAR TELL TEND TENT TERM TEST TEXT THAN THAT THAW THEM THEN THEY THIN THIS TICK TIDE TIDY TIED TIER TILE TILL TILT TIME TINY TIRE TOAD TOES TOLD TOLL TOMB TONE TOOK TOOL TORE TORN TOSS TOUR TOWN TRAP TRAY TREE TRIM TRIO TRIP TRUE TUBE TUNA TUNE TURN TWIN TYPE UNIT UNTO UPON URGE USED USER VAIN VARY VASE VAST VEIL VEIN VENT VERB VERY VEST VIEW VINE VOTE WADE WAGE WAIT WAKE WALK WALL WANT WARD WARE WARM WARN WARP WASH WASP WAVE WAYS WEAK WEAR WEED WEEK WELL WENT WERE WEST WHAT WHEN WHIP WIDE WIFE WILD WILL WIND WINE WING WINK WIRE WISE WISH WITH WOKE WOLF WOMB WOOD WOOL WORD WORE WORK WORM WORN WRAP YARD YARN YEAR YELL YOGA YOUR ZERO ZEST ZINC ZONE`.split(/\s+/);
function build(definition) {
  // Each board has its own reproducible sequence, even when invoked with all.
  seed = 18743;
  if (definition.answers.reduce((sum, answer) => sum + normalize(answer[0]).length, 0) !== SIZE) throw new Error('Answer letters must sum to 48');
  for (let attempt = 1; attempt <= 250000; attempt++) {
    const fullPath = fullBoardPath();
    const answerOrder = shuffle(definition.answers);
    const grid = Array(SIZE);
    const answers = [];
    let offset = 0;
    for (const [word, meaning, root] of answerOrder) {
      const letters = normalize(word);
      const path = fullPath.slice(offset, offset + letters.length);
      offset += letters.length;
      for (let i = 0; i < path.length; i++) grid[path[i]] = letters[i];
      answers.push({ id: `${definition.id}-${word.toLowerCase().replace(/ /g, '-')}`, word, path, meaning, root });
    }
    const spangram = answers.find(answer => answer.word === definition.answers[0][0]);
    if (!spansBoard(spangram.path)) continue;
    if (answers.some(answer => pathsFor(grid, answer.word, 2).length !== 1)) continue;
    const words = new Set(answers.map(answer => normalize(answer.word)));
    const extras = extraWords.filter(word => !words.has(word)).map(word => ({ word, path: pathsFor(grid, word, 1)[0] })).filter(item => item.path);
    if (extras.length < 6) continue;
    const coordinates = path => path.map(cell => [Math.floor(cell / COLS), cell % COLS]);
    const convert = answer => ({ ...answer, path: coordinates(answer.path) });
    const result = {
      id: definition.id,
      themeClue: definition.themeClue,
      grid: Array.from({ length: ROWS }, (_, row) => grid.slice(row * COLS, (row + 1) * COLS).join('')),
      themeWords: answers.filter(answer => answer !== spangram).map(convert),
      spangram: convert(spangram),
      nonThemeExamples: extras.slice(0, 6).map(convert),
    };
    console.error(JSON.stringify({ id: definition.id, attempts: attempt, coverage: new Set(answers.flatMap(answer => answer.path)).size, uniqueAnswerPaths: Object.fromEntries(answers.map(answer => [answer.word, pathsFor(grid, answer.word).length])), extraWordCount: extras.length, extraWords: extras.map(item => item.word) }));
    return result;
  }
  throw new Error(`No unique candidate found for ${definition.id}`);
}
function validatePuzzle(puzzle, dictionary) {
  const assert = (condition, message) => { if (!condition) throw new Error(`${puzzle.id}: ${message}`); };
  assert(puzzle.grid.length === ROWS && puzzle.grid.every(row => /^[A-Z]{6}$/.test(row)), 'grid must be 8 rows of 6 uppercase letters');
  const grid = puzzle.grid.join('').split('');
  const answers = [...puzzle.themeWords, puzzle.spangram];
  const allCells = [];
  const words = new Set();
  function checkPath(answer) {
    const word = normalize(answer.word);
    assert(answer.path.length === word.length, `${word}: wrong path length`);
    const cells = answer.path.map(([row, col]) => {
      assert(Number.isInteger(row) && Number.isInteger(col) && row >= 0 && row < ROWS && col >= 0 && col < COLS, `${word}: out-of-bounds coordinate`);
      return row * COLS + col;
    });
    assert(new Set(cells).size === cells.length, `${word}: repeated cell`);
    assert(cells.map(cell => grid[cell]).join('') === word, `${word}: letters do not match`);
    assert(cells.every((cell, index) => index === 0 || neighbours[cells[index - 1]].includes(cell)), `${word}: non-adjacent step`);
    return cells;
  }
  const pathCounts = {};
  for (const answer of answers) {
    const word = normalize(answer.word);
    assert(!words.has(word), `duplicate answer: ${word}`);
    words.add(word);
    allCells.push(...checkPath(answer));
    pathCounts[word] = pathsFor(grid, word).length;
    assert(pathCounts[word] === 1, `${word}: ambiguous answer path`);
  }
  assert(allCells.length === SIZE && new Set(allCells).size === SIZE, 'answers must cover exactly 48 distinct cells');
  assert(spansBoard(checkPath(puzzle.spangram)), 'spangram must touch opposite edges');
  assert(puzzle.nonThemeExamples.length >= 6, 'at least six extra examples required');
  const extraSet = new Set();
  for (const example of puzzle.nonThemeExamples) {
    assert(example.word.length >= 4, `${example.word}: extra word too short`);
    assert(!words.has(example.word), `${example.word}: extra word is a theme answer`);
    assert(!extraSet.has(example.word), `${example.word}: repeated extra word`);
    extraSet.add(example.word);
    checkPath(example);
    if (dictionary) assert(dictionary.has(example.word), `${example.word}: missing from dictionary`);
  }
  return { id: puzzle.id, grid: '6×8', coverage: '48/48', pathCounts, spangramSpans: true, nonThemeWords: [...extraSet], dictionaryChecked: Boolean(dictionary) };
}
function validateSavedPuzzles() {
  const fs = require('fs');
  const path = require('path');
  const ts = require('typescript');
  const filename = path.join(__dirname, '..', 'data', 'letterWeave', 'puzzles.ts');
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const puzzleModule = { exports: {} };
  new Function('exports', 'module', output)(puzzleModule.exports, puzzleModule);
  const wordlistPath = path.join(__dirname, '..', 'data', 'letterWeave', 'wordlist.json');
  const dictionary = fs.existsSync(wordlistPath) ? new Set(JSON.parse(fs.readFileSync(wordlistPath, 'utf8'))) : null;
  return puzzleModule.exports.PUZZLES.map(puzzle => validatePuzzle(puzzle, dictionary));
}
if (require.main === module) {
  const requested = process.argv[2] || 'breakfast';
  console.log(JSON.stringify(requested === 'validate' ? validateSavedPuzzles() : definitions.filter(definition => requested === 'all' || definition.id === requested).map(build), null, 2));
}
module.exports = { build, definitions, pathsFor, spansBoard, neighbours, validatePuzzle, validateSavedPuzzles };
