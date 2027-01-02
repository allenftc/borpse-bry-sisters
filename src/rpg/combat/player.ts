import * as THREE from 'three';
import { ANCHORS, realmAt, type AnchorId } from '../core/layout';
import type { ActorView, AnimName, Combatant, Ctx, DamageMap, HealthClass, HitInfo, HitResult, PlayerApi, StatusInstance } from '../core/types';
import { abilitiesOf, clearSummons } from './abilities';
import { Loot } from './loot';
import { Anim } from './anim';
import type { ArsenalX } from './arsenal';
import { Buffs } from './buffs';
import { CameraRig, wrap } from './camera';
import type { CombatX } from './combat';
import { usable, useItem } from './consumables';
import { levelFromXp, MAX_LEVEL, scale, xpForLevel } from './damage';
import { GEAR, levelDamage } from './gear';
import { GearView } from './gearView';
import { playerHooks } from './hooks';
import { Melee } from './melee';
import { Ranged } from './ranged';
import { chillFactor } from './status';
import { Tasks } from './tasks';
import type { FuId } from './troutfu';
import type { VfxX } from './vfx';

export type Mode = 'move' | 'slide' | 'roll' | 'bullet' | 'mantle' | 'slam' | 'hurt' | 'cast' | 'dead' | 'swim';
interface Saved { xp: number; x: number; z: number; yaw: number; hp: number; energy: number; ammo: Record<string, { mag: number; res: number }>; mode: 'melee' | 'ranged'; shrines: string[]; rest: string }
const RUN = 7.2, SPRINT = 10.4, AIM = 3.7, SNEAK = 2.7, G = 25;

/** Kenji: body, movement and everything he carries. Melee, shooting, camera and abilities live in their own files. */
export class Kenji implements PlayerApi {
  name = 'Kenji';
  id = 1;
  faction = 'pig' as const;
  healthClass: HealthClass = 'flesh';
  isPlayer = true;
  isBoss = false;
  level = 1;
  pos = new THREE.Vector3(ANCHORS.start.x, 12, ANCHORS.start.z);
  vel = new THREE.Vector3();
  yaw = Math.PI;
  radius = 0.4; height = 1.45;
  hp = 120; maxHp = 120; shield = 60; maxShield = 60; armor = 60;
  alive = true;
  statuses: StatusInstance[] = [];
  view!: ActorView;
  stamina = 100; maxStamina = 100; energy = 50; maxEnergy = 100; xp = 0;
  combo = 0; comboMult = 1; comboTime = 0;
  camYaw = Math.PI; camPitch = -0.15;
  aiming = false; locked = false; sneaking = false;
  weaponMode: 'melee' | 'ranged' = 'melee';
  ammo = 0; mag = 0; reserve = 0; reloading = false;
  quick: { id: string; count: number } | null = null;

  ctx!: Ctx;
  ars!: ArsenalX;
  combat!: CombatX;
  vfx!: VfxX;
  saved!: Saved;
  rig = new CameraRig(this);
  melee = new Melee(this);
  ranged = new Ranged(this);
  gear = new GearView(this);
  anim = new Anim(this);
  buffs = new Buffs();
  tasks = new Tasks();
  loot = new Loot(this);
  mode: Mode = 'move';
  grounded = true;
  /** Direction the stick asks for, in the world. Zero length when idle. */
  wish = new THREE.Vector3();
  zoom = false;
  /** Hard to see (wireframe suit). Enemies past 3 m should ignore him. */
  invisible = false;
  shakeScale = 1;
  /** Seconds of automatic parries left (River Monk). */
  autoParry = 0;
  /** Set during finishers. */
  invSwing = false;
  sinceDodge = 9;
  hang = 0;
  /** Trout-Fu moves learned, by level. */
  fu: Partial<Record<FuId, number>> = {};
  /** The slam in progress is a Belly Flop. */
  flopping = false;
  critNext = 0;
  private god = 0;
  private iframes = 0;
  private modeT = 0;
  private modeDur = 0;
  private airT = 0;
  private jumps = 0;
  private airDash = 0;
  private wallKicks = 0;
  private glideT = 0;
  private gliding = false;
  private jumpBuf = 0;
  private slideBuf = 0;
  private wall = new THREE.Vector3();
  private wallT = 0;
  /** Just after a wall kick the stick can't drag you straight back. */
  private kickT = 0;
  private sprintT = 0;
  private sprinting = false;
  private staminaWait = 0;
  private shieldWait = 0;
  private combatT = 0;
  private regenT = 0;
  private stepT = 0;
  private spin = 0;
  private lean = 0;
  private yawTo = Math.PI;
  private perfectT = 0;
  private cds: Record<string, number> = {};
  private drive = new THREE.Vector3();
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();
  private fallFrom = 0;
  private version = -1;
  private lastBacon = 0;
  private gravyT = 0;
  private deadT = 0;
  private tmp = new THREE.Vector3();
  private qa = new THREE.Quaternion();
  private qb = new THREE.Quaternion();
  private safe = new THREE.Vector3();
  private safeT = 0;
  private wet = false;
  private _inv = false;

  get invulnerable() { return this._inv || this.god > 0 || this.invSwing; }
  set invulnerable(v: boolean) { this._inv = v; }
  get canAct() { return this.alive && !this.locked && (this.mode === 'move' || this.mode === 'slide' || this.mode === 'bullet'); }
  get canMelee() { return this.canAct && this.mode !== 'bullet' && !this.melee.blocking; }
  get canShoot() { return this.canAct && !this.melee.busy && !this.melee.blocking; }
  get inCombat() { return this.combatT > 0; }

  init(ctx: Ctx) {
    this.ctx = ctx;
    this.ars = ctx.arsenal as ArsenalX;
    this.combat = ctx.combat as CombatX;
    this.vfx = ctx.vfx as VfxX;
    this.saved = ctx.save.section<Saved>('player', () => ({ xp: 0, x: ANCHORS.start.x, z: ANCHORS.start.z, yaw: ANCHORS.start.yaw, hp: 1, energy: 0.5, ammo: {}, mode: 'melee', shrines: ['shrine_farm'], rest: '' }));
    this.view = ctx.chars.create('kenji');
    ctx.scene.add(this.view.root);
    ctx.combat.register(this);
    this.combat.hooks = playerHooks(this);
    this.xp = this.saved.xp;
    this.sync(true);
    this.loot.init(ctx);
    this.teleport(this.saved.x, this.saved.z, this.saved.yaw);
    ctx.bus.on('game:start', () => {
      this.xp = this.saved.xp;
      this.sync(true);
      this.hp = Math.max(1, this.maxHp * THREE.MathUtils.clamp(this.saved.hp, 0.25, 1));
      this.energy = this.maxEnergy * this.saved.energy;
      this.setMode(this.saved.mode);
      // interiors are rebuilt on entry, so a save made inside starts at the door
      const far = this.saved.x > 2000;
      const a = far ? ANCHORS[this.saved.x > 7000 ? 'i5South' : 'backroomsPortal'] : this.saved;
      this.teleport(a.x, a.z, far ? 0 : this.saved.yaw);
    });
    ctx.bus.on('save', () => {
      const s = this.saved;
      s.xp = this.xp; s.hp = this.alive ? this.hp / this.maxHp : 1; s.energy = this.energy / this.maxEnergy; s.mode = this.weaponMode; s.yaw = this.yaw;
      s.x = this.safe.x; s.z = this.safe.z;
    });
    const found = (id: string) => { if (id.startsWith('shrine') || id in ANCHORS) { if (!this.saved.shrines.includes(id)) this.saved.shrines.push(id); this.saved.rest = id; } };
    ctx.bus.on('shrine:found', (e) => found(e.id));
    ctx.bus.on('rest', (e) => found(e.id));
    ctx.bus.on('enemy:alert', () => { this.combatT = Math.max(this.combatT, 4); });
    ctx.bus.on('menu', (e) => { if (e.menu !== 'none') { ctx.input.release(); this.zoom = false; } });
  }

