import { BreakGameGate } from '@/components/dashboard/break-game-gate';
import { MemoryGameScreen } from '@/components/dashboard/memory-game-screen';

// Memory cards (card 133). Open to every staff role, like the break page it sits under.
export default function MemoryPage() {
  return (
    <BreakGameGate game="memory">
      <MemoryGameScreen />
    </BreakGameGate>
  );
}
