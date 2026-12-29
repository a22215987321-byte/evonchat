#!/usr/bin/env node
'use strict';

// Original daily-life board builder. Paths are placed before any letters.
// The finite, original bilingual answer sets require no external dictionary.
const fs = require('node:fs');
const path = require('node:path');

const ROWS = 8;
const COLS = 6;
const WORDS = [
  { id: 'breakfast', word: 'BREAKFAST', meaning: '早餐', spangram: true },
  { id: 'pancake', word: 'PANCAKE', meaning: '美式煎餅', spangram: false },
  { id: 'waffle', word: 'WAFFLE', meaning: '格子鬆餅', spangram: false },
  { id: 'cereal', word: 'CEREAL', meaning: '穀片、玉米片', spangram: false },
  { id: 'yogurt', word: 'YOGURT', meaning: '優格', spangram: false },
  { id: 'toast', word: 'TOAST', meaning: '吐司', spangram: false },
];
const THEMES = [
  { id: 'breakfast-trails-01', themeEn: 'Breakfast Foods', themeZh: '早餐食物', words: WORDS },
  { id: 'daily-trails-home', themeEn: 'Home Essentials', themeZh: '居家用品', words: [
    { id: 'household', word: 'HOUSEHOLD', meaning: '家庭、家居', spangram: true },
    { id: 'pillow', word: 'PILLOW', meaning: '枕頭', spangram: false },
    { id: 'blanket', word: 'BLANKET', meaning: '毯子', spangram: false },
    { id: 'mirror', word: 'MIRROR', meaning: '鏡子', spangram: false },
    { id: 'towel', word: 'TOWEL', meaning: '毛巾', spangram: false },
    { id: 'clock', word: 'CLOCK', meaning: '時鐘', spangram: false },
  ] },
  { id: 'daily-trails-school', themeEn: 'School Essentials', themeZh: '上學用品', words: [
    { id: 'classroom', word: 'CLASSROOM', meaning: '教室', spangram: true },
    { id: 'pencil', word: 'PENCIL', meaning: '鉛筆', spangram: false },
    { id: 'eraser', word: 'ERASER', meaning: '橡皮擦', spangram: false },
    { id: 'ruler', word: 'RULER', meaning: '尺', spangram: false },
    { id: 'book', word: 'BOOK', meaning: '書本', spangram: false },
    { id: 'crayon', word: 'CRAYON', meaning: '蠟筆', spangram: false },
  ] },
  { id: 'daily-trails-groceries', themeEn: 'Grocery Shopping', themeZh: '採買食材', words: [
    { id: 'groceries', word: 'GROCERIES', meaning: '食品雜貨', spangram: true },
    { id: 'apple', word: 'APPLE', meaning: '蘋果', spangram: false },
    { id: 'carrot', word: 'CARROT', meaning: '胡蘿蔔', spangram: false },
    { id: 'banana', word: 'BANANA', meaning: '香蕉', spangram: false },
    { id: 'potato', word: 'POTATO', meaning: '馬鈴薯', spangram: false },
    { id: 'onion', word: 'ONION', meaning: '洋蔥', spangram: false },
  ] },
  { id: 'daily-trails-travel', themeEn: 'Ready to Travel', themeZh: '旅行準備', words: [
    { id: 'travel', word: 'TRAVEL', meaning: '旅行', spangram: true },
    { id: 'passport', word: 'PASSPORT', meaning: '護照', spangram: false },
    { id: 'ticket', word: 'TICKET', meaning: '票券', spangram: false },
    { id: 'hotel', word: 'HOTEL', meaning: '旅館', spangram: false },
    { id: 'camera', word: 'CAMERA', meaning: '相機', spangram: false },
    { id: 'luggage', word: 'LUGGAGE', meaning: '行李', spangram: false },
  ] },
];
const PROVIDED_GRID = ['TSTFLE', 'OAAFLD', 'TRWAKE', 'BUYCPT', 'AGONAG', 'FAEREA', 'FKWBRL', 'ASTCED'];
const DEFAULT_SEED = 20261009;
const DEFAULT_FILE = path.join(__dirname, '..', 'data', 'breakfastTrails', 'puzzle.json');
const key = ([r, c]) => r * COLS + c;
const coord = (id) => [Math.floor(id / COLS), id % COLS];
const neighbors = (id) => {
  const [r, c] = coord(id);
  return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]
    .filter(([nr, nc]) => nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS)
    .map(key);
};
const NEIGHBORS = Array.from({ length: ROWS * COLS }, (_, i) => neighbors(i));

