import { BreakGameGate } from '@/components/dashboard/break-game-gate';
import { XoGameScreen } from '@/components/dashboard/xo-game-screen';

// XO game against the computer (card 131). Open to every staff role, like the break page it sits under.
export default function XoPage() {
  return (
    <BreakGameGate game="xo">
      <XoGameScreen />
    </BreakGameGate>
  );
}
