import { createContext, useContext } from 'react';
import type { Game } from './Game';

export const GameContext = createContext<Game | null>(null);

/** The running Game instance (provided by <GameViewport>). Use it to call actions. */
export function useGame(): Game {
  const game = useContext(GameContext);
  if (!game) throw new Error('useGame() must be used inside <GameViewport>');
  return game;
}
