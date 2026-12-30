import { BreakGameGate } from '@/components/dashboard/break-game-gate';
import { SudokuGameScreen } from '@/components/dashboard/sudoku-game-screen';

// Sudoku (card 132). Open to every staff role, like the break page it sits under.
export default function SudokuPage() {
  return (
    <BreakGameGate game="sudoku">
      <SudokuGameScreen />
    </BreakGameGate>
  );
}
