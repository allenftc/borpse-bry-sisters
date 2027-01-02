import { ABILITY_GUIDE } from '../../combat/guide';
import type { ArsenalX } from '../../combat/arsenal';
import type { GfxExtra } from '../../world/gfx';
import * as THREE from 'three';
import { REGIONS, realmAt } from '../../core/layout';
import type { Combatant, Ctx, Enemy, MenuId, StatusInstance } from '../../core/types';
import { DMG_COLOR, glyphHtml, iconSvg, isIcon, type IconName } from '../icons';
import { mapArt, toMap, MAP_PX } from '../mapArt';
import { setSetting, settings } from '../settings';
import { store } from '../store';
import { clamp, fmt, markers, ROMAN, shrines, type Marker, type Shrine } from '../util';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
type Val = string | number;
/** Extra, optional fields other tracks may expose on the player. */
interface PlayerExtra { lockTarget?: Combatant | null; lockOn?: Combatant | null; target?: Combatant | null; xpProgress?: () => number | { have: number; need: number; frac?: number }; quickMax?: number; spread?: number }

/** DOM writes only happen when a value really changed. */
class Cell {
  private v = new Map<string, Val>();
  constructor(readonly el: HTMLElement) {}
  css(k: string, v: string) { if (this.v.get(k) !== v) { this.v.set(k, v); this.el.style.setProperty(k, v); } }
  text(v: string) { if (this.v.get('#t') !== v) { this.v.set('#t', v); this.el.textContent = v; } }
  html(v: string) { if (this.v.get('#h') !== v) { this.v.set('#h', v); this.el.innerHTML = v; } }
  cls(k: string, on: boolean) { const n = on ? 1 : 0; if (this.v.get('.' + k) !== n) { this.v.set('.' + k, n); this.el.classList.toggle(k, on); } }
  attr(k: string, v: string) { if (this.v.get('@' + k) !== v) { this.v.set('@' + k, v); this.el.setAttribute(k, v); } }
  pos(x: number, y: number, extra = '') { const t = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)${extra}`; if (this.v.get('#p') !== t) { this.v.set('#p', t); this.el.style.transform = t; } }
}

const SKELETON = `
<div class="h-vig"></div>
<div class="h-plates" data-h="plates"></div>
<div class="h-ways" data-h="ways"></div>
<div class="h-dmg" data-h="dmg">${'<i></i>'.repeat(5)}</div>
<div class="h-cross" data-h="cross"><b class="dot"></b><b class="t"></b><b class="r"></b><b class="b"></b><b class="l"></b>
  <svg class="arc" viewBox="0 0 100 100"><path d="M22 66a32 32 0 0 0 56 0"/><path d="M50 82v10M44 88h12"/></svg>
  <svg class="bow" viewBox="0 0 100 100"><path d="M30 34 50 50 70 34M50 58v22M44 66h12M45 74h10"/></svg>
  <svg class="hitm" viewBox="0 0 100 100" data-h="hitm"><path d="M30 30l11 11M70 30 59 41M30 70l11-11M70 70 59 59"/></svg>
  <svg class="rel" viewBox="0 0 100 100" data-h="rel"><circle cx="50" cy="50" r="40" pathLength="100"/></svg></div>
<div class="h-lock" data-h="lock"><svg viewBox="0 0 100 100"><path d="M50 8 62 20M50 8 38 20M50 92 62 80M50 92 38 80M8 50 20 38M8 50 20 62M92 50 80 38M92 50 80 62"/></svg></div>
<div class="h-compass" data-h="compass"><div class="strip" data-h="strip"></div><div class="marks" data-h="marks"></div><div class="needle"></div><div class="where" data-h="where"></div></div>
<div class="h-bosses" data-h="bosses"></div>
<div class="h-quest" data-h="quest"></div>
<div class="h-tr">
  <div class="h-mini" data-h="mini"><div class="disc"><div class="rot" data-h="minirot"></div><div class="mmarks" data-h="mmarks"></div><div class="me">${iconSvg('player')}</div><div class="static">NO SIGNAL</div></div><div class="north" data-h="north">N</div><div class="clock" data-h="clock"></div></div>
  <div class="h-wanted" data-h="wanted"><div class="stars" data-h="stars"></div><div class="lbl">Wanted by the Crown</div></div>
  <div class="h-feed" data-h="feed"></div>
</div>
<div class="h-eye" data-h="eye"><div class="lid">${iconSvg('eye')}</div><div class="bar"><i data-h="eyebar"></i></div></div>
<div class="h-party" data-h="party"></div>
<div class="h-extra" data-h="extra"></div>
<div class="h-vitals" data-h="vitals">
  <div class="status" data-h="status"></div>
  <div class="row">
    <div class="medal" data-h="medal"><div class="face" data-h="face"></div><div class="lv"><span data-h="lv">1</span></div></div>
    <div class="bars">
      <div class="bar sh" data-h="sh"><i></i><em></em></div>
      <div class="bar hp" data-h="hp"><u></u><i></i><em></em></div>
      <div class="bar en" data-h="en"><i></i><em></em></div>
      <div class="bar st" data-h="st"><i></i></div>
    </div>
  </div>
  <div class="xpt" data-h="xpt"></div>
</div>
<div class="h-abil" data-h="abil"></div>
<div class="h-weap" data-h="weap"><div class="quick" data-h="quick"></div><div class="gun"><div class="gi" data-h="gi"></div><div class="nums"><span class="am" data-h="am"></span><span class="re" data-h="re"></span></div><div class="wn" data-h="wn"></div><div class="mag" data-h="mag"></div></div></div>
<div class="h-combo" data-h="combo"><span class="n" data-h="cn"></span><span class="x" data-h="cx"></span><i><b data-h="ct"></b></i></div>
<div class="h-prompt" data-h="prompt"><span class="keyring"><svg viewBox="0 0 40 40"><circle class="bg" cx="20" cy="20" r="18"/><circle class="fg" cx="20" cy="20" r="18" pathLength="100" data-h="hold"/></svg><kbd data-h="pkey"></kbd></span><span class="t" data-h="ptext"></span></div>
<div class="h-fps" data-h="fps"></div>`;

interface Way { el: Cell; arrow: HTMLElement; dist: Cell }
interface Plate { el: Cell; hp: Cell; sh: Cell; name: Cell; st: Cell; e: Combatant | null }
interface Boss { el: HTMLElement; hp: Cell; ghost: Cell; sh: Cell; name: Cell; pips: Cell; num: Cell; g: number; e: Enemy }

const PLATES = 9;
const DIRS: [number, string][] = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];

/** The whole in-game HUD. One update per frame, no React, nothing allocated per frame beyond strings that changed. */
export class HudDriver {
  private c!: Ctx;
  private root: HTMLElement | null = null;
  private h: Record<string, Cell> = {};
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private slow = 0;
  private tick = 0;
  private heading = 0;
  private ghost = 1;
  private ghostWait = 0;
  private strip: { el: Cell; a: number }[] = [];
  private markPool: { el: Cell; a: number; used: boolean }[] = [];
  private marks: { a: number; cls: string; html: string; d: number }[] = [];
  private miniPool: Cell[] = [];
  private ways: Way[] = [];
  private plates: Plate[] = [];
  private bosses = new Map<number, Boss>();
  private phases = new Map<number, number>();
  private bars = new Map<string, { el: HTMLElement; fill: HTMLElement; num: HTMLElement }>();
  private cdMax: number[] = [0, 0, 0, 0];
  private abilSig = '';
  private questSig = '';
  private lastXp = -1;
  private xpShown = 0;
  private xpT = 0;
  private hitT = 0;
  private hitKind = '';
  private dmg: { el: HTMLElement; t: number; dir: THREE.Vector3 }[] = [];
  private dmgI = 0;
  private fpsN = 0;
  private fpsT = 0;
  private loot = new Map<string, { el: HTMLElement; n: number; t: number }>();
  private feed: { el: HTMLElement; t: number }[] = [];
  private shr: Shrine[] = [];
  private mks: Marker[] = [];
  private bloom = 0;
  private lowFlash = 0;
  private remPx = 16;
  private miniDrawn: HTMLCanvasElement | null = null;

  init(c: Ctx) {
    this.c = c;
    const b = c.bus;
    b.on('player:hit', ({ amount, hit }) => {
      if (amount <= 0 || !this.dmg.length) return;
      const d = this.dmg[this.dmgI++ % this.dmg.length];
      d.t = 1.1;
      d.dir.copy(hit.dir).negate();
      this.lowFlash = 1;
    });
    b.on('combat:deal', ({ target, hit, res }) => {
      if (hit.source !== c.player || target.isPlayer || res.total <= 0 || hit.kind === 'status') return;
      this.hitT = res.killed ? 0.34 : 0.2;
      this.hitKind = res.killed ? 'kill' : res.crit > 0 ? 'crit' : res.blocked ? 'blk' : '';
    });
    b.on('player:attack', ({ kind }) => { if (kind === 'ranged') this.bloom = 1; });
    b.on('enemy:killed', ({ enemy, byPlayer }) => { if (byPlayer) this.addFeed(`<b>${esc(enemy.name)}</b><span>${enemy.healthClass === 'machine' ? 'scrapped' : enemy.healthClass === 'produce' ? 'juiced' : enemy.healthClass === 'digital' ? 'deleted' : 'knocked out'}</span>`, enemy.elite ? 'elite' : ''); });
    b.on('item:gain', ({ id, n }) => this.addLoot(id, n));
    b.on('boss:phase', ({ enemy, phase }) => this.phases.set(enemy.id, phase));
    addEventListener('keydown', (e) => { if (e.code === 'F3') { e.preventDefault(); setSetting('fps', !settings.fps); } });
  }
  mount(root: HTMLElement) {
    root.innerHTML = SKELETON;
    this.root = root;
    this.h = {};
    root.querySelectorAll<HTMLElement>('[data-h]').forEach((e) => (this.h[e.dataset.h!] = new Cell(e)));
    const strip = this.h.strip.el;
    this.strip = [];
    for (let a = 0; a < 360; a += 15) {
      const d = document.createElement('span');
      const n = DIRS.find((x) => x[0] === a);
      d.className = n ? (a % 90 ? 'ord' : 'card') : 'tick';
      d.innerHTML = n ? `<em>${n[1]}</em>` : '';
      strip.appendChild(d);
      this.strip.push({ el: new Cell(d), a: (a * Math.PI) / 180 });
    }
    this.markPool = [];
    this.miniPool = [];
    this.ways = [];
    this.plates = [];
    for (let i = 0; i < 4; i++) {
      const el = document.createElement('div');
      el.className = 'way';
      el.innerHTML = `<span class="ptr"></span><span class="pin">${iconSvg('quest')}</span><em></em>`;
      this.h.ways.el.appendChild(el);
      this.ways.push({ el: new Cell(el), arrow: el.querySelector('.ptr')!, dist: new Cell(el.querySelector('em')!) });
    }
    for (let i = 0; i < PLATES; i++) {
      const el = document.createElement('div');
      el.className = 'plate';
      el.innerHTML = '<div class="nm"></div><div class="sh"><i></i></div><div class="hp"><i></i></div><div class="sts"></div>';
      this.h.plates.el.appendChild(el);
      const q = (s: string) => new Cell(el.querySelector<HTMLElement>(s)!);
      this.plates.push({ el: new Cell(el), hp: q('.hp i'), sh: q('.sh i'), name: q('.nm'), st: q('.sts'), e: null });
    }
    this.dmg = [...this.h.dmg.el.children].map((e) => ({ el: e as HTMLElement, t: 0, dir: new THREE.Vector3() }));
    this.bosses.clear();
    this.bars.clear();
    for (const [id, v] of this.pendingBars) this.setBar(id, v);
    this.abilSig = this.questSig = '';
    this.miniDrawn = null;
  }
  unmount() { this.root = null; }

  private pendingBars = new Map<string, { label: string; value: number; max: number; color: string }>();
  setBar(id: string, v: { label: string; value: number; max: number; color: string } | null) {
    if (v) this.pendingBars.set(id, { ...v }); else this.pendingBars.delete(id);
    if (!this.root) return;
    let b = this.bars.get(id);
    if (!v) { b?.el.remove(); this.bars.delete(id); return; }
    if (!b) {
      const el = document.createElement('div');
      el.className = 'xbar';
      el.innerHTML = '<span></span><div><i></i></div><em></em>';
      this.h.extra.el.appendChild(el);
      b = { el, fill: el.querySelector('i')!, num: el.querySelector('em')! };
      this.bars.set(id, b);
    }
    (b.el.firstChild as HTMLElement).textContent = v.label;
    b.fill.style.transform = `scaleX(${clamp(v.value / (v.max || 1), 0, 1)})`;
    b.fill.style.background = v.color;
    b.num.textContent = v.max > 1 ? `${Math.ceil(v.value)}/${Math.ceil(v.max)}` : `${Math.round(v.value * 100)}%`;
  }
  private addFeed(html: string, cls = '') {
    if (!this.root) return;
    const el = document.createElement('div');
    el.className = `fl ${cls}`;
    el.innerHTML = html;
    this.h.feed.el.prepend(el);
    this.feed.unshift({ el, t: 3.6 });
    while (this.feed.length > 6) this.feed.pop()!.el.remove();
  }
  /** "+12 Truffle" lines that keep counting while more of the same arrives. */
  private addLoot(id: string, n: number) {
    if (!this.root || !n) return;
    const have = this.loot.get(id);
    if (have) { have.n += n; have.t = 3.2; have.el.querySelector('b')!.textContent = `+${have.n}`; have.el.classList.remove('bump'); void have.el.offsetWidth; have.el.classList.add('bump'); return; }
    const info = this.c.arsenal.itemInfo(id);
    const el = document.createElement('div');
    el.className = `fl loot r-${info.rarity}`;
    el.innerHTML = `<b>+${n}</b>${glyphHtml(info.icon)}<span>${esc(info.name)}</span>`;
    this.h.feed.el.prepend(el);
    this.loot.set(id, { el, n, t: 3.2 });
  }

  /** World point → screen px. Returns depth sign: false when behind the camera. */
  private project(p: { x: number; y: number; z: number }, out: THREE.Vector3): boolean {
    const cam = this.c.camera;
    this.v2.set(p.x, p.y, p.z).applyMatrix4(cam.matrixWorldInverse);
    const front = this.v2.z < 0;
    out.set(p.x, p.y, p.z).project(cam);
    out.x = (out.x * 0.5 + 0.5) * innerWidth;
    out.y = (-out.y * 0.5 + 0.5) * innerHeight;
    return front;
  }

  update(dt: number, menu: MenuId) {
    const r = this.root;
    if (!r) return;
    const c = this.c, p = c.player, h = this.h;
    const show = menu === 'none' && !store.s.cinematic && c.save.enabled;
    r.classList.toggle('off', !show);
    // print the map once, before it is first needed (this frame is still behind the loading veil)
    if (!mapArt.ready) mapArt.finish(c);
    if (!show) return;
    this.tick++;
    this.remPx = parseFloat(document.documentElement.style.fontSize) || 16;
    const slow = (this.slow -= dt) <= 0;
    if (slow) this.slow = 0.12;
    c.camera.updateMatrixWorld();
    c.camera.getWorldDirection(this.v);
    this.heading = Math.atan2(this.v.x, -this.v.z);

    // ── vitals ──
    const hpF = clamp(p.hp / (p.maxHp || 1), 0, 1);
    if (hpF >= this.ghost) { this.ghost = hpF; this.ghostWait = 0.5; } else if ((this.ghostWait -= dt) <= 0) this.ghost = Math.max(hpF, this.ghost - dt * 0.7);
    bar(h.hp, hpF, `${Math.ceil(p.hp)}`);
    (h.hp.el.firstElementChild as HTMLElement).style.transform = `scaleX(${this.ghost.toFixed(3)})`;
    h.hp.cls('low', hpF < 0.3);
    bar(h.sh, p.maxShield > 0 ? p.shield / p.maxShield : 0, `${Math.ceil(p.shield)}`);
    h.sh.cls('none', p.maxShield <= 0);
    bar(h.en, p.energy / (p.maxEnergy || 1), `${Math.floor(p.energy)}`);
    bar(h.st, p.stamina / (p.maxStamina || 1), '');
    h.st.cls('full', p.stamina >= p.maxStamina - 0.5);
    this.lowFlash = Math.max(0, this.lowFlash - dt * 2.2);
    r.style.setProperty('--vig', clamp(this.lowFlash * 0.55 + (hpF < 0.3 && p.alive ? (0.3 - hpF) * 2 * (0.75 + Math.sin(c.time * 5) * 0.25) : 0), 0, 1).toFixed(2));
    this.xp(dt);

    // ── crosshair & friends ──
    this.cross(dt);
    this.compass(slow);
    this.waypoints();
    this.nameplates();
    this.party();
    this.bossBars(dt);
    for (const d of this.dmg) {
      if (d.t <= 0) continue;
      d.t -= dt;
      const a = Math.atan2(d.dir.x, -d.dir.z) - this.heading;
      d.el.style.transform = `rotate(${a.toFixed(2)}rad)`;
      d.el.style.opacity = String(clamp(d.t, 0, 1));
    }
    this.mini(slow);
    this.abilities();

    // ── prompt ──
    const it = c.interact.current;
    const label = it ? (typeof it.prompt === 'string' ? it.prompt : it.prompt()) : null;
    h.prompt.cls('on', !!label);
    if (label) {
      h.ptext.text(label);
      h.pkey.text(c.input.label('interact'));
      h.prompt.cls('hold', !!it!.hold);
      h.hold.css('stroke-dashoffset', String(Math.round(100 - c.interact.holdProgress * 100)));
    }

    // ── combo ──
    const co = p.combo > 1;
    h.combo.cls('on', co);
    if (co) {
      const before = h.cn.el.textContent;
      h.cn.text(String(Math.floor(p.combo)));
      h.cx.text(`×${p.comboMult.toFixed(1)}`);
      if (before !== h.cn.el.textContent) { h.cn.el.classList.remove('hit'); void h.cn.el.offsetWidth; h.cn.el.classList.add('hit'); }
      h.ct.css('transform', `scaleX(${clamp(p.comboTime / Math.max(0.1, (this.comboMax = Math.max(p.comboTime, this.comboMax))), 0, 1).toFixed(3)})`);
      h.combo.attr('data-tier', String(Math.min(4, Math.floor(p.comboMult))));
    } else this.comboMax = 0;

    // ── feed ──
    for (let i = this.feed.length - 1; i >= 0; i--) { const f = this.feed[i]; f.t -= dt; if (f.t < 0.35) f.el.classList.add('out'); if (f.t <= 0) { f.el.remove(); this.feed.splice(i, 1); } }
    for (const [k, f] of this.loot) { f.t -= dt; if (f.t < 0.35) f.el.classList.add('out'); if (f.t <= 0) { f.el.remove(); this.loot.delete(k); } }

    // ── fps ──
    h.fps.cls('on', settings.fps);
    if (settings.fps) {
      this.fpsN++;
      const now = performance.now();
      this.fpsMax = Math.max(this.fpsMax, now - this.fpsAt); this.fpsAt = now;
      this.fpsT += dt;
      if (this.fpsT >= 0.5) {
        const g = c.gfx as typeof c.gfx & GfxExtra;
        h.fps.text(`${Math.round(this.fpsN / this.fpsT)} fps · slowest frame ${Math.round(this.fpsMax)} ms · ${g.card} · ${Math.round(g.scale * 100)}% resolution`);
        this.fpsN = this.fpsT = this.fpsMax = 0;
      }
    }
    if (slow) this.slowUpdate();
  }
  private fpsMax = 0;
  private fpsAt = 0;
  private comboMax = 0;

  private xp(dt: number) {
    const p = this.c.player, h = this.h;
    if (this.lastXp < 0) this.lastXp = p.xp;
    const d = p.xp - this.lastXp;
    if (d > 0) { this.xpShown += d; this.xpT = 2; h.xpt.text(`+${fmt(this.xpShown)} XP`); }
    this.lastXp = p.xp;
    if (this.xpT > 0) { this.xpT -= dt; if (this.xpT <= 0) this.xpShown = 0; }
    h.xpt.cls('on', this.xpT > 0);
    h.medal.css('--xp', levelFrac(this.c).toFixed(3));
    h.lv.text(String(p.playerLevel()));
  }

  private slowUpdate() {
    const c = this.c, h = this.h, p = c.player;
    const face = c.chars.portrait('kenji');
    if (face) h.face.css('background-image', `url(${face})`);
    else h.face.html(iconSvg('snout'));
    h.status.html(statusHtml(p.statuses));
    // tracked quest
    const q = c.quests.tracked();
    h.quest.cls('on', !!q);
    if (q) {
      const near = nearestObjective(q.objectives, p.pos);
      const sig = `<div class="k ${q.kind}">${{ main: 'Main quest', side: 'Side quest', bounty: 'Bounty', event: 'Event' }[q.kind]}${near !== null ? `<em>${dist(near)}</em>` : ''}</div><h4>${esc(q.title)}</h4><ul>${
        q.status === 'ready' ? `<li class="rdy">${iconSvg('ready')}<span>Return to ${esc(q.giver)}</span></li>` :
        q.objectives.filter((o, i, a) => !o.done || i >= a.findIndex((x) => !x.done) - 1).slice(0, 5).map((o) => `<li class="${o.done ? 'done' : ''}"><s></s><span>${esc(o.text)}</span>${o.need > 1 ? `<b>${Math.min(o.have, o.need)}/${o.need}</b>` : ''}</li>`).join('')}</ul>`;
      if (sig !== this.questSig) { h.quest.html(sig); this.questSig = sig; }
    }
    // weapon block
    const ar = c.arsenal;
    const id = p.weaponMode === 'ranged' ? ar.equipped.ranged : (ar as ArsenalX).melee();
    const g = ar.gear[id];
    const ranged = p.weaponMode === 'ranged';
    h.weap.cls('ranged', ranged);
    h.gi.html(glyphHtml(g?.icon ?? (ranged ? 'ranged' : 'melee')));
    h.wn.text(g?.name ?? (ranged ? 'Sidearm' : 'Tusks'));
    const qk = p.quick;
    const info = qk ? ar.itemInfo(qk.id) : null;
    h.quick.cls('empty', !qk || qk.count <= 0);
    h.quick.html(`<div class="slot">${info ? glyphHtml(info.icon) : ''}<b>${qk?.count ?? 0}</b></div><kbd>${esc(c.input.label('quick'))}</kbd>`);
    // kingdom heat
    const w = clamp(Math.round(c.quests.wanted || 0), 0, 5);
    h.wanted.cls('on', w > 0);
    if (w > 0) h.stars.html(Array.from({ length: 5 }, (_, i) => `<span class="${i < w ? 'on' : ''}">${iconSvg('star')}</span>`).join(''));
    const s = clamp(c.quests.suspicion || 0, 0, 1);
    h.eye.cls('on', s > 0.02 && w === 0);
    h.eye.cls('hot', s > 0.66);
    h.eyebar.css('transform', `scaleX(${s.toFixed(2)})`);
    h.eye.css('--s', s.toFixed(2));
    h.clock.text(clock(c.gfx.hour));
    const reg = REGIONS.find((r) => r.id === c.world.region);
    h.where.text(reg?.name ?? 'The Wilds');
    this.shr = shrines();
    this.mks = markers();
  }

  private cross(dt: number) {
    const c = this.c, p = c.player as typeof c.player & PlayerExtra, h = this.h;
    const ranged = p.weaponMode === 'ranged';
    const g = c.arsenal.gear[c.arsenal.equipped.ranged];
    const kind = `${g?.kind ?? ''} ${g?.id ?? ''}`;
    const shape = !ranged ? 'm-dot' : /bow|sling/i.test(kind) ? 'm-bow' : /launcher|cream|arc|lob|grenade/i.test(kind) ? 'm-arc' : 'm-gun';
    for (const k of ['m-dot', 'm-bow', 'm-arc', 'm-gun']) h.cross.cls(k, k === shape);
    h.cross.cls('aim', p.aiming);
    const sp = clamp(Math.hypot(p.vel.x, p.vel.z) / 9, 0, 1);
    this.bloom = Math.max(0, this.bloom - dt * 5);
    h.cross.css('--sp', ((p.aiming ? 0.45 : 0.9) + sp * (p.aiming ? 0.2 : 0.55) + this.bloom * 0.6).toFixed(2));
    const hot = this.hitT > 0;
    if (hot) this.hitT -= dt;
    h.hitm.cls('on', hot);
    if (hot) { h.hitm.cls('crit', this.hitKind === 'crit'); h.hitm.cls('kill', this.hitKind === 'kill'); h.hitm.cls('blk', this.hitKind === 'blk'); }
    h.rel.cls('on', ranged && p.reloading);
    if (ranged) {
      h.am.text(String(p.ammo));
      h.re.text(p.reserve > 9000 || !Number.isFinite(p.reserve) ? '/ ∞' : `/ ${p.reserve}`);
      h.am.cls('dry', p.ammo <= Math.ceil(p.mag * 0.2));
      const pips = clamp(p.mag, 1, 40);
      if (pips !== this.pips) { this.pips = pips; h.mag.html('<i></i>'.repeat(pips)); this.lit = -1; }
      const lit = Math.round((p.ammo / (p.mag || 1)) * pips);
      if (lit !== this.lit) { this.lit = lit; [...h.mag.el.children].forEach((e, i) => e.classList.toggle('on', i < lit)); }
    } else { h.am.text(`×${p.comboMult.toFixed(1)}`); h.re.text('melee'); h.am.cls('dry', false); }
    h.weap.cls('reloading', p.reloading);
    // lock-on
    const t = p.lockTarget ?? p.lockOn ?? null;
    const on = !!t && t.alive !== false && !!t.pos;
    h.lock.cls('on', on);
    if (on && this.project(this.vT.set(t!.pos.x, t!.pos.y + t!.height * 0.55, t!.pos.z), this.v)) h.lock.pos(this.v.x, this.v.y);
  }
  private pips = 0;
  private lit = -1;

  /** Asking the page for a size in the middle of a frame makes the browser lay everything out again, so it is told to report changes instead. */
  private widths = new Map<Element, number>();
  private sizes: ResizeObserver | null = null;
  private width(el: HTMLElement): number {
    let w = this.widths.get(el);
    if (w === undefined) {
      this.sizes ??= new ResizeObserver((l) => { for (const e of l) this.widths.set(e.target, e.target.clientWidth); });
      this.sizes.observe(el);
      this.widths.set(el, (w = el.clientWidth));
    }
    return w;
  }
  private compass(slow: boolean) {
    const c = this.c, p = c.player.pos;
    const W = this.width(this.h.compass.el) || 1;
    const span = Math.PI * 0.95; // angle the strip covers
    const place = (el: Cell, a: number, y = 0) => {
      let d = a - this.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const k = d / (span / 2);
      const vis = Math.abs(k) < 1;
      el.css('opacity', vis ? (1 - Math.pow(Math.abs(k), 4)).toFixed(2) : '0');
      if (vis) el.pos(W / 2 + (k * W) / 2, y);
      return k;
    };
    for (const s of this.strip) place(s.el, s.a);
    if (slow) {
      const m = this.marks;
      m.length = 0;
      const add = (x: number, z: number, cls: string, icon: IconName, max = 1e9, label = false) => {
        const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
        if (d > max || d < 3) return;
        m.push({ a: Math.atan2(dx, -dz), cls, html: iconSvg(icon) + (label ? `<em>${dist(d)}</em>` : ''), d });
      };
      for (const s of this.shr) if (s.found) add(s.x, s.z, 'shr', 'shrine', 120);
      for (const k of this.mks) if (k.kind !== 'shrine') add(k.x, k.z, `mk ${k.kind}`, markIcon(k.kind), k.kind === 'npc' || k.kind === 'shop' || k.kind === 'garden' || k.kind === 'place' ? 45 : 200);
      for (const e of c.enemies.list) if (e.alive && e.alerted) add(e.pos.x, e.pos.z, e.isBoss ? 'foe boss' : 'foe', e.isBoss ? 'boss' : 'enemy', 70);
      if (c.coop?.active) for (const o of c.coop.pals) if (!o.away) add(o.pos.x, o.pos.z, 'pal', 'player', 1e9, true);
      const q = c.quests.tracked();
      if (q) for (const o of q.objectives) if (!o.done && o.pos) add(o.pos.x, o.pos.z, 'quest', 'pin', 1e9, true);
      while (this.markPool.length < m.length && this.markPool.length < 40) {
        const d = document.createElement('span');
        this.h.marks.el.appendChild(d);
        this.markPool.push({ el: new Cell(d), a: 0, used: false });
      }
    }
    for (let i = 0; i < this.markPool.length; i++) {
      const s = this.markPool[i], m = this.marks[i];
      if (!m) { if (s.used) { s.el.css('opacity', '0'); s.used = false; } continue; }
      s.used = true;
      if (slow) { s.el.attr('class', m.cls); s.el.html(m.html); }
      place(s.el, m.a);
      s.el.cls('edge', false);
    }
  }

  private waypoints() {
    const c = this.c, q = c.quests.tracked(), p = c.player.pos;
    const W = innerWidth, H = innerHeight, mx = 3.2 * this.remPx, my = 4.6 * this.remPx;
    let i = 0;
    if (q) for (const o of q.objectives) {
      if (o.done || !o.pos || i >= this.ways.length) continue;
      const w = this.ways[i++];
      const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z);
      if (d < 2.2) { w.el.cls('on', false); continue; }
      const front = this.project(this.vT.set(o.pos.x, o.pos.y + 2.3, o.pos.z), this.v);
      let x = this.v.x, y = this.v.y;
      const off = !front || x < mx || x > W - mx || y < my || y > H - my * 1.7;
      if (off) {
        let dx = x - W / 2, dy = y - H / 2;
        if (!front) { dx = -dx; dy = Math.abs(dy) + H * 0.2; }
        const rx = W / 2 - mx, ry = H / 2 - my * 1.5;
        const k = 1 / Math.max(1e-4, Math.hypot(dx / rx, dy / ry));
        x = W / 2 + dx * k; y = H / 2 + dy * k;
        w.arrow.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(2)}rad)`;
      }
      w.el.cls('on', true);
      w.el.cls('off', off);
      w.el.css('opacity', off ? '1' : clamp(d / 10, 0.45, 1).toFixed(2));
      w.el.pos(x, y);
      w.dist.text(dist(d));
    }
    for (; i < this.ways.length; i++) this.ways[i].el.cls('on', false);
  }
  private vT = new THREE.Vector3();

  private near: { e: Enemy; d: number }[] = [];
  private nameplates() {
    const c = this.c, p = c.player.pos, n = this.near;
    if (this.tick % 6 === 1) {
      n.length = 0;
      if (settings.nameplates) for (const e of c.enemies.list) {
        if (!e.alive || e.isBoss) continue;
        const d = e.pos.distanceTo(p);
        if (d < 34 && (e.alerted || e.hp < e.maxHp || d < 12)) n.push({ e, d });
      }
      n.sort((a, b) => a.d - b.d);
      if (n.length > PLATES) n.length = PLATES;
    }
    for (let i = 0; i < PLATES; i++) {
      const pl = this.plates[i], it = n[i];
      const e = it?.e;
      const ok = !!e && e.alive && this.project(this.vT.set(e.pos.x, e.pos.y + e.height + 0.35, e.pos.z), this.v) && this.v.x > 0 && this.v.x < innerWidth && this.v.y > 0 && this.v.y < innerHeight;
      pl.el.cls('on', ok);
      if (!ok || !e) continue;
      pl.el.pos(this.v.x, this.v.y, ` scale(${clamp(1.15 - it.d / 60, 0.62, 1).toFixed(2)})`);
      pl.el.cls('elite', e.elite);
      pl.name.html(`<b>${e.level}</b>${esc(e.name)}`);
      pl.hp.css('transform', `scaleX(${clamp(e.hp / e.maxHp, 0, 1).toFixed(3)})`);
      pl.el.cls('sh', e.maxShield > 0);
      pl.el.attr('data-hc', e.healthClass);
      if (e.maxShield > 0) pl.sh.css('transform', `scaleX(${clamp(e.shield / e.maxShield, 0, 1).toFixed(3)})`);
      if (this.tick % 6 === 1) pl.st.html(statusHtml(e.statuses));
    }
  }

  /** Friends: a bar each under the quest, and a name over each pig. */
  private palEls = new Map<string, { row: HTMLElement; nm: Cell; hp: Cell; tag: HTMLElement; tc: Cell; at: Cell }>();
  private party() {
    const co = this.c.coop, pals = co?.active ? co.pals : [];
    for (const [id, e] of this.palEls) if (!pals.some((p) => p.peer === id)) { e.row.remove(); e.tag.remove(); this.palEls.delete(id); }
    for (const p of pals) {
      let e = this.palEls.get(p.peer);
      if (!e) {
        const row = document.createElement('div'), tag = document.createElement('div');
        row.className = 'mate'; tag.className = 'ptag';
        row.innerHTML = '<b></b><em></em><div><i></i></div>'; tag.innerHTML = '<b></b><em></em>';
        this.h.party.el.appendChild(row); this.h.plates.el.appendChild(tag);
        e = { row, nm: new Cell(row.querySelector('b')!), hp: new Cell(row.querySelector('i')!), tag, tc: new Cell(tag), at: new Cell(row.querySelector('em')!) };
        this.palEls.set(p.peer, e);
      }
      const d = p.pos.distanceTo(this.c.player.pos), far = p.away ? 'away' : !p.alive ? 'needs help' : dist(d);
      e.nm.text(p.name); e.at.text(far);
      e.row.classList.toggle('down', !p.alive);
      e.hp.css('transform', `scaleX(${p.alive ? clamp(p.hp / p.maxHp, 0, 1).toFixed(3) : 0})`);
      const on = !p.away && d < 160 && this.project(this.vT.set(p.pos.x, p.pos.y + p.height + 0.3, p.pos.z), this.v) && this.v.x > 0 && this.v.x < innerWidth && this.v.y > 0 && this.v.y < innerHeight;
      e.tc.cls('on', on);
      if (!on) continue;
      e.tc.pos(this.v.x, this.v.y);
      const [n, m] = [e.tag.firstElementChild!, e.tag.lastElementChild!], t = d > 25 || !p.alive ? far : '';
      if (n.textContent !== p.name) n.textContent = p.name;
      if (m.textContent !== t) m.textContent = t;
    }
  }
  private bossBars(dt: number) {
    const c = this.c;
    for (const e of c.enemies.list) if (e.isBoss && e.alive && (e.alerted || e === c.enemies.boss) && !this.bosses.has(e.id)) this.addBoss(e);
    if (c.enemies.boss?.alive && !this.bosses.has(c.enemies.boss.id)) this.addBoss(c.enemies.boss);
    for (const [id, b] of this.bosses) {
      const e = b.e, f = clamp(e.hp / (e.maxHp || 1), 0, 1);
      b.g = f > b.g ? f : Math.max(f, b.g - dt * 0.22);
      b.hp.css('transform', `scaleX(${f.toFixed(4)})`);
      b.ghost.css('transform', `scaleX(${b.g.toFixed(4)})`);
      b.sh.css('transform', `scaleX(${e.maxShield > 0 ? clamp(e.shield / e.maxShield, 0, 1).toFixed(3) : 0})`);
      const ph = this.phases.get(id) ?? 1;
      b.pips.text(ph > 1 ? `Phase ${ROMAN[ph] ?? ph}` : `Level ${e.level}`);
      b.name.text(e.name);
      if (this.tick % 6 === 1) b.num.html(statusHtml(e.statuses));
      if (!e.alive || !c.enemies.list.includes(e)) { b.el.classList.add('out'); this.bosses.delete(id); this.phases.delete(id); setTimeout(() => b.el.remove(), 900); }
    }
    this.h.bosses.cls('two', this.bosses.size > 1);
  }
  private addBoss(e: Enemy) {
    const el = document.createElement('div');
    el.className = 'boss';
    el.innerHTML = '<div class="hd"><span class="ph"></span><h3></h3><span class="sts"></span></div><div class="tr"><u></u><i></i><em></em><s style="left:33.3%"></s><s style="left:66.6%"></s></div>';
    this.h.bosses.el.appendChild(el);
    const q = (s: string) => new Cell(el.querySelector<HTMLElement>(s)!);
    this.bosses.set(e.id, { el, e, g: 1, hp: q('.tr i'), ghost: q('.tr u'), sh: q('.tr em'), name: q('h3'), pips: q('.ph'), num: q('.sts') });
  }

  private abilities() {
    const c = this.c, a = c.player.abilityStates(), h = this.h;
    const sig = a.map((x) => x.id).join() + c.input.device;
    if (sig !== this.abilSig) {
      this.abilSig = sig;
      h.abil.html(a.slice(0, 4).map((x, i) => `<div class="ab" title="${esc(`${x.name}: ${ABILITY_GUIDE[x.id]?.does ?? ''}`)}"><div class="face"><div class="in">${glyphHtml(x.icon)}</div><div class="cd"></div><b class="t"></b></div><span class="cost"></span><kbd>${esc(c.input.label((['ability1', 'ability2', 'ability3', 'ability4'] as const)[i]))}</kbd></div>`).join('') + ' '.repeat(this.abilN++ % 2));
      this.ab = [...h.abil.el.children].map((e) => ({ el: new Cell(e as HTMLElement), t: new Cell(e.querySelector<HTMLElement>('.t')!), cost: new Cell(e.querySelector<HTMLElement>('.cost')!), cd: new Cell(e.querySelector<HTMLElement>('.cd')!), was: true }));
    }
    for (let i = 0; i < this.ab.length; i++) {
      const s = a[i], b = this.ab[i];
      if (!s) continue;
      if (s.cd <= 0) this.cdMax[i] = 0; else if (s.cd > this.cdMax[i]) this.cdMax[i] = s.cd;
      const on = s.cd > 0.05;
      b.el.cls('cool', on);
      b.el.cls('poor', !on && !s.active && c.player.energy < s.cost);
      b.el.cls('live', s.active);
      b.cd.css('--cd', on ? (s.cd / this.cdMax[i]).toFixed(3) : '0');
      b.t.text(on ? (s.cd < 1 ? s.cd.toFixed(1) : String(Math.ceil(s.cd))) : '');
      b.cost.text(s.cost > 0 ? String(Math.round(s.cost)) : '');
      const ready = s.ready && !on;
      if (ready && !b.was) { b.el.el.classList.remove('pop'); void b.el.el.offsetWidth; b.el.el.classList.add('pop'); }
      b.was = ready;
    }
  }
  private abilN = 0;
  private ab: { el: Cell; t: Cell; cost: Cell; cd: Cell; was: boolean }[] = [];

  private mini(slow: boolean) {
    const h = this.h, c = this.c, p = c.player.pos;
    h.mini.cls('on', settings.minimap);
    if (!settings.minimap) return;
    const inside = Math.abs(p.x) > 900 || Math.abs(p.z) > 900;
    h.mini.cls('lost', inside);
    if (inside) return;
    const R = this.width(h.mini.el) / 2;
    const range = 75;
    const k = R / range; // px per metre
    const sheet = mapArt.ready ? mapArt.sheet(realmAt(p.x, p.z)) : null;
    if (sheet && this.miniDrawn !== sheet) {
      this.miniDrawn = sheet;
      const cv = document.createElement('canvas');
      cv.width = cv.height = MAP_PX;
      cv.getContext('2d')!.drawImage(sheet, 0, 0);
      h.minirot.el.replaceChildren(cv);
    }
    const s = (1600 * k) / MAP_PX;
    h.minirot.css('transform', `translate(${R}px,${R}px) rotate(${(-this.heading).toFixed(3)}rad) scale(${s.toFixed(4)}) translate(${(-toMap(p.x)).toFixed(1)}px,${(-toMap(p.z)).toFixed(1)}px)`);
    h.north.css('transform', `rotate(${(-this.heading).toFixed(2)}rad)`);
    const pr = Math.atan2(Math.sin(Math.PI - c.player.yaw - this.heading), Math.cos(Math.PI - c.player.yaw - this.heading));
    (h.mini.el.querySelector('.me') as HTMLElement).style.transform = `rotate(${pr.toFixed(2)}rad)`;
    let n = 0;
    const put = (x: number, z: number, cls: string, icon: IconName | '', clampEdge: boolean) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (!clampEdge && d > range) return;
      let m = this.miniPool[n];
      if (!m) { const e = document.createElement('span'); h.mmarks.el.appendChild(e); m = new Cell(e); this.miniPool.push(m); }
      n++;
      const a = Math.atan2(dx, -dz) - this.heading, l = Math.min(d * k, R * 0.9);
      m.css('display', 'block');
      if (slow) { m.attr('class', cls); m.html(icon ? iconSvg(icon) : ''); }
      m.pos(R + Math.sin(a) * l, R - Math.cos(a) * l);
    };
    for (const s2 of this.shr) put(s2.x, s2.z, s2.found ? 'shr' : 'shr dim', 'shrine', false);
    for (const m of this.mks) put(m.x, m.z, `mk ${m.kind}`, markIcon(m.kind), false);
    for (const e of c.enemies.list) if (e.alive && n < 40) put(e.pos.x, e.pos.z, e.alerted ? 'foe' : 'foe calm', '', false);
    if (c.coop?.active) for (const o of c.coop.pals) if (!o.away) put(o.pos.x, o.pos.z, o.alive ? 'pal' : 'pal down', o.alive ? 'player' : 'heart', true);
    const q = c.quests.tracked();
    if (q) for (const o of q.objectives) if (!o.done && o.pos) put(o.pos.x, o.pos.z, 'quest', 'pin', true);
    for (let i = n; i < this.miniPool.length; i++) this.miniPool[i].css('display', 'none');
  }
}

