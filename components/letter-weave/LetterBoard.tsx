'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { Coord, Progress, Puzzle } from '../../lib/letterWeave/types';
import { cellKey, getAnswers, getFoundCells } from '../../lib/letterWeave/rules';
import { advanceSelection } from '../../lib/letterWeave/selection';
import styles from './LetterWeaveGame.module.css';

type Props = {
  puzzle: Puzzle;
  progress: Progress;
  path: Coord[];
  onPathChange: (path: Coord[]) => void;
  onSubmit: (path: Coord[]) => void;
  onNotice: (message: string) => void;
  disabled?: boolean;
  cancelToken: number;
  instructionsId: string;
};

type Gesture = {
  pointerId: number;
  lastKey: number;
  dragged: boolean;
  cancelled: boolean;
};

const sameCell = (a: Coord, b: Coord) => a[0] === b[0] && a[1] === b[1];

export default function LetterBoard({ puzzle, progress, path, onPathChange, onSubmit, onNotice, disabled = false, cancelToken, instructionsId }: Props) {
  const boardRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef(path);
  const gestureRef = useRef<Gesture | null>(null);
  const changeRef = useRef(onPathChange);
  const noticeRef = useRef(onNotice);
  pathRef.current = path;
  changeRef.current = onPathChange;
  noticeRef.current = onNotice;

  const rows = puzzle.grid.length;
  const cols = puzzle.grid[0].length;
  const locked = getFoundCells(puzzle, progress);
  const answers = getAnswers(puzzle);
  const foundAnswers = answers.filter(answer => progress.foundIds.includes(answer.id));
  const hint = puzzle.themeWords.find(answer => answer.id === progress.hintTargetId && !progress.foundIds.includes(answer.id));
  const hintCells = new Set(hint?.path.map(cellKey) ?? []);
  const selected = new Set(path.map(cellKey));
  const spangramCells = new Set(progress.foundIds.includes(puzzle.spangram.id) ? puzzle.spangram.path.map(cellKey) : []);

  const setPath = (next: Coord[]) => {
    pathRef.current = next;
    changeRef.current(next);
  };

  const cancelGesture = useCallback((clear = true) => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    if (gesture && boardRef.current?.hasPointerCapture(gesture.pointerId)) {
      boardRef.current.releasePointerCapture(gesture.pointerId);
    }
    if (clear) {
      pathRef.current = [];
      changeRef.current([]);
    }
  }, []);

  useEffect(() => {
    cancelGesture();
  }, [cancelToken, disabled, puzzle.id, cancelGesture]);

  useEffect(() => {
    const cancel = () => cancelGesture();
    const cancelMovingBoard = () => { if (gestureRef.current) cancelGesture(); };
    const visibility = () => { if (document.hidden) cancel(); };
    window.addEventListener('blur', cancel);
    window.addEventListener('resize', cancelMovingBoard);
    window.addEventListener('scroll', cancelMovingBoard, true);
    document.addEventListener('visibilitychange', visibility);
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(cancelMovingBoard) : null;
    if (boardRef.current) resizeObserver?.observe(boardRef.current);
    return () => {
      window.removeEventListener('blur', cancel);
      window.removeEventListener('resize', cancelMovingBoard);
      window.removeEventListener('scroll', cancelMovingBoard, true);
      document.removeEventListener('visibilitychange', visibility);
      resizeObserver?.disconnect();
      cancelGesture(false);
    };
  }, [cancelGesture]);

  const cellAt = (x: number, y: number, centerOnly = false): { inside: boolean; cell: Coord | null } => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0 || x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) return { inside: false, cell: null };
    const width = rect.width / cols;
    const height = rect.height / rows;
    const cell: Coord = [Math.floor((y - rect.top) / height), Math.floor((x - rect.left) / width)];
    if (centerOnly) {
      const dx = x - (rect.left + (cell[1] + 0.5) * width);
      const dy = y - (rect.top + (cell[0] + 0.5) * height);
      const radius = Math.min(width, height) * 0.38;
      // Leave corners neutral so a diagonal gesture does not pick a side tile.
      if (dx * dx + dy * dy > radius * radius) return { inside: true, cell: null };
    }
    return { inside: true, cell };
  };

  const chooseCell = (cell: Coord) => {
    const result = advanceSelection(pathRef.current, cell, locked);
    setPath(result.path);
    if (result.kind === 'invalid' || result.kind === 'locked') {
      if (gestureRef.current) gestureRef.current.cancelled = true;
      noticeRef.current(result.kind === 'locked' ? 'That letter already belongs to a found word. Start with an unused letter.' : 'Connect neighboring letters without using a letter twice. Try a new path.');
      return false;
    }
    return true;
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || !event.isPrimary || event.button !== 0) return;
    if (gestureRef.current) cancelGesture();
    const { cell } = cellAt(event.clientX, event.clientY);
    if (!cell) return;
    event.preventDefault();
    // preventDefault disables native focus; restore it without moving the board
    // so Escape is scoped to this game's current gesture, including on touch.
    boardRef.current?.querySelector<HTMLButtonElement>(`[data-cell="${cell[0]}-${cell[1]}"]`)?.focus({ preventScroll: true });
    // The board owns capture, so moves continue to be read when crossing buttons.
    gestureRef.current = { pointerId: event.pointerId, lastKey: cellKey(cell), dragged: false, cancelled: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    chooseCell(cell);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId || gesture.cancelled) return;
    if (event.pointerType === 'mouse' && event.buttons === 0) { cancelGesture(); return; }
    event.preventDefault();
    // Coalesced points preserve real intermediate input without inventing a path.
    const samples = typeof event.nativeEvent.getCoalescedEvents === 'function'
      ? event.nativeEvent.getCoalescedEvents()
      : [];
    for (const point of [...samples, event.nativeEvent]) {
      const { inside, cell } = cellAt(point.clientX, point.clientY, true);
      if (!inside) {
        gesture.cancelled = true;
        setPath([]);
        noticeRef.current('Selection cleared. Keep your path inside the board.');
        return;
      }
      if (!cell) continue;
      const key = cellKey(cell);
      if (key === gesture.lastKey) continue;
      gesture.lastKey = key;
      gesture.dragged = true;
      if (!chooseCell(cell)) return;
    }
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const { inside, cell } = cellAt(event.clientX, event.clientY, true);
    if (!inside || gesture.cancelled || disabled) {
      cancelGesture();
      return;
    }
    if (cell && cellKey(cell) !== gesture.lastKey) {
      gesture.dragged = true;
      if (!chooseCell(cell)) { cancelGesture(); return; }
    }
    const finalPath = [...pathRef.current];
    const shouldSubmit = gesture.dragged && finalPath.length > 0;
    cancelGesture(false);
    if (shouldSubmit) onSubmit(finalPath);
  };

  const keyboardMove = (event: KeyboardEvent<HTMLButtonElement>, cell: Coord) => {
    if (event.key === 'Escape') { event.preventDefault(); cancelGesture(); return; }
    if (event.key === 'Backspace') { event.preventDefault(); setPath(pathRef.current.slice(0, -1)); return; }
    const directions: Record<string, Coord> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const row = cell[0] + direction[0];
    const col = cell[1] + direction[1];
    if (row >= 0 && row < rows && col >= 0 && col < cols) {
      boardRef.current?.querySelector<HTMLButtonElement>(`[data-cell="${row}-${col}"]`)?.focus();
    }
  };

  const points = (coords: Coord[]) => coords.map(([row, col]) => `${col * 100 + 50},${row * 100 + 50}`).join(' ');

  return (
    <div className={styles.boardFrame}>
      <div
        ref={boardRef}
        className={`${styles.board} ${disabled ? styles.boardDisabled : ''}`}
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, aspectRatio: `${cols} / ${rows}` }}
        role="group"
        aria-label={`${cols} column, ${rows} row letter board`}
        aria-describedby={instructionsId}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => cancelGesture()}
        onLostPointerCapture={() => { if (gestureRef.current) cancelGesture(); }}
        onContextMenu={event => event.preventDefault()}
      >
        <svg className={styles.paths} viewBox={`0 0 ${cols * 100} ${rows * 100}`} preserveAspectRatio="none" aria-hidden="true">
          {foundAnswers.map(answer => <polyline key={answer.id} points={points(answer.path)} className={answer.id === puzzle.spangram.id ? styles.goldLine : styles.foundLine} />)}
          {hint && progress.hintStage === 2 && <polyline points={points(hint.path)} className={styles.hintLine} />}
          {path.length > 1 && <polyline points={points(path)} className={styles.activeLine} />}
        </svg>
        {puzzle.grid.flatMap((row, rowIndex) => [...row].map((letter, colIndex) => {
          const coord: Coord = [rowIndex, colIndex];
          const key = cellKey(coord);
          const isLocked = locked.has(key);
          const hintIndex = hint?.path.findIndex(point => sameCell(point, coord)) ?? -1;
          const isHint = hintCells.has(key);
          return (
            <button
              key={`${rowIndex}-${colIndex}`}
              type="button"
              data-cell={`${rowIndex}-${colIndex}`}
              className={`${styles.cell} ${selected.has(key) ? styles.cellSelected : ''} ${isLocked ? styles.cellFound : ''} ${spangramCells.has(key) ? styles.cellGold : ''} ${isHint ? styles.cellHint : ''}`}
              aria-label={`${letter}, row ${rowIndex + 1}, column ${colIndex + 1}${isLocked ? ', found' : ''}${isHint ? ', hinted' : ''}`}
              aria-pressed={selected.has(key)}
              aria-disabled={isLocked || disabled}
              tabIndex={disabled ? -1 : 0}
              onKeyDown={event => keyboardMove(event, coord)}
              onClick={event => { if (event.detail === 0 && !disabled) chooseCell(coord); }}
            >
              <span className={styles.letter}>{letter}</span>
              {isHint && progress.hintStage === 2 && <span className={styles.hintNumber} aria-hidden="true">{hintIndex + 1}</span>}
            </button>
          );
        }))}
      </div>
    </div>
  );
}
