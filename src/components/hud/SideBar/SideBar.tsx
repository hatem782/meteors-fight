import { getUpgradeCard } from '../../../config/upgrades';
import { useGame } from '../../../game/GameContext';
import { useGameStore } from '../../../state/gameStore';
import './SideBar.css';

/** Top-right: settings button, tracking-mode chip, icons of owned upgrades. */
export function SideBar() {
  const game = useGame();
  const tracking = useGameStore(s => s.hud.tracking);
  const perks = useGameStore(s => s.hud.perks);

  return (
    <div className="side-bar hud-layer">
      <button className="side-bar__gear panel" title="Settings" onClick={() => game.setSettingsOpen(true)}>⚙</button>
      <span className={`side-bar__chip panel ${tracking.lowTexture ? 'side-bar__chip--warn' : ''}`}>
        TRACK: {tracking.mode.toUpperCase()}
        {tracking.mode === 'vision' && (tracking.lowTexture ? ' ○ low texture' : ' ●')}
      </span>
      <div className="side-bar__perks">
        {perks.map(p => (
          <span key={p.id} className="panel" title={getUpgradeCard(p.id).name}>
            {getUpgradeCard(p.id).icon}{p.level > 1 ? ` ${p.level}` : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