function bar(c: Cell, f: number, num: string) {
  const i = c.el.querySelector<HTMLElement>('i')!;
  const t = `scaleX(${clamp(f, 0, 1).toFixed(3)})`;
  if (i.style.transform !== t) i.style.transform = t;
  const e = c.el.querySelector('em');
  if (e && e.textContent !== num) e.textContent = num;
}
const dist = (d: number) => (d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`);
const statusHtml = (s: StatusInstance[]) =>
  s.slice(0, 7).map((x) => `<span class="stt" style="--c:${DMG_COLOR[x.type] ?? '#fff'}">${iconSvg((isIcon(x.type) ? x.type : 'true') as IconName)}${x.stacks > 1 ? `<b>${x.stacks}</b>` : ''}</span>`).join('');
function nearestObjective(o: { done: boolean; pos: THREE.Vector3 | null }[], p: THREE.Vector3) {
  let b: number | null = null;
  for (const x of o) if (!x.done && x.pos) { const d = Math.hypot(x.pos.x - p.x, x.pos.z - p.z); if (b === null || d < b) b = d; }
  return b;
}
export const clock = (h: number) => {
  if (!Number.isFinite(h)) return '';
  const H = Math.floor(h) % 24, m = Math.floor((h % 1) * 6) * 10;
  return `${H % 12 || 12}:${String(m).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`;
};
export const markIcon = (k: string): IconName => (/ready|turnin/.test(k) ? 'ready' : /quest|avail/.test(k) ? 'quest' : /shop|trade/.test(k) ? 'shop' : /craft|lab/.test(k) ? 'craft' : /bount/.test(k) ? 'bounty' : /boss/.test(k) ? 'boss' : /raid|event/.test(k) ? 'skull' : /garden/.test(k) ? 'truffle' : /place/.test(k) ? 'pin' : /shrine/.test(k) ? 'shrine' : /camp|enemy/.test(k) ? 'enemy' : 'npc');
export const regionIcon = (r: string): IconName => (({ farm: 'home', kebab: 'boss', gened: 'handbook', arcade: 'play', troutlake: 'cold', folkvalley: 'curl', puyallup: 'heart', backrooms: 'eye', i5: 'travel', war: 'handbook' }) as Record<string, IconName>)[r] ?? 'pin';
/** 0..1 towards the next level; the player system may expose a helper, otherwise found by asking playerLevel() (cached). */
export function levelFrac(c: Ctx): number {
  const p = c.player as typeof c.player & PlayerExtra;
  const q = typeof p.xpProgress === 'function' ? p.xpProgress() : undefined;
  if (typeof q === 'number') return clamp(q, 0, 1);
  if (q && typeof q === 'object') return clamp(q.frac ?? q.have / (q.need || 1), 0, 1);
  return 0;
}
