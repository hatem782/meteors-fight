import { useGame } from '../../../game/GameContext';
import { useGameStore } from '../../../state/gameStore';
import './NovaButton.css';

/** Shockwave that destroys everything within 35 m. Shows the remaining charges. */
export function NovaButton() {
  const game = useGame();
  const novas = useGameStore(s => s.hud.novas);
  const ready = useGameStore(s => s.hud.novaReady);

  return (
    <button
      className="nova-button hud-layer"
      disabled={!ready}
      onPointerDown={e => { e.preventDefault(); game.fireNova(); }}
    >
      NOVA<b>{novas}</b>
    </button>
  );
}
