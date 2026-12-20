// 2048 logic for the break page (card 134). Plain TypeScript, no libraries, no server calls.
// The board is 16 numbers in row order (index = row * 4 + column). 0 means an empty square.

export type Direction = 'left' | 'right' | 'up' | 'down';

export type Board = number[];

export type MoveResult = {
  board: Board;
  // Points won by merging tiles in this move.
  gained: number;
  // False when the move changed nothing. Nothing is added to the board then.
  moved: boolean;
};

export const SIZE = 4;

export const TARGET = 2048;

export function emptyBoard(): Board {
  return new Array<number>(SIZE * SIZE).fill(0);
}

// Slides one line toward its start, merging each pair of equal neighbours once (the first two merge, then the next two).
export function slideLine(line: readonly number[]): { line: number[]; gained: number } {
  const tiles = line.filter((value) => value !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      const merged = tiles[i] * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < line.length) out.push(0);
  return { line: out, gained };
}

// The board positions of line k, in the order the tiles slide: the first position is the edge they move toward.
function linePositions(direction: Direction, k: number): number[] {
  const positions: number[] = [];
  for (let i = 0; i < SIZE; i++) {
    switch (direction) {
      case 'left':
        positions.push(k * SIZE + i);
        break;
      case 'right':
        positions.push(k * SIZE + (SIZE - 1 - i));
        break;
      case 'up':
        positions.push(i * SIZE + k);
        break;
      case 'down':
        positions.push((SIZE - 1 - i) * SIZE + k);
        break;
    }
  }
  return positions;
}

// Slides every row or column in one direction. Does not add a new tile: the caller does that after a real move.
export function move(board: Board, direction: Direction): MoveResult {
  const next = board.slice();
  let gained = 0;
  for (let k = 0; k < SIZE; k++) {
    const positions = linePositions(direction, k);
    const slid = slideLine(positions.map((p) => board[p]));
    gained += slid.gained;
    positions.forEach((p, i) => {
      next[p] = slid.line[i];
    });
  }
  const moved = next.some((value, i) => value !== board[i]);
  return { board: moved ? next : board, gained, moved };
}

// Puts a 2 (nine times in ten) or a 4 on a random empty square. Returns the board unchanged when it is full.
export function addRandomTile(board: Board, random: () => number = Math.random): Board {
  const empty: number[] = [];
  board.forEach((value, i) => {
    if (value === 0) empty.push(i);
  });
  if (empty.length === 0) return board;
  const at = empty[Math.floor(random() * empty.length)];
  const next = board.slice();
  next[at] = random() < 0.9 ? 2 : 4;
  return next;
}

// A new game: two tiles on an empty board.
export function newGame(random: () => number = Math.random): Board {
  return addRandomTile(addRandomTile(emptyBoard(), random), random);
}

// True when some move would change the board: an empty square, or two equal tiles side by side.
export function canMove(board: Board): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const value = board[r * SIZE + c];
      if (value === 0) return true;
      if (c + 1 < SIZE && board[r * SIZE + c + 1] === value) return true;
      if (r + 1 < SIZE && board[(r + 1) * SIZE + c] === value) return true;
    }
  }
  return false;
}

export function maxTile(board: Board): number {
  return board.reduce((largest, value) => (value > largest ? value : largest), 0);
}
