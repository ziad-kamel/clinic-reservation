'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Hash } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionTitle } from '@/components/dashboard/section-title';
import { Link } from '@/i18n/navigation';
import {
  boxOf,
  colOf,
  generatePuzzle,
  isSolved,
  rowOf,
  wrongSquares,
  type Board,
  type Difficulty,
} from '@/lib/sudoku';

// Sudoku for the break page (card 132). Easy and medium puzzles, made in the browser when the game opens
// or a new puzzle is asked for. Plain React and plain JS: no libraries, no server calls, no motion, no timers,
// so nothing runs while the tab is hidden. The puzzle lives in this component and resets on reload.

type Puzzle = { givens: Board; solution: Board };
type Notice = 'checkedOk' | 'checkedWrong' | 'hint' | null;

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function SudokuGameScreen() {
  const t = useTranslations('break.sudoku');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [board, setBoard] = useState<Board>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  // Wrong squares are worked out from the board on every change, so a wrong number turns red as soon as it is typed.
  const wrong = puzzle === null ? [] : wrongSquares(board, puzzle.solution);

  // The first puzzle is made after the page opens (not during server rendering), so the screen stays the same on both sides.
  useEffect(() => {
    const made = generatePuzzle('easy');
    setPuzzle({ givens: made.puzzle, solution: made.solution });
    setBoard(made.puzzle.slice());
  }, []);

  const solved = puzzle !== null && isSolved(board, puzzle.solution);
  const selectedIsGiven = puzzle !== null && selected !== null && puzzle.givens[selected] !== 0;
  const canType = puzzle !== null && selected !== null && !selectedIsGiven && !solved;

  function newPuzzle(next: Difficulty) {
    const made = generatePuzzle(next);
    setDifficulty(next);
    setPuzzle({ givens: made.puzzle, solution: made.solution });
    setBoard(made.puzzle.slice());
    setSelected(null);
    setNotice(null);
  }

  // Writes a digit (1 to 9) or clears the square (0) in the selected square. Givens never change.
  function writeValue(value: number) {
    if (!canType || selected === null) {
      return;
    }
    const next = board.slice();
    next[selected] = value;
    setBoard(next);
    setNotice(null);
  }

  function check() {
    if (puzzle === null) {
      return;
    }
    setNotice(wrongSquares(board, puzzle.solution).length === 0 ? 'checkedOk' : 'checkedWrong');
  }

  // Fills one square with its answer: the selected one if it is empty or wrong, else the first one that is not right yet.
  function hint() {
    if (puzzle === null || solved) {
      return;
    }
    const needsAnswer = (i: number) => board[i] !== puzzle.solution[i];
    const target = selected !== null && needsAnswer(selected) ? selected : board.findIndex((_, i) => needsAnswer(i));
    if (target === -1) {
      return;
    }
    const next = board.slice();
    next[target] = puzzle.solution[target];
    setBoard(next);
    setSelected(target);
    setNotice('hint');
  }

  // Keyboard: digits 1 to 9 write, Backspace, Delete or 0 clear, arrow keys move the selection.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || puzzle === null) {
        return;
      }
      const key = event.key;
      if (/^[1-9]$/.test(key)) {
        writeValue(Number(key));
      } else if (key === 'Backspace' || key === 'Delete' || key === '0') {
        writeValue(0);
      } else if (key.startsWith('Arrow')) {
        event.preventDefault();
        const start = selected ?? 0;
        const row = rowOf(start);
        const col = colOf(start);
        const moves: Record<string, [number, number]> = {
          ArrowUp: [-1, 0],
          ArrowDown: [1, 0],
          ArrowLeft: [0, -1],
          ArrowRight: [0, 1],
        };
        const [dr, dc] = moves[key];
        const r = Math.min(8, Math.max(0, row + dr));
        const c = Math.min(8, Math.max(0, col + dc));
        setSelected(r * 9 + c);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // The listener is rebuilt when the board, selection, puzzle or solved state changes, so it always sees the latest values.
  }, [board, selected, puzzle, solved]);

  const selectedWrong = selected !== null && wrong.includes(selected);

  let status: string;
  let statusTone = 'text-navy';
  if (puzzle === null) {
    status = t('loading');
  } else if (solved) {
    status = t('solved');
    statusTone = 'bg-accent text-primary';
  } else if (selectedWrong) {
    status = t('notCorrect');
    statusTone = 'bg-destructive/10 text-destructive';
  } else if (notice === 'checkedWrong') {
    status = t('checkedWrong');
    statusTone = 'bg-destructive/10 text-destructive';
  } else if (notice === 'checkedOk') {
    status = t('checkedOk');
    statusTone = 'bg-accent text-primary';
  } else if (notice === 'hint') {
    status = t('hintGiven');
  } else {
    status = t('pickSquare');
  }

  const levelButton = (active: boolean) => (active ? 'default' : 'outline');

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SectionTitle as="h1" icon={Hash}>
          {t('title')}
        </SectionTitle>
        <p className="text-muted-foreground">{t('intro')}</p>
      </div>

      <div className="flex flex-col items-center gap-6 md:flex-row md:items-start md:justify-center">
        <Card className="w-full max-w-md items-center py-6">
          <p aria-live="polite" className={`min-h-10 rounded-xl px-4 py-2 text-center text-base font-semibold ${statusTone}`}>
            {status}
          </p>

          <div dir="ltr" className="grid grid-cols-9 overflow-hidden rounded-2xl border-2 border-navy bg-card shadow-sm">
            {Array.from({ length: 81 }, (_, i) => {
              const row = rowOf(i);
              const col = colOf(i);
              const value = board[i] ?? 0;
              const given = puzzle !== null && puzzle.givens[i] !== 0;
              const isSelected = selected === i;
              const sel = selected;
              const related = sel !== null && (row === rowOf(sel) || col === colOf(sel) || boxOf(i) === boxOf(sel));
              const sameDigit = sel !== null && value !== 0 && value === board[sel];
              const isWrong = wrong.includes(i);

              const borderRight = col % 3 === 2 && col < 8 ? 'border-r-2 border-navy' : 'border-r border-border';
              const borderBottom = row % 3 === 2 && row < 8 ? 'border-b-2 border-navy' : 'border-b border-border';

              // Every other 3 by 3 box gets a soft tint, so the boxes read at a glance.
              const boxTint = (Math.floor(row / 3) + Math.floor(col / 3)) % 2 === 1 ? 'bg-muted/60' : 'bg-card';

              let background = boxTint;
              if (isWrong) {
                background = 'bg-destructive/10';
              } else if (isSelected) {
                background = 'bg-primary/25 ring-2 ring-inset ring-primary';
              } else if (sameDigit) {
                background = 'bg-accent';
              } else if (related) {
                background = 'bg-accent/50';
              }

              // Correct entries are teal, wrong entries red, and the puzzle's own numbers navy and bold.
              let text = 'text-primary';
              if (isWrong) {
                text = 'text-destructive font-bold';
              } else if (given) {
                text = 'text-navy font-bold';
              }

              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelected(i)}
                  aria-label={t('square', { row: row + 1, col: col + 1 })}
                  aria-pressed={isSelected}
                  className={`flex size-10 items-center justify-center text-xl sm:size-12 sm:text-2xl ${borderRight} ${borderBottom} ${background} ${text}`}
                >
                  {value !== 0 ? value : ''}
                </button>
              );
            })}
          </div>

          <div className="grid w-full max-w-[22.5rem] grid-cols-5 gap-2 sm:max-w-[27rem]">
            {DIGITS.map((d) => (
              <Button key={d} type="button" variant="outline" disabled={!canType} onClick={() => writeValue(d)} aria-label={t('digit', { n: d })}>
                {d}
              </Button>
            ))}
            <Button type="button" variant="outline" disabled={!canType} onClick={() => writeValue(0)}>
              {t('erase')}
            </Button>
          </div>

          <div className="flex flex-wrap justify-center gap-2 px-6">
            <Button type="button" onClick={() => newPuzzle(difficulty)}>
              {t('newPuzzle')}
            </Button>
            <Button type="button" variant="outline" onClick={check} disabled={puzzle === null || solved}>
              {t('check')}
            </Button>
            <Button type="button" variant="outline" onClick={hint} disabled={puzzle === null || solved}>
              {t('hint')}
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
                  variant={levelButton(difficulty === 'easy')}
                  aria-pressed={difficulty === 'easy'}
                  onClick={() => newPuzzle('easy')}
                >
                  {t('easy')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={levelButton(difficulty === 'medium')}
                  aria-pressed={difficulty === 'medium'}
                  onClick={() => newPuzzle('medium')}
                >
                  {t('medium')}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{t('levelHint')}</p>
            </div>
          </Card>

          <Card className="gap-3 py-6">
            <p className="px-6 text-sm text-navy">{t('howTo')}</p>
            <p className="px-6 text-xs text-muted-foreground">{t('keysHint')}</p>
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
