import type { Progress, Puzzle } from './types';
import { createProgress, findWordPaths, getAnswers, normalizeWord } from './rules';

export const STORAGE_PREFIX = 'evonchat:wordloom:v1:';
export const progressKey = (puzzle: Puzzle): string => STORAGE_PREFIX + puzzle.id;
const STORAGE_WARNING = 'Progress could not be saved on this device. You can keep playing in this tab.';

export function restoreProgress(puzzle: Puzzle, raw: unknown, dictionary: Set<string>): Progress {
  const empty = createProgress(puzzle);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const value = raw as Partial<Progress>;
  if (value.version !== 1 || value.puzzleId !== puzzle.id) return empty;
  const answers = getAnswers(puzzle);
  const validIds = new Set(answers.map(answer => answer.id));
  const answerWords = new Set(answers.map(answer => normalizeWord(answer.word)));
  const foundIds = Array.isArray(value.foundIds) ? [...new Set(value.foundIds.filter(id => typeof id === 'string' && validIds.has(id)))] : [];
  // Only actual dictionary words with a legal path can restore earned hints.
  // Bound corrupt input before running DFS; no saved path or earned counter is trusted.
  const bonusWords = Array.isArray(value.bonusWords) ? [...new Set(value.bonusWords.slice(0, 4096).filter(word =>
    typeof word === 'string' && /^[A-Z]{4,48}$/.test(word) && dictionary.has(word) && !answerWords.has(word) && findWordPaths(puzzle, word, 1).length === 1))] : [];
  const earned = Math.floor(bonusWords.length / 3);
  const hintsUsed = Number.isInteger(value.hintsUsed) ? Math.min(earned, Math.max(0, value.hintsUsed)) : 0;
  const target = puzzle.themeWords.find(answer => answer.id === value.hintTargetId && !foundIds.includes(answer.id));
  const requestedStage = value.hintStage === 1 || value.hintStage === 2 ? value.hintStage : 0;
  const hintStage = target && hintsUsed >= requestedStage ? requestedStage : 0;
  return { ...empty, foundIds, bonusWords, hintsUsed,
    hintTargetId: hintStage ? target.id : null, hintStage,
    revealCount: Number.isSafeInteger(value.revealCount) ? Math.max(0, value.revealCount) : 0,
    completed: foundIds.length === answers.length };
}

export function loadProgress(puzzle: Puzzle, dictionary: Set<string>): { progress: Progress; warning: string | null } {
  if (typeof window === 'undefined') return { progress: createProgress(puzzle), warning: null };
  try {
    const saved = window.localStorage.getItem(progressKey(puzzle));
    if (saved === null) return { progress: createProgress(puzzle), warning: null };
    if (saved.length > 200000) return { progress: createProgress(puzzle), warning: 'The saved puzzle could not be read. A fresh puzzle is ready.' };
    return { progress: restoreProgress(puzzle, JSON.parse(saved), dictionary), warning: null };
  } catch {
    return { progress: createProgress(puzzle), warning: 'Saved progress is unavailable. You can still play in this tab.' };
  }
}

export function saveProgress(puzzle: Puzzle, progress: Progress): string | null {
  if (typeof window === 'undefined') return null;
  if (progress.puzzleId !== puzzle.id) return STORAGE_WARNING;
  try { window.localStorage.setItem(progressKey(puzzle), JSON.stringify(progress)); return null; }
  catch { return STORAGE_WARNING; }
}
