import { useSettings, type SpawnArcHorizontal, type SpawnArcVertical } from '../../../state/settingsStore';

const HORIZONTAL: [SpawnArcHorizontal, string][] = [
  [360, '360° all around'],
  [180, '180° front half'],
  [120, '120° in front'],
  [90, '90° in front'],
];
const VERTICAL: [SpawnArcVertical, string][] = [
  [180, 'Full (incl. overhead)'],
  [120, '120°'],
  [90, '90°'],
  [60, '60° (eye level)'],
];

/** Where meteors may come from. Used on the start screen and in settings. */
export function SpawnAreaFields() {
  const arcH = useSettings(s => s.spawnArcH);
  const arcV = useSettings(s => s.spawnArcV);
  const update = useSettings(s => s.update);

  return (
    <>
      <label className="form-row">
        Meteors come from (left / right)
        <select value={arcH} onChange={e => update({ spawnArcH: Number(e.target.value) as SpawnArcHorizontal })}>
          {HORIZONTAL.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </label>
      <label className="form-row">
        Meteors come from (up / down)
        <select value={arcV} onChange={e => update({ spawnArcV: Number(e.target.value) as SpawnArcVertical })}>
          {VERTICAL.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </label>
    </>
  );
}
