import * as THREE from 'three';
import type { Kenji } from './player';
import { makeShot, makeWeapon, type WeaponModel } from './weapons';

/** Puts weapon models in Kenji's trotters and on his back, and answers "where is the tip". */
export class GearView {
  private made = new Map<string, WeaponModel>();
  private melee = '';
  private ranged = '';
  private mode = '';
  private hold = new Map<string, THREE.Group>();
  constructor(private p: Kenji) {}
  private model(id: string) {
    let m = this.made.get(id);
    if (!m) this.made.set(id, (m = makeWeapon(this.p.ctx.gfx, id)));
    return m;
  }
  /** A holder per slot keeps our offsets out of the way of the rig's. */
  private put(slot: 'handR' | 'handL' | 'back', obj: THREE.Object3D | null, rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0) {
    let h = this.hold.get(slot);
    if (!h) { this.hold.set(slot, (h = new THREE.Group())); this.p.view.attach?.(slot, h); }
    h.clear();
    if (!obj) return;
    obj.position.set(x, y, z);
    obj.rotation.set(rx, ry, rz);
    h.add(obj);
  }
  refresh() {
    const q = this.p.ars.equipped, a = { melee: this.p.ars.meleeModel(), ranged: q.ranged }, gun = this.p.weaponMode === 'ranged' || this.p.aiming, mode = gun ? 'r' : 'm';
    if (a.melee === this.melee && a.ranged === this.ranged && mode === this.mode) return;
    this.melee = a.melee;
    this.ranged = a.ranged;
    this.mode = mode;
    const m = this.model(a.melee), r = this.model(a.ranged);
    this.put('handR', null);
    this.put('handL', null);
    this.put('back', null);
    if (gun) {
      this.put('handR', r.r);
      const s = m.two ? 1 : 1.05;
      m.r.scale.setScalar(s);
      this.put('back', m.r, 0, 0, 2.5, 0.16, 0.22, -0.02);
    } else {
      m.r.scale.setScalar(1);
      this.put('handR', m.r);
      if (m.l) this.put('handL', m.l);
      const bow = a.ranged === 'chopstickbow' || a.ranged === 'slingshot';
      this.put('back', r.r, bow ? 0 : Math.PI / 2, bow ? Math.PI / 2 : 0, bow ? 0.6 : 0.7, 0, 0.05, -0.03);
    }
  }
  point(which: 'base' | 'tip' | 'muzzle', out: THREE.Vector3): THREE.Vector3 {
    const m = this.model(which === 'muzzle' ? this.p.ars.equipped.ranged : this.p.ars.meleeModel());
    if (!m.r.parent) return this.p.chest(out);
    m.r.updateWorldMatrix(true, false);
    return out.copy(m[which]).applyMatrix4(m.r.matrixWorld);
  }
  shot(kind: string): THREE.Object3D { return this.p.combat.projectiles.mesh('shot_' + kind, () => makeShot(this.p.ctx.gfx, kind)); }
}
