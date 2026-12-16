import { useGameStore } from '../../../state/gameStore';
import './DamageFlash.css';

/** Red vignette that flashes when a meteor hits you. `key` replays the animation per hit. */
export function DamageFlash() {
  const id = useGameStore(s => s.damageFlashId);
  if (!id) return null;
  return <div key={id} className="damage-flash" />;
}
