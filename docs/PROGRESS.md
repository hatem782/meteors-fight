# Work in progress: Unity assets, bosses, weapons, levels and shop

Branch: `opencode-rest`. Items 1–3 of the to-do list, the endless boss and the four hit-effect cards are committed here.

**Current state: stable and playable.** It compiles and builds. Meteors use the Unity rock models,
waves follow the new `wavePlan` difficulty curve, and in endless mode a boss appears after every 5th wave.
The current guns, missiles and wingmen read `RunStats` and still shoot meteors only (see item 5);
the boss is built, animated and can damage you, but switching weapons/HUD to `Target` is still to do.
Credits are saved to the profile at game over, but there is no shop UI to spend them yet.
Cards for features not built yet are hidden through `PENDING_CARDS` in `config/upgrades.ts`.
Remove an id from that set once its feature exists. `combat/Target.ts` is now
`Target = Meteor | BossPart | BossProjectile`.

## The request

> Pull the meteors and the boss from my old Unity game and make them 3D models for this project.
> Add more card varieties. Make the game get harder slowly: more meteors and some bosses.
> Add a variety of ships: some that heal, some with a laser beam from the ship to the meteor.
> Add automatic rockets and rockets fired with a button, and make them look like real space rockets, not just fire.
> Add more weapons, different levels, and an out-of-game shop where you upgrade little by little,
> like swarm and idle games. Add settings screens.

## Done

### 1. Unity asset pipeline

- **`scripts/convert-assets.mjs`:** run `node scripts/convert-assets.mjs [path/to/Unity/Assets]`. It defaults to `~/Downloads/Assets`. Steps:
  - Converts the FBX files with FBX2glTF.
  - Bakes node transforms and drops normals: the models are flat-shaded, so three.js renders them with `flatShading`.
  - Writes two files to `public/models/`.
- **`public/models/rocks.glb`** (239 KB): 33 shapes.
  - Shapes: `rock_1..12`, `glowing_rock_1..7`, `scifi_rock_1..4`, `gem_1..3`, `obelisk_1..5`, `ice_rock`, `planet`.
  - Each shape is split into a `body` part (grey vertex shading) and a `glow` part. The glow part is the area that the Unity `Emission.png` lit up, so it can glow in the meteor's tier colour.
  - Sizes are kept in Unity metres. The obelisk is 2.3 × 6.7 m and the planet radius is 18, matching the Unity colliders.
- **`public/models/ships.glb`** (137 KB): the 4 low-poly spaceships.
  - Simplified from 25k–84k triangles each to about 2.6k each.
  - Centred and about 2 units long, with the nose toward −Z and Y up (checked visually).
- **`src/config/bossLayout.ts`:** generated from `Boss/BOSS.prefab` and `center.prefab`.
  - Contents: the planet core, 20 `obelisk_1` shards and 4 `obelisk_5` turrets (scale 2, at ±30 on X and Y), with colours.
  - Converted from Unity's left-handed axes: z is negated, and quaternion x/y are negated.
- **New dev dependencies:** `fbx2gltf`, `@gltf-transform/core`, `@gltf-transform/functions`, `meshoptimizer`, `pngjs`.
- **Not converted:** the weapon OBJs and the sounds. Some sounds are YouTube downloads with unclear licences, so the synthesised sound effects stay.

> **Licence check before pushing:** the rock pack and the ships come from the Asset Store / cgtrader.
> Their licences may not allow redistribution in a public GitHub repo.

### 2. Config (game design data), all new or rewritten

