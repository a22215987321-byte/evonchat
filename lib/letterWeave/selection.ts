import type { Coord } from './types';

export const COLS = 6;
export const ROWS = 8;
export const cellKey = ([row, col]: Coord): number => row * COLS + col;
export const sameCell = (a: Coord, b: Coord): boolean => a[0] === b[0] && a[1] === b[1];
export const inBounds = (cell: unknown): cell is Coord =>
  Array.isArray(cell) && cell.length === 2 && cell.every(Number.isInteger) &&
  cell[0] >= 0 && cell[0] < ROWS && cell[1] >= 0 && cell[1] < COLS;

export function isAdjacent(a: Coord, b: Coord): boolean {
  return inBounds(a) && inBounds(b) && !sameCell(a, b) &&
    Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1;
}

export function isValidPath(path: unknown): path is Coord[] {
  if (!Array.isArray(path) || !path.length || path.length > ROWS * COLS) return false;
  const used = new Set<number>();
  for (let i = 0; i < path.length; i++) {
    if (!inBounds(path[i])) return false;
    const key = cellKey(path[i]);
    if (used.has(key) || (i > 0 && !isAdjacent(path[i - 1], path[i]))) return false;
    used.add(key);
  }
  return true;
}

export type SelectionKind = 'added' | 'backtracked' | 'same' | 'invalid' | 'locked';
export interface SelectionResult { path: Coord[]; kind: SelectionKind }

// A rejected move clears the transient selection. The board also cancels that
// pointer gesture so a later pointerup cannot submit a truncated or stale word.
export function advanceSelection(path: Coord[], cell: Coord, locked: Set<number>): SelectionResult {
  if (!inBounds(cell) || (path.length > 0 && !isValidPath(path))) return { path: [], kind: 'invalid' };
  if (locked.has(cellKey(cell)) || path.some(item => locked.has(cellKey(item)))) return { path: [], kind: 'locked' };
  const last = path[path.length - 1];
  if (last && sameCell(last, cell)) return { path, kind: 'same' };
  if (path.length > 1 && sameCell(path[path.length - 2], cell)) return { path: path.slice(0, -1), kind: 'backtracked' };
  if (path.some(item => sameCell(item, cell)) || (last && !isAdjacent(last, cell))) return { path: [], kind: 'invalid' };
  return { path: [...path, [...cell] as Coord], kind: 'added' };
}
