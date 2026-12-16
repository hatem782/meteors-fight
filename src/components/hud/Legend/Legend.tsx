import { useGameStore } from '../../../state/gameStore';
import './Legend.css';

/** Under the radar: how many meteors of each colour are out there, and the nearest threat. */
export function Legend() {
  const rows = useGameStore(s => s.hud.legend);
  const nearest = useGameStore(s => s.hud.nearest);

  return (
    <div className="legend panel">
      {rows.map(row => (
        <div key={row.tier}>
          <i className="legend__swatch" style={{ background: row.swatch }} />
          {row.name} {row.tier}HP ×{row.count}
        </div>
      ))}
      {nearest ? (
        <div className={`legend__nearest ${nearest.danger ? 'legend__nearest--danger' : ''}`}>
          NEAREST {nearest.name} {nearest.distance.toFixed(0)}m · {nearest.eta.toFixed(1)}s
        </div>
      ) : (
        <div className="legend__clear">Sky clear</div>
      )}
    </div>
  );
}
