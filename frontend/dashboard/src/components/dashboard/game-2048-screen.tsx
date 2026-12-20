'use client';

import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Puzzle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionTitle } from '@/components/dashboard/section-title';
import { Link } from '@/i18n/navigation';
import { TARGET, addRandomTile, canMove, maxTile, move, newGame, type Board, type Direction } from '@/lib/game2048';

// 2048 for the break page (card 134). Plain React and plain JS: no libraries, no server calls, no motion, no timers.
// Tiles change at once when a move is made. Nothing runs between moves, so nothing needs pausing when the tab is hidden.
// The best score is kept in this browser only (localStorage). The board itself resets on reload.

const BEST_KEY = 'clinic-break-2048-best';

// A swipe must be at least this many pixels long to count as a move.
const SWIPE_MIN = 30;

const KEY_DIRECTIONS: Record<string, Direction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

// Tile colours come from the clinic palette. Larger numbers get a darker tile.
function tileTone(value: number): string {
  switch (value) {
    case 2:
      return 'bg-accent text-navy';
    case 4:
      return 'bg-primary/15 text-navy';
    case 8:
      return 'bg-primary/30 text-navy';
    case 16:
      return 'bg-primary/45 text-navy';
    case 32:
      return 'bg-primary/60 text-white';
    case 64:
      return 'bg-primary/80 text-white';
    case 128:
    case 256:
    case 512:
      return 'bg-primary text-white';
    default:
      return 'bg-navy text-white';
  }
}

function tileSize(value: number): string {
  return value >= 1000 ? 'text-base sm:text-xl' : value >= 100 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl';
}

function readBest(): number {
  try {
    const stored = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(stored) && stored > 0 ? stored : 0;
  } catch {
    return 0;
  }
}

function saveBest(score: number) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Storage can be turned off in the browser. The best score then lasts only for this visit.
  }
}

export function Game2048Screen() {
  const t = useTranslations('break.game2048');
  // The board is made after the page opens, not during server rendering, so both sides match.
  const [board, setBoard] = useState<Board | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [over, setOver] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setBest(readBest());
    setBoard(newGame());
  }, []);

  function startGame() {
    setBoard(newGame());
    setScore(0);
    setOver(false);
  }

  // Makes one move. Does nothing when the board is not ready, the game is over, or the move changes nothing.
  function play(direction: Direction) {
    if (board === null || over) return;
    const result = move(board, direction);
    if (!result.moved) return;
    const next = addRandomTile(result.board);
    const nextScore = score + result.gained;
    setBoard(next);
    setScore(nextScore);
    setOver(!canMove(next));
    if (nextScore > best) {
      setBest(nextScore);
      saveBest(nextScore);
    }
  }

  // Arrow keys play a move. The page does not scroll for them while the game is open.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const direction = KEY_DIRECTIONS[event.key];
      if (!direction) return;
      event.preventDefault();
      play(direction);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function onTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    swipeStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function onTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      play(dx > 0 ? 'right' : 'left');
    } else {
      play(dy > 0 ? 'down' : 'up');
    }
  }

  const reached = board !== null && maxTile(board) >= TARGET;

  let status: string;
  let statusTone = 'text-navy';
  if (board === null) {
    status = t('loading');
  } else if (over) {
    status = t('gameOver');
    statusTone = 'bg-destructive/10 text-destructive';
  } else if (reached) {
    status = t('reached');
    statusTone = 'bg-accent text-primary';
  } else {
    status = t('hint');
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SectionTitle as="h1" icon={Puzzle}>
          {t('title')}
        </SectionTitle>
        <p className="text-muted-foreground">{t('intro')}</p>
      </div>

      <div className="flex flex-col items-center gap-6 md:flex-row md:items-start md:justify-center">
        <Card className="w-full max-w-md items-center py-6">
          <p aria-live="polite" className={`min-h-10 rounded-xl px-4 py-2 text-center text-base font-semibold ${statusTone}`}>
            {status}
          </p>

          <div className="flex w-full justify-center gap-6 text-sm text-navy">
            <span>
              {t('score')}: <strong className="tabular-nums">{score}</strong>
            </span>
            <span>
              {t('best')}: <strong className="tabular-nums">{best}</strong>
            </span>
          </div>

          <div
            dir="ltr"
            role="application"
            aria-label={t('board', { score })}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            className="grid w-full max-w-xs touch-none grid-cols-4 gap-2 rounded-2xl border-2 border-navy bg-card p-3 shadow-sm sm:max-w-sm"
          >
            {board === null
              ? Array.from({ length: 16 }, (_, i) => (
                  <span key={i} aria-hidden="true" className="aspect-square rounded-xl bg-muted/60" />
                ))
              : board.map((value, i) =>
                  value === 0 ? (
                    <span key={i} aria-hidden="true" className="aspect-square rounded-xl bg-muted/60" />
                  ) : (
                    <span
                      key={i}
                      className={`flex aspect-square items-center justify-center rounded-xl font-bold tabular-nums ${tileSize(value)} ${tileTone(value)}`}
                    >
                      {value}
                    </span>
                  ),
                )}
          </div>

          <div className="flex flex-wrap justify-center gap-2 px-6">
            <Button type="button" onClick={startGame}>
              {t('newGame')}
            </Button>
          </div>
        </Card>

        <div className="flex w-full max-w-sm flex-col gap-6">
          <Card className="gap-3 py-6">
            <p className="px-6 text-sm text-navy">{t('howTo')}</p>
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
