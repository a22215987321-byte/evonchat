import { PUZZLES } from '../data/letterWeave/puzzles';
import words from '../data/letterWeave/wordlist.json';
import { advanceSelection, isAdjacent, isValidPath, cellKey } from '../lib/letterWeave/selection';
import { createProgress, getAnswers, getFoundCells, submitPath, applyHint, getHintState, recordAnswerReveal, validatePuzzle, findWordPaths, wordForPath, spansBoard } from '../lib/letterWeave/rules';
import { loadProgress, saveProgress, restoreProgress, progressKey } from '../lib/letterWeave/storage';

const dictionary = new Set(words);
const first = PUZZLES[0];
const copy = value => JSON.parse(JSON.stringify(value));
const bonuses = (puzzle, count = 6) => puzzle.nonThemeExamples.slice(0, count).reduce((progress, item) => submitPath(puzzle, progress, item.path, dictionary).progress, createProgress(puzzle));

describe('original puzzle validation', () => {
  test('three different puzzle IDs, English clues, and licensed real dictionary', () => {
    expect(PUZZLES).toHaveLength(3);
    expect(new Set(PUZZLES.map(p => p.id)).size).toBe(3);
    expect(words.length).toBe(78914);
    expect(dictionary.has('ABCDE')).toBe(false);
    expect(dictionary.has('COLOR')).toBe(true);
    expect(dictionary.has('COLOUR')).toBe(true);
    for (const puzzle of PUZZLES) expect(puzzle.themeClue).not.toMatch(/[\u3400-\u9fff]/);
  });
  test.each(PUZZLES)('$id has unique paths, exact 48-cell coverage and six real bonus words', puzzle => {
    expect(validatePuzzle(puzzle, dictionary)).toEqual([]);
    const paths = getAnswers(puzzle).flatMap(answer => answer.path);
    expect(paths).toHaveLength(48);
    expect(new Set(paths.map(cellKey)).size).toBe(48);
    for (const answer of getAnswers(puzzle)) {
      expect(findWordPaths(puzzle, answer.word)).toEqual([answer.path]);
      expect(wordForPath(puzzle, answer.path)).toBe(answer.word.replace(/\s/g, ''));
      expect(answer.meaning).toBeTruthy();
      expect(answer.root).toBeTruthy();
    }
    expect(spansBoard(puzzle.spangram.path)).toBe(true);
  });
  test('validator rejects out-of-bounds, overlap, spelling and missing coverage', () => {
    const broken = copy(first);
    broken.themeWords[0].path[0] = [8, 0];
    expect(validatePuzzle(broken, dictionary).join(' ')).toContain('Invalid path');
    const overlap = copy(first);
    overlap.themeWords[1].path = overlap.themeWords[0].path;
    const errors = validatePuzzle(overlap, dictionary).join(' ');
    expect(errors).toContain('Spelling mismatch');
    expect(errors).toContain('Overlapping');
    expect(errors).toContain('Coverage');
  });
  test('opposite edges can occur inside a Spangram path', () => {
    expect(spansBoard([[1, 1], [1, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [3, 4]])).toBe(true);
    expect(spansBoard([[1, 1], [2, 2], [3, 3]])).toBe(false);
  });
});

describe('selection and matching', () => {
  test('horizontal, vertical and diagonal adjacency; no jumps or repeated tile', () => {
    for (const target of [[0, 1], [1, 0], [1, 1]]) expect(isAdjacent([0, 0], target)).toBe(true);
    expect(isAdjacent([0, 0], [0, 0])).toBe(false);
    expect(isAdjacent([0, 0], [0, 2])).toBe(false);
    expect(isValidPath([[0, 0], [1, 1], [0, 0]])).toBe(false);
    expect(isValidPath([[0, 0], [8, 0]])).toBe(false);
    expect(isValidPath([])).toBe(false);
  });
  test('backtracking removes last letter; invalid moves cancel safely', () => {
    const path = [[0, 0], [0, 1], [1, 1]];
    const locked = new Set();
    expect(advanceSelection(path, [0, 1], locked)).toEqual({ path: [[0, 0], [0, 1]], kind: 'backtracked' });
    expect(advanceSelection(path, [0, 0], locked)).toEqual({ path: [], kind: 'invalid' });
    expect(advanceSelection(path, [7, 5], locked).path).toEqual([]);
    expect(advanceSelection(path, [1, 1], locked).path).toEqual(path);
    expect(advanceSelection([], [0, 0], new Set([0])).kind).toBe('locked');
  });
  test('short and non-dictionary strings are not accepted', () => {
    expect(submitPath(first, createProgress(first), [[0, 0]], dictionary).message).toBe('Too short');
    const bad = [[0, 0], [0, 1], [0, 2], [0, 3]];
    expect(submitPath(first, createProgress(first), bad, dictionary).message).toBe('Not in word list');
  });
  test('coordinates matter even if two paths spell an answer', () => {
    const synthetic = copy(first);
    synthetic.grid = Array(8).fill('AAAAAA');
    synthetic.themeWords[0] = { ...synthetic.themeWords[0], word: 'AAAA', path: [[0, 0], [0, 1], [0, 2], [0, 3]] };
    const result = submitPath(synthetic, createProgress(synthetic), [[1, 0], [1, 1], [1, 2], [1, 3]], dictionary);
    expect(result.message).toBe('Try a different path for that word.');
    expect(result.progress.foundIds).toEqual([]);
  });
  test.each(PUZZLES)('$id can be completely solved, without duplicate count', puzzle => {
    let state = createProgress(puzzle);
    for (const answer of getAnswers(puzzle)) {
      const result = submitPath(puzzle, state, answer.path, dictionary);
      expect(result.message).toBe(answer.id === puzzle.spangram.id ? 'Spangram found!' : 'Theme word found!');
      state = result.progress;
      const repeated = submitPath(puzzle, state, answer.path, dictionary);
      expect(repeated.message).toBe('Already found');
      expect(repeated.progress).toBe(state);
    }
    expect(state.completed).toBe(true);
    expect(getFoundCells(puzzle, state).size).toBe(48);
    expect(getHintState(puzzle, state).disabled).toBe(true);
    expect(restoreProgress(puzzle, JSON.parse(JSON.stringify(state)), dictionary)).toEqual(state);
  });
});

describe('earned hints and unlimited learning panel', () => {
  test('three different bonus words grant one hint; duplicates never farm progress', () => {
    let state = createProgress(first);
    first.nonThemeExamples.slice(0, 3).forEach((example, i) => {
      state = submitPath(first, state, example.path, dictionary).progress;
      expect(state.bonusWords).toHaveLength(i + 1);
      expect(submitPath(first, state, example.path, dictionary).message).toBe('Already found');
      expect(submitPath(first, state, example.path, dictionary).progress).toBe(state);
      expect(getHintState(first, state).available).toBe(Math.floor((i + 1) / 3));
    });
    expect(getHintState(first, state).charge).toBe(0);
  });
  test('first hint reveals letters; second the same path; never targets Spangram', () => {
    let state = bonuses(first);
    expect(getHintState(first, state).available).toBe(2);
    state = applyHint(first, state).progress;
    expect(state.hintStage).toBe(1);
    const target = first.themeWords.find(answer => answer.id === state.hintTargetId);
    expect(target).toBeTruthy();
    expect(state.hintTargetId).not.toBe(first.spangram.id);
    const next = applyHint(first, state).progress;
    expect(next.hintTargetId).toBe(state.hintTargetId);
    expect(next.hintStage).toBe(2);
    expect(next.hintsUsed).toBe(2);
    expect(getHintState(first, next).available).toBe(0);
    expect(applyHint(first, next).progress).toBe(next);
    const found = submitPath(first, next, target.path, dictionary).progress;
    expect(found.hintStage).toBe(0);
    expect(found.hintTargetId).toBe(null);
  });
  test('cannot spend a missing hint or hint only the Spangram', () => {
    const empty = createProgress(first);
    expect(applyHint(first, empty).progress).toBe(empty);
    const state = first.themeWords.reduce((p, answer) => submitPath(first, p, answer.path, dictionary).progress, bonuses(first));
    expect(getHintState(first, state).label).toBe('No theme words left to hint');
    expect(state.completed).toBe(false);
  });
  test('unlimited answer reveals never spend earned hints or auto-solve', () => {
    let state = createProgress(first);
    for (let i = 0; i < 100; i++) state = recordAnswerReveal(state);
    expect(state.revealCount).toBe(100);
    expect(state.foundIds).toEqual([]);
    expect(state.hintsUsed).toBe(0);
  });
});

describe('device progress and restart', () => {
  let values;
  beforeEach(() => {
    values = new Map();
    global.window = { localStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) } };
  });
  afterEach(() => { delete global.window; });
  test('round-trip restores found answers, paid hints, bonus words and answer reveals', () => {
    let state = bonuses(first);
    state = applyHint(first, state).progress;
    state = applyHint(first, state).progress;
    state = recordAnswerReveal(state);
    state = submitPath(first, state, first.spangram.path, dictionary).progress;
    expect(saveProgress(first, state)).toBe(null);
    expect(loadProgress(first, dictionary).progress).toEqual(state);
    expect(loadProgress(PUZZLES[1], dictionary).progress).toEqual(createProgress(PUZZLES[1]));
    saveProgress(PUZZLES[1], bonuses(PUZZLES[1], 3));
    saveProgress(first, createProgress(first));
    expect(loadProgress(first, dictionary).progress).toEqual(createProgress(first));
    expect(loadProgress(PUZZLES[1], dictionary).progress.bonusWords).toHaveLength(3);
  });
  test('malformed data cannot fabricate hint credits or completed status', () => {
    const state = restoreProgress(first, { ...createProgress(first), bonusWords: ['ZZZZ', 'ABLE', 'ABLE'], hintsUsed: 900, foundIds: ['missing'], completed: true }, dictionary);
    expect(state.bonusWords).toEqual(['ABLE']);
    expect(state.hintsUsed).toBe(0);
    expect(state.completed).toBe(false);
    values.set(progressKey(first), '{bad json');
    expect(loadProgress(first, dictionary).warning).toBeTruthy();
    expect(loadProgress(first, dictionary).progress).toEqual(createProgress(first));
  });
  test('storage failure leaves gameplay usable with an English warning', () => {
    window.localStorage.setItem = () => { throw new Error('Quota exceeded'); };
    expect(saveProgress(first, createProgress(first))).toContain('You can keep playing');
    window.localStorage.getItem = () => { throw new Error('Blocked'); };
    expect(loadProgress(first, dictionary).progress).toEqual(createProgress(first));
    expect(loadProgress(first, dictionary).warning).toContain('You can still play');
  });
});
