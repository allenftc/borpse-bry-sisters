import * as THREE from 'three';
import type { ActorView, AnimName } from '../../core/types';

const LOOPS = /idle|walk|run|sprint|strafe|Loop|cast/i;
/**
 * A floating untextured figure: flat grey facets under glowing edges. `setDetail(2|1|0)` strips polygons off it
 * as the fight goes on.
 */
export class WireframeView implements ActorView {
  root = new THREE.Group();
  height = 2.2; radius = 0.7;
  private body = new THREE.Group();
  private parts: { g: THREE.Group; kind: 'head' | 'torso' | 'arm' | 'hand'; side: number }[] = [];
  private skin = new THREE.MeshStandardMaterial({ color: 0x777b80, roughness: 0.55, metalness: 0.2, flatShading: true, transparent: true, emissive: 0x000000 });
  private wire = new THREE.LineBasicMaterial({ color: 0x3fe8ff, transparent: true });
  private geos: THREE.BufferGeometry[] = [];
  private t = 0; private act = ''; private at = 0; private dur = 1; private loop = false; private hold = false;
  private flashT = 0; private detail = -1;

  constructor() {
    this.root.add(this.body);
    for (const [kind, side] of [['torso', 0], ['head', 0], ['arm', 1], ['arm', -1], ['hand', 1], ['hand', -1]] as const) {
      const g = new THREE.Group(); this.body.add(g); this.parts.push({ g, kind, side });
    }
    this.setDetail(2);
  }
  setDetail(d: number) {
    if (d === this.detail) return;
    this.detail = d;
    for (const g of this.geos) g.dispose();
    this.geos.length = 0;
    const ico = (r: number) => (d > 0 ? new THREE.IcosahedronGeometry(r, d - 1) : new THREE.BoxGeometry(r * 1.5, r * 1.5, r * 1.5));
    for (const p of this.parts) {
      p.g.clear();
      let geo: THREE.BufferGeometry;
      if (p.kind === 'torso') geo = d > 0 ? new THREE.CylinderGeometry(0.52, 0.16, 0.95, 3 + d * 3, d) : new THREE.ConeGeometry(0.55, 1, 4);
      else if (p.kind === 'head') geo = ico(0.34);
      else if (p.kind === 'arm') geo = new THREE.CylinderGeometry(0.11, 0.07, 0.75, 3 + d * 2, 1).translate(0, -0.38, 0);
      else geo = ico(0.19);
      const edges = new THREE.EdgesGeometry(geo, 1);
      this.geos.push(geo, edges);
      const m = new THREE.Mesh(geo, this.skin); m.castShadow = true;
      p.g.add(m, new THREE.LineSegments(edges, this.wire));
    }
  }
  play(name: AnimName, o: { loop?: boolean; hold?: boolean; speed?: number } = {}) {
    if (this.act === name && (o.loop ?? LOOPS.test(name))) return this.dur;
    this.act = name; this.at = 0; this.loop = o.loop ?? LOOPS.test(name); this.hold = !!o.hold;
    this.dur = (name.startsWith('death') ? 1.6 : 1) / (o.speed || 1);
    return this.loop ? Infinity : this.dur;
  }
  stop() { this.act = ''; this.hold = false; }
  locomotion() {}
  attach() {}
  slotPos(_s: unknown, out: THREE.Vector3) { return out.copy(this.root.position).setY(this.root.position.y + 1.3 * this.root.scale.y); }
  flash() { this.flashT = 0.12; }
  tint(color: number, k: number) { this.wire.color.set(k > 0 ? color : 0x3fe8ff); }
  setOpacity(a: number) { this.skin.opacity = a; this.wire.opacity = a; this.root.visible = a > 0.01; }
  setTalking() {}
  lookAt() {}
  update(dt: number) {
    this.t += dt; this.at += dt;
    let u = this.act ? Math.min(1, this.at / this.dur) : 0;
    if (this.act && !this.loop && !this.hold && u >= 1) { this.act = ''; u = 0; }
    this.flashT -= dt;
    this.skin.emissive.setScalar(this.flashT > 0 ? 0.8 : 0);
    const t = this.t, dead = this.act.startsWith('death'), atk = /atk|punch|throw|summon|cast|taunt/.test(this.act);
    const raise = atk ? Math.sin(Math.min(1, u * 1.1) * Math.PI) : 0, spin = this.act.includes('spin') ? t * 14 : 0;
    this.body.position.y = Math.sin(t * 2.1) * 0.08;
    this.body.rotation.y = spin;
    for (const p of this.parts) {
      const g = p.g, k = dead ? u : 0;
      if (p.kind === 'torso') { g.position.set(0, 1.15 - k * 0.8, 0); g.rotation.set(raise * -0.25, t * 0.4, k * 1.2); }
      else if (p.kind === 'head') { g.position.set(Math.sin(t * 1.3) * 0.03 + k * 0.9, 1.98 + Math.sin(t * 2.6) * 0.04 - k * 1.6, 0); g.rotation.set(k * 4, t * (this.detail ? 0.3 : 1.5), 0); }
      else if (p.kind === 'arm') { g.position.set(p.side * (0.62 + k * 0.8), 1.5 - k * 1.3, 0); g.rotation.set(-raise * 2.4 + Math.sin(t * 2 + p.side) * 0.12, 0, p.side * (0.25 + raise * 0.5 + k * 2)); }
      else { g.position.set(p.side * (0.82 + raise * 0.15 + k * 1.2), 0.62 + raise * 1.5 + Math.sin(t * 3 + p.side) * 0.07 - k * 0.5, raise * 0.55); g.rotation.set(t * 1.4, t * 1.1 * p.side, 0); }
    }
  }
  dispose() { for (const g of this.geos) g.dispose(); this.skin.dispose(); this.wire.dispose(); }
}
