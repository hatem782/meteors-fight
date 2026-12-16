import { useEffect, useRef } from 'react';
import { useGame } from '../../../game/GameContext';
import { RADAR_SIZE } from '../../../game/hud/RadarRenderer';
import { Legend } from '../Legend/Legend';
import './Radar.css';

/**
 * The radar canvas is drawn every frame by the engine (game/hud/RadarRenderer).
 * This component only owns the element and hands it to the game.
 */
export function Radar() {
  const game = useGame();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    game.attachRadar(canvasRef.current);
    return () => game.attachRadar(null);
  }, [game]);

  return (
    <div className="radar hud-layer">
      <canvas ref={canvasRef} className="radar__canvas" style={{ width: RADAR_SIZE, height: RADAR_SIZE }} />
      <Legend />
    </div>
  );
}
