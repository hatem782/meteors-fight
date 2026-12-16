import { useGameStore } from '../../../state/gameStore';
import { ProgressBar } from '../../common/ProgressBar/ProgressBar';
import './TopBar.css';

/** Score (+ combo and progress to the next upgrade card), wave number, shield bar. */
export function TopBar() {
  const score = useGameStore(s => s.hud.score);
  const combo = useGameStore(s => s.hud.combo);
  const progress = useGameStore(s => s.hud.upgradeProgress);
  const stage = useGameStore(s => s.hud.stageLabel);
  const shield = useGameStore(s => s.hud.shield);
  const maxShield = useGameStore(s => s.hud.maxShield);

  return (
    <div className="top-bar hud-layer">
      <div className="top-bar__stat panel">
        <span className="label">SCORE</span>
        <b>{score}</b>
        {combo > 1 && <i className="top-bar__combo">x{combo}</i>}
        <ProgressBar value={progress} variant="xp" title="Progress to the next upgrade card" />
      </div>
      <div className="top-bar__stat panel">
        <span className="label">STAGE</span>
        <b>{stage || '-'}</b>
      </div>
      <div className="top-bar__shield panel">
        <span className="label">SHIELD {Math.round(shield)}/{maxShield}</span>
        <ProgressBar value={shield / maxShield} variant={shield < maxShield * 0.35 ? 'danger' : 'default'} />
      </div>
    </div>
  );
}
