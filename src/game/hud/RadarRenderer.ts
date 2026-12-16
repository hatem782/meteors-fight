import * as THREE from 'three';
import { DEG, GAME } from '../../config/constants';
import { MAX_TIER } from '../../config/meteors';
import type { Meteor } from '../meteors/Meteor';

export const RADAR_SIZE = 140; // CSS pixels

export interface RadarFrame {
  /** current camera heading (see headingOf) */
  heading: number;
  /** horizontal FOV of the camera, radians */
  horizontalFov: number;
  meteors: readonly Meteor[];
  locked: Meteor | null;
  wingmen: readonly THREE.Vector3[];
  /** spawn arc to highlight (null = 360°, nothing to draw) */
  spawnArc: { center: number; width: number } | null;
}

const AX_Y = new THREE.Vector3(0, 1, 0);
const rel = new THREE.Vector3();

/**
 * Top-down radar. The top of the radar is the direction you're facing; the cyan wedge is
 * what the camera sees. Dots = meteors (colour = hits left), ▲/▼ = above/below you,
 * hollow = beyond range, blinking red = about to hit. Amber rim arc = spawn area,
 * green squares = wingmen.
 */
export class RadarRenderer {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private sweep = 0;
  private readonly dpr = Math.min(window.devicePixelRatio || 1, 2);

  attach(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas;
    this.ctx = canvas?.getContext('2d') ?? null;
    if (canvas) canvas.width = canvas.height = RADAR_SIZE * this.dpr;
  }

  draw(dt: number, frame: RadarFrame) {
    const ctx = this.ctx;
    if (!ctx || !this.canvas) return;
    const size = RADAR_SIZE, c = size / 2, R = c - 4;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // background, range rings, cross
    ctx.fillStyle = 'rgba(2,20,26,.62)';
    ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(127,245,224,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(127,245,224,.18)'; ctx.lineWidth = 1;
    for (const f of [1 / 3, 2 / 3]) { ctx.beginPath(); ctx.arc(c, c, R * f, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(c - R, c); ctx.lineTo(c + R, c); ctx.moveTo(c, c - R); ctx.lineTo(c, c + R); ctx.stroke();

    // spawn area arc on the rim
    if (frame.spawnArc) {
      const a0 = -Math.PI / 2 + (frame.spawnArc.center - frame.heading);
      const half = (frame.spawnArc.width * DEG) / 2;
      ctx.strokeStyle = 'rgba(255,200,80,.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c, c, R - 1.5, a0 - half, a0 + half); ctx.stroke();
      ctx.lineWidth = 1;
    }

    // camera view wedge + sweep line
    const hf = frame.horizontalFov / 2;
    ctx.fillStyle = 'rgba(127,245,224,.10)';
    ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, R, -Math.PI / 2 - hf, -Math.PI / 2 + hf); ctx.closePath(); ctx.fill();
    this.sweep = (this.sweep + dt * 2.4) % (Math.PI * 2);
    ctx.strokeStyle = 'rgba(127,245,224,.5)';
    ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(c + Math.cos(this.sweep) * R, c + Math.sin(this.sweep) * R); ctx.stroke();

    // meteors (rotate the world so "facing" is up)
    const scale = R / GAME.radarRange;
    const blink = Math.floor(performance.now() / 160) % 2 === 0;
    for (const m of frame.meteors) {
      if (m.dead) continue;
      rel.copy(m.position).applyAxisAngle(AX_Y, frame.heading);
      const horizontal = Math.hypot(rel.x, rel.z);
      let x = rel.x, z = rel.z;
      const outOfRange = horizontal > GAME.radarRange;
      if (outOfRange) { x *= GAME.radarRange / horizontal; z *= GAME.radarRange / horizontal; }
      const px = c + x * scale, py = c + z * scale, dot = 2 + m.radius * 2;
      const color = m.eta < GAME.dangerEta && blink ? '#ff4d5e' : m.tier.css;

      ctx.fillStyle = ctx.strokeStyle = color;
      ctx.beginPath(); ctx.arc(px, py, dot, 0, Math.PI * 2);
      if (outOfRange) ctx.stroke(); else ctx.fill();
      if (m.tier.level === MAX_TIER && !outOfRange) { ctx.strokeStyle = '#8040ff'; ctx.stroke(); }

      const elevation = Math.atan2(rel.y, horizontal);
      if (Math.abs(elevation) > 0.35) this.drawElevationMark(px, py, dot, elevation > 0, m.tier.css);
      if (m === frame.locked) { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, dot + 3, 0, Math.PI * 2); ctx.stroke(); }
    }

    // wingmen are only a few metres away: draw them 4× further out so they're visible
    ctx.fillStyle = '#5cff7a';
    for (const w of frame.wingmen) {
      rel.copy(w).applyAxisAngle(AX_Y, frame.heading);
      ctx.fillRect(c + rel.x * scale * 4 - 2, c + rel.z * scale * 4 - 2, 4, 4);
    }

    // you
    ctx.fillStyle = '#e8fffb';
    ctx.beginPath(); ctx.moveTo(c, c - 6); ctx.lineTo(c - 4, c + 4); ctx.lineTo(c + 4, c + 4); ctx.closePath(); ctx.fill();
  }

  private drawElevationMark(x: number, y: number, dot: number, above: boolean, color: string) {
    const ctx = this.ctx!;
    const oy = above ? -dot - 2 : dot + 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + oy + (above ? -4 : 4));
    ctx.lineTo(x - 3, y + oy);
    ctx.lineTo(x + 3, y + oy);
    ctx.closePath();
    ctx.fill();
  }
}
