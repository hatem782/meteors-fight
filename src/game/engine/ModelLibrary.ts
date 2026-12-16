import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Loads the 3D models converted from the Unity project (see scripts/convert-assets.mjs):
 *
 *   public/models/rocks.glb – meteors, gems, obelisks and the planet. Each shape has a
 *                             stone "body" part (grey vertex colours) and an optional
 *                             "glow" part (crystals / lit seams).
 *   public/models/ships.glb – 4 low-poly spaceships, nose toward -Z.
 *
 * Everything is optional: if a file fails to load, `rock()` / `ship()` return null and
 * callers use their procedural fallback.
 */
export interface RockShape {
  body: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
  /** bounding-sphere radius of the centred shape */
  radius: number;
}

const MODELS_URL = `${import.meta.env.BASE_URL}models/`;

export class ModelLibrary {
  private readonly rocks = new Map<string, RockShape>();
  private readonly ships: THREE.Object3D[] = [];
  private loading: Promise<void> | null = null;

  /** Starts loading (once). Resolves even if files are missing. */
  load(): Promise<void> {
    this.loading ??= Promise.all([this.loadRocks(), this.loadShips()]).then(() => {});
    return this.loading;
  }

  get rockCount() {
    return this.rocks.size;
  }

  rock(name: string): RockShape | null {
    return this.rocks.get(name) ?? null;
  }

  /** A deep clone of ship `index` with its own materials (safe to recolour). */
  ship(index: number): THREE.Object3D | null {
    const source = this.ships[index];
    if (!source) return null;
    const clone = source.clone(true);
    clone.traverse(o => {
      if (o instanceof THREE.Mesh) o.material = (o.material as THREE.Material).clone();
    });
    return clone;
  }

  private async loadRocks() {
    try {
      const gltf = await new GLTFLoader().loadAsync(`${MODELS_URL}rocks.glb`);
      for (const node of gltf.scene.children) {
        const meshes: THREE.Mesh[] = [];
        node.traverse(o => { if (o instanceof THREE.Mesh) meshes.push(o); });
        // glTF primitives of one mesh become sibling meshes; tell them apart by material name
        const body = meshes.find(m => (m.material as THREE.Material).name === 'body')?.geometry ?? null;
        const glow = meshes.find(m => (m.material as THREE.Material).name === 'glow')?.geometry ?? null;
        this.rocks.set(node.name, ModelLibrary.centre(body, glow));
      }
    } catch (err) {
      console.warn('[models] rocks.glb not loaded, using procedural rocks', err);
    }
  }

  private async loadShips() {
    try {
      const gltf = await new GLTFLoader().loadAsync(`${MODELS_URL}ships.glb`);
      const ships = [...gltf.scene.children].sort((a, b) => a.name.localeCompare(b.name));
      for (const ship of ships) {
        ship.traverse(o => {
          if (o instanceof THREE.Mesh) {
            const m = o.material as THREE.MeshStandardMaterial;
            m.flatShading = true; // the models ship without normals (low-poly look)
            m.needsUpdate = true;
          }
        });
        this.ships.push(ship);
      }
    } catch (err) {
      console.warn('[models] ships.glb not loaded, using procedural ships', err);
    }
  }

  /** Moves both parts so the shape is centred on the origin; returns the shape's radius. */
  private static centre(body: THREE.BufferGeometry | null, glow: THREE.BufferGeometry | null): RockShape {
    const box = new THREE.Box3();
    for (const g of [body, glow]) {
      if (!g) continue;
      g.computeBoundingBox();
      box.union(g.boundingBox!);
    }
    const centre = box.getCenter(new THREE.Vector3());
    let radius = 0;
    const v = new THREE.Vector3();
    for (const g of [body, glow]) {
      if (!g) continue;
      g.translate(-centre.x, -centre.y, -centre.z);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) radius = Math.max(radius, v.fromBufferAttribute(pos, i).length());
    }
    return { body, glow, radius: radius || 1 };
  }
}

/** Shared instance: the game, meteors, bosses and escorts all read from it. */
export const models = new ModelLibrary();

/**
 * Builds a mesh group for a rock shape with the given colours.
 * `body` gets the grey vertex shading × `bodyColor`; `glow` parts shine in `glowColor`.
 */
export function createRockMeshes(shape: RockShape, bodyMaterial: THREE.MeshStandardMaterial, glowMaterial: THREE.MeshStandardMaterial): THREE.Group {
  const group = new THREE.Group();
  if (shape.body) group.add(new THREE.Mesh(shape.body, bodyMaterial));
  if (shape.glow) group.add(new THREE.Mesh(shape.glow, glowMaterial));
  return group;
}

/** Stone material for rock bodies. Uses vertex colours when the geometry has them. */
export function createBodyMaterial(withVertexColors: boolean): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.4, flatShading: true, vertexColors: withVertexColors });
}

/** Emissive material for crystals / glowing seams. */
export function createGlowMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.1, flatShading: true, emissiveIntensity: 1.4 });
}
