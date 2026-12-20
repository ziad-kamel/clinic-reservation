// Memory cards logic for the break page (card 133). Plain TypeScript, no libraries, no server calls.
// A deck is a list of pictures (one per card, in board order). Two cards with the same picture are a pair.

export type Difficulty = 'easy' | 'hard';

export type MemoryState = {
  // Picture of each card, in board order. Cards with the same picture form a pair.
  pictures: string[];
  // True for each card that has been matched and stays face up.
  matched: boolean[];
  // Cards that are face up and not matched: at most two, the ones picked in the current turn.
  open: number[];
  // Number of two-card turns played so far.
  moves: number;
};

// Board size per level. Easy is 4 by 4 (8 pairs), hard is 6 by 6 (18 pairs).
export const COLUMNS: Record<Difficulty, number> = { easy: 4, hard: 6 };
export const PAIRS: Record<Difficulty, number> = { easy: 8, hard: 18 };

// Pictures in the deck. Hard needs 18 different ones.
export const PICTURES = [
  '🍎', '🍌', '🍇', '🍓', '🍒', '🍑', '🥝', '🍋', '🌽',
  '🥕', '🌸', '🌻', '🌲', '🍀', '🐶', '🐱', '🐟', '🐢',
];

// Shuffles a copy of the list with Fisher-Yates. The random source is passed in so the shuffle can be tested.
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// A new game: every picture twice, shuffled.
export function newGame(difficulty: Difficulty, random: () => number = Math.random): MemoryState {
  const chosen = shuffle(PICTURES, random).slice(0, PAIRS[difficulty]);
  const pictures = shuffle([...chosen, ...chosen], random);
  return {
    pictures,
    matched: pictures.map(() => false),
    open: [],
    moves: 0,
  };
}

// Picks one card. Rules:
// - A matched card, or a card that is already face up, does nothing.
// - If two cards are open and do not match, they turn back when the next card is picked (no timer).
// - Picking a second card compares it with the first. A move is counted for each comparison.
export function pick(state: MemoryState, index: number): MemoryState {
  if (index < 0 || index >= state.pictures.length || state.matched[index] || state.open.includes(index)) {
    return state;
  }

  // Starting a new turn: the previous mismatched pair (if any) turns back.
  if (state.open.length !== 1) {
    return { ...state, open: [index] };
  }

  const first = state.open[0];
  const moves = state.moves + 1;
  if (state.pictures[first] === state.pictures[index]) {
    const matched = state.matched.slice();
    matched[first] = true;
    matched[index] = true;
    return { ...state, matched, open: [], moves };
  }
  return { ...state, open: [first, index], moves };
}

export function pairsFound(state: MemoryState): number {
  return state.matched.filter(Boolean).length / 2;
}

export function isSolved(state: MemoryState): boolean {
  return state.matched.length > 0 && state.matched.every(Boolean);
}
