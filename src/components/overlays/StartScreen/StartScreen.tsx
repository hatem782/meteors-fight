import { useGame } from '../../../game/GameContext';
import { useGameStore } from '../../../state/gameStore';
import { SpawnAreaFields } from '../../common/SpawnAreaFields/SpawnAreaFields';
import { TierChips } from '../../common/TierChips/TierChips';
import { Overlay } from '../Overlay';
import './StartScreen.css';

export function StartScreen() {
  const game = useGame();
  const starting = useGameStore(s => s.phase === 'starting');

  return (
    <Overlay>
      <h1>METEOR STORM <span className="start__ar">AR</span></h1>
      <p>
        Meteors are falling into your room. Your ship's twin cannons are mounted on your phone.
        Find the meteors, use the radar, and blast them before they hit you.
      </p>
      <ul>
        <li>
          Rotate the phone to aim. The left FIRE button, or a tap on the left half of the screen, fires the left gun.
          The right side fires the right gun. Hold to shoot continuously.
        </li>
        <li>A meteor's <b>colour = its hits left</b>. Light colours are weak, dark colours are tough:</li>
      </ul>
      <TierChips />
      <ul>
        <li>Score milestones unlock <b>upgrade cards</b>: multishot, homing missiles, wingman ships and more.</li>
      </ul>

      <SpawnAreaFields />

      {!window.isSecureContext && (
        <p className="warn">⚠ This page is not HTTPS, so the browser will block the camera and motion sensors. See README.</p>
      )}

      <button className="btn-big" disabled={starting} onClick={() => void game.start()}>
        {starting ? 'STARTING…' : 'START'}
      </button>
      <p className="small">
        "In front" = the direction you face when the first meteor appears. Phones without a gyroscope
        (e.g. Redmi 10C) use camera-based <b>VISION</b> tracking: play in a well-lit room with some texture.
      </p>
    </Overlay>
  );
}
