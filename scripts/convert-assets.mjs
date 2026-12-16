/**
 * Converts the Unity project's FBX models into small GLB files for the web game.
 *
 *   node scripts/convert-assets.mjs [path/to/Unity/Assets]
 *
 * Output (committed, so the game works without running this):
 *   public/models/rocks.glb  – one node per rock shape. Each node has up to two
 *                              primitives: material "body" (stone, grayscale
 *                              vertex colors) and material "glow" (the parts the
 *                              Unity Emission.png lit up). The game tints both
 *                              with the meteor's colour tier at runtime.
 *   public/models/ships.glb  – the low-poly spaceships, merged per material and
 *                              simplified for low-end phones. Nose points to -Z.
 *
 * Models carry no normals: render them with `flatShading: true`.
 *
 * Needs: the dev dependencies fbx2gltf, @gltf-transform/*, meshoptimizer, pngjs.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { dedup, flatten, prune, simplifyPrimitive, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { PNG } from 'pngjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const unityAssets = path.resolve(process.argv[2] ?? path.join(os.homedir(), 'Downloads', 'Assets'));
const rockDir = path.join(unityAssets, 'models', 'Low Poly Space Rocks', 'Components');
const shipsFbx = path.join(unityAssets, 'models', 'ships', 'uploads_files_2012741_LowPoly+Spaceships.fbx');
const outDir = path.join(projectRoot, 'public', 'models');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'meteors-assets-'));
const fbx2gltf = path.join(projectRoot, 'node_modules', 'fbx2gltf', 'bin', os.type(), os.type() === 'Windows_NT' ? 'FBX2glTF.exe' : 'FBX2glTF');

/** Rock shapes to export. Colour variants share a shape, so one variant each. */
const ROCK_SHAPES = [
  ...range(1, 12).map((i) => [`rock_${i}`, `rock_${i}`]),
  ...range(1, 7).map((i) => [`glowing_rock_${i}`, `glowing_rock_blue_${i}`]),
  ...range(1, 4).map((i) => [`scifi_rock_${i}`, `scifi_rock_blue_${i}`]),
  ...range(1, 3).map((i) => [`gem_${i}`, `gems_blue_${i}`]),
  ...range(1, 5).map((i) => [`obelisk_${i}`, `obelisk_blue_${i}`]),
  ['ice_rock', 'ice_scifi_rock_1'],
  ['planet', 'planet'],
];
/** Ship roots inside the ships FBX, in the order they are exported. */
const SHIP_ROOTS = ['space shi', 'sapceship 3', 'drt', 'df'];
const SHIP_TARGET_TRIS = 2600;

function range(a, b) {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

function convertFbx(src) {
  const base = path.join(tmpDir, path.basename(src, '.fbx'));
  execFileSync(fbx2gltf, ['--binary', '--input', src, '--output', base], { stdio: 'pipe' });
  return base + '.glb';
}

function loadPng(file) {
  const png = PNG.sync.read(fs.readFileSync(file));
  return (u, v) => {
    const x = Math.min(png.width - 1, Math.max(0, Math.floor(u * png.width)));
    const y = Math.min(png.height - 1, Math.max(0, Math.floor(v * png.height)));
    const i = (y * png.width + x) * 4;
    return [png.data[i] / 255, png.data[i + 1] / 255, png.data[i + 2] / 255];
  };
}

/** Bakes every mesh node of `nodes` into flat arrays in the root's space. */
function bakeNodes(nodes, rootInverse) {
  const parts = [];
  for (const node of nodes) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = mul4(rootInverse, node.getWorldMatrix());
    const flip = det3(m) < 0;
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      const nor = prim.getAttribute('NORMAL');
      const uv = prim.getAttribute('TEXCOORD_0');
      const idx = prim.getIndices();
      const count = pos.getCount();
      const P = new Float32Array(count * 3);
      const N = new Float32Array(count * 3);
      const U = new Float32Array(count * 2);
      const t = [0, 0, 0];
      for (let i = 0; i < count; i++) {
        pos.getElement(i, t);
        P.set(apply(m, t, 1), i * 3);
        if (nor) {
          nor.getElement(i, t);
          N.set(normalize(apply(m, t, 0)), i * 3);
        }
        if (uv) {
          const w = [0, 0];
          uv.getElement(i, w);
          U.set(w, i * 2);
        }
      }
      const I = idx ? Array.from(idx.getArray()) : range(0, count - 1);
      if (flip) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
      parts.push({ P, N, U, I, material: prim.getMaterial() });
    }
  }
  return parts;
}

