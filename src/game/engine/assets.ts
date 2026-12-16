import * as THREE from 'three';

/**
 * Procedurally generated assets. Nothing is downloaded: the whole game ships as code.
 */

let glowTexture: THREE.Texture | null = null;

/** Soft white radial gradient, tinted per use (glows, muzzle flashes, engines). */
export function getGlowTexture(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(canvas);
  return glowTexture;
}

/** Additive glow sprite. */
export function createGlowSprite(color: THREE.ColorRepresentation, scale: number, opacity = 1): THREE.Sprite {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTexture(), color, opacity, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  sprite.scale.setScalar(scale);
  return sprite;
}

/** Small deterministic PRNG so every rock shape is reproducible. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Lumpy rock: an icosphere pushed in/out by a few sine waves. The displacement depends
 * only on the vertex direction, so duplicated seam vertices move together (no cracks).
 */
function createRockGeometry(seed: number): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const rnd = mulberry32(seed * 977 + 13);
  const waves = Array.from({ length: 6 }, (_, k) => ({
    dir: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
    freq: 1.5 + rnd() * 4,
    phase: rnd() * Math.PI * 2,
    amp: 0.22 / (k * 0.7 + 1),
  }));
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let n = 0;
    for (const w of waves) n += Math.sin(v.dot(w.dir) * w.freq + w.phase) * w.amp;
    v.multiplyScalar(1 + n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

let rockGeometries: THREE.BufferGeometry[] | null = null;

/** One of 8 shared rock shapes (meshes scale them per meteor). */
export function randomRockGeometry(): THREE.BufferGeometry {
  rockGeometries ??= Array.from({ length: 8 }, (_, i) => createRockGeometry(i));
  return rockGeometries[Math.floor(Math.random() * rockGeometries.length)];
}
