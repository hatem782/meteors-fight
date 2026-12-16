# Meteor Storm AR

A web-based AR shooter. Your phone's camera shows your room. Meteors fly in from every direction (360°), and your phone holds twin ship cannons. Turn to aim, and fire with the two FIRE buttons or by tapping the screen. Everything is in one file, `index.html` (three.js loads from a CDN). No app, ARCore or WebXR is needed.

## How it stays "in place" without ARCore

| Phone | Tracking mode (picked automatically) |
|---|---|
| Has a gyroscope | **GYRO**: standard device-orientation sensor |
| **No gyroscope (Redmi 10C)** | **VISION**: the camera image measures how you turn ("visual gyro"). The accelerometer keeps up and down correct. |
| Desktop | **TOUCH**: drag or arrow keys to look, Space to fire, N for nova |

The chip under ⚙ shows the active mode. In VISION mode, `○ low texture` means the camera sees a blank surface. Point it at something with detail and keep the room well lit.

**Limitation:** this is 3-DoF tracking, which covers rotation only. Meteors stay fixed in the room when you rotate. If you walk around, they don't shift the way real objects would. They spawn 65–80 m away, so small steps barely show. Full 6-DoF (walking around objects) needs ARCore/WebXR, which this phone lacks.

## Running it on your phone (HTTPS is required)

Browsers only allow the camera and motion sensors on HTTPS or `localhost`. Pick one of these:

1. **Easiest: free HTTPS hosting.** Drag the `ar-meteor-storm` folder onto https://app.netlify.com/drop (or push it to GitHub Pages). Then open the URL in Chrome on the phone.
2. **USB with localhost (no hosting).** On the PC, run `python -m http.server 8080` inside this folder. Turn on USB debugging on the phone and connect it. In desktop Chrome, open `chrome://inspect` → *Port forwarding* → map `8080` → `localhost:8080`. On the phone, open `http://localhost:8080`.
3. **Same Wi-Fi.** Run `python -m http.server 8080` on the PC. On the phone in Chrome, open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add `http://<PC-IP>:8080`, enable it and relaunch. Then open that address.

Tap **START** and allow the camera.

## Gameplay

- **Color = hits left.** Light colors are weak and dark colors are tough: WHITE 1 · YELLOW 2 · GREEN 3 · ORANGE 4 · RED 5 · VIOLET 6 · BLUE 7 · INDIGO 8 · BLACK 9. A meteor changes to the lighter color as you damage it. Darker colors appear in later waves (wave *n* goes up to *n*+1 hits). Darker meteors also score more and hurt more.
- **Shapes:** Pebble (small, fast) · Rock · Comet (weaves, from wave 2) · Boulder (huge, splits into 3 weaker meteors, from wave 3) · **Swarms** of 3–5 pebbles from one direction (from wave 3)
- **Upgrade cards:** the thin yellow bar under the score fills toward the next milestone. When it's full, the game pauses and you pick 1 of 3 random cards:
  💥 Heavy Rounds (+1 damage) · ⚡ Rapid Fire · 🔱 Multishot (more bolts per shot) · 🚀 Velocity · 🗡️ Piercing · 🎯 Auto Missiles (homing, small blast) · 🛸 Wingman Ship (a fighter flies around you and shoots, up to 3) · 🛡️ Shield Boost · 🌀 Nova Charges · ❄️ Gravity Brake (slower meteors). Upgrades you own appear as icons under ⚙.
- **Controls:** the left FIRE button, or a tap or hold on the left half of the screen, fires the left cannon. The right side fires the right cannon. Use both thumbs for double fire. A single tap fires one shot.
- **Pace:** meteors are slow (1–3 m/s) and spawn 65–80 m away, so you have about 30 s to spot and identify each one before it reaches you.
- **Radar** (top-left, 90 m range): the top is the direction you face, and the wedge is your camera view. ▲/▼ means the meteor is above or below you. A hollow dot is out of range. A blinking red dot will hit you in under 5 s. The list below the radar counts meteors by color and shows the nearest threat. Green squares are your wingmen.
- **Off-screen arrows** on the screen edge point to meteors behind you.
- **Target panel:** aim at a meteor to see its type, HP, distance and time to impact. Aim assist leads moving targets.
- Quick kills build a combo multiplier (up to x5). Clearing a wave gives +1 NOVA and +30 shield.

## Settings (⚙)

- **Meteors come from (left / right):** 360° all around · 180° front half · 120° · 90° in front (default).
- **Meteors come from (up / down):** Full (includes overhead) · 120° · 90° · 60° eye level (default). Anything below Full keeps meteors from appearing above your head.
- "Front" is the direction you face when the first meteor spawns. Re-aim it with **SET "FRONT" = WHERE I LOOK NOW**. When the spawn area is limited, the radar shows it as an amber arc on its rim.

- **Camera FOV:** matters mostly in GYRO mode. If meteors slide faster than the room when you turn, raise it. If slower, lower it. VISION mode stays consistent at any FOV.
- **Tracking:** force a mode. **Reset tracking:** re-level the vision tracker.
- **Aim assist / labels / sound** toggles.