function addPrimitive(doc, buffer, mesh, material, { P, N, C, I }) {
  const prim = doc.createPrimitive().setMaterial(material);
  prim.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buffer));
  // No normals on purpose: both packs are flat-shaded low-poly, so the game
  // renders them with flatShading. Dropping normals lets vertices weld, which
  // keeps the files small and lets the simplifier work on connected surfaces.
  void N;
  if (C) prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(new Float32Array(C)).setBuffer(buffer));
  const big = P.length / 3 > 65535;
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(big ? new Uint32Array(I) : new Uint16Array(I)).setBuffer(buffer));
  mesh.addPrimitive(prim);
}

async function buildRocks(io) {
  const albedo = loadPng(path.join(rockDir, 'Textures', 'Texture.png'));
  const emission = loadPng(path.join(rockDir, 'Textures', 'Emission.png'));
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('rocks');
  const body = doc.createMaterial('body').setRoughnessFactor(0.6).setMetallicFactor(0.4);
  const glow = doc.createMaterial('glow').setEmissiveFactor([1, 1, 1]);
  const report = [];

  for (const [name, file] of ROCK_SHAPES) {
    const src = await io.read(convertFbx(path.join(rockDir, 'Meshes', `${file}.fbx`)));
    await src.transform(flatten({ cleanup: false }));
    const parts = bakeNodes(src.getRoot().listNodes(), identity());
    // Split triangles into stone ("body") and lit-up ("glow") by sampling the
    // Unity emission map at the triangle's UV centroid.
    const out = { body: { P: [], N: [], C: [], I: [] }, glow: { P: [], N: [], C: [], I: [] } };
    for (const part of parts) {
      for (let t = 0; t < part.I.length; t += 3) {
        const tri = [part.I[t], part.I[t + 1], part.I[t + 2]];
        const u = (part.U[tri[0] * 2] + part.U[tri[1] * 2] + part.U[tri[2] * 2]) / 3;
        const v = (part.U[tri[0] * 2 + 1] + part.U[tri[1] * 2 + 1] + part.U[tri[2] * 2 + 1]) / 3;
        const e = emission(u, v);
        const target = Math.max(...e) > 0.2 ? out.glow : out.body;
        const [r, g, b] = albedo(u, v);
        const lum = 0.55 + 0.45 * (0.3 * r + 0.59 * g + 0.11 * b);
        for (const vi of tri) {
          target.I.push(target.P.length / 3);
          target.P.push(part.P[vi * 3], part.P[vi * 3 + 1], part.P[vi * 3 + 2]);
          target.N.push(part.N[vi * 3], part.N[vi * 3 + 1], part.N[vi * 3 + 2]);
          target.C.push(lum, lum, lum);
        }
      }
    }
    const mesh = doc.createMesh(name);
    if (out.body.I.length) addPrimitive(doc, buffer, mesh, body, out.body);
    if (out.glow.I.length) addPrimitive(doc, buffer, mesh, glow, { ...out.glow, C: null });
    scene.addChild(doc.createNode(name).setMesh(mesh));
    report.push(`${name}: ${out.body.I.length / 3} body + ${out.glow.I.length / 3} glow tris, size ${extent(out).map((x) => x.toFixed(2)).join('x')}`);
  }
  await doc.transform(weld(), dedup(), prune());
  await io.write(path.join(outDir, 'rocks.glb'), doc);
  console.log(report.join('\n'));
}

