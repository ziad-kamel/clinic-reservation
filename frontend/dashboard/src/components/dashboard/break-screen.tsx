'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Brain, Gamepad2, Grid3x3, Hash, Puzzle, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { SectionTitle } from '@/components/dashboard/section-title';
import { Link } from '@/i18n/navigation';
import { apiFetch } from '@/lib/api';
import type { BreakGameKey } from './break-games-screen';

// The games on the break page. Each one opens its own page: XO (card 131), Sudoku (card 132), Memory (card 133)
// and 2048 (card 134).
const GAMES: ReadonlyArray<{ key: 'xo' | 'sudoku' | 'memory' | 'game2048'; icon: LucideIcon; href: string }> = [
  { key: 'xo', icon: Grid3x3, href: '/break/xo' },
  { key: 'sudoku', icon: Hash, href: '/break/sudoku' },
  { key: 'memory', icon: Brain, href: '/break/memory' },
  { key: 'game2048', icon: Puzzle, href: '/break/2048' },
];

// Break page (card 130). Open to every staff role. No animation here: the page keeps the current staff look.
export function BreakScreen() {
  const t = useTranslations();
  // Games the chef-admin switched off are hidden (D-377). Until the list loads, every game shows.
  const [disabled, setDisabled] = useState<BreakGameKey[]>([]);
  useEffect(() => {
    apiFetch<{ disabled: BreakGameKey[] }>('/break/games')
      .then((res) => setDisabled(res.disabled))
      .catch(() => setDisabled([]));
  }, []);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SectionTitle as="h1" icon={Gamepad2}>
          {t('break.title')}
        </SectionTitle>
        <p className="text-muted-foreground">{t('break.intro')}</p>
      </div>

      <ul className="grid grid-cols-2 gap-4">
        {GAMES.filter(({ key }) => !disabled.includes(key)).map(({ key, icon: Icon, href }) => {
          const name = t(`break.games.${key}`);
          return (
            <li key={key}>
              {/* prefetch={false}: a game's code loads only when its link is clicked, not while the break page is open. */}
              <Link href={href} prefetch={false} className="block h-full rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <Card className="h-full justify-between">
                  <div className="flex min-w-0 flex-col items-start gap-3 px-4 sm:flex-row sm:items-center sm:px-6">
                    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                      <Icon className="size-5" />
                    </span>
                    <h2 className="min-w-0 text-lg font-semibold text-navy">{name}</h2>
                  </div>
                </Card>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
