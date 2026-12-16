import * as THREE from 'three';
import type { TrackingMode } from '../../state/gameStore';
import type { TrackingPreference } from '../../state/settingsStore';
import { clamp, damp, rand } from '../../utils/math';
import { MotionSensors, screenAngle } from './MotionSensors';
import { VisionTracker } from './VisionTracker';

const AX_Z = new THREE.Vector3(0, 0, 1);
/** rotates the device frame so the camera looks out of the BACK of the phone */
const DEVICE_TO_CAMERA = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);

/**
 * Decides where the camera points. Three interchangeable sources:
 *
 *  - gyro:   standard DeviceOrientation (phones with a gyroscope)
 *  - vision: VisionTracker + accelerometer (phones WITHOUT a gyroscope, e.g. Redmi 10C)
 *  - touch:  drag / arrow keys (desktop, or no sensors)
 *
 * Rotation only (3-DoF). The player stays at the origin, so meteors stay fixed in the room
 * when you turn, but walking around doesn't move you relative to them.
 */
export class OrientationController {
  mode: TrackingMode = 'touch';
  readonly sensors = new MotionSensors();
  readonly vision = new VisionTracker();

  private readonly look = { yaw: 0, pitch: 0 };
  private readonly target = new THREE.Quaternion();
  private readonly smoothed = new THREE.Quaternion();
  private readonly shakeQ = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly tmpQ = new THREE.Quaternion();
  private shake = 0;

  constructor(private readonly video: HTMLVideoElement) {}

  attach() { this.sensors.attach(); }
  detach() { this.sensors.detach(); }

  /** The mode "auto" would choose right now. */
  bestAvailableMode(cameraActive: boolean): TrackingMode {
    if (this.sensors.hasGyroscope && this.sensors.hasOrientation) return 'gyro';
    if (this.sensors.hasAccelerometer && cameraActive) return 'vision';
    return 'touch';
  }

  selectMode(preference: TrackingPreference, cameraActive: boolean) {
    const next = preference === 'auto' ? this.bestAvailableMode(cameraActive) : preference;
    if (next === 'vision' && this.mode !== 'vision') this.vision.reset();
    this.mode = next;
  }

  reset() {
    this.vision.reset();
    this.look.yaw = 0;
    this.look.pitch = 0;
  }

  /** Touch/mouse drag (only used in touch mode). Pixels are converted to angles via focal length. */
  drag(dxPx: number, dyPx: number, focalPx: number) {
    if (this.mode !== 'touch') return;
    const k = 1.2 / focalPx;
    this.look.yaw += dxPx * k;
    this.look.pitch = clamp(this.look.pitch + dyPx * k, -1.5, 1.5);
  }

  /** Keyboard look (touch mode): positive yaw = turn left, positive pitch = look up. */
  turn(yaw: number, pitch: number) {
    if (this.mode !== 'touch') return;
    this.look.yaw += yaw;
    this.look.pitch = clamp(this.look.pitch + pitch, -1.5, 1.5);
  }

  /** Camera shake (0..1), e.g. when a meteor hits. */
  addShake(amount: number) {
    this.shake = Math.max(this.shake, amount);
  }

  /** Writes the camera orientation for this frame. */
  update(dt: number, camera: THREE.Camera, fovDeg: number) {
    switch (this.mode) {
      case 'gyro':
        if (this.sensors.hasOrientation) {
          this.gyroQuaternion(this.target);
          this.smoothed.slerp(this.target, damp(30, dt));
        }
        break;
      case 'vision':
        this.vision.processFrame(this.video, fovDeg);
        this.vision.applyGravity(dt, this.sensors);
        this.smoothed.slerp(this.vision.orientation, damp(22, dt));
        break;
      case 'touch':
        this.target.setFromEuler(this.euler.set(this.look.pitch, this.look.yaw, 0, 'YXZ'));
        this.smoothed.slerp(this.target, damp(20, dt));
        break;
    }

    camera.quaternion.copy(this.smoothed);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.8);
      const s = this.shake * this.shake * 0.05;
      camera.quaternion.multiply(this.shakeQ.setFromEuler(this.euler.set(rand(-s, s), rand(-s, s), rand(-s, s))));
    }
    camera.updateMatrixWorld();
  }

  /** W3C DeviceOrientation (alpha, beta, gamma) → camera quaternion. */
  private gyroQuaternion(out: THREE.Quaternion) {
    const { alpha, beta, gamma } = this.sensors.orientation;
    out.setFromEuler(this.euler.set(beta, alpha, -gamma, 'YXZ'));
    out.multiply(DEVICE_TO_CAMERA);
    out.multiply(this.tmpQ.setFromAxisAngle(AX_Z, -screenAngle()));
  }
}
