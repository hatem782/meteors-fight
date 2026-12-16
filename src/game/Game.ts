import type { Target } from './combat/Target';
import { BOSSES } from '../config/bosses';
import { DEG, GAME } from '../config/constants';
import { ENDLESS_BOSSES, ENDLESS_BOSS_EVERY } from '../config/levels';
import { MAX_TIER, TIERS, swatchColor } from '../config/meteors';
import { createRunStats as createUpgradeStats, drawUpgradeCards, getUpgradeCard, type RunStats as UpgradeStats, type UpgradeEffects, type UpgradeId } from '../config/upgrades';
import { useProfile } from '../state/profileStore';
import { INITIAL_HUD, useGameStore, type HudSnapshot, type LegendRow, type Phase } from '../state/gameStore';
import { getSettings, useSettings } from '../state/settingsStore';
import { directionFrom, headingOf } from '../utils/math';
import { Sfx } from './audio/Sfx';
import { Battlefield } from './combat/Battlefield';
import { requestMotionPermission, startCameraFeed, stopCameraFeed } from './engine/cameraFeed';
import { models } from './engine/ModelLibrary';
import { Particles } from './engine/Particles';
import { Stage } from './engine/Stage';
import { HudOverlay } from './hud/HudOverlay';
import { RadarRenderer } from './hud/RadarRenderer';
import { GunTriggers } from './input/GunTriggers';
import type { Meteor } from './meteors/Meteor';
import { MeteorField } from './meteors/MeteorField';
import { WaveDirector } from './meteors/WaveDirector';
import { PlayerShip } from './player/PlayerShip';
import { Progression } from './player/Progression';
import { OrientationController } from './tracking/OrientationController';
import { BoltPool } from './weapons/BoltPool';
import { Cannons } from './weapons/Cannons';
import { MissileLauncher } from './weapons/MissileLauncher';
import { Nova } from './weapons/Nova';
import { findAimTarget } from './weapons/targeting';
import { WingmanSquadron } from './weapons/WingmanSquadron';

export interface GameElements {
  video: HTMLVideoElement;
  glCanvas: HTMLCanvasElement;
  hudCanvas: HTMLCanvasElement;
}

const BEST_SCORE_KEY = 'meteors-fight-best';
/** how often the React HUD snapshot is refreshed (seconds) */
const HUD_PUBLISH_INTERVAL = 0.12;
/** longest frame step we simulate (avoids huge jumps after the tab was hidden) */
const MAX_FRAME_DT = 0.05;

/**
 * The game. Owns every subsystem and runs the frame loop.
 *
 * React talks to it ONLY through the public methods below (start, pickUpgrade, fireNova, ...)
 * and reads its state from `useGameStore`, which this class updates.
 *
 * Frame order: tracking → waves/meteors → weapons → effects → render → HUD.
 */
export class Game {
  // ---- subsystems (public ones are used by React components) ----
  readonly triggers = new GunTriggers();
  readonly sfx = new Sfx(() => getSettings().sound);
  private readonly stage: Stage;
  private readonly particles: Particles;
  private readonly orientation: OrientationController;
  private readonly field: MeteorField;
  private readonly battlefield: Battlefield;
  private readonly waves: WaveDirector;
  private readonly progression = new Progression();
  private readonly ship = new PlayerShip();
  private readonly cannons: Cannons;
  private readonly bolts: BoltPool;
  private readonly missiles: MissileLauncher;
  private readonly wingmen: WingmanSquadron;
  private readonly nova: Nova;
  private readonly hud: HudOverlay;
  private readonly radar = new RadarRenderer();

  // ---- runtime state ----
  private upgrades: UpgradeStats = createUpgradeStats();
  private aimTarget: Target | null = null;
  private cameraActive = false;
  private time = 0;
  private warningCooldown = 0;
  private pendingBossTimer = 0;
  private publishTimer = 0;
  private bannerSeq = 0;
  private rafId = 0;
  private lastFrameAt = performance.now();
  private readonly keys = new Set<string>();
  private readonly unsubscribers: (() => void)[] = [];

