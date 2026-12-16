import { useGameStore } from '../../../state/gameStore';
import { ProgressBar } from '../../common/ProgressBar/ProgressBar';
import './TargetPanel.css';

/** Details of the meteor under the crosshair. Hidden when nothing is targeted. */
export function TargetPanel() {
  const target = useGameStore(s => s.hud.target);
  if (!target) return null;

  return (
    <div className="target-panel panel hud-layer">
      <div className="target-panel__title" style={{ color: target.color }}>{target.title}</div>
      <div className="target-panel__info">{target.description}</div>
      <ProgressBar value={target.hp / target.maxHp} variant="hp" />
      <div className="target-panel__info">
        {target.hp}/{target.maxHp} hits · {target.distance.toFixed(1)} m · impact in {target.eta.toFixed(1)} s
      </div>
    </div>
  );
}
