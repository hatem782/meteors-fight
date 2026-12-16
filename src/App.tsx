import { GameViewport } from './components/GameViewport/GameViewport';
import { Hud } from './components/hud/Hud';
import { GameOver } from './components/overlays/GameOver/GameOver';
import { SettingsPanel } from './components/overlays/SettingsPanel/SettingsPanel';
import { StartScreen } from './components/overlays/StartScreen/StartScreen';
import { UpgradeCards } from './components/overlays/UpgradeCards/UpgradeCards';
import { useGameStore } from './state/gameStore';

/**
 * Layer order (bottom → top):
 *   camera video · 3D canvas · HUD canvas · touch layer  (GameViewport)
 *   HUD widgets (Hud)
 *   full-screen overlays (start, upgrade cards, settings, game over)
 */
export function App() {
  const phase = useGameStore(s => s.phase);
  const settingsOpen = useGameStore(s => s.settingsOpen);

  return (
    <GameViewport>
      {phase !== 'menu' && <Hud />}
      {(phase === 'menu' || phase === 'starting') && <StartScreen />}
      {phase === 'cards' && <UpgradeCards />}
      {phase === 'over' && <GameOver />}
      {settingsOpen && <SettingsPanel />}
    </GameViewport>
  );
}