  constructor(private readonly els: GameElements) {
    this.stage = new Stage(els.glCanvas);
    this.particles = new Particles(this.stage.scene);
    this.orientation = new OrientationController(els.video);
    this.sfx.setListener(this.stage.camera);

    this.field = new MeteorField(this.stage.scene, this.particles, this.sfx, {
      onDestroyed: (m, byPlayer) => this.onMeteorDestroyed(m, byPlayer),
      onImpact: m => this.onMeteorImpact(m),
      onSplit: m => this.waves.spawnSplitChildren(m),
    }, () => this.upgrades);
    this.battlefield = new Battlefield(this.field, this.stage.scene, this.particles, this.sfx, () => this.upgrades, {
      onBossSpawned: boss => {
        this.showBanner(boss.def.name, boss.def.subtitle, 'danger');
        this.sfx.warning(true);
        navigator.vibrate?.([100, 60, 100, 60, 160]);
      },
      onBossDefeated: boss => {
        this.progression.score += boss.def.reward;
        this.hud.addPopup(boss.position, `+${boss.def.reward}`, '#ffd86a');
        this.showBanner('BOSS DESTROYED', boss.def.name, 'success');
        this.sfx.fanfare();
        this.waves.setPaused(false);
        this.waves.startWave(this.waves.wave + 1);
      },
      onBossPhase: phase => this.showBanner(`BOSS ${phase.toUpperCase()}`, 'New boss phase', 'danger'),
      onProjectileImpact: orb => this.takeHit(orb.damage),
      onRam: damage => {
        this.takeHit(damage);
        this.orientation.addShake(1);
      },
      onMinions: count => {
        const boss = this.battlefield.boss;
        if (boss) this.waves.spawnMinions(count, boss.position);
      },
    });
    this.waves = new WaveDirector(
      this.field,
      () => headingOf(this.stage.camera.quaternion),
      getSettings,
      () => this.upgrades.meteorSpeedMul,
      {
        onWaveStart: (wave, subtitle) => { this.showBanner(`WAVE ${wave}`, subtitle); this.sfx.fanfare(); },
        onWaveCleared: wave => {
          this.ship.novas++;
          this.ship.heal(30, this.upgrades);
          this.showBanner('WAVE CLEAR', '+1 NOVA · shields +30');
          this.sfx.fanfare();
          // endless mode: a boss after every 5th wave
          if (wave > 0 && wave % ENDLESS_BOSS_EVERY === 0) {
            this.waves.setPaused(true);
            this.pendingBossTimer = GAME.bossWarning;
            this.showBanner('BOSS INCOMING', 'Brace for impact', 'danger');
            this.sfx.warning(true);
          }
        },
      },
    );

    this.cannons = new Cannons(this.stage.camera);
    this.bolts = new BoltPool(this.stage.scene);
    this.missiles = new MissileLauncher(this.stage.scene, this.particles, this.sfx);
    this.wingmen = new WingmanSquadron(this.stage.scene, this.sfx);
    this.nova = new Nova(this.stage.scene);
    this.hud = new HudOverlay(els.hudCanvas, this.stage);

    // Unity models load in the background; meteors fall back to procedural rocks until then
    void models.load().then(() => useGameStore.setState({ loadingModels: false }));
    this.attachListeners();
    this.resize();
    this.rafId = requestAnimationFrame(this.frame);
  }

  // =========================================================================
  // Public API (called from React)
  // =========================================================================

  /** START button: permissions, camera, tracking, then a new run. Must be called from a tap. */
  async start() {
    if (this.phase !== 'menu') return;
    this.setPhase('starting');
    this.sfx.unlock();
    await requestMotionPermission();
    this.cameraActive = await startCameraFeed(this.els.video);
    this.els.video.classList.toggle('is-live', this.cameraActive);
    this.stage.setStarsVisible(!this.cameraActive);
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
    this.resize();
    // give the sensors a moment to report before choosing the tracking mode
    await new Promise(r => setTimeout(r, 700));
    this.orientation.selectMode(getSettings().tracking, this.cameraActive);
    this.newRun();
  }