  /* ── stats ── */
  private sync(full = false) {
    this.version = this.ars.version;
    const st = (k: Parameters<ArsenalX['stat']>[1]) => this.ars.stat('suit', k);
    const h = this.hp / this.maxHp, s = this.maxShield ? this.shield / this.maxShield : 0, e = this.energy / this.maxEnergy;
    this.level = levelFromXp(this.xp);
    this.maxHp = st('health') || 120;
    this.maxShield = st('shield') || 60;
    this.maxEnergy = st('energy') || 100;
    this.maxStamina = st('stamina') || 100;
    this.hp = full ? this.maxHp : this.alive ? Math.max(1, h * this.maxHp) : 0;
    this.shield = full ? this.maxShield : s * this.maxShield;
    this.energy = full ? this.maxEnergy : e * this.maxEnergy;
    this.stamina = Math.min(this.stamina, this.maxStamina);
    if (full) this.stamina = this.maxStamina;
    this.ranged.sync();
    this.gear.refresh();
    this.pickQuick();
  }
  playerLevel() { return levelFromXp(this.xp); }
  /** 0..1 into the current level. */
  levelProgress() { const l = this.playerLevel(); return l >= MAX_LEVEL ? 1 : (this.xp - xpForLevel(l)) / (xpForLevel(l + 1) - xpForLevel(l)); }
  addXp(n: number) {
    const was = this.playerLevel();
    this.xp += Math.max(0, n) * (this.ars.stat('suit', 'xpGain') || 1);
    const now = this.playerLevel();
    if (now === was) return;
    this.sync();
    if (this.alive) { this.hp = this.maxHp; this.shield = this.maxShield; }
    this.vfx.ring(this.pos, 4, 0xffe08a, 0.7);
    this.vfx.emit(this.tmp.copy(this.pos), { tile: 7, count: 24, color: 0xffd870, color2: 0xfff4d0, size: [0.05, 0.14], speed: [1.5, 5], life: [0.6, 1.3], gravity: -2, drag: 1.4, add: true, gain: 2, dir: new THREE.Vector3(0, 1, 0), spread: 0.8 });
    this.ctx.audio.sfx('levelUp');
    this.ctx.bus.emit('player:level', { level: now });
  }
  strength() { return this.ars.stat('suit', 'abilityStrength') || 1; }
  duration() { return this.ars.stat('suit', 'abilityDuration') || 1; }
  range() { return this.ars.stat('suit', 'abilityRange') || 1; }
  /** Scale a level-1 ability hit by level, strength and a share of how modded the melee weapon is. */
  power(base: DamageMap): DamageMap {
    const ms = this.ars.stats('melee');
    let raw = 0;
    for (const k of ['blunt', 'pierce', 'slash', 'heat', 'cold', 'shock', 'toxin']) raw += ms?.base[k] ?? 0;
    const modded = ms && raw ? (ms.v.damage ?? raw) / (raw * levelDamage(this.level)) : 1;
    // abilities keep pace with enemy health, which climbs faster than bare weapon damage
    return scale(base, this.strength() * levelDamage(this.level) * (1 + (this.level - 1) * 0.09) * (1 + Math.max(0, modded - 1) * 0.4), {});
  }
  gainEnergy(n: number) { this.energy = Math.min(this.maxEnergy, this.energy + n); }
  noteCombat() { this.combatT = 5; }
  noteNoise() { this.sneakNoise = 1; this.combatT = Math.max(this.combatT, 1.5); }
  /** Spikes when shooting; enemies may read it. */
  sneakNoise = 0;
  chest(o: THREE.Vector3) { return o.set(this.pos.x, this.pos.y + 1, this.pos.z); }
  turnTo(y: number, now = false) { this.yawTo = y; if (now) this.yaw = wrap(this.yaw + wrap(y - this.yaw) * 0.65); }
  setMode(m: 'melee' | 'ranged') {
    if (this.weaponMode === m) return;
    this.weaponMode = m;
    this.ranged.cancelReload();
    this.gear?.refresh();
    this.ctx.audio.sfx('swap', { volume: 0.4 });
  }
  /** Called on perfect dodges and parries. */
  perfect() {
    this.critNext = 4;
    const r = this.ars.special('perfectRoast');
    if (r) this.buffs.add('perfectRoast', 'Perfect Roast', '🍖', 6, { attackSpeed: 0.1 * r, fireRate: 0.1 * r, speed: 0.1 * r });
    if (this.ars.equipped.suit === 'suit_rivermonk') {
      this.melee.addCombo(8);
      for (const c of this.combat.query(this, this.pos, 6)) this.combat.applyStatus(c, 'cold', 0, this, 3);
      this.vfx.ring(this.pos, 6, 0xa8dcf4, 0.5);
    }
  }
  /** Be untouchable for a moment. */
  shielded(sec: number) { this.god = Math.max(this.god, sec); }

  /* ── placement ── */
  teleport(x: number, z: number, yaw = this.yaw) {
    const ph = this.ctx?.physics;
    const g = ph ? ph.floorAt(x, z, ph.heightAt(x, z) + 1).y : 12;
    this.pos.set(x, g + 0.05, z);
    this.safe.copy(this.pos);
    this.vel.set(0, 0, 0);
    this.yaw = this.yawTo = this.camYaw = yaw;
    this.camPitch = -0.15;
    this.fallFrom = this.pos.y;
    if (this.mode !== 'dead') this.mode = 'move';
    this.melee.cancel();
    this.rig.snap();
    this.place(0);
  }
  restore() {
    const dead = !this.alive;
    this.alive = true;
    this.statuses.length = 0;
    this.combat.cleanse(this);
    this.buffs.clear();
    this.sync(true);
    this.ranged.refill();
    this.combo = 0; this.comboMult = 1;
    this.combatT = 0;
    this.cds = {};
    this.ctx.gfx.setLowHealth?.(0);
    if (!dead) return;
    this.mode = 'move';
    this.view.setOpacity?.(1);
    this.anim.stop();
    this.anim.play('getUp', 0.9);
    this.shielded(3);
    this.ctx.bus.emit('player:respawn', {});
  }
  /** Back on your trotters at the nearest shrine you have found. Returns its anchor id. */
  respawn(): string {
    let best: AnchorId = 'start', bd = Infinity;
    const inside = this.pos.x > 2000, here = realmAt(this.pos.x, this.pos.z);
    for (const id of this.saved.shrines) {
      const a = ANCHORS[id as AnchorId];
      if (!a || (!inside && realmAt(a.x, a.z) !== here)) continue;
      const d = Math.hypot(a.x - this.pos.x, a.z - this.pos.z);
      if (d < bd) { bd = d; best = id as AnchorId; }
    }
    if (!inside && bd === Infinity) best = here === 'puyallup' ? 'i5North' : here === 'kebab' ? 'kebabHole' : 'start';
    if (inside) best = this.saved.shrines.includes('shrine_gened') ? 'shrine_gened' : 'start';
    this.restore();
    const a = ANCHORS[best];
    this.teleport(a.x + Math.sin(a.yaw) * 3, a.z + Math.cos(a.yaw) * 3, a.yaw + Math.PI);
    return best;
  }

