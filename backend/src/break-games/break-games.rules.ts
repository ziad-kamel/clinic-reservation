/** The four games on the staff break page (cards 131 to 134). Keys match the break page and its routes. */
export const BREAK_GAME_KEYS = ['xo', 'sudoku', 'memory', 'game2048'] as const;
export type BreakGameKey = (typeof BREAK_GAME_KEYS)[number];

export function isBreakGameKey(value: string): value is BreakGameKey {
  return (BREAK_GAME_KEYS as readonly string[]).includes(value);
}