  restart() {
    this.newRun();
  }

  pickUpgrade(id: UpgradeId) {
    if (this.phase !== 'cards') return;
    const card = getUpgradeCard(id);
    this.upgrades.levels[id] = (this.upgrades.levels[id] ?? 0) + 1;
    card.apply(this.upgrades, this.upgradeEffects);
    this.progression.takeCard();
    this.sfx.chime();
    if (this.progression.cardsPending > 0) {
      this.offerCards();
    } else {
      this.setPhase('playing');
      if (id !== 'fighter') this.showBanner(`${card.icon} ${card.name.toUpperCase()}`, 'Upgrade installed');
    }
    this.publishHud();
  }

  fireNova() {
    if (this.phase !== 'playing' || this.isPaused || this.ship.novas <= 0 || this.nova.isActive) return;
    this.ship.novas--;
    this.nova.trigger();
    this.sfx.nova();
    this.orientation.addShake(0.5);
  }

  setFrontHere() {
    this.waves.setFrontHere();
  }

  resetTracking() {
    this.orientation.reset();
    this.waves.frontHeading = null;
  }

  setSettingsOpen(open: boolean) {
    if (open) this.triggers.releaseAll();
    useGameStore.setState({ settingsOpen: open });
  }

  /** Current upgrade numbers (read-only), e.g. so a card can describe "current → next". */
  get upgradeStats(): Readonly<UpgradeStats> {
    return this.upgrades;
  }

  /** The Radar component hands its <canvas> over here. */
  attachRadar(canvas: HTMLCanvasElement | null) {
    this.radar.attach(canvas);
  }

  /** Touch/mouse look (only has an effect in touch tracking mode). */
  dragLook(dxPx: number, dyPx: number) {
    this.orientation.drag(dxPx, dyPx, this.stage.focalPx);
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    this.unsubscribers.forEach(u => u());
    this.orientation.detach();
    stopCameraFeed(this.els.video);
    this.stage.dispose();
  }

  // =========================================================================
  // Run lifecycle
  // =========================================================================

  private get phase(): Phase {
    return useGameStore.getState().phase;
  }

  private setPhase(phase: Phase) {
    useGameStore.setState({ phase });
  }

  /** Paused while choosing a card or while the settings panel is open. */
  private get isPaused() {
    return this.phase === 'cards' || useGameStore.getState().settingsOpen;
  }

  private newRun() {
    this.battlefield.clear();
    this.wingmen.clear();
    this.missiles.reset();
    this.hud.clearPopups();
    this.upgrades = createUpgradeStats();
    this.progression.reset();
    this.ship.reset();
    this.waves.reset();
    this.pendingBossTimer = 0;
    this.time = 0;
    useGameStore.setState({ phase: 'playing', result: null, cardChoices: [], hud: INITIAL_HUD });
    this.waves.startWave(1);
    this.publishHud();
  }

  private gameOver() {
    this.triggers.releaseAll();
    this.battlefield.clear();
    const best = Math.max(this.progression.score, Number(localStorage.getItem(BEST_SCORE_KEY) ?? 0));
    localStorage.setItem(BEST_SCORE_KEY, String(best));
    const credits = Math.floor(this.progression.score * GAME.creditsPerPoint * this.upgrades.creditMul);
    useProfile.getState().recordRun({ mode: 'endless', levelId: 0, victory: false, score: this.progression.score, stars: 0, credits, kills: this.progression.kills, bosses: 0 });
    useGameStore.setState({
      phase: 'over',
      result: {
        request: { mode: 'endless' }, victory: false, score: this.progression.score, wave: this.waves.wave,
        kills: this.progression.kills, upgrades: this.progression.cardsTaken, credits, stars: 0, best, unlocked: null,
      },
    });
  }

  private offerCards() {
    this.triggers.releaseAll();
    this.sfx.chime();
    useGameStore.setState({ phase: 'cards', cardChoices: drawUpgradeCards(this.upgrades) });
  }

