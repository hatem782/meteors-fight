import * as THREE from 'three';
import { GAME } from '../../config/constants';
import type { Stage } from '../engine/Stage';
import type { Meteor } from '../meteors/Meteor';

interface Popup {
  position: THREE.Vector3;
  text: string;
  color: string;
  age: number;
}

const MAX_EDGE_ARROWS = 8;
const camSpace = new THREE.Vector3();

/**
 * Full-screen 2D canvas drawn over the 3D view each frame:
 * target brackets + labels on visible meteors, edge arrows for off-screen ones,
 * the crosshair, and floating "+points" popups.
 *
 * Projection uses the same focal length as the 3D camera, so brackets sit exactly on meteors.
 */
export class HudOverlay {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly dpr = Math.min(window.devicePixelRatio || 1, 2);
  private readonly popups: Popup[] = [];

  constructor(private readonly canvas: HTMLCanvasElement, private readonly stage: Stage) {
    this.ctx = canvas.getContext('2d')!;
  }

  resize() {
    this.canvas.width = this.stage.width * this.dpr;
    this.canvas.height = this.stage.height * this.dpr;
  }

  addPopup(position: THREE.Vector3, text: string, color: string) {
    this.popups.push({ position: position.clone(), text, color, age: 0 });
  }

  clearPopups() {
    this.popups.length = 0;
  }

  draw(dt: number, meteors: readonly Meteor[], locked: Meteor | null, showLabels: boolean) {
    const { ctx, stage } = this;
    const W = stage.width, H = stage.height, cx = W / 2, cy = H / 2, f = stage.focalPx;
    const blink = Math.floor(performance.now() / 160) % 2 === 0;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = '10px ui-monospace,Menlo,Consolas,monospace';
    ctx.textAlign = 'center';

    const byDistance = [...meteors].filter(m => !m.dead).sort((a, b) => a.base.lengthSq() - b.base.lengthSq());
    let arrows = 0;
    for (const m of byDistance) {
      this.toCameraSpace(m.position);
      const depth = -camSpace.z;
      const color = m.eta < GAME.dangerEta && blink ? '#ff4d5e' : m.tier.css;
      if (depth > 0.2) {
        const sx = cx + (camSpace.x * f) / depth;
        const sy = cy - (camSpace.y * f) / depth;
        const r = Math.max(12, ((m.radius * f) / depth) * 1.25);
        if (sx > -r && sx < W + r && sy > -r && sy < H + r) {
          this.drawBracket(sx, sy, r, color, m === locked);
          if (showLabels) this.drawLabel(m, sx, sy, r);
          continue;
        }
      }
      if (arrows++ < MAX_EDGE_ARROWS) this.drawEdgeArrow(m, color, depth);
    }

    this.drawCrosshair(cx, cy, !!locked);
    this.drawPopups(dt, cx, cy, f);
  }

  private toCameraSpace(p: THREE.Vector3) {
    camSpace.copy(p).applyMatrix4(this.stage.camera.matrixWorldInverse);
  }

  private drawBracket(x: number, y: number, r: number, color: string, locked: boolean) {
    const { ctx } = this;
    const l = Math.max(5, r * 0.45);
    ctx.strokeStyle = color;
    ctx.lineWidth = locked ? 2.5 : 1.5;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.moveTo(x + sx * r, y + sy * (r - l));
      ctx.lineTo(x + sx * r, y + sy * r);
      ctx.lineTo(x + sx * (r - l), y + sy * r);
    }
    ctx.stroke();
    if (locked) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(performance.now() / 400);
      ctx.strokeStyle = '#ff5a5a';
      ctx.strokeRect(-r * 0.55, -r * 0.55, r * 1.1, r * 1.1);
      ctx.restore();
    }
  }

  private drawLabel(m: Meteor, x: number, y: number, r: number) {
    const { ctx } = this;
    ctx.fillStyle = m.tier.css;
    ctx.fillText(`${m.tier.name} ${Math.ceil(m.hp)}HP ${m.position.length().toFixed(0)}m`, x, y - r - 6);
    if (m.hp < m.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.fillRect(x - r, y + r + 4, r * 2, 3);
      ctx.fillStyle = m.tier.css;
      ctx.fillRect(x - r, y + r + 4, (r * 2 * Math.max(0, m.hp)) / m.maxHp, 3);
    }
  }

  /** Triangle on the screen edge pointing toward an off-screen (or behind-you) meteor. */
  private drawEdgeArrow(m: Meteor, color: string, depth: number) {
    const { ctx, stage } = this;
    const W = stage.width, H = stage.height, cx = W / 2, cy = H / 2;
    let dx = camSpace.x, dy = -camSpace.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) { dx = 0; dy = depth < 0 ? 1 : 0; } else { dx /= len; dy /= len; }
    const mx = W / 2 - 26, my = H / 2 - 30;
    const t = Math.min(mx / Math.max(Math.abs(dx), 1e-3), my / Math.max(Math.abs(dy), 1e-3));
    const px = cx + dx * t, py = cy + dy * t, size = 8 + m.radius * 4;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.7, size * 0.7);
    ctx.lineTo(-size * 0.35, 0);
    ctx.lineTo(-size * 0.7, -size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = color;
    ctx.fillText(`${m.position.length().toFixed(0)}m`, px - dx * 22, py - dy * 22 + 3);
  }

  private drawCrosshair(cx: number, cy: number, locked: boolean) {
    const { ctx } = this;
    ctx.strokeStyle = locked ? '#ff5a5a' : 'rgba(150,255,235,.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(cx + a * 10, cy + b * 10);
      ctx.lineTo(cx + a * 24, cy + b * 24);
    }
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
  }

  private drawPopups(dt: number, cx: number, cy: number, f: number) {
    const { ctx } = this;
    ctx.font = 'bold 13px ui-monospace,Menlo,Consolas,monospace';
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.age += dt;
      if (p.age > 1) { this.popups.splice(i, 1); continue; }
      this.toCameraSpace(p.position);
      if (-camSpace.z < 0.2) continue;
      const sx = cx + (camSpace.x * f) / -camSpace.z;
      const sy = cy - (camSpace.y * f) / -camSpace.z - p.age * 40;
      ctx.globalAlpha = 1 - p.age;
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, sx, sy);
      ctx.globalAlpha = 1;
    }
  }
}
