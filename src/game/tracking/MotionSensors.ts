import * as THREE from 'three';
import { DEG } from '../../config/constants';

/**
 * Listens to the browser's motion sensors and keeps the latest readings.
 *
 * - `hasGyroscope`: the device reports a non-zero rotation rate (true gyro present).
 *   Phones like the Redmi 10C have no gyroscope, so this stays false.
 * - `gravity`: low-pass filtered accelerometer reading (points UP, in device axes).
 */
export class MotionSensors {
  hasGyroscope = false;
  hasAccelerometer = false;
  hasOrientation = false;
  /** device orientation angles in radians (W3C DeviceOrientation convention) */
  readonly orientation = { alpha: 0, beta: 0, gamma: 0 };
  readonly gravity = new THREE.Vector3();
  /** magnitude of the latest raw acceleration (≈9.81 when the phone is still) */
  accelerationMagnitude = 9.81;

  private readonly raw = new THREE.Vector3();

  private onMotion = (e: DeviceMotionEvent) => {
    const r = e.rotationRate;
    if (r && (r.alpha || r.beta || r.gamma)) this.hasGyroscope = true;
    const a = e.accelerationIncludingGravity;
    if (a && a.x != null && a.y != null && a.z != null) {
      this.raw.set(a.x, a.y, a.z);
      if (this.hasAccelerometer) this.gravity.lerp(this.raw, 0.2);
      else this.gravity.copy(this.raw);
      this.hasAccelerometer = true;
      this.accelerationMagnitude = this.raw.length();
    }
  };

  private onOrientation = (e: DeviceOrientationEvent) => {
    if (e.alpha == null && e.beta == null && e.gamma == null) return;
    this.hasOrientation = true;
    this.orientation.alpha = (e.alpha ?? 0) * DEG;
    this.orientation.beta = (e.beta ?? 0) * DEG;
    this.orientation.gamma = (e.gamma ?? 0) * DEG;
  };

  attach() {
    window.addEventListener('devicemotion', this.onMotion);
    window.addEventListener('deviceorientation', this.onOrientation);
  }

  detach() {
    window.removeEventListener('devicemotion', this.onMotion);
    window.removeEventListener('deviceorientation', this.onOrientation);
  }
}

/** Current screen rotation (portrait = 0, landscape = ±90°), in radians. */
export function screenAngle(): number {
  const angle = screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0;
  return angle * DEG;
}