  /** Side-effects of upgrade cards (see config/upgrades.ts). */
  private readonly upgradeEffects: UpgradeEffects = {
    addEscort: role => {
      if (role !== 'fighter') return; // other escort roles: see docs/PROGRESS.md
      this.wingmen.add();
      this.showBanner('WINGMAN JOINED', 'A fighter ship is flying with you');
    },
    repairShield: amount => this.ship.heal(amount, this.upgrades),
    refillRockets: () => {},
    addNovas: count => { this.ship.novas += count; },
    slowExistingMeteors: factor => this.battlefield.scaleAllSpeeds(factor),
  };

  // =========================================================================
  // Events from subsystems
  // =========================================================================

  private onMeteorDestroyed(meteor: Meteor, byPlayer: boolean) {
    if (meteor === this.aimTarget) this.aimTarget = null;
    if (!byPlayer || this.phase === 'over') return;
    const points = this.progression.registerKill(meteor, this.time);
    const combo = this.progression.combo;
    this.hud.addPopup(meteor.position, `+${points}${combo > 1 ? ' x' + combo : ''}`, TIERS[meteor.maxHp - 1].css);
  }

  private onMeteorImpact(meteor: Meteor) {
    if (meteor === this.aimTarget) this.aimTarget = null;
    this.takeHit(meteor.type.impactDamage + meteor.tier.level * 2);
  }

  /** Shared hit handling for meteors, boss orbs and boss rams. */
  private takeHit(damage: number) {
    const destroyed = this.ship.takeHit(damage, this.time);
    this.orientation.addShake(1);
    this.sfx.shieldHit();
    navigator.vibrate?.([70, 40, 70]);
    useGameStore.setState(s => ({ damageFlashId: s.damageFlashId + 1 }));
    if (destroyed) this.gameOver();
  }

  private showBanner(title: string, subtitle = '', tone: 'info' | 'danger' | 'success' = 'info') {
    useGameStore.setState({ banner: { id: ++this.bannerSeq, title, subtitle, tone } });
  }

  /** Spawns the next endless boss in front of the player. */
  private spawnBoss() {
    const wave = this.waves.wave;
    const index = Math.max(0, Math.floor(wave / ENDLESS_BOSS_EVERY) - 1);
    const id = ENDLESS_BOSSES[index % ENDLESS_BOSSES.length];
    const heading = this.waves.frontHeading ?? headingOf(this.stage.camera.quaternion);
    const position = directionFrom(heading, 0).multiplyScalar(BOSSES[id].distance);
    this.battlefield.spawnBoss(id, 1 + Math.max(0, index) * 0.25, position);
  }

  // =========================================================================
  // Frame loop
  // =========================================================================

