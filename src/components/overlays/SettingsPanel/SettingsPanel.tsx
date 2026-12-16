import { useState } from 'react';
import { useGame } from '../../../game/GameContext';
import { useSettings, type TrackingPreference } from '../../../state/settingsStore';
import { SpawnAreaFields } from '../../common/SpawnAreaFields/SpawnAreaFields';
import { Overlay } from '../Overlay';

/** In-game settings. Opening it pauses the game. Every change is saved automatically. */
export function SettingsPanel() {
  const game = useGame();
  const settings = useSettings();
  const [frontSet, setFrontSet] = useState(false);

  const setFront = () => {
    game.setFrontHere();
    setFrontSet(true);
    setTimeout(() => setFrontSet(false), 1200);
  };

  return (
    <Overlay>
      <h1>SETTINGS</h1>

      <SpawnAreaFields />
      <button className="btn-big btn-big--secondary" onClick={setFront}>
        {frontSet ? 'FRONT SET ✓' : 'SET "FRONT" = WHERE I LOOK NOW'}
      </button>

      <label className="form-row">
        Camera FOV
        <input type="range" min={40} max={95} step={1} value={settings.fov} onChange={e => settings.update({ fov: Number(e.target.value) })} />
        <span>{settings.fov}°</span>
      </label>
      <p className="small">
        FOV calibration (mostly for GYRO mode): if meteors slide faster than the room when you turn, raise the FOV.
        If they slide slower, lower it.
      </p>

      <label className="form-row">
        Tracking
        <select value={settings.tracking} onChange={e => settings.update({ tracking: e.target.value as TrackingPreference })}>
          <option value="auto">Auto</option>
          <option value="gyro">Gyroscope</option>
          <option value="vision">Vision (camera)</option>
          <option value="touch">Touch / mouse</option>
        </select>
      </label>
      <label className="form-row">
        Aim assist
        <input type="checkbox" checked={settings.aimAssist} onChange={e => settings.update({ aimAssist: e.target.checked })} />
      </label>
      <label className="form-row">
        Target labels
        <input type="checkbox" checked={settings.showLabels} onChange={e => settings.update({ showLabels: e.target.checked })} />
      </label>
      <label className="form-row">
        Sound
        <input type="checkbox" checked={settings.sound} onChange={e => settings.update({ sound: e.target.checked })} />
      </label>

      <button className="btn-big btn-big--secondary" onClick={() => game.resetTracking()}>RESET TRACKING</button>
      <button className="btn-big" onClick={() => game.setSettingsOpen(false)}>RESUME</button>
    </Overlay>
  );
}
