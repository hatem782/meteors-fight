import * as THREE from 'three';
import { DEG } from '../../config/constants';
import { clamp, damp } from '../../utils/math';
import { MotionSensors, screenAngle } from './MotionSensors';

const AX_X = new THREE.Vector3(1, 0, 0);
const AX_Y = new THREE.Vector3(0, 1, 0);
const AX_Z = new THREE.Vector3(0, 0, 1);
const WORLD_UP = new THREE.Vector3(0, 1, 0);

/** Long side of the downscaled analysis image, in pixels. */
const ANALYSIS_SIZE = 128;
/** Coarse search radius at half resolution (px). Larger = handles faster turns, costs more. */
const COARSE_RANGE = 7;
/** Fine search radius at full analysis resolution (px). */
const FINE_RANGE = 2;

/**
 * "Visual gyroscope" for phones without a gyroscope.
 *
 * Each camera frame is shrunk to ~128 px and compared with the previous one. The best
 * matching shift (dx, dy) in pixels, divided by the focal length, is how far the phone turned
 * (yaw and pitch). Integrating that gives orientation. On its own this drifts, so
 * `applyGravity` slowly pulls "up" toward the accelerometer's gravity reading
 * (a complementary filter). Yaw can still drift slowly; "Reset tracking" re-levels it.
 */
export class VisionTracker {
  readonly orientation = new THREE.Quaternion();
  /** 0..1 moving average of how often frames could be matched (low = blank wall / too dark) */
  quality = 0;

  private initialised = false;
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
  private w = 0;
  private h = 0;
  private cur = new Float32Array(0);
  private prev = new Float32Array(0);
  private curHalf = new Float32Array(0);
  private prevHalf = new Float32Array(0);
  private hasPrevious = false;
  private lastVideoTime = -1;
  private readonly fineScores = new Float32Array((2 * FINE_RANGE + 1) ** 2);
  private readonly tmpQ = new THREE.Quaternion();
  private readonly upMeasured = new THREE.Vector3();
  private readonly upPredicted = new THREE.Vector3();
  private readonly correction = new THREE.Quaternion();
  private readonly inverse = new THREE.Quaternion();

  reset() {
    this.initialised = false;
    this.hasPrevious = false;
    this.orientation.identity();
    this.quality = 0;
  }

  /** Analyse the newest video frame (no-op if the video hasn't produced a new frame). */
  processFrame(video: HTMLVideoElement, fovDeg: number) {
    if (video.readyState < 2 || !video.videoWidth) return;
    if (video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = video.currentTime;

    this.ensureBuffers(video.videoWidth, video.videoHeight);
    this.captureGrayscale(video);

    if (this.hasPrevious) {
      const shift = this.estimateShift();
      if (shift) {
        // content moving right ⇒ camera turned left (+Y); content moving down ⇒ camera tilted up (+X)
        const focal = Math.max(this.w, this.h) / 2 / Math.tan((fovDeg * DEG) / 2);
        this.orientation.multiply(this.tmpQ.setFromAxisAngle(AX_Y, Math.atan(shift.dx / focal)));
        this.orientation.multiply(this.tmpQ.setFromAxisAngle(AX_X, Math.atan(shift.dy / focal)));
        this.quality = this.quality * 0.9 + 0.1;
      } else {
        this.quality *= 0.9;
      }
    }
    [this.prev, this.cur] = [this.cur, this.prev];
    [this.prevHalf, this.curHalf] = [this.curHalf, this.prevHalf];
    this.hasPrevious = true;
  }

  /** Complementary filter: nudge pitch/roll toward the accelerometer's idea of "up". */
  applyGravity(dt: number, sensors: MotionSensors) {
    if (!sensors.hasAccelerometer || sensors.gravity.lengthSq() < 1) return;
    // gravity reading is in device axes; rotate into screen/camera axes
    this.upMeasured.copy(sensors.gravity).normalize().applyAxisAngle(AX_Z, screenAngle());
    if (!this.initialised) {
      this.orientation.setFromUnitVectors(this.upMeasured, WORLD_UP);
      this.initialised = true;
      return;
    }
    this.upPredicted.copy(WORLD_UP).applyQuaternion(this.inverse.copy(this.orientation).invert());
    this.correction.setFromUnitVectors(this.upPredicted, this.upMeasured);
    // trust the accelerometer less while the phone is being shaken
    const trust = clamp(1 - Math.abs(sensors.accelerationMagnitude - 9.81) / 4, 0, 1);
    const k = damp(this.quality > 0.5 ? 2.5 : 7, dt) * trust;
    this.tmpQ.identity().slerp(this.correction, k);
    this.orientation.multiply(this.tmpQ.invert()).normalize();
  }

  private ensureBuffers(videoW: number, videoH: number) {
    const scale = ANALYSIS_SIZE / Math.max(videoW, videoH);
    const w = Math.round((videoW * scale) / 2) * 2;
    const h = Math.round((videoH * scale) / 2) * 2;
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.canvas.width = w; this.canvas.height = h;
    this.cur = new Float32Array(w * h);
    this.prev = new Float32Array(w * h);
    this.curHalf = new Float32Array((w * h) / 4);
    this.prevHalf = new Float32Array((w * h) / 4);
    this.hasPrevious = false;
  }

  /** Grayscale, mean-subtracted (robust to auto-exposure), plus a half-resolution copy. */
  private captureGrayscale(video: HTMLVideoElement) {
    const { w, h, cur } = this;
    this.ctx.drawImage(video, 0, 0, w, h);
    const rgba = this.ctx.getImageData(0, 0, w, h).data;
    const n = w * h;
    let sum = 0;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const v = rgba[j] * 0.3 + rgba[j + 1] * 0.59 + rgba[j + 2] * 0.11;
      cur[i] = v;
      sum += v;
    }
    const mean = sum / n;
    for (let i = 0; i < n; i++) cur[i] -= mean;
    const w2 = w / 2, h2 = h / 2;
    for (let y = 0; y < h2; y++) {
      for (let x = 0; x < w2; x++) {
        const a = 2 * y * w + 2 * x;
        this.curHalf[y * w2 + x] = (cur[a] + cur[a + 1] + cur[a + w] + cur[a + w + 1]) * 0.25;
      }
    }
  }