  private frame = (now: number) => {
    this.rafId = requestAnimationFrame(this.frame);
    const dt = Math.min((now - this.lastFrameAt) / 1000, MAX_FRAME_DT);
    this.lastFrameAt = now;
    const settings = getSettings();
    const playing = this.phase === 'playing' && !this.isPaused;
    const simDt = this.isPaused ? 0 : dt;

    this.applyKeyboardLook(dt);
    this.orientation.update(dt, this.stage.camera, settings.fov);

    if (playing) {
      this.time += dt;
      this.waves.update(dt);
      if (this.pendingBossTimer > 0) {
        this.pendingBossTimer -= dt;
        if (this.pendingBossTimer <= 0) this.spawnBoss();
      }
      this.battlefield.update(dt, this.time);
      this.progression.update(this.time);
      this.ship.update(dt, this.time, this.upgrades);
      this.nova.update(dt, this.field);
      this.playWarnings(dt);
      if (this.progression.cardsPending > 0 && this.phase === 'playing') this.offerCards();
    }
    this.aimTarget = this.phase === 'playing' ? findAimTarget(this.stage.camera, this.battlefield.targets, settings.aimAssist) : null;

    this.cannons.update(dt, {
      triggers: this.triggers, canFire: playing, stats: this.upgrades,
      target: this.aimTarget, aimAssist: settings.aimAssist, bolts: this.bolts, sfx: this.sfx,
    });
    this.missiles.update(simDt, { active: playing, stats: this.upgrades, field: this.field, camera: this.stage.camera });
    this.wingmen.update(simDt, now / 1000, {
      active: playing, field: this.field, bolts: this.bolts, stats: this.upgrades,
      frontHeading: this.waves.frontHeading ?? headingOf(this.stage.camera.quaternion), spawnArcH: settings.spawnArcH,
    });
    this.bolts.update(simDt, this.battlefield, this.phase === 'playing');
    this.particles.update(simDt);

    this.stage.render();
    const lockedMeteor = this.aimTarget?.kind === 'meteor' ? this.aimTarget : null;
    this.hud.draw(dt, this.field.alive, lockedMeteor, settings.showLabels);
    this.radar.draw(dt, {
      heading: headingOf(this.stage.camera.quaternion),
      horizontalFov: 2 * Math.atan(Math.tan((this.stage.camera.fov * DEG) / 2) * this.stage.camera.aspect),
      meteors: this.field.alive,
      locked: lockedMeteor,
      wingmen: this.wingmen.positions,
      spawnArc: settings.spawnArcH < 360 && this.waves.frontHeading != null
        ? { center: this.waves.frontHeading, width: settings.spawnArcH } : null,
    });

    this.publishTimer -= dt;
    if (this.publishTimer <= 0) {
      this.publishTimer = HUD_PUBLISH_INTERVAL;
      this.maybeSwitchTrackingMode();
      this.publishHud();
    }
  };

  /** Beeps faster as the nearest meteor gets closer. */
  private playWarnings(dt: number) {
    this.warningCooldown -= dt;
    const eta = this.battlefield.soonestImpact();
    if (eta < GAME.dangerEta && this.warningCooldown <= 0) {
      const urgent = eta < 2;
      this.sfx.warning(urgent);
      this.warningCooldown = urgent ? 0.25 : 0.6;
    }
  }

  /** In "auto" tracking, sensors can report late: upgrade the mode once they do. */
  private maybeSwitchTrackingMode() {
    const pref = getSettings().tracking;
    if (pref !== 'auto' || this.phase === 'menu' || this.phase === 'starting') return;
    if (this.orientation.bestAvailableMode(this.cameraActive) !== this.orientation.mode) this.orientation.selectMode(pref, this.cameraActive);
  }

  /** Pushes a snapshot of everything the React HUD shows. */
  private publishHud() {
    const counts = new Array<number>(MAX_TIER + 1).fill(0);
    for (const m of this.field.alive) counts[m.tier.level]++;
    const legend: LegendRow[] = [];
    for (let level = MAX_TIER; level >= 1; level--) {
      if (!counts[level]) continue;
      const tier = TIERS[level - 1];
      legend.push({ tier: level, name: tier.name, swatch: swatchColor(tier), count: counts[level] });
    }
    const nearest = this.field.mostUrgent();
    const target = this.aimTarget;
    const boss = this.battlefield.boss && !this.battlefield.boss.dead ? this.battlefield.boss : null;

    const hud: HudSnapshot = {
      score: this.progression.score,
      combo: this.progression.combo,
      stageLabel: `WAVE ${this.waves.wave}`,
      rockets: { ammo: 0, max: 0, reload: 0 },
      credits: Math.floor(this.progression.score * GAME.creditsPerPoint * this.upgrades.creditMul),
      boss: boss && {
        name: boss.def.name,
        phase: boss.phaseLabel,
        hp: Math.max(0, Math.ceil(boss.hp)),
        maxHp: boss.maxHp,
        color: boss.core.hudColor,
      },
      fps: 0,
      shield: this.ship.shield,
      maxShield: this.upgrades.maxShield,
      novas: this.ship.novas,
      novaReady: this.ship.novas > 0 && !this.nova.isActive,
      upgradeProgress: this.progression.upgradeProgress,
      legend,
      nearest: nearest && {
        name: nearest.tier.name, distance: nearest.position.length(), eta: nearest.eta, danger: nearest.eta < GAME.dangerEta,
      },
      target: target && {
        title: target.kind === 'meteor' ? `${target.tier.name} ${target.type.name}` : target.kind === 'boss' ? 'BOSS PART' : 'ENERGY ORB',
        description: target.kind === 'meteor' ? target.type.description : target.kind === 'boss' ? (target.vulnerable ? 'vulnerable' : 'shielded: destroy the turrets first') : 'shoot it down before it hits you',
        color: target.hudColor,
        hp: Math.max(0, Math.ceil(target.hp)),
        maxHp: target.maxHp,
        distance: target.position.length(),
        eta: target.eta,
        shielded: !target.vulnerable,
      },
      tracking: { mode: this.orientation.mode, lowTexture: this.orientation.mode === 'vision' && this.orientation.vision.quality <= 0.5 },
      perks: (Object.entries(this.upgrades.levels) as [UpgradeId, number][]).map(([id, level]) => ({ id, level })),
    };
    useGameStore.setState({ hud });
  }

