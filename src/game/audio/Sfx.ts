import * as THREE from 'three';
import { clamp } from '../../utils/math';

/**
 * Synthesised sound effects (Web Audio, no audio files).
 * Positional sounds are panned left/right based on where they are relative to the camera.
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private listener: THREE.Camera | null = null;
  private readonly tmp = new THREE.Vector3();

  constructor(private readonly isEnabled: () => boolean) {}

  /** Browsers only allow audio after a user gesture: call this from a tap/click handler. */
  unlock() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch {
      this.ctx = null;
    }
  }

  setListener(camera: THREE.Camera) { this.listener = camera; }

  // ---- game sounds -------------------------------------------------------
  laser(gun: 0 | 1) { this.tone('sawtooth', 1500, 180, 0.14, 0.06, gun ? 0.3 : -0.3, 0, 2600); }
  wingmanShot(at: THREE.Vector3) { this.tone('square', 900, 300, 0.08, 0.03, this.panFor(at)); }
  hitTick(at: THREE.Vector3) { this.tone('square', 320, 90, 0.06, 0.04, this.panFor(at)); }
  explosion(size: number, at: THREE.Vector3) {
    const pan = this.panFor(at), dur = 0.45 + size * 0.5;
    this.noise(dur, 0.35 + size * 0.2, 2200, 90, pan);
    this.tone('sine', 120, 35, dur, 0.4, pan);
  }
  shieldHit() { this.noise(0.7, 0.9, 600, 80); this.tone('triangle', 70, 30, 0.5, 0.8); }
  warning(urgent: boolean) { const f = urgent ? 1320 : 990; this.tone('sine', f, f, 0.09, 0.06); }
  nova() { this.tone('sawtooth', 60, 900, 0.9, 0.25, 0, 0, 1800); }
  missileLaunch(at: THREE.Vector3) { this.noise(0.4, 0.15, 3000, 400, this.panFor(at)); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone('triangle', f, f, 0.25, 0.12, 0, i * 0.09)); }
  chime() { [784, 988, 1175, 1568].forEach((f, i) => this.tone('sine', f, f, 0.3, 0.1, 0, i * 0.07)); }

  // ---- building blocks ---------------------------------------------------
  private get active() { return !!(this.ctx && this.master && this.isEnabled()); }

  private panFor(at: THREE.Vector3): number {
    if (!this.listener) return 0;
    const p = this.tmp.copy(at).applyMatrix4(this.listener.matrixWorldInverse);
    return clamp(p.x / (Math.abs(p.z) + Math.abs(p.x) + 0.001), -1, 1);
  }

  private output(pan: number): AudioNode {
    const ctx = this.ctx!;
    if (!ctx.createStereoPanner) return this.master!;
    const panner = ctx.createStereoPanner();
    panner.pan.value = clamp(pan, -1, 1);
    panner.connect(this.master!);
    return panner;
  }

  private envelope(gain: GainNode, t: number, peak: number, dur: number) {
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, peak: number, pan = 0, delay = 0, lowpass = 0) {
    if (!this.active) return;
    const ctx = this.ctx!, t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const gain = ctx.createGain();
    this.envelope(gain, t, peak, dur);
    let node: AudioNode = osc;
    if (lowpass) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      osc.connect(filter);
      node = filter;
    }
    node.connect(gain).connect(this.output(pan));
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private noise(dur: number, peak: number, f0: number, f1: number, pan = 0) {
    if (!this.active || !this.noiseBuffer) return;
    const ctx = this.ctx!, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const gain = ctx.createGain();
    this.envelope(gain, t, peak, dur);
    src.connect(filter).connect(gain).connect(this.output(pan));
    src.start(t);
    src.stop(t + dur);
  }
}