| File | Contents |
|---|---|
| `config/constants.ts` | Trimmed: rocket ammo and reload, credits per point, wave break, boss warning |
| `config/meteors.ts` | Adds the **iron** type (armoured, half damage) and the **crystal** type (shatters into 4 shards). `split` replaces `splits`. Each type lists its Unity `models` |
| `config/weapons.ts` | 5 primary weapons: Blaster (free), Scatter (600), Plasma Mortar (1500, splash), Railgun (2600, hit-scan, pierces), Burn Laser (4000, continuous beam) |
| `config/escorts.ts` | 4 escort ship roles: fighter (bolts), laser (beam ship→target), healer (beams shield back to you), rocket carrier. Each has a ship model and an accent colour |
| `config/bosses.ts` | 4 bosses built from the Unity layout: Crystal Sentinel, Obelisk Warden, Hive Mother (launches meteors), Void Titan. Three phases: turrets → shards → core, and a ram if the boss reaches you |
| `config/levels.ts` | 12 campaign levels; each is a few waves then a boss. Difficulty is one slowly rising `pressure` number, and `wavePlan()` derives count, speed, colours, swarms and types from it. Also endless mode (boss every 5 waves) and star ratings |
| `config/hangar.ts` | 11 permanent upgrades with idle-style growing prices: hull, regen, cannon, cooling, rocket bay, warheads, nova core, salvage, luck, escort bay, **asteroid miner** (idle income for up to 8 h) |
| `config/upgrades.ts` | `RunStats` replaces `UpgradeStats`. **21 cards** with rarity (common, rare, epic), weighted draw, and luck from the hangar. New cards: crit, explosive, cryo, chain lightning, auto rockets, rocket rack, repair, nanobots, overdrive, and one per escort type |

### 3. State

- **`state/settingsStore.ts`:** adds difficulty, tap-to-fire, vibration, quality (low/medium/high), 3D models on/off, FPS counter, volume, and reset. Old saved settings merge in automatically.
- **`state/profileStore.ts`** (new, persisted): stores credits, unlocked level, stars, best scores, hangar levels, owned and equipped weapon, idle miner and lifetime stats. Actions: `buyHangar`, `buyWeapon`, `equipWeapon`, `recordRun`, `collectMiner`, `resetProgress`.
- **`state/gameStore.ts`:**
  - Adds `RunRequest` (level or endless), plus `stageLabel`, `rockets`, `boss`, `credits` and `fps` in the HUD.
  - The result screen gets victory, stars, credits and unlock info.
  - Banners get a tone.

### 4. Engine pieces

- **`game/engine/ModelLibrary.ts`:** loads both GLBs (shared `models` instance) and centres each rock. Provides `rock(name)`, `ship(i)` (cloned with its own materials), and body and glow material helpers. If a file is missing, it falls back to procedural shapes.
- **`game/combat/Target.ts`:** `Target = Meteor | BossPart | BossProjectile` with a shared `TargetBase` and ids.
- **`game/meteors/Meteor.ts`:** uses the Unity rock models with tier-tinted body and glow, and supports cryo slow-down (`freeze`). The constructor now takes `(spawn, useModels)`.
- **`Particles.density` + `spawnDecor()`** (for quality), and **`Stage.setMaxPixelRatio()`**.

### 5. Combat (branch `opencode-rest`, items 1–3 of the to-do list)

- **`game/boss/BossPart.ts`** (new): a turret, shard or core is a `Target` with `kind: 'boss'`.
  Each part is built from its `BossPiece` in `config/bossLayout.ts` × `def.scale`, using
  `models.rock()` (`planet` for the core) with procedural fallbacks. The core's
  `vulnerable` flag is false while the shell is up.
- **`game/boss/BossProjectiles.ts`** (new): shootable energy orbs (`kind: 'projectile'`)
  using the `gem_2` model, with their own velocity, damage and impact countdown.
- **`game/boss/Boss.ts`** (new): assembles the layout (core, 8–23 shards, 2–4 turrets),
  faces the player, spins the shell, runs ARMED → ARMOR → CORE, shields the core until
  the shell breaks, approaches and rams, fires orbs and launches minions via `WaveDirector`.
- **`game/combat/Battlefield.ts`** (new): owns the meteor field and the boss, exposes
  `targets`, `damage()` (armour, shields), `raycast()`, `mostUrgent()`, `splash()` and
  `soonestImpact()`. Secondary damage is depth-guarded so splash/chain can't recurse.
