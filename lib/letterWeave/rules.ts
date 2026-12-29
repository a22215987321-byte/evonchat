import type { Coord, HintState, Progress, Puzzle, SubmissionResult } from './types';
import { cellKey, COLS, ROWS, inBounds, isAdjacent, isValidPath, sameCell } from './selection';
export { cellKey, isAdjacent, isValidPath } from './selection';

export const normalizeWord = (word: string): string => word.toUpperCase().replace(/\s/g, '');
export const getAnswers = (puzzle: Puzzle) => [...puzzle.themeWords, puzzle.spangram];
export const wordForPath = (puzzle: Puzzle, path: Coord[]): string =>
  path.map(cell => inBounds(cell) ? puzzle.grid[cell[0]]?.[cell[1]] || '' : '').join('');
export const samePath = (a: Coord[], b: Coord[]): boolean => a.length === b.length && a.every((cell, i) => sameCell(cell, b[i]));

export function createProgress(puzzle: Puzzle): Progress {
  return { version: 1, puzzleId: puzzle.id, foundIds: [], bonusWords: [], hintsUsed: 0,
    hintTargetId: null, hintStage: 0, revealCount: 0, completed: false };
}

export function getFoundCells(puzzle: Puzzle, progress: Progress): Set<number> {
  return new Set(getAnswers(puzzle).filter(answer => progress.foundIds.includes(answer.id)).flatMap(answer => answer.path.map(cellKey)));
}

export function submitPath(puzzle: Puzzle, progress: Progress, path: Coord[], dictionary: Set<string>): SubmissionResult {
  const result = (message: string, kind: SubmissionResult['kind'] = 'error'): SubmissionResult => ({ progress, message, kind });
  if (!isValidPath(path)) return result('Connect neighboring letters without reusing a tile.');
  const word = wordForPath(puzzle, path);
  const answer = getAnswers(puzzle).find(item => normalizeWord(item.word) === word);
  if (answer && progress.foundIds.includes(answer.id)) return result('Already found', 'info');
  if (progress.completed) return result('Puzzle complete!', 'info');
  const locked = getFoundCells(puzzle, progress);
  if (path.some(cell => locked.has(cellKey(cell)))) return result('Those letters are already found.', 'info');
  if (answer) {
    if (!samePath(path, answer.path)) return result('Try a different path for that word.');
    const foundIds = [...progress.foundIds, answer.id];
    const next = { ...progress, foundIds, completed: foundIds.length === getAnswers(puzzle).length };
    if (progress.hintTargetId === answer.id) { next.hintTargetId = null; next.hintStage = 0; }
    const spangram = answer.id === puzzle.spangram.id;
    return { progress: next, message: spangram ? 'Spangram found!' : 'Theme word found!', kind: spangram ? 'spangram' : 'success' };
  }
  if (word.length < 4) return result('Too short');
  if (!dictionary.has(word)) return result('Not in word list');
  if (progress.bonusWords.includes(word)) return result('Already found', 'info');
  const bonusWords = [...progress.bonusWords, word];
  const earned = bonusWords.length % 3 === 0;
  return { progress: { ...progress, bonusWords }, message: earned ? 'Bonus word found! You earned a hint.' : `Bonus word found! ${bonusWords.length % 3} of 3 toward a hint.`, kind: 'bonus' };
}

export function getHintState(puzzle: Puzzle, progress: Progress): HintState {
  const earned = Math.floor(progress.bonusWords.length / 3);
  const available = Math.max(0, earned - progress.hintsUsed);
  const base = { earned, available, charge: progress.bonusWords.length % 3 };
  if (progress.completed) return { ...base, disabled: true, label: 'Puzzle complete!' };
  if (puzzle.themeWords.every(answer => progress.foundIds.includes(answer.id))) return { ...base, disabled: true, label: 'No theme words left to hint' };
  if (progress.hintTargetId && progress.hintStage === 2) return { ...base, disabled: true, label: 'Find the highlighted word' };
  if (!available) return { ...base, disabled: true, label: 'Find bonus words to earn a hint' };
  return { ...base, disabled: false, label: progress.hintTargetId ? 'Show the path' : 'Reveal letters' };
}

export function applyHint(puzzle: Puzzle, progress: Progress): SubmissionResult {
  const state = getHintState(puzzle, progress);
  if (state.disabled) return { progress, message: state.label, kind: 'info' };
  const target = puzzle.themeWords.find(answer => answer.id === progress.hintTargetId && !progress.foundIds.includes(answer.id)) ||
    puzzle.themeWords.find(answer => !progress.foundIds.includes(answer.id));
  if (!target) return { progress, message: 'No theme words left to hint', kind: 'info' };
  const hintStage = progress.hintTargetId === target.id ? 2 : 1;
  return { progress: { ...progress, hintsUsed: progress.hintsUsed + 1, hintTargetId: target.id, hintStage },
    message: hintStage === 1 ? 'The highlighted letters make one theme word.' : 'Follow the numbers to connect the highlighted word.', kind: 'info' };
}

