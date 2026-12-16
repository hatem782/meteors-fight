import { useGameStore } from '../../../state/gameStore';
import './Banner.css';

/** Big centred announcement ("WAVE 3", "WAVE CLEAR"...). `key` restarts the CSS animation. */
export function Banner() {
  const banner = useGameStore(s => s.banner);
  if (!banner) return null;
  return (
    <div key={banner.id} className="banner hud-layer">
      <h2>{banner.title}</h2>
      {banner.subtitle && <p>{banner.subtitle}</p>}
    </div>
  );
}
