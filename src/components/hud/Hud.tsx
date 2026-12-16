import { Banner } from './Banner/Banner';
import { DamageFlash } from './DamageFlash/DamageFlash';
import { FireButton } from './FireButton/FireButton';
import { NovaButton } from './NovaButton/NovaButton';
import { Radar } from './Radar/Radar';
import { SideBar } from './SideBar/SideBar';
import { TargetPanel } from './TargetPanel/TargetPanel';
import { TopBar } from './TopBar/TopBar';

/** Everything drawn over the game while a run is active. Each widget positions itself. */
export function Hud() {
  return (
    <>
      <DamageFlash />
      <TopBar />
      <Radar />
      <SideBar />
      <TargetPanel />
      <FireButton gun={0} />
      <NovaButton />
      <FireButton gun={1} />
      <Banner />
    </>
  );
}
