# Meteor Storm AR

A web AR shooter. Your phone's camera shows your room, meteors fly in from around you, and your phone holds two ship cannons. It runs in the browser. You don't need an app, ARCore or WebXR, so it also works on phones without AR support or a gyroscope (e.g. Redmi 10C).

Built with **Vite + React + TypeScript + three.js + Zustand**.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173 (desktop: drag / arrow keys to look, Space to fire, N = nova)
npm run dev:https    # HTTPS on your LAN, so a phone can open it (accept the self-signed certificate)
npm run build        # type-check + production build in dist/
npm run preview      # serve the production build
```

Phones only allow the camera and motion sensors on **HTTPS** (or `localhost`). To play on a phone:

- **Same Wi-Fi:** `npm run dev:https`, then open the `https://192.168.x.x:5173` address it prints and accept the certificate warning.
- **Hosting:** `npm run build` and deploy the `dist/` folder to any static HTTPS host (Netlify Drop, GitHub Pages, Vercel...). `base: './'` makes it work from a sub-folder too.

## How to play

- Rotate the phone to aim. The **left FIRE button**, or tapping the left half of the screen, fires the left cannon. The right side fires the right cannon.
- **Colour = hits left.** WHITE 1 · YELLOW 2 · GREEN 3 · ORANGE 4 · RED 5 · VIOLET 6 · BLUE 7 · INDIGO 8 · BLACK 9. A damaged meteor changes to the lighter colour that matches its remaining hits.
- **Shapes:** pebble (fast), rock, comet (weaves), boulder (splits into 3), and from wave 3, swarms.
- **Radar:** the top is where you face. ▲/▼ means the meteor is above or below you. Blinking red means impact in under 5 s. The amber arc is the spawn area, and green squares are your wingmen.
- **Upgrade cards** at score milestones: damage, fire rate, multishot, bolt speed, piercing, homing missiles, wingman ships, shield, nova charges, slower meteors.
- **Settings (⚙):** spawn area (default 90° wide, 60° at eye level), FOV, tracking mode, aim assist, labels, sound.

## Architecture

The key rule: **the game runs outside React.** React renders the UI. The engine renders the 3D scene and canvases at 60 fps. They meet in two small stores.

```
                 ┌────────────── calls methods ──────────────┐
                 │  game.start(), pickUpgrade(), fireNova()   │
   React UI ─────┘                                            ▼
 (components/)  ◄── reads ── useGameStore (HUD snapshot) ◄── Game (game/Game.ts)
                ◄── reads/writes ── useSettings ── read ──►   │ owns every subsystem,
                                                              │ runs requestAnimationFrame
                                                              ▼
                     tracking · meteors · weapons · player · hud · audio · engine
```

- `Game` writes a **HUD snapshot** to `useGameStore` about 8× per second (`publishHud`). It never writes per frame, so React re-renders stay cheap.
- Components get the `Game` instance with `useGame()` and call its public methods. They never touch three.js.
- Game code reads settings with `getSettings()`. Components use the `useSettings()` hook. Both read the same persisted store.

### Folder map

