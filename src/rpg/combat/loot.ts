/** What falls out of a defeated enemy: xp, gear xp, kill passives and pickups that fly to Kenji. */
import * as THREE from 'three';
import type { Ctx, Enemy, EnemyKind, HitInfo, Rarity } from '../core/types';
import { enemyHealth } from './damage';
import { ITEMS } from './items';
import { MODS } from './mods';
import type { Kenji } from './player';

type Orb = 'health' | 'energy' | 'ammo' | 'item' | 'mod';
interface Drop { mesh: THREE.Mesh; kind: Orb; id: string; n: number; vel: THREE.Vector3; t: number; live: boolean; floor: number }

/** Materials each kind carries, with the chance of each. */
const MATS: Partial<Record<EnemyKind, [string, number][]>> = {
  grillbot: [['scrap', 0.6], ['charcoal', 0.2]], spitter: [['scrap', 0.4], ['chilicore', 0.5]], skewerhound: [['scrap', 0.6], ['skewer', 0.3]],
  tenderizer: [['scrap', 1], ['circuit', 0.6]], bomber: [['circuit', 0.5], ['chilicore', 0.4]],
  kebabGuard: [['skewer', 0.5], ['spice', 0.35]], kebabArcher: [['skewer', 0.6], ['spice', 0.25]], kebabCaptain: [['goldleaf', 0.5], ['spice', 0.6]], tandoorGolem: [['charcoal', 1], ['goldleaf', 0.5]],
  rottenApple: [['apple', 0.7], ['cider', 0.15]], codlingDrone: [['circuit', 0.4], ['apple', 0.3]], scarecrow: [['apple', 0.6], ['rareapple', 0.15]],
  mushling: [['mushcap', 0.75]], boar: [['boarhide', 0.75]], guppyling: [['guppyscale', 0.75]],
  glitchFighter: [['pixel', 0.75]], glitchTurret: [['pixel', 0.6], ['circuit', 0.4]], nullMesh: [['polygon', 0.75]], hallCrawler: [['almondwater', 0.35], ['polygon', 0.4]],
  boss_allen: [['rareapple', 1], ['cider', 1], ['goldleaf', 1]], boss_earwhen: [['cream', 1], ['rareapple', 1]], boss_kebabking: [['goldleaf', 1], ['spice', 1], ['skewer', 1]],
  boss_pathguppy: [['guppyscale', 1]], boss_glitchcharig: [['pixel', 1], ['circuit', 1]], boss_wireframe: [['polygon', 1], ['almondwater', 1]],
};
const RARITY_W: [Rarity, number][] = [['common', 60], ['uncommon', 27], ['rare', 11.5], ['legendary', 1.5]];
const COLOR: Record<Orb, number> = { health: 0xff6a6a, energy: 0x6aa8ff, ammo: 0xffd45a, item: 0xe8c89a, mod: 0xc98bff };
const RARE_COLOR: Record<Rarity, number> = { common: 0xd8a878, uncommon: 0xd8e4ee, rare: 0xffd24a, legendary: 0xfff6c0 };
const MAX = 48;

export function rollMod(luck: number, floor = 0, rnd = Math.random): string {
  const w = RARITY_W.map(([, v], i) => (i < floor ? 0 : v * (i >= 2 ? luck : 1)));
  let r = rnd() * w.reduce((s, v) => s + v, 0);
  let k = 0;
  while (k < 3 && (r -= w[k]) > 0) k++;
  const pool = Object.values(MODS).filter((m) => m.rarity === RARITY_W[k][0]);
  return pool[Math.floor(rnd() * pool.length)].id;
}
/** Experience for a kill, from how tough the thing was. */
export function killXp(level: number, maxHp: number, boss: boolean): number {
  if (boss) return Math.round(260 + 70 * level);
  const size = Math.min(8, Math.max(0.8, maxHp / enemyHealth(55, level)));
  return Math.round((9 + 3.2 * level) * size);
}

