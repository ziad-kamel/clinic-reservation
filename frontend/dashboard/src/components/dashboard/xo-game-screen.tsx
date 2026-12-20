'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Grid3x3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionTitle } from '@/components/dashboard/section-title';
import { Link } from '@/i18n/navigation';

// XO (tic-tac-toe) for the break page (card 131). Two modes: against the computer, or two players on this device.
// Plain React and plain JS: no libraries, no server calls, no motion. The score lives in this component,
// so it is kept for this visit only and resets on reload.

type Mark = 'X' | 'O';
type Cell = Mark | null;
type Board = Cell[];
type Outcome = Mark | 'draw' | null;
type Mode = 'computer' | 'two';
type Starter = 'you' | 'computer';
type Score = { X: number; O: number; draws: number };

const LINES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
const ALL_SQUARES = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const CORNERS = [0, 2, 6, 8];
const SIDES = [1, 3, 5, 7];
const CENTRE = 4;
const COMPUTER_DELAY_MS = 400;
const NO_SCORE: Score = { X: 0, O: 0, draws: 0 };

function other(mark: Mark): Mark {
  return mark === 'X' ? 'O' : 'X';
}

function emptyBoard(): Board {
  return Array<Cell>(9).fill(null);
}

function winnerOf(board: Board): Mark | null {
  for (const [a, b, c] of LINES) {
    const mark = board[a];
    if (mark && mark === board[b] && mark === board[c]) {
      return mark;
    }
  }
  return null;
}

function outcomeOf(board: Board): Outcome {
  const winner = winnerOf(board);
  if (winner) {
    return winner;
  }
  return board.every((cell) => cell !== null) ? 'draw' : null;
}

function emptyIndexes(board: Board, from: number[]): number[] {
  return from.filter((i) => board[i] === null);
}

// Empty squares where `mark` would complete three in a row on its next move.
function winningSquares(board: Board, mark: Mark): number[] {
  return emptyIndexes(board, ALL_SQUARES).filter((i) => {
    const next = board.slice();
    next[i] = mark;
    return winnerOf(next) === mark;
  });
}

// Empty squares where `mark` would leave two different winning squares: the other side can block only one.
function forkSquares(board: Board, mark: Mark): number[] {
  return emptyIndexes(board, ALL_SQUARES).filter((i) => {
    const next = board.slice();
    next[i] = mark;
    return winningSquares(next, mark).length >= 2;
  });
}

function pickRandom(squares: number[]): number {
  return squares[Math.floor(Math.random() * squares.length)];
}

// The computer plays `me`, in this order: win; block the other side's win; make a fork; block the other
// side's fork; take the centre; if the other side holds a corner, take the opposite corner; a random free
// corner; a random free side. A perfect player cannot force a win against it, but it can still lose by chance.
function computerSquare(board: Board, me: Mark): number {
  const foe = other(me);
  const win = winningSquares(board, me);
  if (win.length > 0) {
    return win[0];
  }
  const block = winningSquares(board, foe);
  if (block.length > 0) {
    return block[0];
  }
  const fork = forkSquares(board, me);
  if (fork.length > 0) {
    return pickRandom(fork);
  }
  const foeFork = forkSquares(board, foe);
  if (foeFork.length > 0) {
    return pickRandom(foeFork);
  }
  if (board[CENTRE] === null) {
    return CENTRE;
  }
  const opposite = CORNERS.filter((c) => board[c] === foe && board[8 - c] === null);
  if (opposite.length > 0) {
    return 8 - opposite[0];
  }
  const corners = emptyIndexes(board, CORNERS);
  if (corners.length > 0) {
    return pickRandom(corners);
  }
  return pickRandom(emptyIndexes(board, SIDES));
}

// Adds a finished game to the score. A game still in progress (null) changes nothing.
function addResult(score: Score, result: Outcome): Score {
  if (result === null) {
    return score;
  }
  if (result === 'draw') {
    return { ...score, draws: score.draws + 1 };
  }
  return { ...score, [result]: score[result] + 1 };
}