function randomFor(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function validCell(cell) {
  return Array.isArray(cell) && cell.length === 2 &&
    Number.isInteger(cell[0]) && Number.isInteger(cell[1]) &&
    cell[0] >= 0 && cell[0] < ROWS && cell[1] >= 0 && cell[1] < COLS;
}

function adjacent(a, b) {
  return validCell(a) && validCell(b) && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
}

function spansBoard(cells) {
  return (cells.some(([r]) => r === 0) && cells.some(([r]) => r === ROWS - 1)) ||
    (cells.some(([, c]) => c === 0) && cells.some(([, c]) => c === COLS - 1));
}

// Enumerate four-direction paths only. Finding two is sufficient to reject an
// ambiguous answer, including any alternate path introduced by distractors.
function findWordPaths(grid, word, limit = 2) {
  if (!Array.isArray(grid) || grid.length !== ROWS || grid.some((row) => !/^[A-Z]{6}$/.test(row))) return [];
  if (!/^[A-Z]+$/.test(word) || word.length > ROWS * COLS) return [];
  const letters = grid.join('');
  const results = [];
  const used = new Set();
  const current = [];
  function visit(id, index) {
    if (results.length >= limit || used.has(id) || letters[id] !== word[index]) return;
    used.add(id);
    current.push(id);
    if (index === word.length - 1) results.push(current.map(coord));
    else for (const next of NEIGHBORS[id]) visit(next, index + 1);
    current.pop();
    used.delete(id);
  }
  for (let id = 0; id < letters.length && results.length < limit; id += 1) visit(id, 0);
  return results;
}

function validatePuzzle(puzzle) {
  const errors = [];
  if (!puzzle || !Array.isArray(puzzle.grid) || puzzle.grid.length !== ROWS || puzzle.grid.some((row) => !/^[A-Z]{6}$/.test(row))) {
    return { valid: false, errors: ['The board must contain eight rows of six uppercase letters.'] };
  }
  if (!Array.isArray(puzzle.answers) || puzzle.answers.length !== WORDS.length) {
    return { valid: false, errors: ['Exactly six answers are required.'] };
  }
  const theme = THEMES.find((item) => item.id === puzzle.id);
  if (!theme || puzzle.themeEn !== theme.themeEn || puzzle.themeZh !== theme.themeZh) errors.push('Missing or incorrect theme metadata.');
  const used = new Set();
  const ids = new Set();
  const words = new Set();
  const counts = {};
  for (const answer of puzzle.answers) {
    if (!answer || typeof answer.word !== 'string' || !/^[A-Z]+$/.test(answer.word)) {
      errors.push('Answers must contain uppercase English words.');
      continue;
    }
    const specification = theme?.words.find((item) => item.word === answer.word);
    if (!specification || answer.meaning !== specification.meaning || answer.spangram !== specification.spangram) errors.push(`Invalid answer metadata: ${answer.word}.`);
    if (!answer.id || ids.has(answer.id) || words.has(answer.word)) errors.push(`Duplicate answer: ${answer.word}.`);
    ids.add(answer.id);
    words.add(answer.word);
    if (!Array.isArray(answer.path) || answer.path.length !== answer.word.length || answer.path.some((cell) => !validCell(cell))) {
      errors.push(`Invalid path coordinates or length: ${answer.word}.`);
      continue;
    }
    const local = new Set();
    answer.path.forEach((cell, index) => {
      const id = key(cell);
      if (local.has(id)) errors.push(`Repeated tile in ${answer.word}.`);
      if (used.has(id)) errors.push(`Overlapping answer tile in ${answer.word}.`);
      if (index && !adjacent(answer.path[index - 1], cell)) errors.push(`Non-orthogonal step in ${answer.word}.`);
      local.add(id);
      used.add(id);
    });
    if (answer.path.map(([r, c]) => puzzle.grid[r][c]).join('') !== answer.word) errors.push(`Spelling mismatch: ${answer.word}.`);
    const matches = findWordPaths(puzzle.grid, answer.word);
    counts[answer.word] = matches.length;
    if (matches.length !== 1 || JSON.stringify(matches[0]) !== JSON.stringify(answer.path)) errors.push(`Answer is missing or has another possible path: ${answer.word}.`);
    if (answer.spangram && !spansBoard(answer.path)) errors.push('The Spangram must touch two opposite edges.');
  }
  if (puzzle.answers.filter((answer) => answer?.spangram).length !== 1) errors.push('Exactly one Spangram is required.');
  const expectedTiles = theme?.words.reduce((sum, answer) => sum + answer.word.length, 0);
  if (used.size !== expectedTiles || used.size < 34 || used.size > 40) errors.push(`Answers cover ${used.size} tiles rather than the theme's required ${expectedTiles}.`);
  const expectedNoise = 48 - expectedTiles;
  const noise = puzzle.noiseCoords;
  if (!Array.isArray(noise) || noise.length !== expectedNoise || noise.some((cell) => !validCell(cell))) errors.push(`Exactly ${expectedNoise} valid distractor coordinates are required.`);
  else {
    const noiseSet = new Set(noise.map(key));
    if (noiseSet.size !== expectedNoise || [...noiseSet].some((id) => used.has(id)) || new Set([...noiseSet, ...used]).size !== 48) errors.push('Distractors must be distinct non-answer tiles covering every spare cell.');
  }
  return { valid: errors.length === 0, errors, answerTiles: used.size, distractorTiles: 48 - used.size, dfsPathCounts: counts };
}

function findEmptyPath(length, blocked, random, spanning = false) {
  const starts = shuffle(Array.from({ length: 48 }, (_, id) => id).filter((id) => !blocked.has(id) && (!spanning || id % COLS === 0)), random);
  let visits = 0;
  const current = [];
  const local = new Set();
  function visit(id, touchedRight) {
    if (visits++ > 12000 || blocked.has(id) || local.has(id)) return null;
    current.push(id);
    local.add(id);
    const right = touchedRight || id % COLS === COLS - 1;
    if (current.length === length) {
      if (!spanning || right) return [...current];
    } else if (!spanning || right || COLS - 1 - (id % COLS) <= length - current.length) {
      for (const next of shuffle(NEIGHBORS[id], random)) {
        const result = visit(next, right);
        if (result) return result;
      }
    }
    current.pop();
    local.delete(id);
    return null;
  }
  for (const start of starts) {
    const result = visit(start, false);
    if (result) return result;
  }
  return null;
}

function generatePuzzle(seed = DEFAULT_SEED, themeId = THEMES[0].id) {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('Seed must be an unsigned 32-bit integer.');
  const theme = THEMES.find((item) => item.id === themeId);
  if (!theme) throw new Error(`Unknown theme: ${themeId}.`);
  const random = randomFor(seed);
  for (let attempt = 1; attempt <= 20000; attempt += 1) {
    const used = new Set();
    const answers = [];
    for (const specification of theme.words) {
      const ids = findEmptyPath(specification.word.length, used, random, specification.spangram);
      if (!ids) break;
      for (const id of ids) used.add(id);
      answers.push({ ...specification, path: ids.map(coord) });
    }
    if (answers.length !== theme.words.length) continue;
    const letters = Array(48).fill(null);
    for (const answer of answers) answer.path.forEach((cell, index) => { letters[key(cell)] = answer.word[index]; });
    const noiseCoords = [];
    letters.forEach((letter, id) => {
      if (letter !== null) return;
      noiseCoords.push(coord(id));
      letters[id] = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(random() * 26)];
    });
    const puzzle = {
      id: theme.id, themeEn: theme.themeEn, themeZh: theme.themeZh,
      seed, generationAttempt: attempt,
      grid: Array.from({ length: ROWS }, (_, row) => letters.slice(row * COLS, (row + 1) * COLS).join('')),
      answers, noiseCoords,
    };
    if (validatePuzzle(puzzle).valid) return puzzle;
  }
  throw new Error('No verified board was found within the generation budget.');
}

