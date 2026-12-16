import { useRef, type PointerEvent } from 'react';
import { useGame } from '../../game/GameContext';
import './TouchLayer.css';

/**
 * Invisible full-screen layer under the HUD buttons.
 * Tap/hold on the LEFT half fires the left cannon, RIGHT half fires the right cannon.
 * In touch tracking mode, dragging also looks around.
 */
export function TouchLayer() {
  const game = useGame();
  const lastPos = useRef(new Map<number, { x: number; y: number }>());

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    game.sfx.unlock();
    game.triggers.press(e.clientX < window.innerWidth / 2 ? 0 : 1, e.pointerId);
    lastPos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const last = lastPos.current.get(e.pointerId);
    if (!last) return;
    game.dragLook(e.clientX - last.x, e.clientY - last.y);
    last.x = e.clientX;
    last.y = e.clientY;
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    game.triggers.release(e.pointerId);
    lastPos.current.delete(e.pointerId);
  };

  return (
    <div
      className="touch-layer"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    />
  );
}