  // =========================================================================
  // Window / keyboard
  // =========================================================================

  private resize = () => {
    this.stage.resize(getSettings().fov, this.cameraActive ? this.els.video : null);
    this.particles.setPixelScale(this.stage.renderer.getPixelRatio() * this.stage.focalPx);
    this.cannons.layout();
    this.hud.resize();
  };

  private applyKeyboardLook(dt: number) {
    const s = 1.6 * dt, k = this.keys;
    const yaw = (k.has('ArrowLeft') || k.has('KeyA') ? s : 0) - (k.has('ArrowRight') || k.has('KeyD') ? s : 0);
    const pitch = (k.has('ArrowUp') || k.has('KeyW') ? s : 0) - (k.has('ArrowDown') || k.has('KeyS') ? s : 0);
    if (yaw || pitch) this.orientation.turn(yaw, pitch);
  }

  private attachListeners() {
    const onKeyDown = (e: KeyboardEvent) => {
      this.keys.add(e.code);
      if (e.code === 'Space') { this.triggers.keyboard = true; e.preventDefault(); }
      if (e.code === 'KeyN') this.fireNova();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') this.triggers.keyboard = false;
    };
    const onOrientationChange = () => setTimeout(this.resize, 300);
    const onVisibility = () => { if (!document.hidden && this.cameraActive) this.els.video.play().catch(() => {}); };

    window.addEventListener('resize', this.resize);
    window.addEventListener('orientationchange', onOrientationChange);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibility);
    this.els.video.addEventListener('loadedmetadata', this.resize);
    this.els.video.addEventListener('resize', this.resize);
    this.orientation.attach();

    // the FOV slider changes the projection; the tracking select may force a mode
    let prev = getSettings();
    const unsubscribeSettings = useSettings.subscribe(s => {
      if (s.fov !== prev.fov) this.resize();
      if (s.tracking !== prev.tracking && this.phase !== 'menu') this.orientation.selectMode(s.tracking, this.cameraActive);
      prev = s;
    });

    this.unsubscribers.push(
      () => window.removeEventListener('resize', this.resize),
      () => window.removeEventListener('orientationchange', onOrientationChange),
      () => window.removeEventListener('keydown', onKeyDown),
      () => window.removeEventListener('keyup', onKeyUp),
      () => document.removeEventListener('visibilitychange', onVisibility),
      () => this.els.video.removeEventListener('loadedmetadata', this.resize),
      () => this.els.video.removeEventListener('resize', this.resize),
      unsubscribeSettings,
    );
  }

  /** Dev/test helpers (exposed as window.__game in development builds). */
  get debug() {
    return {
      field: this.field, battlefield: this.battlefield, waves: this.waves, upgrades: this.upgrades,
      progression: this.progression, ship: this.ship, bolts: this.bolts, missiles: this.missiles,
      wingmen: this.wingmen, orientation: this.orientation, spawnBoss: () => this.spawnBoss(),
      addWingman: () => this.upgradeEffects.addEscort('fighter'),
    };
  }
}
