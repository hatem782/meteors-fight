import { useEffect, useState } from 'react';
import { getUpgradeCard } from '../../../config/upgrades';
import { useGame } from '../../../game/GameContext';
import { useGameStore } from '../../../state/gameStore';
import { Overlay } from '../Overlay';
import './UpgradeCards.css';

/** Taps are ignored briefly so a thumb still holding FIRE doesn't pick a card by accident. */
const INPUT_LOCK_MS = 650;

/** Shown at score milestones (the game is paused): pick 1 of 3 upgrades. */
export function UpgradeCards() {
  const game = useGame();
  const choices = useGameStore(s => s.cardChoices);
  const [locked, setLocked] = useState(true);

  useEffect(() => {
    setLocked(true);
    const t = setTimeout(() => setLocked(false), INPUT_LOCK_MS);
    return () => clearTimeout(t);
  }, [choices]);

  const stats = game.upgradeStats;

  return (
    <Overlay translucent card={false}>
      <div className="upgrade-cards">
        <h2 className="upgrade-cards__title">UPGRADE · PICK ONE</h2>
        <div className={`upgrade-cards__row ${locked ? 'is-locked' : ''}`}>
          {choices.map(id => {
            const card = getUpgradeCard(id);
            const level = stats.levels[id] ?? 0;
            return (
              <button key={id} className="upgrade-card" onClick={() => game.pickUpgrade(id)}>
                <div className="upgrade-card__icon">{card.icon}</div>
                <h3>{card.name}</h3>
                <p>{card.describe(stats)}</p>
                <div className="upgrade-card__level">{level ? `level ${level} → ${level + 1}` : 'NEW'}</div>
              </button>
            );
          })}
        </div>
      </div>
    </Overlay>
  );
}
