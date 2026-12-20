'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Brain } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionTitle } from '@/components/dashboard/section-title';
import { Link } from '@/i18n/navigation';
import { PAIRS, newGame, isSolved, pairsFound, pick, type Difficulty, type MemoryState } from '@/lib/memory';

// Memory cards for the break page (card 133). Easy (4 by 4) and hard (6 by 6), made in the browser when the game
// opens or a new game is asked for. Plain React and plain JS: no libraries, no server calls, no motion, no timers.
// Nothing runs while the tab is hidden, because nothing is scheduled. The game lives in this component and resets on reload.

const SQUARE_SIZE: Record<Difficulty, string> = {
  easy: 'size-16 text-3xl sm:size-20 sm:text-4xl',
  hard: 'size-11 text-xl sm:size-14 sm:text-2xl',
};

const GRID_COLUMNS: Record<Difficulty, string> = {
  easy: 'grid-cols-4',
  hard: 'grid-cols-6',
};

export function MemoryGameScreen() {
  const t = useTranslations('break.memoryGame');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [game, setGame] = useState<MemoryState | null>(null);

  // The first game is made after the page opens (not during server rendering), so the screen matches on both sides.
  useEffect(() => {
    setGame(newGame('easy'));
  }, []);

  function startGame(next: Difficulty) {
    setDifficulty(next);
    setGame(newGame(next));
  }

  const total = PAIRS[difficulty];
  const solved = game !== null && isSolved(game);

  let status: string;
  let statusTone = 'text-navy';
  if (game === null) {
    status = t('loading');
  } else if (solved) {
    status = t('solved', { moves: game.moves });
    statusTone = 'bg-accent text-primary';
  } else if (game.open.length === 2) {
    const [a, b] = game.open;
    const sameFace = game.pictures[a] === game.pictures[b];
    status = sameFace ? t('match') : t('noMatch');
    statusTone = sameFace ? 'bg-accent text-primary' : 'bg-destructive/10 text-destructive';
  } else if (game.open.length === 1) {
    status = t('pickSecond');
  } else {
    status = t('pickFirst');
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SectionTitle as="h1" icon={Brain}>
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
              {t('moves')}: <strong className="tabular-nums">{game?.moves ?? 0}</strong>
            </span>
            <span>
              {t('pairs')}:{' '}
              <strong className="tabular-nums">
                {game === null ? 0 : pairsFound(game)} / {total}
              </strong>
            </span>
          </div>

          <div dir="ltr" className={`grid ${GRID_COLUMNS[difficulty]} gap-2 rounded-2xl border-2 border-navy bg-card p-3 shadow-sm`}>
            {game === null
              ? Array.from({ length: total * 2 }, (_, i) => (
                  <span key={i} aria-hidden="true" className={`${SQUARE_SIZE[difficulty]} rounded-xl bg-muted/60`} />
                ))
              : game.pictures.map((picture, i) => {
                  const isMatched = game.matched[i];
                  const isOpen = game.open.includes(i);
                  const faceUp = isMatched || isOpen;

                  let background = 'bg-primary/15 hover:bg-primary/25';
                  if (isMatched) {
                    background = 'bg-accent';
                  } else if (isOpen) {
                    background = 'bg-card ring-2 ring-inset ring-primary';
                  }

                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setGame(pick(game, i))}
                      disabled={isMatched}
                      aria-label={faceUp ? t('faceUp', { n: i + 1, picture: picture }) : t('card', { n: i + 1 })}
                      className={`flex items-center justify-center rounded-xl border border-border ${SQUARE_SIZE[difficulty]} ${background} disabled:cursor-default`}
                    >
                      <span aria-hidden="true" className={faceUp ? '' : 'invisible'}>
                        {picture}
                      </span>
                    </button>
                  );
                })}
          </div>

          <div className="flex flex-wrap justify-center gap-2 px-6">
            <Button type="button" onClick={() => startGame(difficulty)}>
              {t('newGame')}
            </Button>
          </div>
        </Card>

        <div className="flex w-full max-w-sm flex-col gap-6">
          <Card className="gap-4 py-6">
            <div className="flex flex-col gap-2 px-6">
              <span className="text-sm font-semibold text-navy">{t('level')}</span>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={difficulty === 'easy' ? 'default' : 'outline'}
                  aria-pressed={difficulty === 'easy'}
                  onClick={() => startGame('easy')}
                >
                  {t('easy')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={difficulty === 'hard' ? 'default' : 'outline'}
                  aria-pressed={difficulty === 'hard'}
                  onClick={() => startGame('hard')}
                >
                  {t('hard')}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{t('levelHint')}</p>
            </div>
          </Card>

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