export function XoGameScreen() {
  const t = useTranslations('break.xo');
  const [mode, setMode] = useState<Mode>('computer');
  const [starter, setStarter] = useState<Starter>('you');
  const [twoFirst, setTwoFirst] = useState<Mark>('X');
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [score, setScore] = useState<Score>(NO_SCORE);

  // Computer mode: X always moves first. If you start, you are X; if the computer starts, you are O.
  // Two-player mode: the player you pick starts (X or O).
  const firstMark: Mark = mode === 'computer' ? 'X' : twoFirst;
  const humanMark: Mark = starter === 'you' ? 'X' : 'O';
  const computerMark = other(humanMark);

  const outcome = outcomeOf(board);
  const movesMade = board.filter((cell) => cell !== null).length;
  const turn: Mark = movesMade % 2 === 0 ? firstMark : other(firstMark);
  const computerTurn = mode === 'computer' && outcome === null && turn === computerMark;

  // The computer answers after a short pause, so the player can see the board before its move.
  // The pause stops while the tab is hidden and starts again when the tab is shown.
  useEffect(() => {
    if (!computerTurn) {
      return;
    }
    let timer: number | undefined;
    const start = () => {
      timer = window.setTimeout(() => {
        timer = undefined;
        const next = board.slice();
        next[computerSquare(board, computerMark)] = computerMark;
        setBoard(next);
        // Each finished game is counted once: this move is the one that ends it.
        setScore((s) => addResult(s, outcomeOf(next)));
      }, COMPUTER_DELAY_MS);
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        window.clearTimeout(timer);
        timer = undefined;
      } else if (timer === undefined) {
        start();
      }
    };
    if (!document.hidden) {
      start();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [computerTurn, board, computerMark]);

  function playSquare(i: number) {
    if (outcome !== null || computerTurn || board[i] !== null) {
      return;
    }
    const next = board.slice();
    next[i] = turn;
    setBoard(next);
    setScore((s) => addResult(s, outcomeOf(next)));
  }

  function restart() {
    setBoard(emptyBoard());
  }

  // Changing the mode or who starts starts a new game and clears the score, so the counts always match the players.
  function startOver() {
    setBoard(emptyBoard());
    setScore(NO_SCORE);
  }

  function changeMode(next: Mode) {
    if (next !== mode) {
      setMode(next);
      startOver();
    }
  }

  function changeStarter(next: Starter) {
    if (next !== starter) {
      setStarter(next);
      startOver();
    }
  }

  function changeTwoFirst(next: Mark) {
    if (next !== twoFirst) {
      setTwoFirst(next);
      startOver();
    }
  }

  let status: string;
  let statusTone: string;
  if (outcome === 'draw') {
    status = t('draw');
    statusTone = 'bg-muted text-navy';
  } else if (outcome !== null) {
    if (mode === 'two') {
      status = t('won', { mark: outcome });
      statusTone = 'bg-accent text-primary';
    } else if (outcome === humanMark) {
      status = t('youWin');
      statusTone = 'bg-accent text-primary';
    } else {
      status = t('computerWins');
      statusTone = 'bg-destructive/10 text-destructive';
    }
  } else if (mode === 'computer') {
    status = computerTurn ? t('computerTurn') : t('yourTurn');
    statusTone = 'text-navy';
  } else {
    status = t('turnOf', { mark: turn });
    statusTone = 'text-navy';
  }

  const modeButton = (active: boolean) => (active ? 'default' : 'outline');

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SectionTitle as="h1" icon={Grid3x3}>
          {t('title')}
        </SectionTitle>
        <p className="text-muted-foreground">{t('intro')}</p>
      </div>

      <div className="flex flex-col items-center gap-6 md:flex-row md:items-start md:justify-center">
        <Card className="w-full max-w-sm items-center py-6">
          <p aria-live="polite" className={`min-h-10 rounded-xl px-4 py-2 text-lg font-semibold ${statusTone}`}>
            {status}
          </p>

          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-muted p-2">
            {board.map((cell, i) => {
              const clickable = cell === null && outcome === null && !computerTurn;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => playSquare(i)}
                  aria-label={t('square', { n: i + 1 })}
                  className={`flex size-20 items-center justify-center rounded-xl bg-card text-4xl font-bold sm:size-24 ${
                    cell === 'X' ? 'text-primary' : 'text-navy'
                  } ${clickable ? 'cursor-pointer hover:bg-accent' : 'cursor-default'}`}
                >
                  {cell}
                </button>
              );
            })}
          </div>

          <Button type="button" variant="outline" onClick={restart}>
            {t('restart')}
          </Button>
        </Card>

        <div className="flex w-full max-w-sm flex-col gap-6">
          <Card className="gap-4 py-6">
            <div className="flex flex-col gap-2 px-6">
              <span className="text-sm font-semibold text-navy">{t('mode')}</span>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={modeButton(mode === 'computer')}
                  aria-pressed={mode === 'computer'}
                  onClick={() => changeMode('computer')}
                >
                  {t('modeComputer')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={modeButton(mode === 'two')}
                  aria-pressed={mode === 'two'}
                  onClick={() => changeMode('two')}
                >
                  {t('modeTwo')}
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-2 px-6">
              <span className="text-sm font-semibold text-navy">{t('whoStarts')}</span>
              <div className="flex flex-wrap gap-2">
                {mode === 'computer' ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant={modeButton(starter === 'you')}
                      aria-pressed={starter === 'you'}
                      onClick={() => changeStarter('you')}
                    >
                      {t('starterYou')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={modeButton(starter === 'computer')}
                      aria-pressed={starter === 'computer'}
                      onClick={() => changeStarter('computer')}
                    >
                      {t('starterComputer')}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant={modeButton(twoFirst === 'X')}
                      aria-pressed={twoFirst === 'X'}
                      onClick={() => changeTwoFirst('X')}
                    >
                      X
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={modeButton(twoFirst === 'O')}
                      aria-pressed={twoFirst === 'O'}
                      onClick={() => changeTwoFirst('O')}
                    >
                      O
                    </Button>
                  </>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{t('settingsHint')}</p>
            </div>
          </Card>

          <Card className="gap-3 py-6">
            <dl className="grid grid-cols-3 gap-3 px-6 text-center">
              <div className="flex flex-col gap-1 rounded-xl bg-accent px-2 py-3">
                <dt className="text-sm text-muted-foreground">{mode === 'computer' ? t('yourWins') : t('xWins')}</dt>
                <dd className="text-2xl font-bold text-primary">{mode === 'computer' ? score[humanMark] : score.X}</dd>
              </div>
              <div className="flex flex-col gap-1 rounded-xl bg-accent px-2 py-3">
                <dt className="text-sm text-muted-foreground">{mode === 'computer' ? t('computerScore') : t('oWins')}</dt>
                <dd className="text-2xl font-bold text-navy">{mode === 'computer' ? score[computerMark] : score.O}</dd>
              </div>
              <div className="flex flex-col gap-1 rounded-xl bg-accent px-2 py-3">
                <dt className="text-sm text-muted-foreground">{t('draws')}</dt>
                <dd className="text-2xl font-bold text-navy">{score.draws}</dd>
              </div>
            </dl>
            <p className="px-6 text-xs text-muted-foreground">{t('scoreHint')}</p>
          </Card>
        </div>
      </div>

      <div>
        <Link href="/break" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
          {t('back')}
        </Link>
      </div>
    </section>
  );
}
