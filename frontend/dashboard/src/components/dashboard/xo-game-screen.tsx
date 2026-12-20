'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Grid3x3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionTitle } from '@/components/dashboard/section-title';
import { Link } from '@/i18n/navigation';

// XO (tic-tac-toe) against the computer, for the break page (card 131). The player is X and goes first.
// Plain React and plain JS: no libraries, no server calls, no motion. The score lives in this component,
// so it is kept for this visit only and resets on reload.

type Mark = 'X' | 'O';
type Cell = Mark | null;
type Board = Cell[];
type Outcome = Mark | 'draw' | null;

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
const CORNERS = [0, 2, 6, 8];
const SIDES = [1, 3, 5, 7];
const CENTRE = 4;
const COMPUTER_DELAY_MS = 400;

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

const ALL_SQUARES = [0, 1, 2, 3, 4, 5, 6, 7, 8];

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

// The computer (O), in this order: win; block the player's win; make a fork; block the player's fork;
// take the centre; if the player holds a corner, take the opposite corner; a random free corner; a random free side.
// Forks are how a sharp player beats it, so it can lose.
function computerSquare(board: Board): number {
  const win = winningSquares(board, 'O');
  if (win.length > 0) {
    return win[0];
  }
  const block = winningSquares(board, 'X');
  if (block.length > 0) {
    return block[0];
  }
  const fork = forkSquares(board, 'O');
  if (fork.length > 0) {
    return pickRandom(fork);
  }
  const playerFork = forkSquares(board, 'X');
  if (playerFork.length > 0) {
    return pickRandom(playerFork);
  }
  if (board[CENTRE] === null) {
    return CENTRE;
  }
  const opposite = CORNERS.filter((c) => board[c] === 'X' && board[8 - c] === null);
  if (opposite.length > 0) {
    return 8 - opposite[0];
  }
  const corners = emptyIndexes(board, CORNERS);
  if (corners.length > 0) {
    return pickRandom(corners);
  }
  return pickRandom(emptyIndexes(board, SIDES));
}

type Score = { wins: number; losses: number; draws: number };

// Adds a finished game to the score. A game still in progress (null) changes nothing.
function addResult(score: Score, result: Outcome): Score {
  if (result === null) {
    return score;
  }
  if (result === 'X') {
    return { ...score, wins: score.wins + 1 };
  }
  if (result === 'O') {
    return { ...score, losses: score.losses + 1 };
  }
  return { ...score, draws: score.draws + 1 };
}

export function XoGameScreen() {
  const t = useTranslations('break.xo');
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [score, setScore] = useState<Score>({ wins: 0, losses: 0, draws: 0 });

  const outcome = outcomeOf(board);
  const xCount = board.filter((cell) => cell === 'X').length;
  const oCount = board.filter((cell) => cell === 'O').length;
  // X always goes first, so the computer is due when X has one more mark than O and the game is still on.
  const computerTurn = outcome === null && xCount > oCount;

  // The computer answers after a short pause, so the player can see the board before its move.
  useEffect(() => {
    if (!computerTurn) {
      return;
    }
    const timer = window.setTimeout(() => {
      const next = board.slice();
      next[computerSquare(board)] = 'O';
      setBoard(next);
      // Each finished game is counted once: this move is the one that ends it.
      setScore((s) => addResult(s, outcomeOf(next)));
    }, COMPUTER_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [computerTurn, board]);

  function playSquare(i: number) {
    if (outcome !== null || computerTurn || board[i] !== null) {
      return;
    }
    const next = board.slice();
    next[i] = 'X';
    setBoard(next);
    setScore((s) => addResult(s, outcomeOf(next)));
  }

  function restart() {
    setBoard(emptyBoard());
  }

  let status: string;
  if (outcome === 'X') {
    status = t('youWin');
  } else if (outcome === 'O') {
    status = t('computerWins');
  } else if (outcome === 'draw') {
    status = t('draw');
  } else if (computerTurn) {
    status = t('computerTurn');
  } else {
    status = t('yourTurn');
  }

  // Colour only, no motion (Ziad, 20 Dec): the banner takes a colour for each result.
  let statusTone: string;
  if (outcome === 'X') {
    statusTone = 'bg-accent text-primary';
  } else if (outcome === 'O') {
    statusTone = 'bg-destructive/10 text-destructive';
  } else if (outcome === 'draw') {
    statusTone = 'bg-muted text-navy';
  } else {
    statusTone = 'text-navy';
  }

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

        <Card className="w-full max-w-sm gap-3 py-6">
          <dl className="grid grid-cols-3 gap-3 px-6 text-center">
            <div className="flex flex-col gap-1 rounded-xl bg-accent px-2 py-3">
              <dt className="text-sm text-muted-foreground">{t('wins')}</dt>
              <dd className="text-2xl font-bold text-primary">{score.wins}</dd>
            </div>
            <div className="flex flex-col gap-1 rounded-xl bg-accent px-2 py-3">
              <dt className="text-sm text-muted-foreground">{t('losses')}</dt>
              <dd className="text-2xl font-bold text-navy">{score.losses}</dd>
            </div>
            <div className="flex flex-col gap-1 rounded-xl bg-accent px-2 py-3">
              <dt className="text-sm text-muted-foreground">{t('draws')}</dt>
              <dd className="text-2xl font-bold text-navy">{score.draws}</dd>
            </div>
          </dl>
          <p className="px-6 text-xs text-muted-foreground">{t('scoreHint')}</p>
        </Card>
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
