/** Path Guppy still jumps out at people in Folk Valley. Everything is made ready while you walk, so the fright is instant. */
import * as THREE from 'three';
import { SCARE_FACE_SVG } from '../../ui/scareFace';
import type { ActorView } from '../core/types';
import { REGIONS, ROADS } from '../core/layout';
import { settings } from '../ui/settings';
import { G, bark, d2, flag, groundY, isFree, pick, questDone, questLive, setFlag, sfx } from './core';

const VALLEY = REGIONS.find((r) => r.id === 'folkvalley')!;
const PATH = ROADS[1].pts;
/* ── the face: a slow drawing, made into a plain picture in advance ── */
let face: { el: HTMLDivElement; tall: boolean; w: number } | null = null, drawing = false;
const tall = () => innerHeight > innerWidth;
function prepare() {
  if (typeof document === 'undefined' || drawing) return;
  const w = Math.min(1600, innerWidth), h = Math.round((w * innerHeight) / Math.max(1, innerWidth)), t = tall();
  if (face && face.tall === t && Math.abs(face.w - w) < 64) return;
  drawing = true;
  const img = new Image(), url = URL.createObjectURL(new Blob([(t ? SCARE_FACE_SVG.replace('xMidYMid slice', 'xMidYMid meet') : SCARE_FACE_SVG).replace('<svg ', `<svg width="${w}" height="${h}" `)], { type: 'image/svg+xml' }));
  img.src = url;
  img.decode().then(() => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d')?.drawImage(img, 0, 0, w, h);
    const el = document.createElement('div');
    el.className = 'scare-face';
    el.setAttribute('aria-hidden', 'true');
    el.appendChild(cv);
    face?.el.remove();
    document.body.appendChild(el);
    face = { el, tall: t, w };
  }).catch(() => undefined).finally(() => { URL.revokeObjectURL(url); drawing = false; });
}
function slam() {
  if (!face) return;
  const el = face.el;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
  setTimeout(() => {
    el.classList.remove('on');
    const f = document.createElement('div');
    f.className = 'scare-flash';
    f.style.cssText = 'position:fixed;z-index:999';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 900);
  }, settings.calm ? 500 : 1050);
  if (!settings.calm) navigator.vibrate?.([120, 40, 200, 40, 120]);
}

