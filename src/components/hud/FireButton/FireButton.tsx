import { useState, type PointerEvent } from 'react';
import { useGame } from '../../../game/GameContext';
import type { GunSide } from '../../../game/input/GunTriggers';
import './FireButton.css';

/** One FIRE button per cannon (left thumb / right thumb). Hold for continuous fire. */
export function FireButton({ gun }: { gun: GunSide }) {
  const game = useGame();
  const [pressed, setPressed] = useState(false);

  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    game.sfx.unlock();
    game.triggers.press(gun, e.pointerId);
    setPressed(true);
  };
  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    game.triggers.release(e.pointerId);
    setPressed(game.triggers.isHeld(gun));
  };

  return (
    <button
      className={`fire-button fire-button--${gun === 0 ? 'left' : 'right'} hud-layer ${pressed ? 'is-pressed' : ''}`}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onContextMenu={e => e.preventDefault()}
    >
      FIRE
      <small>{gun === 0 ? 'LEFT GUN' : 'RIGHT GUN'}</small>
    </button>
  );
}
