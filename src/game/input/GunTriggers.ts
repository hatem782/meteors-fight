export type GunSide = 0 | 1; // 0 = left cannon, 1 = right cannon

/**
 * Trigger state for the two cannons.
 *
 * A gun fires while any pointer holds it (FIRE button or a finger on that half of the screen),
 * while Space is held (both guns), or once for a quick tap: a tap shorter than one frame still
 * leaves a `pending` shot, so it is never lost.
 */
export class GunTriggers {
  keyboard = false;
  private readonly held: [Set<number>, Set<number>] = [new Set(), new Set()];
  private readonly pending: [boolean, boolean] = [false, false];
  private readonly pointerGun = new Map<number, GunSide>();

  press(gun: GunSide, pointerId: number) {
    this.pointerGun.set(pointerId, gun);
    this.held[gun].add(pointerId);
    this.pending[gun] = true;
  }

  release(pointerId: number) {
    const gun = this.pointerGun.get(pointerId);
    if (gun !== undefined) this.held[gun].delete(pointerId);
    this.pointerGun.delete(pointerId);
  }

  releaseAll() {
    this.held[0].clear();
    this.held[1].clear();
    this.pointerGun.clear();
    this.pending[0] = this.pending[1] = false;
    this.keyboard = false;
  }

  isHeld(gun: GunSide) {
    return this.held[gun].size > 0;
  }

  wantsToFire(gun: GunSide) {
    return this.held[gun].size > 0 || this.keyboard || this.pending[gun];
  }

  /** Call after a shot was fired, to use up a pending tap. */
  consumeTap(gun: GunSide) {
    this.pending[gun] = false;
  }
}
