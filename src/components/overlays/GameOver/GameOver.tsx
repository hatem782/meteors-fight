import { useGame } from '../../../game/GameContext';
import { useGameStore } from '../../../state/gameStore';
import { Overlay } from '../Overlay';
import './GameOver.css';

export function GameOver() {
  const game = useGame();
  const result = useGameStore(s => s.result);
  if (!result) return null;

  return (
    <Overlay className="game-over">
      <h1 className="game-over__title">SHIELDS DOWN</h1>
      <p>Score <b className="game-over__score">{result.score}</b></p>
      <p>Reached wave <b>{result.wave}</b> · Destroyed <b>{result.kills}</b> · Upgrades <b>{result.upgrades}</b></p>
      <p>Best <b>{result.best}</b></p>
      <button className="btn-big" onClick={() => game.restart()}>PLAY AGAIN</button>
    </Overlay>
  );
}