  /* ── being hit ── */
  preHit(hit: HitInfo): HitInfo | null {
    if (this.god > 0 || this.invSwing || this.mode === 'dead') return null;
    if (hit.kind !== 'status' && hit.kind !== 'hazard' && this.iframes > 0) {
      if (this.perfectT > 0) {
        this.perfectT = 0;
        this.ctx.hitStop(0.55, 0.22);
        this.vfx.text(this.chest(this.tmp).setY(this.pos.y + 1.7), 'PERFECT', '#bfe9ff');
        this.vfx.ring(this.pos, 3, 0xcfeeff, 0.5);
        this.ctx.audio.sfx('perfectDodge');
        this.gainEnergy(6);
        this.melee.addCombo(3);
        this.iframes = Math.max(this.iframes, 0.35);
        this.perfect();
        this.ctx.bus.emit('player:dodge', { perfect: true });
      }
      return null;
    }
    if (this.ars.equipped.suit === 'suit_wireframe' && hit.kind !== 'status' && Math.random() < 1 / 6) { this.vfx.text(this.chest(this.tmp).setY(this.pos.y + 1.7), 'NOCLIP', '#9fe8ff'); return null; }
    if (this.ars.equipped.suit === 'suit_silicone' && hit.kind !== 'status' && Math.random() < 1 / 5) { this.vfx.text(this.chest(this.tmp).setY(this.pos.y + 1.7), 'BOING', '#8ff0dc'); return null; }
    if (this.autoParry > 0 && hit.source && hit.kind !== 'status' && hit.kind !== 'hazard') {
      const was = this.melee.blocking;
      this.melee.blocking = true;
      this.yaw = this.yawTo = Math.atan2(-hit.dir.x, -hit.dir.z);
      const r = this.melee.guard(hit);
      this.melee.blocking = was;
      if (!r) return null;
    }
    const h = this.melee.guard(hit);
    if (!h) return null;
    const armor = this.buffs.sum('armor'), taken = Math.max(0.1, 1 + this.buffs.sum('taken'));
    this.armor = Math.max(0, (this.ars.stat('suit', 'armor') || 0) * (1 + armor));
    return taken === 1 ? h : { ...h, damage: scale(h.damage, taken, {}) };
  }
  onHit(hit: HitInfo, res: HitResult) {
    this.shieldWait = this.ars.equipped.suit === 'suit_tesla' ? 2.6 : 3.6;
    if (hit.kind !== 'status') this.combatT = 6;
    if (res.total <= 0) return;
    const f = Math.min(1, res.total / (this.maxHp + this.maxShield));
    this.ctx.bus.emit('player:hit', { amount: res.total, hit });
    if (hit.kind === 'status') return;
    // marinade gate: when it pops you get a beat to react
    if (this.shield <= 0 && this.hp > this.maxHp * 0.35 && f > 0.1) this.shielded(0.35);
    this.ctx.gfx.hurtFlash?.(Math.min(1, 0.25 + f * 2.5));
    this.ctx.vfx.shake(0.18 + f * 1.3, 0.35);
    this.ctx.audio.sfx('hurt', { volume: 0.5 + f });
    this.view.flash?.(0xff8060, 0.1);
    if (hit.tags?.includes('blocked')) { this.vel.addScaledVector(hit.dir, 2); return; }
    const heavy = hit.stagger >= 40 || hit.knockback >= 9;
    if ((heavy || (hit.stagger >= 15 && !this.melee.busy)) && this.mode !== 'cast' && this.alive && !this.buffs.has('unstoppable')) {
      this.melee.cancel();
      this.enter('hurt', heavy ? 0.65 : 0.26);
      this.anim.play(heavy ? 'knockdown' : Math.random() < 0.5 ? 'hitA' : 'hitB', heavy ? 0.65 : 0.3);
      this.vel.set(hit.dir.x * hit.knockback, heavy ? 4 : this.vel.y, hit.dir.z * hit.knockback);
      if (heavy) { this.grounded = false; this.god = Math.max(this.god, 0.5); }
    } else this.vel.addScaledVector(hit.dir, hit.knockback * 0.35);
  }
  /** Saved My Bacon. */
  cheatDeath(): boolean {
    const r = this.ars.special('lastBacon');
    if (!r || this.lastBacon > 0) return false;
    this.lastBacon = 120 - r * 15;
    this.hp = this.maxHp * 0.25;
    this.shielded(2.2);
    this.vfx.text(this.chest(this.tmp).setY(this.pos.y + 1.8), 'SAVED MY BACON', '#ffb0a0');
    this.combat.explode(this, this.pos.clone(), 6, { damage: this.power({ blunt: 60 }), critChance: 0, critMult: 1, statusChance: 0, stagger: 80, knockback: 10, kind: 'ability' });
    return true;
  }
  onDeath(hit: HitInfo) {
    this.melee.cancel();
    clearSummons();
    this.tasks.clear();
    this.buffs.clear();
    this.mode = 'dead';
    this.deadT = 0;
    this.autoParry = 0;
    this.invisible = this.invSwing = false;
    this.rig.target = null;
    this.ctx.hitStop(0.9, 0.25);
    this.anim.play('deathA', 1.3, 'full', true);
    this.ctx.audio.sfx('death');
    this.ctx.bus.emit('player:death', { hit });
  }

