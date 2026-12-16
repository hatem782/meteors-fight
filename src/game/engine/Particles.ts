import * as THREE from 'three';

/**
 * One big pooled particle system for every glowing effect: meteor trails, explosions,
 * sparks, missile smoke. Particles are recycled ring-buffer style; `spawn` never allocates.
 * `size` is in metres (it shrinks with distance like a real object).
 */
export class Particles {
  private readonly max: number;
  private next = 0;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly size: Float32Array;
  private readonly alpha: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly size0: Float32Array;
  private readonly drag: Float32Array;
  private readonly grow: Float32Array;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene, max = 5000) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size0 = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.grow = new Float32Array(max);

    const attr = (arr: Float32Array, n: number) => new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', attr(this.pos, 3));
    this.geometry.setAttribute('pcolor', attr(this.col, 3));
    this.geometry.setAttribute('psize', attr(this.size, 1));
    this.geometry.setAttribute('palpha', attr(this.alpha, 1));

    this.material = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 } },
      vertexShader: /* glsl */ `
        attribute float psize; attribute float palpha; attribute vec3 pcolor;
        varying vec3 vColor; varying float vAlpha; uniform float uScale;
        void main() {
          vColor = pcolor; vAlpha = palpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = palpha > 0.0 ? min(psize * uScale / max(-mv.z, 0.05), 512.0) : 0.0;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(vColor, a * a * vAlpha);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(this.geometry, this.material);
    points.frustumCulled = false;
    scene.add(points);
  }

  /** Call on resize: pixels per metre at 1 m distance. */
  setPixelScale(scale: number) {
    this.material.uniforms.uScale.value = scale;
  }

  /**
   * 0..1: share of "decorative" particles (trails, smoke) that are actually spawned.
   * Lowered by the Graphics → Quality setting on slow phones.
   */
  density = 1;

  /** Like `spawn`, but skipped randomly according to `density`. Use for trails/smoke. */
  spawnDecor(p: THREE.Vector3, v: THREE.Vector3 | null, color: THREE.Color, size: number, life: number, drag = 0, grow = 0) {
    if (this.density >= 1 || Math.random() < this.density) this.spawn(p, v, color, size, life, drag, grow);
  }

  spawn(p: THREE.Vector3, v: THREE.Vector3 | null, color: THREE.Color, size: number, life: number, drag = 0, grow = 0) {
    const i = this.next;
    this.next = (i + 1) % this.max;
    const i3 = i * 3;
    this.pos[i3] = p.x; this.pos[i3 + 1] = p.y; this.pos[i3 + 2] = p.z;
    this.vel[i3] = v ? v.x : 0; this.vel[i3 + 1] = v ? v.y : 0; this.vel[i3 + 2] = v ? v.z : 0;
    this.col[i3] = color.r; this.col[i3 + 1] = color.g; this.col[i3 + 2] = color.b;
    this.size0[i] = this.size[i] = size;
    this.life[i] = this.maxLife[i] = life;
    this.alpha[i] = 1;
    this.drag[i] = drag;
    this.grow[i] = grow;
  }

  update(dt: number) {
    const { pos, vel, life, maxLife, alpha, size, size0, drag, grow } = this;
    for (let i = 0; i < this.max; i++) {
      if (life[i] <= 0) { alpha[i] = 0; continue; }
      life[i] -= dt;
      if (life[i] <= 0) { alpha[i] = 0; continue; }
      const i3 = i * 3;
      const k = drag[i] ? Math.exp(-drag[i] * dt) : 1;
      vel[i3] *= k; vel[i3 + 1] *= k; vel[i3 + 2] *= k;
      pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      const t = life[i] / maxLife[i];
      alpha[i] = t;
      size[i] = size0[i] * (1 + grow[i] * (1 - t));
    }
    for (const name of ['position', 'pcolor', 'psize', 'palpha']) this.geometry.attributes[name].needsUpdate = true;
  }
}