- **`game/combat/hitEffects.ts`** (new): crit rolls (ignore armour), explosive splash,
  chain lightning and cryo slow. `MeteorField.damage()` rolls crits and reports the
  landed hit; `Battlefield` applies the other effects to any `Target`.
  `crit`, `explosive`, `cryo` and `chain` are removed from `PENDING_CARDS`.
- **`game/meteors/MeteorField.ts`:** optional model flag, armour/crits, split event,
  hit callback for the battlefield. **`game/meteors/WaveDirector.ts`:** `spawnMinions()`
  and `setPaused()` so meteors hold off while a boss is active.
- **`game/Game.ts`:** creates the battlefield, spawns `ENDLESS_BOSSES` after every
  `ENDLESS_BOSS_EVERY`th cleared wave (with a `GAME.bossWarning` delay), handles orb
  impacts/rams, boss rewards/phases, minions and the `BossHud` snapshot. The boss can be
  spawned from `__game.debug.spawnBoss()`.

## To do (in this order; numbers 1–3 are done — see above)

1. ~~**`game/boss/`** (`BossPart.ts`, `BossProjectiles.ts`, `Boss.ts`)~~ — **DONE**, see above.
2. ~~**`game/combat/Battlefield.ts` + `combat/hitEffects.ts`**~~ — **DONE**, see above.
3. ~~**Meteors: `MeteorField` + `WaveDirector`**~~ — **DONE**, see above.
4. **`game/run/RunDirector.ts`** (new): runs waves → boss warning → boss → victory; endless loop with a boss every 5 waves.
5. **Weapons:**
   - `Cannons`: reads the equipped `WeaponDef` (bolt / rail / beam).
   - `BoltPool`: colour, size and splash per shot, and an `onHit` callback.
   - New `BeamRenderer`: rail flashes, laser beams, lightning, heal beams.
   - New `rocketModel.ts`: body, nose cone, fins, nozzle, flickering flame, smoke trail.
   - New `RocketSystem` replaces `MissileLauncher` with manual, auto and escort rockets.
   - New `EscortFleet` replaces `WingmanSquadron`, using the 4 roles with the ships.glb models recoloured.
   - `Nova` and `targeting` switch to `Target`.
6. **HUD:** `HudOverlay` and `RadarRenderer` work on `Target` (boss marker, projectile dots, escort colours).
7. **`Sfx`:** add sounds for the new weapons, rockets, healing, the boss alarm and victory, plus a volume setting.
8. **`Game.ts`:**
   - Add `play(request)`, `toMenu()`, `fireRocket()` and `quitRun()`.
   - Build stats from the hangar and the equipped weapon.
   - Pay credits through `profileStore.recordRun`.
   - Apply the quality and vibration settings.
9. **UI:**
   - `menu/MainMenu` (campaign, endless, hangar, settings, credits, miner collect).
   - `menu/LevelSelect`.
   - `menu/Hangar` with Upgrades and Weapons tabs.
   - `overlays/RunResult` replaces GameOver.
   - `hud/BossBar` and `hud/RocketButton`.
   - `TopBar` uses `stageLabel`.
   - `SettingsPanel` with tabs: Game, Controls, Graphics, Audio, AR, and quit to menu.
   - Card rarity colours.
   - Remove `StartScreen`.
10. **Checks and docs:**
    - Run the typecheck, build and a headless Chrome test.
    - Update the README (asset pipeline, new folders, how to add a weapon, boss or level).
    - Commit on `react-vite`. Ask before pushing (see the licence check above).

Was broken before the stabilising pass (now fixed with minimal adapters): `Game.ts`, `MeteorField.ts`, `WaveDirector.ts`, `Cannons.ts`, `MissileLauncher.ts`,
`WingmanSquadron.ts`, `PlayerShip.ts`, `TopBar.tsx`, and `combat/Target.ts`.
