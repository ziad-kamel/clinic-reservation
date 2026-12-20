'use client';

import { useTranslations } from 'next-intl';
import { Brain, Gamepad2, Grid3x3, Hash, Puzzle, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { SectionTitle } from '@/components/dashboard/section-title';

// The games on the break page. Each one is a placeholder for now: its card says "Coming soon" and does not open anything.
const GAMES: ReadonlyArray<{ key: 'xo' | 'sudoku' | 'memory' | 'game2048'; icon: LucideIcon }> = [
  { key: 'xo', icon: Grid3x3 },
  { key: 'sudoku', icon: Hash },
  { key: 'memory', icon: Brain },
  { key: 'game2048', icon: Puzzle },
];

// Break page (card 130). Open to every staff role. No animation here: the page keeps the current staff look.
export function BreakScreen() {
  const t = useTranslations();

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SectionTitle as="h1" icon={Gamepad2}>
          {t('break.title')}
        </SectionTitle>
        <p className="text-muted-foreground">{t('break.intro')}</p>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {GAMES.map(({ key, icon: Icon }) => {
          const name = t(`break.games.${key}`);
          return (
            <li key={key}>
              <Card className="h-full justify-between">
                <div className="flex items-center gap-3 px-6">
                  <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                    <Icon className="size-5" />
                  </span>
                  <h2 className="text-lg font-semibold text-navy">{name}</h2>
                </div>
                <div className="px-6">
                  <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{t('soon')}</span>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
