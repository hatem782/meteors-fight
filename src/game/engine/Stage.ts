import * as THREE from 'three';
import { DEG } from '../../config/constants';

/**
 * The three.js renderer, scene, camera and lights.
 *
 * The player stands at the world origin. The camera never moves, it only rotates
 * (orientation comes from tracking/OrientationController). The renderer is transparent
 * so the live camera <video> behind it shows through: that's the "AR".
 */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.03, 400);

  width = window.innerWidth;
  height = window.innerHeight;
  /**
   * Focal length in CSS pixels. Shared by the 3D camera, the HUD's 2D projection and
   * particle sizing, so everything lines up with the camera video.
   */
  focalPx = 500;

  private readonly stars: THREE.Points;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.setMaxPixelRatio(1.5);
    this.renderer.setClearColor(0x000000, 0);

    this.scene.add(this.camera); // the guns are children of the camera
    this.scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x40302a, 1.3));
    const sun = new THREE.DirectionalLight(0xffffff, 2.6);
    sun.position.set(4, 10, 6);
    const rimBlue = new THREE.DirectionalLight(0x88ccff, 1.2);
    rimBlue.position.set(-6, -2, -8);
    const rimWarm = new THREE.DirectionalLight(0xffd0a0, 0.8);
    rimWarm.position.set(8, 3, 5);
    this.scene.add(sun, rimBlue, rimWarm);

    this.stars = Stage.createStarfield();
    this.scene.add(this.stars);
  }

  /** Rendering resolution cap (Graphics → Quality). Call `resize` afterwards. */
  setMaxPixelRatio(max: number) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, max));
  }

  /** Stars are only shown when there is no camera feed (desktop / camera denied). */
  setStarsVisible(visible: boolean) {
    this.stars.visible = visible;
  }

  /**
   * Match the virtual camera to the real one. `fovDeg` is the camera's FOV across the long
   * side of the video. The video is drawn with `object-fit: cover`, so we compute how
   * many CSS pixels that FOV covers on screen.
   */
  resize(fovDeg: number, video: HTMLVideoElement | null) {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setSize(this.width, this.height, false);

    const halfTan = Math.tan((fovDeg * DEG) / 2);
    if (video && video.videoWidth) {
      const coverScale = Math.max(this.width / video.videoWidth, this.height / video.videoHeight);
      this.focalPx = (Math.max(video.videoWidth, video.videoHeight) * coverScale) / 2 / halfTan;
    } else {
      this.focalPx = Math.max(this.width, this.height) / 2 / halfTan;
    }
    this.camera.aspect = this.width / this.height;
    this.camera.fov = (2 * Math.atan(this.height / 2 / this.focalPx)) / DEG;
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.renderer.dispose();
  }

  private static createStarfield(): THREE.Points {
    const count = 1800;
    const positions = new Float32Array(count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      v.randomDirection().multiplyScalar(180);
      positions.set([v.x, v.y, v.z], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xbfd8ff, size: 1.6, sizeAttenuation: false }));
  }
}