/* ── the fish ── */
interface Jump { v: ActorView; pos: THREE.Vector3; yaw: number; st: 'lunge' | 'wind' | 'back' | 'flee'; t: number; hit: boolean; off: () => void }
let jump: Jump | null = null, due = 30, spare: ActorView | null = null;
const V = new THREE.Vector3(), HIT = new THREE.Vector3();
const night = () => { const h = G.ctx.gfx.hour; return h > 19.5 || h < 6; };
const friend = () => flag('guppy.calm') > 0;
const onPath = (p: { x: number; z: number }) => PATH.some(([x, z], i) => { if (!i) return false; const [a, b] = PATH[i - 1], dx = x - a, dz = z - b, t = THREE.MathUtils.clamp(((p.x - a) * dx + (p.z - b) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(a + dx * t - p.x, b + dz * t - p.z) < 14; });
export function resetScare() { end(); spare?.dispose(); spare = null; due = 25 + Math.random() * 15; }
function end() {
  if (!jump) return;
  jump.off();
  jump.v.root.visible = false;
  spare = jump.v;
  jump = null;
}
export function scareNow(): boolean {
  const { ctx } = G, p = ctx.player;
  if (jump || !spare) return false;
  // right in front of the camera, a little to one side
  for (let i = 0; i < 12; i++) {
    const f = p.camYaw + (Math.random() - 0.5) * (0.5 + i * 0.25), r = 3.6 + Math.random() * 0.6;
    const x = p.pos.x + Math.sin(f) * r, z = p.pos.z + Math.cos(f) * r;
    if (!isFree(x, z, 0.5)) continue;
    const v = spare;
    spare = null;
    v.root.visible = true;
    v.setOpacity(1);
    const j: Jump = { v, pos: new THREE.Vector3(x, groundY(x, z), z), yaw: Math.atan2(p.pos.x - x, p.pos.z - z), st: 'lunge', t: 0, hit: false, off: () => undefined };
    j.off = ctx.bus.on('player:attack', ({ kind }) => { if (kind !== 'ranged' && j.st !== 'flee' && Math.hypot(j.pos.x - p.pos.x, j.pos.z - p.pos.z) < 3.4) later(j); });
    jump = j;
    slam();
    sfx('guppy_scream');
    if (!settings.calm) ctx.vfx.shake(1.1, 0.9);
    ctx.vfx.text(V.copy(j.pos).setY(j.pos.y + 2.4), 'BOO!', '#ffd24a');
    ctx.vfx.burst(V.copy(j.pos).setY(j.pos.y + 0.5), { count: 18, color: 0x4a5a3a, speed: 4, size: 0.16, life: 0.7 });
    return true;
  }
  return false;
}
/** Whacked before he got his swing in: he drops something in his hurry. */
function later(j: Jump) {
  j.st = 'flee'; j.t = 0; j.hit = true;
  sfx('squeal', j.pos);
  j.v.flash(0xffffff, 0.15);
  const n = 12 + Math.round(Math.random() * 10);
  G.ctx.arsenal.addItem('truffle', n);
  G.ctx.vfx.text(V.copy(j.pos).setY(j.pos.y + 2.4), 'EEP!', '#8fe3d0');
  say(['This is MY path! …I\'ll be back!', 'You saw nothing!', 'Gah! Not the snout!'], ['Ow! FAIR! That was FAIR!', 'Good reflexes! Keep the truffles!', 'I walked into that. Literally.']);
  setFlag('guppy.scares', flag('guppy.scares') + 1);
}
const say = (wild: string[], tame: string[]) => bark('guppy', pick(friend() ? tame : wild));

export function tickScare(dt: number) {
  const { ctx } = G, p = ctx.player;
  const near = d2(p.pos, VALLEY) < VALLEY.r + 30;
  if (near && settings.scares) {
    prepare();
    if (!spare && !jump) { const v = (spare = ctx.chars.create('pathguppy', { lod: true })); v.root.visible = false; ctx.scene.add(v.root); }
  }
  if (jump) { move(jump, dt); return; }
  if (!settings.scares || !near || !spare || !face || questDone('q2_tusks') === false && !questLive('q3_path')) return;
  if (d2(p.pos, VALLEY) > VALLEY.r || G.busy || G.event || ctx.enemies.boss || ctx.ui.menu !== 'none' || !p.alive || p.locked) return;
  due -= dt * (night() ? 2 : 1) * (onPath(p.pos) ? 1.6 : 1) * (friend() ? 0.55 : 1);
  if (due > 0) return;
  // not in the middle of somebody else's fight
  if (ctx.enemies.list.some((e) => e.alive && e.alerted && d2(e.pos, p.pos) < 25)) { due = 6; return; }
  due = scareNow() ? 70 + Math.random() * 60 : 4;
}
function move(j: Jump, dt: number) {
  const { ctx } = G, p = ctx.player, v = j.v;
  j.t += dt;
  const dx = p.pos.x - j.pos.x, dz = p.pos.z - j.pos.z, d = Math.hypot(dx, dz) || 1;
  let sp = 0, dir = 1;
  if (j.st === 'lunge') {
    j.yaw = Math.atan2(dx, dz);
    if (d > 2) sp = 7;
    if (j.t > 0.5) { j.st = 'wind'; j.t = 0; v.play('atk2H_slice', { speed: 1.05 }); sfx('telegraph', j.pos); ctx.combat.telegraph({ kind: 'circle', pos: HIT.set(j.pos.x + (dx / d) * 1.3, j.pos.y, j.pos.z + (dz / d) * 1.3).clone(), radius: 1.9 }, 0.48, 0xff5a2a, () => undefined); }
  } else if (j.st === 'wind') {
    if (j.t > 0.5) {
      j.st = 'back'; j.t = 0;
      sfx('swing_heavy', j.pos);
      if (Math.hypot(HIT.x - p.pos.x, HIT.z - p.pos.z) < 2.1 && p.pos.y - j.pos.y < 1.4) ctx.combat.deal(p, { damage: { slash: Math.max(4, p.maxHp * 0.07) }, critChance: 0, critMult: 1, statusChance: 0, stagger: 20, knockback: 7, dir: V.set(dx / d, 0, dz / d).clone(), point: p.pos.clone().setY(p.pos.y + 1), source: null, kind: 'hazard' });
      else say(['Too slow! Me, I mean.', 'Heh heh heh…'], ['Nice dodge!', 'You have been practising.']);
    }
  } else if (j.st === 'back') {
    if (j.t > 0.6) { j.st = 'flee'; j.t = 0; say(['Stay off my path…', 'Heh heh heh…', 'Boo.'], ['Got you! That one is going in the newsletter.', 'Boo! Sorry. Habit. Have a good walk.']); }
  } else {
    sp = 10; dir = -1;
    j.yaw = Math.atan2(-dx, -dz);
    v.setOpacity(Math.max(0, 1 - j.t / 1.1));
    if (j.t > 1.15) { ctx.vfx.burst(V.copy(j.pos).setY(j.pos.y + 0.7), { count: 14, color: 0x20262a, speed: 2.5, size: 0.3, life: 0.8 }); end(); return; }
  }
  if (sp) {
    const nx = j.pos.x + (dx / d) * sp * dt * dir, nz = j.pos.z + (dz / d) * sp * dt * dir;
    j.pos.set(nx, groundY(nx, nz), nz);
  }
  v.locomotion({ vx: 0, vz: sp, grounded: true });
  v.root.position.copy(j.pos);
  v.root.rotation.y = j.yaw;
  v.update(dt);
}
