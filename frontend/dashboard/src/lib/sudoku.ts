// Sudoku logic for the break page (card 132). Plain TypeScript, no libraries, no server calls.
// A board is 81 numbers in reading order: 0 is an empty square, 1 to 9 is a digit.

export type Board = number[];
export type Difficulty = 'easy' | 'medium';

// Squares removed from a full solution. More removed means fewer clues, so a harder puzzle.
// Easy keeps about 41 clues, medium about 31.
const REMOVALS: Record<Difficulty, number> = { easy: 40, medium: 50 };

// Search steps allowed for one uniqueness check. A check that runs out of steps is treated as "not proven
// unique", so a square is only removed when the puzzle is proven to have one answer. This keeps generation quick.
const CHECK_BUDGET = 2000;

const ALL_DIGITS = 0x3fe; // bits 1 to 9 set

// Indexes of the 20 squares that share a row, column or 3 by 3 box with each square.
const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const row = Math.floor(i / 9);
  const col = i % 9;
  const boxRow = row - (row % 3);
  const boxCol = col - (col % 3);
  const peers = new Set<number>();
  for (let k = 0; k < 9; k++) {
    peers.add(row * 9 + k);
    peers.add(k * 9 + col);
    peers.add((boxRow + Math.floor(k / 3)) * 9 + boxCol + (k % 3));
  }
  peers.delete(i);
  return [...peers];
});

export function rowOf(i: number): number {
  return Math.floor(i / 9);
}

export function colOf(i: number): number {
  return i % 9;
}

export function boxOf(i: number): number {
  return Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);
}

function shuffled<T>(items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Bit mask of the digits that square i could still take, given the digits already placed around it.
function candidatesOf(board: Board, i: number): number {
  let mask = ALL_DIGITS;
  for (const p of PEERS[i]) {
    const value = board[p];
    if (value !== 0) {
      mask &= ~(1 << value);
    }
  }
  return mask;
}

function countBits(mask: number): number {
  let n = 0;
  for (let m = mask; m !== 0; m &= m - 1) {
    n++;
  }
  return n;
}

// Counts the solutions of a board, stopping at `limit`. `exhausted` is true when the step budget ran out,
// so the count may be incomplete.
function countSolutions(start: Board, limit: number): { count: number; exhausted: boolean } {
  const board = start.slice();
  let count = 0;
  let budget = CHECK_BUDGET;
  let exhausted = false;

  function search(): void {
    if (count >= limit) {
      return;
    }
    if (budget <= 0) {
      exhausted = true;
      return;
    }
    budget--;

    // Fill the empty square with the fewest candidates first: this keeps the search small.
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (board[i] !== 0) {
        continue;
      }
      const mask = candidatesOf(board, i);
      const n = countBits(mask);
      if (n < bestCount) {
        best = i;
        bestMask = mask;
        bestCount = n;
        if (n === 0) {
          break;
        }
      }
    }
    if (best === -1) {
      count++; // no empty square left: one solution found
      return;
    }
    if (bestCount === 0) {
      return; // dead end
    }
    for (let v = 1; v <= 9; v++) {
      if (bestMask & (1 << v)) {
        board[best] = v;
        search();
        board[best] = 0;
        if (count >= limit || exhausted) {
          return;
        }
      }
    }
  }

  search();
  return { count, exhausted };
}

// A complete valid grid, built in a random order.
function randomSolution(): Board {
  const board: Board = Array<number>(81).fill(0);

  function fill(i: number): boolean {
    if (i === 81) {
      return true;
    }
    for (const v of shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
      if (candidatesOf(board, i) & (1 << v)) {
        board[i] = v;
        if (fill(i + 1)) {
          return true;
        }
        board[i] = 0;
      }
    }
    return false;
  }

  fill(0);
  return board;
}

export function isSolved(board: Board, solution: Board): boolean {
  return board.every((value, i) => value === solution[i]);
}

// Squares with a digit that differs from the solution. Empty squares are not wrong.
export function wrongSquares(board: Board, solution: Board): number[] {
  const wrong: number[] = [];
  board.forEach((value, i) => {
    if (value !== 0 && value !== solution[i]) {
      wrong.push(i);
    }
  });
  return wrong;
}

// A new puzzle with one answer, and its solution.
export function generatePuzzle(difficulty: Difficulty): { puzzle: Board; solution: Board } {
  const solution = randomSolution();
  const puzzle = solution.slice();
  let removed = 0;
  for (const i of shuffled(Array.from({ length: 81 }, (_, k) => k))) {
    if (removed >= REMOVALS[difficulty]) {
      break;
    }
    const value = puzzle[i];
    puzzle[i] = 0;
    const { count, exhausted } = countSolutions(puzzle, 2);
    if (count === 1 && !exhausted) {
      removed++;
    } else {
      puzzle[i] = value;
    }
  }
  return { puzzle, solution };
}