  /** Mean absolute difference between `a` and `b` shifted by (sx, sy), ignoring a border. */
  private static sad(a: Float32Array, b: Float32Array, w: number, h: number, sx: number, sy: number, margin: number) {
    let s = 0, n = 0;
    for (let y = margin; y < h - margin; y++) {
      const rowA = y * w, rowB = (y - sy) * w - sx;
      for (let x = margin; x < w - margin; x++) { s += Math.abs(a[rowA + x] - b[rowB + x]); n++; }
    }
    return s / n;
  }

  /** Coarse-to-fine block matching. Returns null when the image is too flat or motion too fast. */
  private estimateShift(): { dx: number; dy: number } | null {
    const { w, h } = this;
    const R1 = COARSE_RANGE, R0 = FINE_RANGE;

    // 1) coarse search at half resolution
    let best = Infinity, bx = 0, by = 0, total = 0, count = 0;
    for (let sy = -R1; sy <= R1; sy++) {
      for (let sx = -R1; sx <= R1; sx++) {
        const s = VisionTracker.sad(this.curHalf, this.prevHalf, w / 2, h / 2, sx, sy, R1 + 1);
        total += s; count++;
        if (s < best) { best = s; bx = sx; by = sy; }
      }
    }
    const average = total / count;
    if (average < 2 || best > average * 0.8) return null; // flat / ambiguous image
    if (Math.abs(bx) === R1 || Math.abs(by) === R1) return null; // turned too fast

    // 2) refine at full resolution around the coarse result
    const side = 2 * R0 + 1;
    let fineBest = Infinity, fi = 0;
    for (let dy = -R0; dy <= R0; dy++) {
      for (let dx = -R0; dx <= R0; dx++) {
        const s = VisionTracker.sad(this.cur, this.prev, w, h, 2 * bx + dx, 2 * by + dy, 2 * R1 + R0 + 2);
        const idx = (dy + R0) * side + (dx + R0);
        this.fineScores[idx] = s;
        if (s < fineBest) { fineBest = s; fi = idx; }
      }
    }

    // 3) sub-pixel: fit a parabola through the neighbours
    const ix = fi % side, iy = Math.floor(fi / side), S = this.fineScores;
    let ox = 0, oy = 0;
    if (ix > 0 && ix < side - 1) {
      const d = S[fi - 1] - 2 * fineBest + S[fi + 1];
      if (d > 0) ox = clamp((0.5 * (S[fi - 1] - S[fi + 1])) / d, -0.5, 0.5);
    }
    if (iy > 0 && iy < side - 1) {
      const d = S[fi - side] - 2 * fineBest + S[fi + side];
      if (d > 0) oy = clamp((0.5 * (S[fi - side] - S[fi + side])) / d, -0.5, 0.5);
    }
    let dx = 2 * bx + ix - R0 + ox;
    let dy = 2 * by + iy - R0 + oy;
    if (Math.abs(dx) < 0.2) dx = 0; // dead-zone: stops slow drift while holding still
    if (Math.abs(dy) < 0.2) dy = 0;
    return { dx, dy };
  }
}
