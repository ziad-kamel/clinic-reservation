import { BreakGameGate } from '@/components/dashboard/break-game-gate';
import { Game2048Screen } from '@/components/dashboard/game-2048-screen';

// 2048 (card 134). Open to every staff role, like the break page it sits under.
export default function Game2048Page() {
  return (
    <BreakGameGate game="game2048">
      <Game2048Screen />
    </BreakGameGate>
  );
}
