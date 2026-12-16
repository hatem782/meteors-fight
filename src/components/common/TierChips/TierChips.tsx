import { MAX_TIER, TIERS, swatchColor } from '../../../config/meteors';
import './TierChips.css';

/** "WHITE 1 · YELLOW 2 · … · BLACK 9": colour = hits needed. */
export function TierChips() {
  return (
    <div className="tier-chips">
      {TIERS.map(t => (
        <span
          key={t.level}
          className={`tier-chips__chip ${t.level === MAX_TIER ? 'tier-chips__chip--dark' : ''}`}
          style={{ background: swatchColor(t) }}
        >
          {t.name} {t.level}
        </span>
      ))}
    </div>
  );
}
