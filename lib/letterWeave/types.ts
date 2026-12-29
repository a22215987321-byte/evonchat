export type Coord = [number, number];

export interface Answer {
  id: string;
  word: string;
  path: Coord[];
  meaning: string;
  root: string;
}

export interface WordExample {
  word: string;
  path: Coord[];
}

export interface Puzzle {
  id: string;
  themeClue: string;
  grid: string[];
  themeWords: Answer[];
  spangram: Answer;
  nonThemeExamples: WordExample[];
}

export interface Progress {
  version: 1;
  puzzleId: string;
  foundIds: string[];
  bonusWords: string[];
  hintsUsed: number;
  hintTargetId: string | null;
  hintStage: 0 | 1 | 2;
  revealCount: number;
  completed: boolean;
}

export type FeedbackKind = 'success' | 'spangram' | 'bonus' | 'info' | 'error';
export interface SubmissionResult {
  progress: Progress;
  message: string;
  kind: FeedbackKind;
}

export interface HintState {
  available: number;
  earned: number;
  charge: number;
  disabled: boolean;
  label: string;
}