function generateCollection(seed = DEFAULT_SEED) {
  return THEMES.map((theme, index) => generatePuzzle(seed + index, theme.id));
}

function inspectProvidedBoard() {
  const matches = WORDS.map((answer) => ({ ...answer, paths: findWordPaths(PROVIDED_GRID, answer.word) }));
  const answerPaths = matches.map(({ word, paths }) => ({ word, pathCount: paths.length, path: paths[0] || null }));
  const span = matches.find((answer) => answer.spangram);
  const covered = matches.flatMap((answer) => answer.paths[0] || []).map(key);
  return {
    grid: PROVIDED_GRID, answers: answerPaths,
    allSixFound: matches.every((answer) => answer.paths.length > 0),
    allUnique: matches.every((answer) => answer.paths.length === 1),
    pathsDisjoint: new Set(covered).size === covered.length,
    answerTiles: new Set(covered).size,
    spangramSpansOppositeEdges: Boolean(span.paths[0] && spansBoard(span.paths[0])),
  };
}

if (require.main === module) {
  const command = process.argv[2] || 'validate';
  try {
    if (command === 'generate') console.log(JSON.stringify(generatePuzzle(process.argv[3] === undefined ? DEFAULT_SEED : Number(process.argv[3]), process.argv[4]), null, 2));
    else if (command === 'generate-all') console.log(JSON.stringify(generateCollection(process.argv[3] === undefined ? DEFAULT_SEED : Number(process.argv[3])), null, 2));
    else if (command === 'inspect-provided') console.log(JSON.stringify(inspectProvidedBoard(), null, 2));
    else if (command === 'validate') {
      const puzzle = JSON.parse(fs.readFileSync(process.argv[3] || DEFAULT_FILE, 'utf8'));
      const report = Array.isArray(puzzle) ? puzzle.map((item) => ({ id: item.id, ...validatePuzzle(item) })) : validatePuzzle(puzzle);
      console.log(JSON.stringify(report, null, 2));
      if (Array.isArray(report) ? report.some((item) => !item.valid) : !report.valid) process.exitCode = 1;
    } else throw new Error('Usage: node scripts/breakfast-trails-board.cjs [generate [seed] [themeId] | generate-all [seed] | validate [file] | inspect-provided]');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { ROWS, COLS, WORDS, THEMES, PROVIDED_GRID, DEFAULT_SEED, adjacent, spansBoard, findWordPaths, validatePuzzle, generatePuzzle, generateCollection, inspectProvidedBoard };
