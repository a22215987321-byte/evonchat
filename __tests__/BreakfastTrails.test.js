const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const puzzle = require('../data/breakfastTrails/puzzle.json');
const puzzles = require('../data/breakfastTrails/puzzles.json');
const { THEMES, adjacent, spansBoard, findWordPaths, generatePuzzle, generateCollection, validatePuzzle, inspectProvidedBoard } = require('../scripts/breakfast-trails-board.cjs');

test('breakfast board has six unique orthogonal answers, 39 answer cells and nine distractors', () => {
  expect(validatePuzzle(puzzle)).toEqual({ valid: true, errors: [], answerTiles: 39, distractorTiles: 9,
    dfsPathCounts: { BREAKFAST: 1, PANCAKE: 1, WAFFLE: 1, CEREAL: 1, YOGURT: 1, TOAST: 1 } });
  for (const answer of puzzle.answers) {
    expect(findWordPaths(puzzle.grid, answer.word)).toEqual([answer.path]);
    for (let i = 1; i < answer.path.length; i++) expect(adjacent(answer.path[i - 1], answer.path[i])).toBe(true);
  }
  expect(spansBoard(puzzle.answers.find(answer => answer.spangram).path)).toBe(true);
});

test('adjacency never silently accepts a diagonal, jump, repeated or invalid cell', () => {
  for (const cell of [[2, 3], [3, 2], [1, 2], [2, 1]]) expect(adjacent([2, 2], cell)).toBe(true);
  for (const cell of [[1, 1], [3, 3], [2, 4], [2, 2], [-1, 0], [8, 0]]) expect(adjacent([2, 2], cell)).toBe(false);
});

test('puzzle is reproduced by the seeded path-first generator', () => {
  expect(generatePuzzle(puzzle.seed)).toEqual(puzzle);
});

test('ten additional generated boards pass the same strict four-direction validation', () => {
  for (let seed = 1; seed <= 10; seed++) expect(validatePuzzle(generatePuzzle(seed)).valid).toBe(true);
});

test('five daily-life themes are reproducible and preserve the original breakfast board', () => {
  expect(puzzles).toHaveLength(5);
  expect(puzzles[0]).toEqual(puzzle);
  expect(generateCollection()).toEqual(puzzles);
  expect(new Set(puzzles.map(item => item.id)).size).toBe(5);
  expect(new Set(puzzles.map(item => item.themeEn)).size).toBe(5);
  expect(puzzles.map(item => item.id)).toEqual(THEMES.map(item => item.id));
});

test.each(puzzles.map(item => [item.themeEn, item]))('%s has exactly six unique, disjoint four-way answers and a spanning Spangram', (_name, item) => {
  const report = validatePuzzle(item);
  expect(report.valid).toBe(true);
  expect(report.errors).toEqual([]);
  expect(report.answerTiles).toBeGreaterThanOrEqual(34);
  expect(report.answerTiles).toBeLessThanOrEqual(40);
  expect(report.answerTiles + report.distractorTiles).toBe(48);
  expect(item.answers).toHaveLength(6);
  expect(item.answers.filter(answer => answer.spangram)).toHaveLength(1);
  expect(spansBoard(item.answers.find(answer => answer.spangram).path)).toBe(true);
  for (const answer of item.answers) {
    expect(findWordPaths(item.grid, answer.word)).toEqual([answer.path]);
    expect(answer.meaning).toMatch(/[\u3400-\u9fff]/);
    for (let i = 1; i < answer.path.length; i++) expect(adjacent(answer.path[i - 1], answer.path[i])).toBe(true);
  }
});

test('additional seeds for every daily-life theme pass the same strict validator', () => {
  for (const theme of THEMES) {
    for (let seed = 11; seed <= 13; seed++) expect(validatePuzzle(generatePuzzle(seed, theme.id)).valid).toBe(true);
  }
});

test('validator rejects unknown themes, duplicate distractors, missing and malformed answers', () => {
  const unknown = JSON.parse(JSON.stringify(puzzles[1]));
  unknown.id = 'unreviewed-theme';
  expect(validatePuzzle(unknown).valid).toBe(false);
  const repeated = JSON.parse(JSON.stringify(puzzles[2]));
  repeated.noiseCoords[0] = repeated.noiseCoords[1];
  expect(validatePuzzle(repeated).valid).toBe(false);
  const malformed = JSON.parse(JSON.stringify(puzzles[3]));
  malformed.answers[0] = null;
  expect(validatePuzzle(malformed).valid).toBe(false);
  const missing = JSON.parse(JSON.stringify(puzzles[4]));
  missing.answers.pop();
  expect(validatePuzzle(missing).valid).toBe(false);
  expect(() => generatePuzzle(1, 'unreviewed-theme')).toThrow('Unknown theme');
});

test('supplied example is not trusted: ambiguity and non-spanning spangram are detected', () => {
  const report = inspectProvidedBoard();
  expect(report.allSixFound).toBe(true);
  expect(report.allUnique).toBe(false);
  expect(report.spangramSpansOppositeEdges).toBe(false);
});

test('validator rejects corrupted spelling and diagonal paths', () => {
  const broken = JSON.parse(JSON.stringify(puzzle));
  broken.answers[0].path[1] = [3, 1];
  const report = validatePuzzle(broken);
  expect(report.valid).toBe(false);
  expect(report.errors.some(error => error.includes('Non-orthogonal'))).toBe(true);
});

test('deliverable is a complete offline HTML with no external styles, scripts or media', () => {
  const html = fs.readFileSync(path.join(__dirname, '../public/games/breakfast-trails.html'), 'utf8');
  const dom = new JSDOM(html);
  const document = dom.window.document;
  expect(document.querySelector('html')).not.toBeNull();
  expect(document.querySelector('style')).not.toBeNull();
  expect(document.querySelector('script:not([src])')).not.toBeNull();
  expect(document.querySelectorAll('script[src],link[rel="stylesheet"],img[src],audio[src],video[src],iframe[src]')).toHaveLength(0);
  expect(html).not.toMatch(/@import\s|url\(\s*['"]?https?:\/\//i);
  expect(document.title).toMatch(/(?:Breakfast|Everyday|Daily) Trails/);
  dom.window.close();
});