export class Loot {
  private drops: Drop[] = [];
  private geo!: Record<Orb, THREE.BufferGeometry>;
  private mats = new Map<number, THREE.MeshStandardMaterial>();
  private group = new THREE.Group();
  private ctx!: Ctx;
  private t = 0;
  private sfxT = 0;
  constructor(private p: Kenji) {}

  init(ctx: Ctx) {
    this.ctx = ctx;
    this.geo = {
      health: new THREE.SphereGeometry(0.16, 10, 8), energy: new THREE.OctahedronGeometry(0.19), ammo: new THREE.CylinderGeometry(0.08, 0.1, 0.26, 8),
      item: new THREE.DodecahedronGeometry(0.14), mod: new THREE.BoxGeometry(0.3, 0.42, 0.05),
    };
    ctx.scene.add(this.group);
    ctx.bus.on('enemy:killed', ({ enemy, byPlayer, hit }) => { if (byPlayer) this.reward(enemy, hit); });
  }
  private mat(color: number) {
    let m = this.mats.get(color);
    if (!m) this.mats.set(color, (m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.75, roughness: 0.35, metalness: 0.3 })));
    return m;
  }
  private drop(at: THREE.Vector3, kind: Orb, id = '', n = 1) {
    let d = this.drops.find((x) => !x.live);
    if (!d) {
      if (this.drops.length >= MAX) { d = this.drops.reduce((a, b) => (a.t > b.t ? a : b)); this.collect(d); }
      else this.drops.push((d = { mesh: new THREE.Mesh(), kind, id, n, vel: new THREE.Vector3(), t: 0, live: false, floor: 0 }));
    }
    const color = kind === 'item' ? RARE_COLOR[ITEMS[id]?.rarity ?? 'common'] : kind === 'mod' ? RARE_COLOR[MODS[id].rarity] : COLOR[kind];
    d.kind = kind; d.id = id; d.n = n; d.t = 0; d.live = true;
    d.mesh.geometry = this.geo[kind];
    d.mesh.material = this.mat(color);
    d.mesh.position.set(at.x, at.y + 0.9, at.z);
    d.floor = this.ctx.physics.floorAt(at.x, at.z, at.y + 1).y;
    const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 2.5;
    d.vel.set(Math.cos(a) * s, 4 + Math.random() * 3, Math.sin(a) * s);
    this.group.add(d.mesh);
  }

  private reward(e: Enemy, hit: HitInfo) {
    const p = this.p, ars = p.ars, lv = e.level, boss = e.isBoss;
    const xp = killXp(lv, e.maxHp, boss);
    p.addXp(xp);
    const gun = hit.kind === 'ranged';
    ars.addGearXp('suit', xp * 1.2);
    ars.addGearXp(gun ? 'ranged' : 'melee', xp * 1.5);
    ars.addGearXp(gun ? 'melee' : 'ranged', xp * 0.35);
    p.gainEnergy(2);
    // what the suit and sets do with a kill
    const suit = ars.equipped.suit;
    if (suit === 'suit_classic') p.combat.heal(p, p.maxHp * 0.03);
    if (suit === 'suit_kebabking') p.buffs.add('divineRight', 'Divine Right', '👑', 12, { damage: 0.03 }, 10);
    if (ars.special('setHarvest')) p.buffs.add('harvest', 'Harvest Festival', '🧺', 3, {});

    const luck = (ars.stat('suit', 'lootLuck') || 1) * (e.elite ? 1.5 : 1), at = e.pos;
    const size = boss ? 12 : e.elite ? 3 : 1;
    if (boss || Math.random() < 0.75) this.drop(at, 'item', 'truffle', Math.max(1, Math.round((2 + lv * 0.5) * size * luck * (0.7 + Math.random() * 0.6))));
    if (boss || Math.random() < 0.4 * luck) this.drop(at, 'item', 'slop', Math.max(1, Math.round((3 + lv * 0.25) * size * (0.7 + Math.random() * 0.6))));
    for (const [id, c] of MATS[e.kind] ?? []) if (boss || Math.random() < c * 0.7 * luck) this.drop(at, 'item', id, boss ? 5 + Math.floor(Math.random() * 4) : e.elite ? 2 : 1);
    const modChance = boss ? 1 : e.elite ? 0.4 : 0.035 * luck;
    for (let i = boss ? 2 : 1; i > 0; i--) if (Math.random() < modChance) this.drop(at, 'mod', rollMod(luck, boss ? (i === 2 ? 2 : 1) : e.elite ? 1 : 0));
    if (boss ? Math.random() < 0.6 : e.elite && Math.random() < 0.04 * luck) this.drop(at, 'item', 'supercharger');
    if (boss ? Math.random() < 0.6 : e.elite && Math.random() < 0.04 * luck) this.drop(at, 'item', 'polarizer');
    if (!boss && Math.random() < 0.015 * luck) this.drop(at, 'item', 'potion');
    const need = p.hp < p.maxHp * 0.6 ? 0.2 : 0.07;
    if (boss || Math.random() < need) this.drop(at, 'health');
    if (boss || Math.random() < 0.12) this.drop(at, 'energy');
    const sc = ars.special('auraScavenger');
    if (boss || Math.random() < (p.reserve < p.mag * 2 ? 0.3 : 0.14) + 0.1 * sc) this.drop(at, 'ammo');
  }

  private collect(d: Drop) {
    const p = this.p;
    d.live = false;
    d.mesh.removeFromParent();
    const food = p.ars.equipped.suit === 'suit_classic' ? 2 : 1;
    if (d.kind === 'health') p.combat.heal(p, p.maxHp * 0.08 * food);
    else if (d.kind === 'energy') p.gainEnergy(20);
    else if (d.kind === 'ammo') p.ranged.addAmmo(0.2);
    else if (d.kind === 'item') p.ars.addItem(d.id, d.n);
    else p.ars.addMod(d.id);
    if (this.sfxT <= 0) {
      this.sfxT = 0.07;
      this.ctx.audio.sfx(d.kind === 'mod' ? 'toast_rare' : d.kind === 'health' ? 'heal' : d.id === 'truffle' ? 'coin' : 'pickup', { volume: d.kind === 'health' ? 0.3 : 0.45 });
    }
  }
  update(dt: number) {
    this.t += dt;
    this.sfxT -= dt;
    const p = this.p;
    for (const d of this.drops) {
      if (!d.live) continue;
      d.t += dt;
      const m = d.mesh.position;
      const dx = p.pos.x - m.x, dy = p.pos.y + 0.8 - m.y, dz = p.pos.z - m.z, dist = Math.hypot(dx, dy, dz);
      // an orb you have no use for waits on the ground
      const wanted = d.kind !== 'health' || p.hp < p.maxHp;
      if (p.alive && wanted && d.t > 0.45 && dist < (d.t > 20 ? 400 : 4.5)) {
        if (dist < 0.9 || dist > 40) { this.collect(d); continue; }
        const k = Math.min(dist, (9 + d.t * 3) * dt) / dist;
        m.x += dx * k; m.y += dy * k; m.z += dz * k;
      } else {
        d.vel.y -= 16 * dt;
        m.addScaledVector(d.vel, dt);
        const rest = d.floor + 0.35;
        if (m.y < rest) { m.y = rest + Math.sin(this.t * 3 + d.mesh.id) * 0.06; d.vel.set(0, 0, 0); }
        // don't leave anything behind for good
        if (d.t > 90) this.collect(d);
      }
      d.mesh.rotation.y += dt * 2.6;
      if (d.kind === 'mod' && Math.random() < dt * 6) this.p.vfx.emit(m, { tile: 7, count: 1, color: 0xd8a8ff, size: [0.05, 0.1], speed: [0.3, 1], life: [0.4, 0.8], gravity: -2, add: true, gain: 2, area: 0.3 });
    }
  }
}