  /* ── movement verbs ── */
  enter(m: Mode, dur = 0) {
    if (this.mode === 'slide' && m !== 'slide') this.anim.stop();
    this.mode = m;
    this.modeT = 0;
    this.modeDur = dur;
    this.spin = 0;
  }
  private spend(n: number): boolean {
    if (!this.inCombat) return true;
    if (this.stamina < Math.min(n, 8)) { this.ctx.audio.sfx('noStamina', { volume: 0.4 }); return false; }
    this.stamina = Math.max(0, this.stamina - n);
    this.staminaWait = 0.7;
    return true;
  }
  private jump() {
    const c = this.ctx;
    if (this.mode === 'swim') { this.vel.y = 8; this.enter('move'); this.grounded = false; this.jumps = 1; this.jumpBuf = 0; c.audio.sfx('splash', { pos: this.pos }); return; }
    const low = this.mode === 'slide' || (this.grounded && c.input.down('slide'));
    if (low && (this.grounded || this.airT < 0.15)) { this.bulletJump(); return; }
    if (this.grounded || this.airT < 0.12) {
      this.vel.y = 9;
      this.grounded = false;
      this.airT = 1;
      this.jumpBuf = 0;
      this.anim.play('jumpStart', 0.35);
      c.audio.sfx('jump', { volume: 0.5 });
      this.vfx.dust(this.pos, 3);
      c.bus.emit('player:move', { kind: 'jump' });
      return;
    }
    if (this.wallT > 0 && this.wallKicks < 4) {
      this.wallKicks++;
      const n = this.wall, into = Math.min(0, this.wish.x * n.x + this.wish.z * n.z), along = this.tmp.copy(this.wish).addScaledVector(n, -into).multiplyScalar(5);
      this.kickT = 0.28;
      this.vel.set(n.x * 7.5 + along.x, 9.2, n.z * 7.5 + along.z);
      this.jumpBuf = this.wallT = 0;
      this.jumps = 0;
      this.turnTo(Math.atan2(this.vel.x, this.vel.z), true);
      this.anim.play('jumpStart', 0.35);
      c.audio.sfx('wallKick', { volume: 0.6 });
      this.vfx.dust(this.pos, 6);
      c.bus.emit('player:move', { kind: 'jump' });
      return;
    }
    if (this.jumps < 1) {
      this.jumps++;
      this.jumpBuf = 0;
      this.vel.y = 8.6;
      if (this.wish.lengthSq() > 0.1) { const s = Math.max(RUN, Math.hypot(this.vel.x, this.vel.z)); this.vel.x = this.wish.x * s; this.vel.z = this.wish.z * s; }
      this.spin = 1;
      this.glideT = Math.min(this.glideT, 1.5);
      if (this.mode === 'bullet') this.enter('move');
      this.anim.play('jumpStart', 0.3);
      c.audio.sfx('doubleJump', { volume: 0.5 });
      this.vfx.ring(this.pos, 1.1, 0xe8e0d0, 0.3);
      c.bus.emit('player:move', { kind: 'doubleJump' });
    }
  }
  private bulletJump() {
    const c = this.ctx;
    if (!this.spend(14)) return;
    this.jumpBuf = 0;
    const d = this.rig.dir, sp = 20 * Math.min(1.35, this.ars.stat('suit', 'speed') || 1);
    const p = Math.max(this.camPitch + 0.22, 0.24);
    const flat = Math.cos(Math.min(1.35, p)) * sp, yaw = this.camYaw;
    this.vel.set(Math.sin(yaw) * flat, Math.sin(Math.min(1.35, p)) * sp * 0.92, Math.cos(yaw) * flat);
    this.pos.y += 0.08;
    this.grounded = false;
    this.airT = 1;
    this.jumps = 0;
    this.enter('bullet', 0.62);
    this.turnTo(yaw, true);
    this.yaw = yaw;
    this.anim.play('jumpStart', 0.5);
    this.iframes = Math.max(this.iframes, 0.18);
    c.audio.sfx('bulletJump');
    this.vfx.ring(this.pos, 2, 0xe8dcc0, 0.35);
    this.vfx.dust(this.pos, 14);
    c.vfx.shake(0.16, 0.25);
    c.bus.emit('player:move', { kind: 'bulletJump' });
    const r = this.ars.special('launchPad');
    if (r) {
      this.combat.explode(this, this.pos.clone(), 4.5, { damage: this.power({ blunt: 20 + 12 * r }), critChance: 0.1, critMult: 2, statusChance: 0.3, stagger: 40, knockback: 7, kind: 'ability', tags: ['quiet'] });
      this.buffs.add('launchPad', 'Launched', '🚀', 5, { damage: 0.1 * r });
    }
    void d;
  }
  /** Seconds into the roll. */
  get rolled() { return this.mode === 'roll' ? this.modeT : 0; }
  endRoll() { if (this.mode === 'roll') this.enter('move'); }
  aboveGround() { return this.pos.y - this.ctx.physics.floorAt(this.pos.x, this.pos.z, this.pos.y).y; }
  /** Up, off the ground, from a move. */
  launch(v: number) { this.vel.y = v; this.pos.y += 0.06; this.grounded = false; this.airT = 1; this.jumps = 0; }
  coolDown(sec: number) { for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - sec); }
  private dodge() {
    const c = this.ctx;
    if (this.mode === 'swim') return;
    if (!this.grounded) { if (this.airDash > 0) return; this.airDash++; }
    if (!this.spend(17)) return;
    this.melee.cancel();
    this.ranged.cancelReload();
    const d = this.drive.copy(this.wish);
    const still = d.lengthSq() < 0.05;
    if (still) d.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    d.normalize();
    this.enter('roll', this.grounded ? 0.46 : 0.34);
    // a proper roll, whichever way he goes; with no direction given he rolls backwards
    const face = still ? this.yaw : Math.atan2(d.x, d.z);
    this.turnTo(face, true);
    this.yaw = face;
    this.anim.play(still ? 'dodgeB' : 'dodgeF', this.modeDur + 0.05);
    const k = this.ars.stat('suit', 'dodge') || 1;
    this.iframes = 0.3 * k;
    this.perfectT = 0.2 * k;
    this.sinceDodge = 0;
    if (!this.grounded) this.vel.y = Math.max(this.vel.y, 1.5);
    else this.vfx.dust(this.pos, 5);
    c.audio.sfx('dodge', { volume: 0.6 });
    c.bus.emit('player:dodge', { perfect: false });
    c.bus.emit('player:move', { kind: 'dodge' });
  }
  private startSlide() {
    const sp = Math.hypot(this.vel.x, this.vel.z);
    const k = Math.min(14.5, Math.max(sp * 1.22, sp + 2.4));
    if (sp > 0.1) { this.vel.x *= k / sp; this.vel.z *= k / sp; }
    this.enter('slide');
    this.slideBuf = 0;
    this.anim.loop('slide');
    this.ctx.audio.sfx('slide', { volume: 0.5 });
    this.ctx.bus.emit('player:move', { kind: 'slide' });
  }
  startSlam(flop = false) {
    if (this.aboveGround() < (flop ? 0.85 : 1)) return;
    this.enter('slam');
    this.flopping = flop;
    this.fallFrom = this.pos.y;
    this.vel.set(this.vel.x * 0.3, 3, this.vel.z * 0.3);
    this.ctx.audio.sfx('whooshBig', { pos: this.pos });
    if (!flop) { this.anim.play('atk1H_jumpChop', 0.9, 'full', true); return; }
    const t = this.rig.target ?? this.nearest(9);
    if (t) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, l = Math.hypot(dx, dz) || 1, v = Math.min(9, l * 2.2); this.vel.x = (dx / l) * v; this.vel.z = (dz / l) * v; this.turnTo(Math.atan2(dx, dz), true); }
    else { this.vel.x = this.wish.x * 8; this.vel.z = this.wish.z * 8; }
    this.vel.y = 4.5;
    this.fallFrom = this.pos.y + 0.6;
    this.anim.play('flop', 0.8, 'full', true);
  }
  /** Look for a ledge ahead, knee to just over head height. */
  private tryMantle(): boolean {
    if (this.wish.lengthSq() < 0.2 || this.wallT <= 0) return false;
    if (this.wish.x * this.wall.x + this.wish.z * this.wall.z > -0.4) return false;
    const x = this.pos.x - this.wall.x * 0.85, z = this.pos.z - this.wall.z * 0.85;
    const f = this.ctx.physics.floorAt(x, z, this.pos.y + 1.5);
    const up = f.y - this.pos.y;
    if (!f.c || up < 0.5 || up > 2.05) return false;
    // and nothing overhead: a roof is not a ledge
    this.tmp.set(this.pos.x, this.pos.y + 0.5, this.pos.z);
    if (this.ctx.physics.raycast(this.tmp, UP, up + 0.3) < up + 0.25) return false;
    // a ledge is open above its top: anything in the way is a wall to climb through
    this.tmp.set(this.pos.x, f.y + 0.3, this.pos.z);
    MANTLE_DIR.set(-this.wall.x, 0, -this.wall.z).normalize();
    if (this.ctx.physics.raycast(this.tmp, MANTLE_DIR, 0.85) < 0.85) return false;
    // room to stand?
    this.tmp.set(x, f.y + 0.3, z);
    if (this.ctx.physics.raycast(this.tmp, UP, this.height) < this.height - 0.05) return false;
    this.from.copy(this.pos);
    this.to.set(x, f.y + 0.02, z);
    this.enter('mantle', 0.2 + up * 0.09);
    this.turnTo(Math.atan2(-this.wall.x, -this.wall.z), true);
    this.anim.play('jumpStart', this.modeDur + 0.1);
    this.vel.set(0, 0, 0);
    this.ctx.audio.sfx('mantle', { volume: 0.4 });
    return true;
  }

  /* ── abilities and snacks ── */
  abilityStates() {
    const eff = this.ars.stat('suit', 'abilityEfficiency') || 1;
    return abilitiesOf(this.ars.equipped.suit).map((a) => {
      const cost = Math.round(a.cost * Math.max(0.25, 2 - eff)), cd = this.cds[a.id] ?? 0, active = !!a.toggle && this.buffs.has(a.toggle);
      return { id: a.id, name: a.name, icon: a.icon, cost, cd, ready: cd <= 0 && (active || this.energy >= cost), active };
    });
  }
  castAbility(i: number): boolean {
    const a = abilitiesOf(this.ars.equipped.suit)[i], st = this.abilityStates()[i];
    if (!a || !this.canAct && this.mode !== 'roll' || this.locked || !this.alive) return false;
    if (st.active && a.toggle) { this.buffs.remove(a.toggle); this.cds[a.id] = 1; return true; }
    if (!st.ready) {
      this.ctx.audio.sfx('denied', { volume: 0.4 });
      if (st.cd <= 0) this.vfx.text(this.chest(this.tmp).setY(this.pos.y + 1.7), 'NO ENERGY', '#a9c4ff');
      return false;
    }
    this.melee.cancel();
    if (this.mode === 'slide' || this.mode === 'bullet') this.enter('move');
    if (a.cast(this) === false) return false;
    this.energy -= st.cost;
    this.cds[a.id] = a.cd;
    this.ctx.bus.emit('player:ability', { id: a.id });
    if (this.ars.special('setRoyal')) {
      const t = this.rig.target ?? this.rig.best(this.ctx, 0.6, 30);
      this.tasks.times(3, 0.08, (k) => {
        const from = this.chest(new THREE.Vector3()).add(new THREE.Vector3((k - 1) * 0.5, 0.9, 0));
        const d = t?.alive ? new THREE.Vector3(t.pos.x, t.pos.y + t.height * 0.6, t.pos.z).sub(from).normalize() : this.rig.dir.clone();
        this.combat.projectile({ from, vel: d.multiplyScalar(34), homing: 4, life: 2, source: this, mesh: this.gear.shot('skewer'), trail: 0.06, pierce: 1, hit: { damage: this.power({ pierce: 24, heat: 10 }), critChance: 0.25, critMult: 2, statusChance: 0.3, stagger: 14, knockback: 2, kind: 'ability' } });
      });
    }
    return true;
  }
  /** Freeze into a cast pose; `fn` fires at the release. */
  channel(anim: AnimName, sec: number, fn: () => void, at = 0.45) {
    this.enter('cast', sec);
    this.turnTo(this.camYaw, true);
    this.anim.play(anim, sec);
    this.tasks.after(sec * at, () => { if (this.alive) fn(); });
  }
  private pickQuick() {
    const s = this.ars.saved;
    if (!s.quick || !this.ars.count(s.quick)) s.quick = usable(this.ars)[0] ?? s.quick;
    this.quick = s.quick ? { id: s.quick, count: this.ars.count(s.quick) } : null;
  }
  /** Next consumable in the quick slot. */
  cycleQuick(dir = 1): string | null {
    const l = usable(this.ars);
    if (!l.length) return null;
    const i = l.indexOf(this.ars.saved.quick);
    this.ars.saved.quick = l[(i + dir + l.length) % l.length];
    this.pickQuick();
    return this.ars.saved.quick;
  }
  /** Eat or drink something. Without an id, the quick slot. */
  consume(id = this.quick?.id): boolean {
    if (!id || !this.alive || this.mode === 'dead') return false;
    const ok = useItem(this, id);
    this.pickQuick();
    return ok;
  }

  /* ── frame ── */
  update(dt: number, ctx: Ctx) {
    const i = ctx.input, menu = ctx.ui.menu !== 'none';
    i.blocked = menu || this.locked;
    i.wantLock = !menu;
    if (menu && i.locked) i.release();
    if (this.version !== this.ars.version || this.level !== levelFromXp(this.xp)) this.sync();
    if (dt <= 0) return;
    this.rig.look(dt, ctx);
    const m = i.move(), fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    this.wish.set(fx * m.y - fz * m.x, 0, fz * m.y + fx * m.x);
    this.timers(dt);
    this.tasks.update(dt);
    this.buffs.update(dt);
    if (this.alive && !this.locked) this.intents(dt);
    if (!this.alive) { this.dead(dt); return; }
    this.loot.update(dt);
    this.melee.update(dt);
    this.ranged.update(dt);
    this.move(dt);
    this.animate(dt);
  }
  private timers(dt: number) {
    const dec = (v: number) => (v > 0 ? v - dt : v);
    this.god = dec(this.god); this.iframes = dec(this.iframes); this.perfectT = dec(this.perfectT); this.jumpBuf = dec(this.jumpBuf); this.slideBuf = dec(this.slideBuf);
    this.wallT = dec(this.wallT); this.kickT = dec(this.kickT); this.combatT = dec(this.combatT); this.critNext = dec(this.critNext); this.lastBacon = dec(this.lastBacon); this.autoParry = dec(this.autoParry); this.hang = dec(this.hang); this.sneakNoise = Math.max(0, this.sneakNoise - dt * 2);
    this.sinceDodge += dt;
    for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] = Math.max(0, this.cds[k] - dt);
    if (!this.alive) return;
    if (this.staminaWait > 0) this.staminaWait -= dt;
    else this.stamina = Math.min(this.maxStamina, this.stamina + dt * (this.melee.blocking ? 6 : this.inCombat ? 26 : 60));
    if (this.shieldWait > 0) this.shieldWait -= dt;
    else if (this.shield < this.maxShield) this.shield = Math.min(this.maxShield, this.shield + dt * this.maxShield * (this.inCombat ? 0.16 : 0.32));
    else if (this.shield > this.maxShield) this.shield = Math.max(this.maxShield, this.shield - dt * this.maxShield * 0.03);
    let regen = this.buffs.sum('regen') + this.ars.special('auraRegen') * 0.0015 + (this.inCombat ? 0 : 0.012);
    const gh = this.buffs.get('harvest');
    if (gh) regen += 0.02;
    if (regen > 0 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * regen * dt);
    this.gainEnergy(dt * (0.5 + this.ars.special('auraSiphon') * 0.15 + this.buffs.sum('energyRegen')));
    if ((this.regenT += dt) > 0.25) { this.regenT = 0; this.ctx.gfx.setLowHealth?.(THREE.MathUtils.clamp(1 - this.hp / this.maxHp / 0.35, 0, 1)); }
  }
  private intents(dt: number) {
    const i = this.ctx.input;
    const wasAim = this.aiming;
    this.aiming = i.down('aim') && this.canAct && !this.melee.blocking && (!this.melee.busy || this.melee.cancellable) && (this.grounded || this.mode === 'bullet' || this.mode === 'move');
    if (this.aiming && this.melee.busy) this.melee.cancel();
    if (!this.aiming) this.zoom = false;
    if (wasAim !== this.aiming) { this.gear.refresh(); if (!this.aiming && this.ranged.since < 9) this.ranged.charge = 0; }
    if (i.pressed('swap')) { this.melee.cancel(); this.setMode(this.weaponMode === 'melee' ? 'ranged' : 'melee'); }
    if (i.pressed('quick')) this.consume();
    for (let k = 0; k < 4; k++) if (i.pressed(ABIL[k])) this.castAbility(k);
    if (i.pressed('jump')) this.jumpBuf = 0.14;
    if (i.pressed('slide')) this.slideBuf = 0.25;
    if (i.pressed('dodge') && (this.canAct || (this.mode === 'hurt' && this.modeT > 0.2)) && this.mode !== 'bullet') this.dodge();
    if (this.jumpBuf > 0 && (this.canAct || this.mode === 'swim') && (!this.melee.busy || this.melee.cancellable)) { this.melee.cancel(); this.jump(); }
    void dt;
  }
  private slope = new THREE.Vector3();
  private downhill() {
    const ph = this.ctx.physics, e = 0.6, { x, z } = this.pos, y = this.pos.y + 0.4;
    return this.slope.set(ph.floorAt(x - e, z, y).y - ph.floorAt(x + e, z, y).y, 0, ph.floorAt(x, z - e, y).y - ph.floorAt(x, z + e, y).y).multiplyScalar(1 / (2 * e));
  }
  private move(dt: number) {
    const ctx = this.ctx, i = ctx.input, v = this.vel, c = this.combat;
    this.modeT += dt;
    const speedK = (this.ars.stat('suit', 'speed') || 1) * (1 + this.buffs.sum('speed')) * chillFactor(this);
    const wl = Math.min(1, this.wish.length());
    // water
    const wy = ctx.world.waterAt(this.pos.x, this.pos.z), ground = ctx.physics.floorAt(this.pos.x, this.pos.z, this.pos.y + 0.3).y;
    const depth = wy === null || wy === undefined ? 0 : wy - ground, under = wy === null || wy === undefined ? -1 : wy - this.pos.y;
    const inWater = under > 0.1;
    if (inWater && !this.wet && v.y < -3) { this.splash(wy!, 1 + Math.min(2, -v.y * 0.1)); }
    this.wet = inWater;
    if (depth > 1.15 && under > 0.75 && this.mode !== 'swim' && v.y < 2) { this.melee.cancel(); this.enter('swim'); this.aiming = false; }

    let grav = G, target = 0, accel = this.grounded ? 62 : 24, free = true;
    const sneakWas = this.sneaking;
    this.sneaking = false;
    const wasGliding = this.gliding;
    this.gliding = false;
    switch (this.mode) {
      case 'swim': {
        if (depth < 1.05) { this.enter('move'); break; }
        target = (i.down('sprint') ? 5.4 : 4) * speedK;
        accel = 12;
        grav = 0;
        v.y += ((wy! - 1.02 - this.pos.y) * 9 - v.y * 5) * dt;
        if ((this.stepT -= dt * (0.6 + wl)) <= 0 && wl > 0.1) { this.stepT = 0.5; this.splash(wy!, 0.5); }
        break;
      }
      case 'roll': {
        const f = this.modeT / this.modeDur, s = (this.grounded ? 13 : 14.5) * (1 - f * f * 0.55) * Math.min(1.3, speedK);
        v.x = this.drive.x * s;
        v.z = this.drive.z * s;
        free = false;
        if (!this.grounded) grav = 9;
        if (this.modeT >= this.modeDur) { this.enter('move'); this.sprintT = i.down('dodge') ? 2 : this.sprintT; }
        break;
      }
      case 'bullet': {
        grav = this.modeT < 0.35 ? 8 : 15;
        accel = 7;
        target = Math.max(RUN, Math.hypot(v.x, v.z));
        this.spin += dt / this.modeDur;
        if (this.modeT > this.modeDur) this.enter('move');
        break;
      }
      case 'slide': {
        const d = this.downhill(), sp = Math.hypot(v.x, v.z);
        if (this.grounded) { v.x += d.x * 17 * dt; v.z += d.z * 17 * dt; }
        const s2 = Math.hypot(v.x, v.z), fr = Math.max(0, s2 - (this.grounded ? 5.2 : 0.5) * dt);
        if (s2 > 0.01) { v.x *= fr / s2; v.z *= fr / s2; }
        // steer a little
        if (wl > 0.1) { const a = Math.atan2(v.x, v.z), b = Math.atan2(this.wish.x, this.wish.z), n = a + THREE.MathUtils.clamp(wrap(b - a), -1.6 * dt, 1.6 * dt); v.x = Math.sin(n) * fr; v.z = Math.cos(n) * fr; }
        free = false;
        if (this.grounded && sp > 5 && (this.stepT -= dt) <= 0) {
          this.stepT = 0.07;
          this.vfx.dust(this.pos, 2);
        }
        const gs = this.ars.special('gravySlide');
        if (gs && (this.gravyT -= dt) <= 0 && this.grounded) { this.gravyT = 0.16; this.gravy(gs); }
        if (sp < 3 || !i.down('slide') || (!this.grounded && this.airT > 0.5)) this.enter('move');
        break;
      }
      case 'mantle': {
        const f = Math.min(1, this.modeT / this.modeDur), up = 1 - (1 - f) ** 2, fw = THREE.MathUtils.smoothstep(f, 0.35, 1);
        this.pos.set(this.from.x + (this.to.x - this.from.x) * fw, this.from.y + (this.to.y - this.from.y) * up, this.from.z + (this.to.z - this.from.z) * fw);
        if (f >= 1) { this.enter('move'); this.grounded = true; v.set(this.wish.x * 4, 0, this.wish.z * 4); }
        return;
      }
      case 'slam':
        grav = 90;
        free = false;
        v.y = Math.max(v.y, -34);
        v.x *= 1 - 3 * dt;
        v.z *= 1 - 3 * dt;
        break;
      case 'hurt': free = false; if (this.grounded) { v.x *= Math.max(0, 1 - 7 * dt); v.z *= Math.max(0, 1 - 7 * dt); } if (this.modeT >= this.modeDur && this.grounded) this.enter('move'); break;
      case 'cast': target = 0; accel = 40; if (this.modeT >= this.modeDur) this.enter('move'); break;
      default: {
        const crouch = i.down('slide') && this.grounded;
        const sp = Math.hypot(v.x, v.z);
        if ((this.slideBuf > 0 || (crouch && this.airT > 0.3)) && this.grounded && sp > 4.6 && !this.melee.busy && !this.aiming) { this.startSlide(); break; }
        this.sneaking = crouch;
        const busy = this.aiming || this.melee.blocking || this.sneaking || this.ranged.since < 0.5;
        // sprint comes by itself when you keep going; the key makes it immediate
        if (wl > 0.8 && !busy && !this.melee.busy) this.sprintT += dt; else this.sprintT = 0;
        const key = i.down('sprint') || (i.down('dodge') && this.sinceDodge < 30 && this.sprintT > 0.2);
        this.sprinting = this.sprintT > 0 && (key || (!this.inCombat && this.sprintT > 0.7) || this.sprintT > 2) && (!this.inCombat || this.stamina > 2);
        if (this.sprinting && this.inCombat) { this.stamina = Math.max(0, this.stamina - 7 * dt); this.staminaWait = 0.4; }
        target = (this.sneaking ? SNEAK : this.aiming ? AIM : this.melee.blocking ? 2.8 : this.sprinting ? SPRINT : RUN) * speedK;
        if (inWater) target *= 1 - Math.min(0.55, under * 0.5);
        // backpedalling is slower
        if ((this.aiming || this.rig.target) && i.move().y < -0.3) target *= 0.8;
      }
    }
    if (this.melee.busy) {
      const dr = this.melee.drive, f = this.melee.facing;
      if (this.mode !== 'slide') {
        free = false;
        const k = this.grounded ? 1 : 0.8, s = (dr ?? 0) * k;
        const keep = Math.exp(-dt * 16);
        v.x = s ? f.x * s : v.x * keep + this.wish.x * 1.6 * (1 - keep);
        v.z = s ? f.z * s : v.z * keep + this.wish.z * 1.6 * (1 - keep);
        // never lunge off the far side of the target
      }
    }
    if (this.kickT > 0) accel = 3;
    if (free) {
      const tx = this.wish.x * target, tz = this.wish.z * target, dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz);
      const a = (wl < 0.05 && this.grounded ? 46 : !this.grounded && wl < 0.05 ? 3 : accel) * dt;
      if (d > 0) { const k = Math.min(1, a / d); v.x += dx * k; v.z += dz * k; }
    }
    // glide: hold aim in the air
    if (!this.grounded && this.mode !== 'slam' && this.mode !== 'swim') {
      this.airT += dt;
      if (i.down('aim') && this.airT > 0.15 && this.glideT < 3.2 && v.y < 3 && this.mode !== 'hurt') {
        this.gliding = true;
        this.glideT += dt;
        grav *= 0.2;
        if (v.y < -2.2) v.y += (-2.2 - v.y) * Math.min(1, dt * 8);
        if (!wasGliding) { ctx.bus.emit('player:move', { kind: 'glide' }); ctx.audio.sfx('glide', { volume: 0.3 }); }
      }
      if (this.hang > 0) grav *= 0.35;
    }
    v.y = Math.max(-46, v.y - grav * dt);
    const was = this.grounded, vy = v.y;
    if (!was) this.fallFrom = Math.max(this.fallFrom, this.pos.y);
    const r = ctx.physics.move(this.pos, v, this.radius, this.height, dt, was && this.mode !== 'swim');
    // other bodies: gentle push, so nobody stands inside a boss
    if (this.mode !== 'roll' && !this.invSwing) for (const o of c.combatants) {
      if (o === this || !o.alive || Math.abs(o.pos.y - this.pos.y) > 1.6) continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz), m = this.radius + o.radius;
      if (d < m && d > 1e-3) { const k = Math.min(m - d, 6 * dt); this.pos.x += (dx / d) * k; this.pos.z += (dz / d) * k; }
    }
    if (r.wall) { this.wall.copy(r.wall); this.wallT = 0.16; }
    this.grounded = r.grounded && this.mode !== 'swim';
    if (this.grounded) {
      if (!was) this.landed(-vy);
      this.airT = 0; this.jumps = 0; this.airDash = 0; this.wallKicks = 0; this.glideT = 0;
      this.fallFrom = this.pos.y;
      if ((this.safeT += dt) > 1) { this.safeT = 0; if (!inWater) this.safe.copy(this.pos); }
    } else if ((this.mode === 'move' || this.mode === 'bullet') && this.wallT > 0.1 && v.y < 6) this.tryMantle();
    if (this.mode === 'move' && this.grounded && this.wallT > 0.1 && this.jumpBuf > 0) this.tryMantle();
    this.bounds();
    // footsteps
    const sp = Math.hypot(v.x, v.z);
    if (this.grounded && this.mode === 'move' && sp > 1.2) {
      this.stepT -= dt * sp;
      if (this.stepT <= 0) {
        this.stepT = this.sprinting ? 2.7 : 2.1;
        ctx.audio.sfx(inWater ? 'splashStep' : 'step', { pos: this.pos, volume: this.sneaking ? 0.08 : this.sprinting ? 0.4 : 0.28, pitch: 0.92 + Math.random() * 0.16 });
        if (inWater) this.splash(wy!, 0.35);
        else if (this.sprinting) this.vfx.dust(this.pos, 2);
      }
    }
    if (sneakWas !== this.sneaking && !this.anim.busy) this.anim.stop();
  }
  private splash(y: number, k: number) {
    this.tmp.set(this.pos.x, y + 0.05, this.pos.z);
    this.vfx.emit(this.tmp, { tile: 6, count: 10 * k, color: 0xe6f4fa, size: [0.03, 0.08], speed: [1.5 * k + 0.5, 4 * k + 1], life: [0.35, 0.7], gravity: 13, dir: UP, spread: 0.9, stretch: true, alpha: 0.8 });
    this.vfx.ring(this.tmp, 0.9 * k + 0.4, 0xcfe6ee, 0.7);
    if (k > 0.8) this.ctx.audio.sfx('splash', { pos: this.pos, volume: 0.6 });
  }
  private landed(speed: number) {
    const fell = this.fallFrom - this.pos.y;
    if (this.mode === 'slam') { if (this.flopping) this.melee.flopLand(fell); else this.melee.slamLand(fell); this.flopping = false; this.enter('cast', 0.34); this.anim.play('jumpLand', 0.34); return; }
    if (this.mode === 'bullet') this.enter('move');
    if (this.mode === 'hurt' || this.mode === 'roll') return;
    if (speed > 19) {
      this.ctx.vfx.shake(0.42, 0.35);
      this.vfx.dust(this.pos, 16);
      this.vfx.ring(this.pos, 2.4, 0xd8ccb0, 0.4);
      this.ctx.audio.sfx('landHeavy', { pos: this.pos });
      // holding a direction or slide turns it into something useful
      if (this.slideBuf > 0 || this.ctx.input.down('slide')) return;
      this.enter('hurt', 0.28);
      this.anim.play('jumpLand', 0.4);
      this.vel.x *= 0.4; this.vel.z *= 0.4;
    } else if (speed > 6) {
      this.vfx.dust(this.pos, 4);
      this.ctx.audio.sfx('land', { pos: this.pos, volume: Math.min(0.7, speed * 0.04) });
      if (!this.melee.busy && this.ranged.charge === 0) this.anim.play('jumpLand', 0.22);
    }
  }
  /** Puddle of gravy behind a slide. */
  private gravy(rank: number) {
    const at = this.pos.clone();
    this.vfx.emit(at, { tile: 6, count: 5, color: 0x6b3d18, size: [0.05, 0.12], speed: [0.5, 2], life: [0.3, 0.6], gravity: 10 });
    const end = this.combat.telegraph({ kind: 'circle', pos: at, radius: 1.2 }, 2.5 + rank, 0x7a4a1e);
    void end;
    let n = 0;
    this.tasks.run((_, t) => {
      if (t > n * 0.5) { n++; for (const c of this.combat.query(this, at, 1.3)) this.combat.applyStatus(c, 'cold', 0, this, 1); }
      return t < 2.5 + rank;
    });
  }
  private bounds() {
    const p = this.pos;
    if (p.x < 2000) { p.x = THREE.MathUtils.clamp(p.x, -788, 788); p.z = THREE.MathUtils.clamp(p.z, -788, 788); }
    if (!Number.isFinite(p.x + p.y + p.z)) { p.copy(this.safe); this.vel.set(0, 0, 0); }
    const g = this.ctx.physics.heightAt(p.x, p.z);
    if (p.y < g - 2) { p.y = g; this.vel.y = 0; }
  }
  private dead(dt: number) {
    const was = this.deadT;
    this.deadT += dt;
    this.vel.x *= Math.max(0, 1 - 4 * dt); this.vel.z *= Math.max(0, 1 - 4 * dt);
    this.vel.y -= G * dt;
    this.grounded = this.ctx.physics.move(this.pos, this.vel, this.radius, this.height, dt, this.grounded).grounded;
    this.place(dt);
    if (was < 1.9 && this.deadT >= 1.9 && this.ctx.ui.menu === 'none') this.ctx.ui.open('death');
  }
  private animate(dt: number) {
    const v = this.vel, sp = Math.hypot(v.x, v.z);
    const strafe = this.aiming || this.ranged.since < 0.6 || (this.rig.target !== null && !this.sprinting) || this.melee.blocking;
    if (!this.melee.busy && this.mode !== 'roll' && this.mode !== 'cast' && this.mode !== 'hurt') {
      if (strafe) this.yawTo = this.camYaw;
      else if (sp > 0.6 && (this.wish.lengthSq() > 0.02 || this.mode === 'slide' || this.mode === 'bullet')) this.yawTo = Math.atan2(v.x, v.z);
    }
    const dy = wrap(this.yawTo - this.yaw), was = this.yaw;
    this.yaw = wrap(this.yaw + dy * (1 - Math.exp(-dt * (this.melee.busy ? 22 : this.aiming ? 26 : 13))));
    const turn = wrap(this.yaw - was) / Math.max(dt, 1e-3);
    this.lean = THREE.MathUtils.damp(this.lean, this.grounded && !strafe ? THREE.MathUtils.clamp(-turn * sp * 0.0035, -0.16, 0.16) : 0, 9, dt);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const swim = this.mode === 'swim';
    this.view.locomotion?.({
      vx: -v.x * c + v.z * s, vz: v.x * s + v.z * c, vy: v.y, grounded: this.grounded || swim,
      stance: this.sneaking ? 'sneak' : this.aiming || (this.weaponMode === 'ranged' && this.ranged.since < 2) ? 'aim' : this.inCombat && !this.sprinting ? (this.melee.moves.twoHand && this.weaponMode === 'melee' ? 'combat2H' : 'combat') : 'normal',
    });
    if (this.gliding && !this.melee.busy && !this.anim.busy) this.anim.loop('glide', this.aiming ? 'full' : 'full');
    else if (!this.gliding && this.anim.looping === 'glide') this.anim.stop();
    if (this.aiming && !this.gliding && !this.anim.busy && !this.reloading && this.ranged.charge === 0 && this.anim.looping === null) this.anim.loop(this.ars.equipped.ranged === 'chopstickbow' ? 'bowAim' : this.ars.equipped.ranged === 'slingshot' || this.ars.equipped.ranged === 'zapper' ? 'aim1H' : 'aim2H', 'upper');
    else if (!this.aiming && (this.anim.looping === 'aim1H' || this.anim.looping === 'aim2H' || this.anim.looping === 'bowAim')) this.anim.stop();
    this.anim.update(dt);
    this.place(dt);
  }
  /** Put the body where the physics says, with spins and leans about his middle. */
  private place(dt: number) {
    const root = this.view?.root;
    if (!root) return;
    let pitch = 0, roll = this.lean;
    if (this.mode === 'bullet') { const f = Math.min(1, this.modeT / this.modeDur); pitch = Math.atan2(Math.hypot(this.vel.x, this.vel.z), Math.max(1, this.vel.y)) * 0.85 * (1 - f * f); roll = f * Math.PI * 4; }
    else if (this.spin > 0 && this.mode === 'move') { pitch = (1 - this.spin) * Math.PI * 2; this.spin = Math.max(0, this.spin - dt / 0.36); if (this.grounded) this.spin = 0; }
    else if (this.mode === 'swim') pitch = 0.9 * Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 3);
    this.qa.setFromEuler(EUL.set(pitch, this.yaw, 0, 'YXZ'));
    if (roll) this.qa.multiply(this.qb.setFromAxisAngle(this.mode === 'bullet' ? UP : FWD, roll));
    root.quaternion.copy(this.qa);
    const mid = this.height * 0.5;
    root.position.copy(this.tmp.set(0, -mid, 0).applyQuaternion(this.qa)).add(this.pos);
    root.position.y += mid;
    if (dt > 0) this.view.update?.(dt);
  }
  lateUpdate(dt: number, ctx: Ctx) { if (dt > 0 || !ctx.paused) this.rig.place(dt, ctx); }
  /** Nearest hostile, for abilities that need a victim. */
  nearest(range: number, skip?: Set<number>): Combatant | null {
    let b: Combatant | null = null, bd = range;
    for (const c of this.combat.combatants) {
      if (!c.alive || skip?.has(c.id) || !this.combat.isHostile(this, c)) continue;
      const d = c.pos.distanceTo(this.pos) - c.radius;
      if (d < bd) { bd = d; b = c; }
    }
    return b;
  }
  get suitKind() { return GEAR[this.ars.equipped.suit]?.kind ?? 'classic'; }
}
const ABIL = ['ability1', 'ability2', 'ability3', 'ability4'] as const;
const MANTLE_DIR = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
const EUL = new THREE.Euler();

let live: Kenji | null = null;
export function createPlayer(): PlayerApi { return (live = new Kenji()); }
/** Get up at the nearest found shrine (death screen button). */
export const respawn = () => live?.respawn();