async function buildShips(io) {
  const src = await io.read(convertFbx(shipsFbx));
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('ships');
  const materials = new Map();
  const srcRoots = src.getRoot().listScenes()[0].listChildren()[0].listChildren();

  SHIP_ROOTS.forEach((rootName, shipIndex) => {
    const root = srcRoots.find((n) => n.getName().trim() === rootName.trim());
    if (!root) throw new Error(`Ship root "${rootName}" not found`);
    const nodes = [];
    root.traverse((n) => nodes.push(n));
    // Bake into the ship root's space, but keep its rotation (FBX Z-up → Y-up).
    const rootT = root.getWorldMatrix().slice();
    const inv = invertTranslationScale(rootT);
    const parts = bakeNodes(nodes, inv);
    // Merge triangles per material colour.
    const byMat = new Map();
    for (const part of parts) {
      const srcMat = part.material;
      const color = srcMat ? srcMat.getBaseColorFactor() : [0.5, 0.5, 0.5, 1];
      const emissive = srcMat ? srcMat.getEmissiveFactor() : [0, 0, 0];
      const key = [...color, ...emissive].map((x) => x.toFixed(2)).join(',');
      if (!materials.has(key)) {
        materials.set(key, doc.createMaterial(`m${materials.size}`).setBaseColorFactor(color).setEmissiveFactor(emissive).setMetallicFactor(0.5).setRoughnessFactor(0.45));
      }
      const acc = byMat.get(key) ?? { P: [], N: [], I: [] };
      const base = acc.P.length / 3;
      acc.P.push(...part.P);
      acc.N.push(...part.N);
      for (const i of part.I) acc.I.push(base + i);
      byMat.set(key, acc);
    }
    // Centre the ship on its bounding box and scale it to ~2 units long.
    const all = { a: { P: [...byMat.values()].flatMap((g) => g.P) } };
    const [min, max] = bounds(all.a.P);
    const center = min.map((v, i) => (v + max[i]) / 2);
    const scale = 2 / Math.max(...max.map((v, i) => v - min[i]));
    const mesh = doc.createMesh(`ship_${shipIndex}`);
    for (const [key, g] of byMat) {
      for (let i = 0; i < g.P.length; i++) g.P[i] = (g.P[i] - center[i % 3]) * scale;
      addPrimitive(doc, buffer, mesh, materials.get(key), g);
    }
    scene.addChild(doc.createNode(`ship_${shipIndex}`).setMesh(mesh));
  });

  await MeshoptSimplifier.ready;
  const before = triCount(doc);
  await doc.transform(weld(), dedup());
  // Simplify each ship on its own so every ship lands near the target size.
  for (const mesh of doc.getRoot().listMeshes()) {
    const tris = mesh.listPrimitives().reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
    const ratio = Math.min(1, SHIP_TARGET_TRIS / tris);
    for (const prim of mesh.listPrimitives()) {
      simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error: 0.05, lockBorder: false });
    }
  }
  await doc.transform(prune());
  console.log(`ships: ${before} → ${triCount(doc)} triangles`, doc.getRoot().listMeshes().map((m) => `${m.getName()}=${m.listPrimitives().reduce((s, p) => s + p.getIndices().getCount() / 3, 0)}`).join(' '));
  await io.write(path.join(outDir, 'ships.glb'), doc);
}

function triCount(doc) {
  return doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + p.getIndices().getCount() / 3, 0), 0);
}
function extent(out) {
  const [min, max] = bounds([...out.body.P, ...out.glow.P]);
  return max.map((v, i) => v - min[i]);
}
function bounds(P) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) {
    min[i % 3] = Math.min(min[i % 3], P[i]);
    max[i % 3] = Math.max(max[i % 3], P[i]);
  }
  return [min, max];
}
// --- tiny column-major mat4 helpers --------------------------------------------
function identity() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}
function mul4(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
function apply(m, [x, y, z], w) {
  return [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
}
function det3(m) {
  return m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
}
function normalize([x, y, z]) {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}
/** Inverse of the root's translation and uniform-ish scale, keeping its rotation. */
function invertTranslationScale(m) {
  const sx = Math.hypot(m[0], m[1], m[2]);
  const t = identity();
  t[12] = -m[12];
  t[13] = -m[13];
  t[14] = -m[14];
  const s = identity();
  s[0] = s[5] = s[10] = 1 / sx;
  return mul4(s, t);
}

fs.mkdirSync(outDir, { recursive: true });
const io = new NodeIO();
await buildRocks(io);
await buildShips(io);
fs.rmSync(tmpDir, { recursive: true, force: true });
for (const f of fs.readdirSync(outDir)) console.log(`${f}: ${(fs.statSync(path.join(outDir, f)).size / 1024).toFixed(0)} KB`);