```
src/
├── main.tsx, App.tsx          entry + which overlay is shown for each phase
├── config/                    ★ PURE DATA: start here to tweak the game
│   ├── constants.ts           tuning numbers (speeds, distances, timers, scoring)
│   ├── meteors.ts             colour tiers (colour = hits) + meteor shapes
│   └── upgrades.ts            upgrade cards + the stats they modify
├── state/
│   ├── gameStore.ts           phase, HUD snapshot, banner, card choices, result
│   └── settingsStore.ts       persisted user settings
├── game/                      ENGINE (plain TypeScript, no React)
│   ├── Game.ts                orchestrator: wiring, frame loop, public API
│   ├── GameContext.ts         React context + useGame()
│   ├── engine/                Stage (renderer/scene/camera), Particles, assets, cameraFeed
│   ├── tracking/              MotionSensors, VisionTracker, OrientationController
│   ├── meteors/               Meteor, MeteorField (owns meteors), WaveDirector (what/where/when)
│   ├── weapons/               Cannons, BoltPool, MissileLauncher, WingmanSquadron, Nova, targeting
│   ├── player/                PlayerShip (shield, novas), Progression (score, combo, card milestones)
│   ├── hud/                   HudOverlay (brackets/arrows/crosshair canvas), RadarRenderer
│   ├── input/                 GunTriggers (two independent triggers)
│   ├── effects/               explosions
│   └── audio/                 Sfx (synthesised Web Audio, no files)
├── components/                UI (one folder per component, each with its own .css)
│   ├── GameViewport/          creates the Game, renders video + canvases, provides context
│   ├── TouchLayer/            screen taps → left/right cannon, drag-to-look
│   ├── hud/                   TopBar, Radar, Legend, TargetPanel, SideBar, FireButton, NovaButton, Banner, DamageFlash
│   ├── overlays/              StartScreen, SettingsPanel, UpgradeCards, GameOver (+ shared Overlay)
│   └── common/                ProgressBar, SpawnAreaFields, TierChips
├── styles/global.css          design tokens (colours) + shared classes (.panel, .btn-big, .form-row)
└── utils/math.ts              clamp, damp, headingOf, segmentHitsSphere...
legacy/                        the original single-file version, kept for reference
```

### Frame loop (`Game.frame`)

1. `OrientationController.update`: where the camera points
2. While playing: `WaveDirector` spawns → `MeteorField` moves meteors and resolves impacts → `Progression` / `PlayerShip` → `Nova` → warning beeps
3. `findAimTarget`: the meteor under the crosshair
4. Weapons: `Cannons`, `MissileLauncher`, `WingmanSquadron`, `BoltPool` (moves bolts + collisions)
5. `Particles` → `Stage.render()` → `HudOverlay.draw` → `RadarRenderer.draw`
6. Every 0.12 s: `publishHud()` → React

### Game phases

`menu → starting → playing ⇄ cards → over → (PLAY AGAIN) playing`. The game is paused while choosing a card or while settings are open.

### Tracking (`game/tracking/`)

The player stands at the origin and only **rotates** (3-DoF). The camera video is the background, and the transparent 3D canvas sits on top. `Stage.resize` matches the virtual camera's focal length to the video, which is drawn with `object-fit: cover`.

| mode | used when | how |
|---|---|---|
| `gyro` | the phone has a gyroscope | `deviceorientation` → quaternion |
| `vision` | no gyroscope, but there's a camera + accelerometer | `VisionTracker` matches each camera frame against the previous one to measure turning. The accelerometer corrects up/down drift. |
| `touch` | desktop / no sensors | drag, arrow keys |

"Auto" chooses the best available mode and upgrades it if sensors report late.

## Common changes

| I want to... | Edit |
|---|---|
| Rebalance speeds, spawn distance, fire rate, scoring | `config/constants.ts` |
| Change meteor colours/HP or add a meteor shape | `config/meteors.ts` (shapes are picked by `weight` + `firstWave`) |
| Add an upgrade card | `config/upgrades.ts`: add an id, a stat, and an entry with `describe` + `apply`. If it needs the world (spawn something...), add a method to `UpgradeEffects` and implement it in `Game.upgradeEffects`. The card UI picks it up automatically. |
| Add a new weapon | a class in `game/weapons/` with `update(dt, ctx)`. Create it in the `Game` constructor and call it in `Game.frame`. Damage meteors via `field.damage(meteor, amount, point)`. |
| Show something new in the HUD | add a field to `HudSnapshot` (`state/gameStore.ts`), fill it in `Game.publishHud`, and read it in a component with `useGameStore(s => s.hud.myField)` |
| Change the look of a widget | that component's `.css`. Shared colours are in `styles/global.css` (`--accent`, `--gold`...) |

### Debugging

In dev builds the game is exposed as `window.__game`. For example, `__game.debug.waves.startWave(8)` jumps to wave 8, and `__game.debug.upgrades.extraBolts = 3` gives multishot. See `Game.debug` for the full list.