export const recordAnswerReveal = (progress: Progress): Progress => ({ ...progress, revealCount: progress.revealCount + 1 });

export function spansBoard(path: Coord[]): boolean {
  return (path.some(([row]) => row === 0) && path.some(([row]) => row === ROWS - 1)) ||
    (path.some(([, col]) => col === 0) && path.some(([, col]) => col === COLS - 1));
}

// Enumerate spelling paths up to a small limit. Limiting to two is sufficient
// to reject ambiguous answers; a one-result search validates bonus examples.
export function findWordPaths(puzzle: Pick<Puzzle, 'grid'>, input: string, limit = 2): Coord[][] {
  const word = normalizeWord(input);
  if (!word || !/^[A-Z]+$/.test(word) || word.length > ROWS * COLS || limit < 1) return [];
  const paths: Coord[][] = [];
  const used = new Set<number>();
  const visit = (path: Coord[]) => {
    if (paths.length >= limit) return;
    if (path.length === word.length) { paths.push(path.map(cell => [...cell] as Coord)); return; }
    const last = path[path.length - 1];
    for (let row = Math.max(0, last[0] - 1); row <= Math.min(ROWS - 1, last[0] + 1); row++) {
      for (let col = Math.max(0, last[1] - 1); col <= Math.min(COLS - 1, last[1] + 1); col++) {
        const cell: Coord = [row, col];
        const key = cellKey(cell);
        if (used.has(key) || puzzle.grid[row]?.[col] !== word[path.length]) continue;
        used.add(key); visit([...path, cell]); used.delete(key);
        if (paths.length >= limit) return;
      }
    }
  };
  for (let row = 0; row < ROWS && paths.length < limit; row++) for (let col = 0; col < COLS && paths.length < limit; col++) {
    if (puzzle.grid[row]?.[col] !== word[0]) continue;
    used.add(cellKey([row, col])); visit([[row, col]]); used.clear();
  }
  return paths;
}

export function validatePuzzle(puzzle: Puzzle, dictionary: Set<string>, checkAmbiguity = true): string[] {
  const errors: string[] = [];
  if (!puzzle.id || !puzzle.themeClue) errors.push('Missing id or theme clue');
  if (!Array.isArray(puzzle.grid) || puzzle.grid.length !== ROWS || puzzle.grid.some(row => !/^[A-Z]{6}$/.test(row))) return [...errors, 'Grid must be eight rows of six uppercase letters'];
  if (!puzzle.themeWords.length || !puzzle.spangram) return [...errors, 'Theme words and one Spangram are required'];
  const used = new Set<number>();
  const ids = new Set<string>();
  const words = new Set<string>();
  for (const answer of getAnswers(puzzle)) {
    const word = normalizeWord(answer.word);
    if (!answer.id || ids.has(answer.id)) errors.push(`Duplicate or missing answer id: ${answer.id}`);
    if (!/^[A-Z]+$/.test(word) || words.has(word)) errors.push(`Duplicate or invalid answer: ${word}`);
    ids.add(answer.id); words.add(word);
    if (!answer.meaning || !answer.root) errors.push(`Missing learning notes: ${word}`);
    if (!isValidPath(answer.path)) { errors.push(`Invalid path: ${word}`); continue; }
    if (wordForPath(puzzle, answer.path) !== word) errors.push(`Spelling mismatch: ${word}`);
    for (const cell of answer.path) {
      const key = cellKey(cell);
      if (used.has(key)) errors.push(`Overlapping answers at ${cell.join(',')}`);
      used.add(key);
    }
    if (checkAmbiguity) {
      const paths = findWordPaths(puzzle, word, 2);
      if (paths.length !== 1 || !samePath(paths[0], answer.path)) errors.push(`Ambiguous or missing spelling path: ${word}`);
    }
  }
  if (used.size !== COLS * ROWS) errors.push(`Coverage is ${used.size}, expected 48`);
  if (!spansBoard(puzzle.spangram.path)) errors.push('Spangram does not touch opposite edges');
  const examples = new Set<string>();
  for (const example of puzzle.nonThemeExamples) {
    const word = normalizeWord(example.word);
    if (word.length < 4 || !dictionary.has(word) || words.has(word) || examples.has(word)) errors.push(`Invalid bonus example: ${word}`);
    if (!isValidPath(example.path) || wordForPath(puzzle, example.path) !== word) errors.push(`Invalid bonus path: ${word}`);
    examples.add(word);
  }
  if (examples.size < 6) errors.push('At least six different bonus examples are required');
  return errors;
}
