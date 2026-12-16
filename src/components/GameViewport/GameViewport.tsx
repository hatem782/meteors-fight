import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Game } from '../../game/Game';
import { GameContext } from '../../game/GameContext';
import { TouchLayer } from '../TouchLayer/TouchLayer';
import './GameViewport.css';

/**
 * Creates the Game on mount and provides it to every child via context.
 * Renders the layers the engine draws into: camera video, 3D canvas, HUD canvas.
 */
export function GameViewport({ children }: { children: ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);

  useEffect(() => {
    const instance = new Game({ video: videoRef.current!, glCanvas: glRef.current!, hudCanvas: hudRef.current! });
    setGame(instance);
    if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = instance;
    return () => instance.dispose();
  }, []);

  return (
    <>
      <video ref={videoRef} className="viewport__video" playsInline muted autoPlay />
      <canvas ref={glRef} className="viewport__layer viewport__gl" />
      <canvas ref={hudRef} className="viewport__layer viewport__hud" />
      {game && (
        <GameContext.Provider value={game}>
          <TouchLayer />
          {children}
        </GameContext.Provider>
      )}
    </>
  );
}
