'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import type { Coord, Progress, Puzzle } from '../../lib/letterWeave/types';
import { PUZZLES } from '../../data/letterWeave/puzzles';
import WORD_LIST from '../../data/letterWeave/wordlist.json';
import { applyHint, createProgress, getAnswers, getHintState, recordAnswerReveal, submitPath, wordForPath } from '../../lib/letterWeave/rules';
import { loadProgress, saveProgress } from '../../lib/letterWeave/storage';
import LetterBoard from './LetterBoard';
import styles from './LetterWeaveGame.module.css';

const dictionary = new Set<string>(WORD_LIST.map(word => word.toUpperCase()));
type ModalKind = 'help' | 'answers' | 'restart' | null;
type Notice = { message: string; kind: string };

function LoomMark({ small = false }: { small?: boolean }) {
  return <svg className={small ? styles.smallMark : styles.loomMark} viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M11 11v19a7 7 0 0 0 14 0V18a7 7 0 0 1 14 0v19M4 18h19a7 7 0 0 1 0 14H11M18 4v19a7 7 0 0 0 14 0V11M18 39h19" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" /></svg>;
}

function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const titleId = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    modalRef.current?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeRef.current(); }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(modalRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select, [tabindex="0"]') ?? []);
      if (!focusable.length) { event.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === modalRef.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === modalRef.current)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); if (previous?.isConnected) previous.focus(); };
  }, []);
  return createPortal(<div className={`${styles.game} ${styles.modalPortal}`}><div className={styles.modalBackdrop} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={modalRef} className={`${styles.modal} ${wide ? styles.modalWide : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
      <div className={styles.modalHeading}><h2 id={titleId}>{title}</h2><button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close dialog">×</button></div>
      {children}
    </div>
  </div></div>, document.body);
}

export default function LetterWeaveGame({ onClose, active = true }: { onClose?: () => void; active?: boolean }) {
  const instructionsId = useId();
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const puzzle: Puzzle = PUZZLES[puzzleIndex];
  const [progress, setProgress] = useState<Progress>(() => createProgress(PUZZLES[0]));
  const [readyId, setReadyId] = useState<string | null>(null);
  const [path, setPath] = useState<Coord[]>([]);
  const [notice, setNotice] = useState<Notice>({ message: 'Every letter has a place. Find the connection.', kind: 'info' });
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [cancelToken, setCancelToken] = useState(0);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const ready = readyId === puzzle.id && progress.puzzleId === puzzle.id;
  const answers = useMemo(() => getAnswers(puzzle), [puzzle]);
  const hint = getHintState(puzzle, progress);
  const selectedWord = wordForPath(puzzle, path);
  const foundAnswers = answers.filter(answer => progress.foundIds.includes(answer.id));
  const total = answers.length;

  useEffect(() => {
    const loaded = loadProgress(puzzle, dictionary);
    setProgress(loaded.progress);
    progressRef.current = loaded.progress;
    setStorageWarning(loaded.warning);
    setReadyId(puzzle.id);
    setPath([]);
    setNotice({ message: loaded.progress.completed ? 'A lovely piece of wordwork. Every letter is connected.' : 'Every letter has a place. Find the connection.', kind: 'info' });
  }, [puzzle]);

  useEffect(() => {
    if (!ready) return;
    const warning = saveProgress(puzzle, progress);
    if (warning) setStorageWarning(warning);
  }, [puzzle, progress, ready]);

  useEffect(() => {
    if (!active) { setPath([]); setModal(null); setCancelToken(value => value + 1); }
  }, [active]);

  const updateProgress = (next: Progress) => { progressRef.current = next; setProgress(next); };
  const clearSelection = () => { setPath([]); setCancelToken(value => value + 1); };
  const submit = (selectedPath: Coord[]) => {
    if (!ready || !active || progressRef.current.completed) return;
    const result = submitPath(puzzle, progressRef.current, selectedPath, dictionary);
    updateProgress(result.progress);
    setNotice({ message: result.message, kind: result.kind });
    setPath([]);
  };
  const useHint = () => {
    clearSelection();
    const result = applyHint(puzzle, progressRef.current);
    updateProgress(result.progress);
    setNotice({ message: result.message, kind: result.kind });
  };
  const openModal = (kind: ModalKind) => {
    clearSelection();
    if (kind === 'answers') updateProgress(recordAnswerReveal(progressRef.current));
    setModal(kind);
  };
  const changePuzzle = (index: number) => {
    if (index === puzzleIndex) return;
    clearSelection();
    setModal(null);
    setReadyId(null);
    setPuzzleIndex(index);
  };
  const restart = () => {
    clearSelection();
    updateProgress(createProgress(puzzle));
    setModal(null);
    setNotice({ message: 'A fresh start. Follow your curiosity.', kind: 'info' });
  };

  return (
    <section className={styles.game} aria-label="Wordloom word game">
      <div className={styles.shell}>
        <header className={styles.header}>
          <div className={styles.brand}><LoomMark /><div><h1>Wordloom<span className={styles.brandDot}>.</span></h1><p>Find the words. Follow the thread.</p></div></div>
          <div className={styles.headerActions}>
            <button type="button" className={styles.helpButton} onClick={() => openModal('help')}><span aria-hidden="true" className={styles.questionIcon}>?</span><span>How to Play</span></button>
            {onClose && <button type="button" className={styles.closeButton} onClick={() => { clearSelection(); onClose(); }} aria-label="Close Wordloom">×</button>}
          </div>
        </header>

        <div className={styles.collectionBar}>
          <span className={styles.collectionLabel}>A LITTLE DAILY DISCOVERY</span>
          <div className={styles.puzzlePicker} aria-label="Choose a puzzle">
            {PUZZLES.map((item, index) => <button key={item.id} type="button" aria-current={index === puzzleIndex ? 'page' : undefined} className={index === puzzleIndex ? styles.puzzleActive : ''} onClick={() => changePuzzle(index)}>Puzzle {index + 1}</button>)}
          </div>
        </div>

        {storageWarning && <p className={styles.storageWarning} role="status">{storageWarning}</p>}

        <div className={styles.content}>
          <main className={styles.playArea}>
            <div className={styles.themeCard}>
              <span className={styles.eyebrow}>TODAY’S THEME</span>
              <h2>{puzzle.themeClue}</h2>
              <span className={styles.themeFlourish} aria-hidden="true">✳</span>
            </div>

            <div className={styles.progressRow}><p><strong>{ready ? foundAnswers.length : 0}</strong> of {total} words found</p><div className={styles.progressDots} aria-hidden="true">{answers.map(answer => <span key={answer.id} className={`${progress.foundIds.includes(answer.id) ? answer.id === puzzle.spangram.id ? styles.dotGold : styles.dotFound : ''}`} />)}</div></div>

            <div className={styles.selection} aria-live="polite" aria-atomic="true"><span className={path.length ? styles.selectedWord : styles.selectionPlaceholder}>{selectedWord || (progress.completed ? 'Beautifully connected.' : 'Where will your word begin?')}</span>{path.length > 0 && <span className={styles.letterCount}>{path.length} {path.length === 1 ? 'letter' : 'letters'}</span>}</div>

            <LetterBoard puzzle={puzzle} progress={progress} path={path} onPathChange={setPath} onSubmit={submit} onNotice={message => setNotice({ message, kind: 'info' })} disabled={!ready || !active || modal !== null || progress.completed} cancelToken={cancelToken} instructionsId={instructionsId} />

            <p id={instructionsId} className={styles.boardInstruction}>Drag to connect, or tap letters and submit.</p>
            <div className={styles.controls}>
              <button type="button" className={styles.secondaryButton} onClick={clearSelection} disabled={!path.length || !ready}>Clear</button>
              <button type="button" className={styles.submitButton} onClick={() => submit(path)} disabled={!path.length || !ready || progress.completed}>Submit <span aria-hidden="true">↗</span></button>
              <button type="button" className={styles.hintButton} onClick={useHint} disabled={!ready || hint.disabled || progress.completed}><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7 13.5C7 11.5 4.5 10.5 4.5 7.5a5.5 5.5 0 0 1 11 0c0 3-2.5 4-2.5 6M7 14h6M8 17h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg><span>Hint</span>{!hint.disabled && <span className={styles.hintBadge}>{hint.available}</span>}</button>
            </div>
            <div className={styles.hintStatus}><div className={styles.chargeMeter} aria-hidden="true">{[0, 1, 2].map(index => <span key={index} className={index < hint.charge || hint.available > 0 ? styles.chargeFull : ''} />)}</div><span>{progress.completed || puzzle.themeWords.every(answer => progress.foundIds.includes(answer.id)) ? hint.label : `${hint.available > 0 ? `${hint.available} ${hint.available === 1 ? 'hint' : 'hints'} available` : `${hint.charge}/3 toward a hint`} · ${hint.label}`}</span></div>

            <div className={`${styles.notice} ${notice.kind === 'success' || notice.kind === 'spangram' || notice.kind === 'bonus' ? styles.noticeSuccess : ''}`} role="status" aria-live="polite" aria-atomic="true">{notice.message}</div>
          </main>

          <aside className={styles.sidePanel} aria-label="Your discoveries">
            {ready && progress.completed && <div className={styles.completeCard} role="status"><LoomMark small /><span className={styles.eyebrow}>ALL THE THREADS, TOGETHER</span><h2>Puzzle complete!</h2><p>You found every word.<br />A small discovery worth savoring.</p><dl><div><dt>Hints used</dt><dd>{progress.hintsUsed}</dd></div><div><dt>Answers viewed</dt><dd>{progress.revealCount}</dd></div></dl><button type="button" className={styles.submitButton} onClick={() => { if (puzzleIndex < PUZZLES.length - 1) changePuzzle(puzzleIndex + 1); else changePuzzle(0); }}>{puzzleIndex < PUZZLES.length - 1 ? 'Next Puzzle' : 'Back to Puzzle 1'} <span aria-hidden="true">→</span></button></div>}

            <div className={styles.discoveriesHeading}><div><span className={styles.eyebrow}>YOUR WORD COLLECTION</span><h2>The discoveries</h2></div><span className={styles.collectionCount}>{foundAnswers.length.toString().padStart(2, '0')}</span></div>
            <div className={styles.legend}><span><i className={styles.blueLegend} />Theme word</span><span><i className={styles.goldLegend} />Spangram</span></div>
            <ul className={styles.foundWords} aria-label="Found words">
              {foundAnswers.map(answer => <li key={answer.id} className={answer.id === puzzle.spangram.id ? styles.foundSpangram : ''}><span>{answer.word}</span><span aria-label={answer.id === puzzle.spangram.id ? 'Spangram' : 'Found'}>{answer.id === puzzle.spangram.id ? '✦' : '✓'}</span></li>)}
              {!foundAnswers.length && <li className={styles.emptyCollection}><span className={styles.emptyThread} aria-hidden="true">〰</span><p>Your first discovery is waiting.</p><span>Found words will gather here.</span></li>}
            </ul>
            <div className={styles.bonusSummary}><div><span className={styles.eyebrow}>A LITTLE OFF THE THEME?</span><p>Good words still count.</p></div><strong>{progress.bonusWords.length}<span>bonus {progress.bonusWords.length === 1 ? 'word' : 'words'}</span></strong></div>
            {progress.bonusWords.length > 0 && <details className={styles.bonusDetails}><summary>See bonus words</summary><p>{progress.bonusWords.join(' · ')}</p></details>}
            <p className={styles.bonusExplanation}>Find 3 different non-theme words of 4+ letters to earn a hint.</p>

            <div className={styles.assistance}><button type="button" className={styles.answerButton} onClick={() => openModal('answers')} disabled={!ready}>Show Answers <span aria-hidden="true">↗</span></button><p>A little help is always welcome.<br />View the answers as often as you like.</p><button type="button" className={styles.restartButton} onClick={() => openModal('restart')} disabled={!ready}><span aria-hidden="true">↻</span> Restart Puzzle</button></div>
          </aside>
        </div>
        <footer className={styles.footer}><LoomMark small /><span>A few letters. A moment for yourself.</span><a className={styles.licenseLink} href="/games/wordloom/WORDLIST-LICENSE.txt" target="_blank" rel="noopener noreferrer">Word list license</a><span className={styles.footerNumber}>0{puzzleIndex + 1} / 0{PUZZLES.length}</span></footer>
      </div>

      {modal === 'help' && <Modal title="A little guide to Wordloom" onClose={() => setModal(null)}><p className={styles.modalIntro}>Every letter belongs to a word. The theme is your thread.</p><ol className={styles.helpSteps}><li><strong>Follow the theme</strong><p>Find the hidden theme words and the spangram — a word or phrase that brings the theme together and connects opposite sides of the board.</p></li><li><strong>Connect neighboring letters</strong><p>Move up, down, sideways, or diagonally. Drag and release to submit, or tap letters one at a time and press Submit. A letter can only appear once in a path.</p></li><li><strong>Retrace when you need to</strong><p>Move back to the previous letter to undo one step. Clear starts your selection again. Found letters stay locked in place.</p></li><li><strong>Let other words help</strong><p>Each 3 different valid non-theme words of 4 or more letters earns a hint. One hint highlights a theme word’s letters. Another reveals their order. Hints never reveal the spangram.</p></li></ol><div className={styles.helpLegend}><span className={styles.themePill}>Theme words turn blue</span><span className={styles.spangramPill}>The spangram turns gold</span></div><p className={styles.keyboardHelp}><strong>Using a keyboard?</strong> Tab or use arrow keys to move between letters. Enter or Space selects a letter. Backspace removes the last letter; Escape clears your selection. Use Submit to check your word.</p><button type="button" className={styles.submitButton} onClick={() => setModal(null)}>Let’s play <span aria-hidden="true">→</span></button></Modal>}

      {modal === 'answers' && <Modal title="The answer collection" onClose={() => setModal(null)} wide><p className={styles.modalIntro}>Explore the words, their meanings, and where they come from. Viewing answers doesn’t mark them as found.</p><div className={styles.answersList}>{answers.map(answer => <article key={answer.id} className={answer.id === puzzle.spangram.id ? styles.answerSpangram : ''}><div className={styles.answerHeading}><h3>{answer.word}</h3><span>{answer.id === puzzle.spangram.id ? 'Spangram' : 'Theme word'}</span></div><p className={styles.meaning}>{answer.meaning}</p><div className={styles.rootNote}><span>WORD ROOT / ORIGIN · 字根／詞源</span><p>{answer.root}</p></div></article>)}</div><button type="button" className={styles.submitButton} onClick={() => setModal(null)}>Back to the puzzle <span aria-hidden="true">→</span></button></Modal>}

      {modal === 'restart' && <Modal title="Start a fresh thread?" onClose={() => setModal(null)}><p className={styles.modalIntro}>Restarting clears this puzzle’s found words, bonus words, hints, and answer views. Your other puzzles keep their progress.</p><div className={styles.confirmActions}><button type="button" className={styles.secondaryButton} onClick={() => setModal(null)}>Cancel</button><button type="button" className={styles.submitButton} onClick={restart}>Restart Puzzle</button></div></Modal>}
    </section>
  );
}
