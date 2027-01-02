/** The player half of the honest-play bot. Runs inside the game page as plain JavaScript. */
export const BOT = String.raw`
window.__botInit = async () => {
  const g = window.__game; let b0;
  const m = {};
  for (const k of ['engine', 'core', 'events', 'explore', 'kebab', 'npcs', 'bounties', 'index']) m[k] = await import('/src/rpg/quests/' + k + '.ts');
  const L = await import('/src/rpg/core/layout.ts');
  b0 = g.gfx.render.bind(g.gfx); g.gfx.render = () => {};
  const P = g.player;
  const DT = 1 / 30;
  const S = { sim: 0, deaths: [], fights: [], travel: 0, walked: 0, fightT: 0, talkT: 0, chars: 0, lines: 0, stuck: [], falls: [], unreachable: [], dodges: 0, perfect: 0, hitsTaken: 0, dmgTaken: 0, potions: 0, notes: [], toldWalk: 0 };
  const asked = {};
  g.ui.dialogue = async (lines) => {
    for (const l of lines) {
      S.lines++; S.chars += l.text.length; S.talkT += 1 + l.text.length / 18;
      if (!l.choices) continue;
      S.talkT += 2;
      const c = l.choices;
      let i = c.findIndex((x) => x.tag === 'Accept');
      if (i < 0) i = c.findIndex((x) => x.tag === 'Main quest');
      if (i < 0 && c.some((x) => x.tag === 'Leave')) i = c.findIndex((x) => x.tag === 'Leave');
      if (i < 0) { const n = (asked[l.text] = (asked[l.text] || 0) + 1); i = Math.min(n - 1, c.length - 1); }
      c[i].onPick();
    }
  };
  // interactables, by id
  const reg = new Map();
  const add0 = g.interact.add.bind(g.interact);
  g.interact.add = (i) => { reg.set(i.id, i); const off = add0(i); return () => { if (reg.get(i.id) === i) reg.delete(i.id); off(); }; };

  /* ── what the eyes see: telegraphs and projectiles, acted on after a reaction delay ── */
  let now = 0;
  const threats = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const tele0 = g.combat.telegraph.bind(g.combat);
  g.combat.telegraph = (shape, sec, color, done) => {
    const th = { k: 'tele', shape: { kind: shape.kind, x: shape.pos.x, z: shape.pos.z, radius: shape.radius, yaw: shape.yaw || 0, arc: shape.arc || 1.9, length: shape.length || 0 }, t0: now, end: now + sec, react: now + rnd(0.2, 0.34), gone: false, mode: '', at: 0 };
    const r = Math.random();
    th.mode = r < 0.1 ? 'parry' : r < 0.82 ? 'dodge' : 'miss';
    th.at = Math.max(th.react, th.end - rnd(0.02, 0.24) + (Math.random() < 0.08 ? rnd(-0.3, 0.2) : 0));
    threats.push(th);
    const off = tele0(shape, sec, color, done);
    return () => { th.gone = true; off(); };
  };
  const proj0 = g.combat.projectile.bind(g.combat);
  g.combat.projectile = (p) => {
    if (p.source !== P && g.combat.isHostile(p.source, P)) {
      const dx = P.pos.x - p.from.x, dz = P.pos.z - p.from.z, v = Math.hypot(p.vel.x, p.vel.z) || 1;
      const along = (dx * p.vel.x + dz * p.vel.z) / v, off = Math.abs(dx * p.vel.z - dz * p.vel.x) / v;
      if (!p.gravity && along > 0 && off < 1.2 && along / v > 0.32 && Math.random() < 0.55) threats.push({ k: 'shot', at: now + Math.max(0.25, along / v - rnd(0.08, 0.2)), end: now + along / v + 0.2, dx: p.vel.z / v, dz: -p.vel.x / v, mode: 'dodge' });
    }
    return proj0(p);
  };
  S.by = {};
  g.bus.on('player:hit', (e) => { const f = e.amount / (P.maxHp + P.maxShield); S.hitsTaken++; S.dmgTaken += f; const src = e.hit.source, k = src ? src.kind + ':' + (e.hit.kind === 'status' ? 'status' : src.moveId || e.hit.kind) : e.hit.kind; const q = S.by[k] ??= [0, 0]; q[0]++; q[1] = +(q[1] + f).toFixed(3); });
  g.bus.on('player:dodge', (e) => { if (e.perfect) S.perfect++; });
  g.bus.on('player:death', (e) => {
    const src = e.hit && e.hit.source;
    S.deaths.push({ at: S.sim | 0, by: src ? src.kind + ' L' + src.level : e.hit ? e.hit.kind : '?', pl: P.playerLevel(), where: [P.pos.x | 0, P.pos.z | 0], quest: g.quests.tracked()?.id });
    S.died = true;
  });

  /* ── hands ── */
  const held = new Map();
  const ev = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
  const hold = (code, frames = 1) => { if (!held.has(code)) ev('keydown', code); held.set(code, Math.max(frames, held.get(code) || 0)); };
  const release = (code) => { if (held.has(code)) { held.delete(code); ev('keyup', code); } };
  let tapCool = 0;
  const tap = (code) => { if (!held.has(code)) hold(code, 1); };
  let moveX = 0, moveZ = 0;
  const move = (dx, dz, k = 1) => { const l = Math.hypot(dx, dz); if (l < 1e-4) { moveX = moveZ = 0; return; } moveX = dx / l * k; moveZ = dz / l * k; };
  let lookYaw = null, lookPitch = null;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const steerHands = () => {
    const s = 0.0023 * g.input.sensitivity * (P.aiming ? 0.62 : 1);
    if (lookYaw !== null) { const d = wrap(lookYaw - P.camYaw), step = Math.max(-9 * DT, Math.min(9 * DT, d * 0.5)); g.input.addLook(-step / s, 0); }
    if (lookPitch !== null) { const d = lookPitch - P.camPitch, step = Math.max(-4 * DT, Math.min(4 * DT, d * 0.5)); g.input.addLook(0, -step / s); }
    const fx = Math.sin(P.camYaw), fz = Math.cos(P.camYaw);
    g.input.setAxis(-moveX * fz + moveZ * fx, moveX * fx + moveZ * fz);
  };

  /* ── dodging ── */
  const inside = (sh, x, z, pad) => {
    const dx = x - sh.x, dz = z - sh.z, d = Math.hypot(dx, dz);
    if (sh.kind === 'line') { const f = dx * Math.sin(sh.yaw) + dz * Math.cos(sh.yaw), side = dx * Math.cos(sh.yaw) - dz * Math.sin(sh.yaw); return f > -1 && f < sh.length + pad && Math.abs(side) < sh.radius + pad; }
    if (d > sh.radius + pad) return false;
    if (sh.kind === 'cone' && sh.arc < 6 && d > 0.8) return Math.abs(wrap(Math.atan2(dx, dz) - sh.yaw)) < sh.arc / 2 + 0.25;
    return true;
  };
  const escape = (sh) => {
    let dx = P.pos.x - sh.x, dz = P.pos.z - sh.z;
    if (sh.kind === 'line') { const side = dx * Math.cos(sh.yaw) - dz * Math.sin(sh.yaw), s = side >= 0 ? 1 : -1; dx = Math.cos(sh.yaw) * s; dz = -Math.sin(sh.yaw) * s; }
    if (Math.hypot(dx, dz) < 0.1) { dx = 1; dz = 0; }
    return [dx, dz];
  };
  const defend = () => {
    let busy = false;
    for (let i = threats.length - 1; i >= 0; i--) {
      const t = threats[i];
      if (now > t.end + 0.15 || t.gone) { threats.splice(i, 1); continue; }
      if (t.k === 'shot') { if (t.mode === 'dodge' && now >= t.at) { move(t.dx, t.dz); tap('ShiftLeft'); S.dodges++; t.mode = 'done'; busy = true; } continue; }
      const sh = t.shape;
      if (t.mode === 'miss' || now < t.react || !inside(sh, P.pos.x, P.pos.z, P.radius + 0.1)) continue;
      // a wide spray is answered by getting behind whoever is holding it
      if (sh.kind === 'cone' && sh.arc > 2 && sh.radius > 6) {
        const a = Math.atan2(P.pos.x - sh.x, P.pos.z - sh.z), s = wrap(a - sh.yaw) >= 0 ? 1 : -1, d = Math.max(3.5, Math.hypot(P.pos.x - sh.x, P.pos.z - sh.z));
        const back = sh.yaw + Math.PI, b2 = a + s * Math.min(0.5, Math.abs(wrap(back - a)));
        move(sh.x + Math.sin(b2) * Math.min(d, 5) - P.pos.x, sh.z + Math.cos(b2) * Math.min(d, 5) - P.pos.z); busy = true;
        if (now >= t.at && t.mode !== 'done') { tap('ShiftLeft'); S.dodges++; t.mode = 'done'; }
        t.end = Math.max(t.end, t.t0 + 1.9);
        continue;
      }
      const e = escape(sh);
      if (t.mode === 'parry' && sh.radius < 4) { if (now >= t.end - 0.22) { hold('KeyB', 12); move(0, 0); busy = true; } continue; }
      // big zones: walk out first, roll at the last moment
      if (sh.radius > 2.4 || sh.kind !== 'cone') { move(e[0], e[1]); busy = true; }
      if (now >= t.at && t.mode !== 'done') { move(e[0], e[1]); tap('ShiftLeft'); S.dodges++; t.mode = 'done'; busy = true; }
      // caught mid-swing: mash it until the roll comes out
      else if (t.mode === 'done' && P.mode !== 'roll' && now < t.at + 0.15) { move(e[0], e[1]); tap('ShiftLeft'); busy = true; }
    }
    return busy;
  };

  /* ── one frame of the world ── */
  let intent = null, frames = 0;
  const frame = async () => {
    moveX = moveZ = 0; lookYaw = lookPitch = null;
    if (intent) intent();
    defend();
    steerHands();
    for (const [c, n] of [...held]) if (n <= 0) release(c); else held.set(c, n - 1);
    g.tick(DT);
    now += DT; S.sim += DT;
    if (P.mode === 'dead') {
      for (let i = 0; i < 70; i++) g.tick(DT);
      for (const c of [...held.keys()]) release(c);
      P.respawn(); g.ui.close(); threats.length = 0; S.sim += 6; now += 6;
    }
    if (++frames % 20 === 0) {
      if (g.ui.menu !== 'none' && g.ui.menu !== 'dialogue' && g.ui.menu !== 'victory') g.ui.close();
      await new Promise((r) => setTimeout(r, 0));
    }
  };
  const wait = async (sec) => { for (let i = 0; i < sec / DT; i++) await frame(); };
  const idle = async () => { for (let i = 0; i < 3000 && (m.core.G.busy || m.core.inCine() || P.locked); i++) { intent = null; await frame(); } };

  /* ── pathfinding: a walkability grid built on demand from the real colliders ── */
  const CELL = 1.25;
  const cells = new Map(), blocked = new Set();
  const key = (ix, iz) => (ix + 20000) * 40000 + (iz + 20000);
  const cell = (ix, iz) => {
    const k = key(ix, iz);
    let c = cells.get(k);
    if (c !== undefined) return c;
    const x = ix * CELL, z = iz * CELL, y = x > 2000 ? g.world.heightAt(x, z) : g.physics.floorAt(x, z, g.world.heightAt(x, z) + 1.1, 0).y;
    const w = g.world.waterAt(x, z);
    c = { y, cost: w !== null && w !== undefined && w > y + 0.9 ? 3 : 1, ok: true };
    for (const col of g.physics.near(x, z, 2)) {
      if (col.enabled === false || col.y1 < y + 0.45 || col.y0 > y + 1.5 || (col.tag && /gate|door/i.test(col.tag))) continue;
      const dx = x - col.x, dz = z - col.z;
      if (col.kind === 'cyl') { if (Math.hypot(dx, dz) < col.r + 0.4) { c.ok = false; break; } continue; }
      const cs = Math.cos(col.yaw || 0), sn = Math.sin(col.yaw || 0), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
      if (Math.abs(lx) < col.hx + 0.35 && Math.abs(lz) < col.hz + 0.35) { c.ok = false; break; }
    }
    cells.set(k, c);
    return c;
  };
  const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  const astar = (sx, sz, tx, tz, goalR, max = 150000) => {
    const six = Math.round(sx / CELL), siz = Math.round(sz / CELL), tix = tx / CELL, tiz = tz / CELL, gr = Math.max(1.2, goalR / CELL);
    const heap = [], best = new Map(), from = new Map();
    const push = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].f <= n.f) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= last.f) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
    const h = (x, z) => Math.hypot(x - tix, z - tiz);
    push({ ix: six, iz: siz, g: 0, f: h(six, siz) });
    best.set(key(six, siz), 0);
    let n = 0;
    while (heap.length && n++ < max) {
      const c = pop();
      if (h(c.ix, c.iz) <= gr) {
        const path = [];
        let k = key(c.ix, c.iz), p = [c.ix, c.iz];
        while (p) { path.push([p[0] * CELL, p[1] * CELL]); p = from.get(k); if (p) k = key(p[0], p[1]); }
        return path.reverse();
      }
      const cc = cell(c.ix, c.iz);
      for (const [dx, dz, d] of NB) {
        const ix = c.ix + dx, iz = c.iz + dz, k = key(ix, iz);
        const t = cell(ix, iz);
        if (!t.ok || blocked.has(k) || t.y - cc.y > 1.0 * d || cc.y - t.y > 2.5) continue;
        const ng = c.g + d * t.cost;
        if (ng >= (best.get(k) ?? 1e18)) continue;
        best.set(k, ng); from.set(k, [c.ix, c.iz]);
        push({ ix, iz, g: ng, f: ng + h(ix, iz) * 1.15 });
      }
    }
    return null;
  };

  /* ── fighting ── */
  const hostiles = (pred) => g.enemies.list.filter((e) => e.alive && g.combat.isHostile(P, e) && pred(e));
  /** Breakable things that fight back by existing: sauce jars, snack carts. */
  const things = () => g.combat.combatants.filter((c) => c !== P && c.alive && !c.kind && g.combat.isHostile(P, c) && Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.z) < 60);
  const dist = (e) => Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) - e.radius - P.radius;
  const threat = (r = 11) => hostiles((e) => e.alerted && dist(e) < r && Math.abs(e.pos.y - P.pos.y) < 8);
  let atkAt = 0, abilAt = 0, target = null, strafe = 1, strafeAt = 0, healAt = 0, dmgSeen = 0;
  const heal = () => {
    if (now < healAt) return;
    if (P.hp < P.maxHp * 0.45 && g.arsenal.count('potion') > 0) { healAt = now + 4; if (P.consume('potion')) S.potions++; }
    else if (P.hp < P.maxHp * 0.6 && g.arsenal.count('pie') > 0) { healAt = now + 16; P.consume('pie'); }
  };
  const fightFrame = (list, nav) => {
    if (!target || !target.alive || !list.includes(target) || frames % 30 === 0) {
      let b = null, bs = 1e9;
      for (const e of list) { const s = dist(e) + (e === target ? -2 : 0) + (e.isBoss ? -1 : 0) + (e.invulnerable ? 30 : 0); if (s < bs) { bs = s; b = e; } }
      target = b;
    }
    const e = target;
    if (!e) return;
    heal();
    const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = dist(e), yaw = Math.atan2(dx, dz);
    lookYaw = yaw;
    const high = e.pos.y - P.pos.y > 2.2;
    const low = P.hp < P.maxHp * 0.28 && g.arsenal.count('potion') === 0 && !e.isBoss;
    if (P.mode === 'swim') {
      // no swinging while swimming: make for the nearest shore
      let best = null, bd = 1e9;
      for (let a = 0; a < 6.28; a += 0.4) for (let r = 3; r < 40; r += 3) { const x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r, w = g.world.waterAt(x, z), h = g.world.heightAt(x, z); if (w === null || w === undefined || w - h < 0.6) { if (r < bd) { bd = r; best = [x, z]; } break; } }
      if (best) move(best[0] - P.pos.x, best[1] - P.pos.z);
      return;
    }
    if (high && P.mag !== undefined) {
      if (P.weaponMode !== 'ranged') tap('KeyF');
      lookPitch = Math.atan2(e.pos.y + e.height * 0.5 - g.camera.position.y, Math.hypot(e.pos.x - g.camera.position.x, e.pos.z - g.camera.position.z));
      hold('Mouse2', 3);
      if (now >= atkAt) { hold('Mouse0', 14); atkAt = now + 0.9; }
      if (d > 14) move(dx, dz); else if (d < 5) move(-dx, -dz);
      return;
    }
    lookPitch = -0.15;
    if (P.weaponMode === 'ranged' && !P.aiming) tap('KeyF');
    if (now > strafeAt) { strafeAt = now + rnd(1, 2.5); strafe = -strafe; }
    if (low) move(-dx, -dz);
    else if (d > 1.5 + (e.isBoss ? 0.4 : 0)) {
      if (nav && (d > 6 || !g.physics.los(g.camera.position.clone().copy(P.pos).setY(P.pos.y + 0.8), g.camera.position.clone().copy(e.pos).setY(e.pos.y + e.height * 0.5)))) nav(e); else move(dx, dz);
      if (d < 7 && now >= atkAt && d < 3) { tap('Mouse0'); atkAt = now + 0.3; }
    } else {
      move(Math.cos(yaw) * strafe, -Math.sin(yaw) * strafe, 0.25);
      if (now >= atkAt) {
        // no swinging into a wind-up that is about to land on us
        const danger = threats.some((t) => t.k === 'tele' && !t.gone && t.mode !== 'miss' && now > t.react && t.end - now < 0.35 && inside(t.shape, P.pos.x, P.pos.z, 0.3));
        if (!danger) {
          const heavy = g.combat.isOpen?.(e) || Math.random() < 0.12;
          tap(heavy ? 'KeyV' : 'Mouse0');
          atkAt = now + (heavy ? 0.65 : rnd(0.24, 0.36));
        }
      }
    }
    if (now >= abilAt && d < 7) {
      abilAt = now + rnd(2.5, 5);
      const a = P.abilityStates(), ready = a.map((x, i) => [x, i]).filter(([x]) => x.ready && !x.active && P.energy >= x.cost);
      if (ready.length) tap('Digit' + (ready[(Math.random() * ready.length) | 0][1] + 1));
    }
  };

  /** Fight while anyone in the list is alive. Records the fight. */
  const fight = async (pred, { limit = 240, label = '', roam = null, until = null } = {}) => {
    let list = hostiles(pred);
    if (!list.length) return true;
    const t0 = now, d0 = S.deaths.length, dmg0 = S.dmgTaken, names = {};
    let boss = null, path = null, pathAt = 0;
    const nav = (e) => {
      if (now > pathAt) { pathAt = now + 1; path = astar(P.pos.x, P.pos.z, e.pos.x, e.pos.z, 2.5, 4000); }
      let p = path && path.find((q, i) => i > 0 && Math.hypot(q[0] - P.pos.x, q[1] - P.pos.z) > 1.6);
      if (p) move(p[0] - P.pos.x, p[1] - P.pos.z); else move(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
    };
    let stall = 0, lastHp = 0, jumps = 0;
    while (now - t0 < limit) {
      if (frames % 3 === 0) { list = hostiles(pred).concat(things()); if (roam) list = list.concat(threat(9).filter((e) => !list.includes(e))); }
      if (!list.length || (until && until())) break;
      for (const e of list) { names[e.kind] = 1; if (e.isBoss) boss = e; }
      intent = () => fightFrame(list, nav);
      await frame();
      if (S.died) break;
      if (frames % 60 === 0) {
        const hp = list.reduce((a, e) => a + e.hp + e.shield, 0);
        if (Math.abs(hp - lastHp) < 1) stall++; else stall = 0;
        lastHp = hp;
        // cannot get at them (a wall, a roof): walk somewhere else and try again
        if (stall >= 5 && target) { stall = 0; jumps++; if (jumps > 3) { S.notes.push('unhittable ' + target.kind + ' at ' + [target.pos.x | 0, target.pos.y.toFixed(1), target.pos.z | 0] + ' inv=' + target.invulnerable + ' me ' + [P.pos.x | 0, P.pos.z | 0] + ' ' + label); break; } const a = rnd(0, 6.28); intent = () => move(Math.sin(a), Math.cos(a)); await wait(1.5); }
      }
    }
    intent = null;
    const won = !S.died && !hostiles(pred).length;
    const dur = +(now - t0).toFixed(1);
    S.fightT += dur;
    if (boss || dur > 25 || S.deaths.length > d0) S.fights.push({ label, boss: boss ? boss.kind + ' L' + boss.level : undefined, sec: dur, pl: P.playerLevel(), hurt: +(S.dmgTaken - dmg0).toFixed(2), died: S.deaths.length - d0, won, left: boss && !won ? +(boss.hp / boss.maxHp).toFixed(2) : undefined, kinds: boss ? undefined : Object.keys(names).join(',') });
    return won;
  };

  /* ── walking ── */
  const walk = async (x, z, r = 1.6, { fightOnWay = true, limit = 600, label = '' } = {}) => {
    const t0 = now;
    let path = null, wi = 0, lastPos = [P.pos.x, P.pos.z], lastAt = now, stuckN = 0, replanAt = 0, fall = P.pos.y;
    let tx = x, tz = z;
    while (now - t0 < limit) {
      if (Math.hypot(P.pos.x - tx, P.pos.z - tz) <= r) { intent = null; return true; }
      if (S.died) return false;
      if (P.locked || m.core.G.busy) { await idle(); continue; }
      if (fightOnWay) {
        const th = threat(9);
        if (th.length) { await fight((e) => e.alerted && dist(e) < 16, { limit: 90, label: 'road ' + label }); path = null; lastAt = now; continue; }
      }
      heal();
      // far goals are walked in legs so the search stays small
      if (!path || wi >= path.length || now > replanAt) {
        replanAt = now + 20;
        const d = Math.hypot(tx - P.pos.x, tz - P.pos.z);
        path = astar(P.pos.x, P.pos.z, tx, tz, r, d > 250 ? 400000 : 120000);
        wi = 0;
        if (!path) {
          path = astar(P.pos.x, P.pos.z, tx, tz, r + 3, 200000);
          if (!path) { S.unreachable.push({ from: [P.pos.x | 0, P.pos.z | 0], to: [tx | 0, tz | 0], label }); path = [[tx, tz]]; }
        }
      }
      while (wi < path.length - 1 && Math.hypot(path[wi][0] - P.pos.x, path[wi][1] - P.pos.z) < 1.4) wi++;
      const w = wi >= path.length - 1 && Math.hypot(tx - P.pos.x, tz - P.pos.z) < 3 ? [tx, tz] : path[wi];
      intent = () => { move(w[0] - P.pos.x, w[1] - P.pos.z); lookYaw = Math.atan2(moveX, moveZ); lookPitch = -0.2; };
      const before = [P.pos.x, P.pos.z];
      await frame();
      S.walked += Math.min(1, Math.hypot(P.pos.x - before[0], P.pos.z - before[1])); S.travel += DT;
      if (Math.hypot(w[0] - P.pos.x, w[1] - P.pos.z) < 1.4) wi++;
      const ground = g.world.heightAt(P.pos.x, P.pos.z);
      if (P.pos.y < ground - 3 && P.pos.x < 2000) { S.falls.push({ at: [P.pos.x | 0, +P.pos.y.toFixed(1), P.pos.z | 0], ground: +ground.toFixed(1) }); P.teleport(P.pos.x, P.pos.z); }
      if (now - lastAt > 1.5) {
        if (Math.hypot(P.pos.x - lastPos[0], P.pos.z - lastPos[1]) < 0.8) {
          stuckN++;
          tap('Space');
          const ahead = path[Math.min(path.length - 1, wi + 1)];
          if (stuckN > 1) { blocked.add(key(Math.round(w[0] / CELL), Math.round(w[1] / CELL))); blocked.add(key(Math.round(ahead[0] / CELL), Math.round(ahead[1] / CELL))); path = null; const a = rnd(0, 6.28); intent = () => { move(Math.sin(a), Math.cos(a)); }; await wait(0.7); }
          if (stuckN === 3) S.stuck.push({ at: [+P.pos.x.toFixed(1), +P.pos.y.toFixed(1), +P.pos.z.toFixed(1)], to: [tx | 0, tz | 0], mode: P.mode, label });
          if (stuckN > 7) { S.notes.push('teleported past a block ' + [P.pos.x | 0, P.pos.z | 0] + ' -> ' + [tx | 0, tz | 0] + ' ' + label); P.teleport(tx, tz); await wait(0.3); intent = null; return false; }
        } else stuckN = 0;
        lastPos = [P.pos.x, P.pos.z]; lastAt = now;
      }
    }
    intent = null;
    S.notes.push('walk timeout to ' + [tx | 0, tz | 0] + ' ' + label);
    return false;
  };
  /** Walk somewhere, using the shrine network for the long haul the way a player would. */
  const go = async (x, z, r = 1.6, o = {}) => {
    const inBack = x > 2000, meBack = P.pos.x > 2000;
    if (inBack !== meBack) { S.notes.push('warp ' + (inBack ? 'into' : 'out of') + ' backrooms ' + (o.label || '')); P.teleport(x, z); await wait(0.5); return true; }
    const d = Math.hypot(P.pos.x - x, P.pos.z - z);
    if (d > 220) {
      let best = null, bd = d - 120;
      for (const s of m.index.shrines()) { if (!s.found) continue; const a = L.ANCHORS[s.id]; const dd = Math.hypot(a.x - x, a.z - z); if (dd < bd) { bd = dd; best = s.id; } }
      if (best && m.index.travelTo(best)) { await wait(4); await idle(); S.travel += 6; }
    }
    const ok = await walk(x, z, r, o);
    // rest at a shrine in passing
    for (const s of m.index.shrines()) { const a = L.ANCHORS[s.id]; if (!s.found && Math.hypot(a.x - P.pos.x, a.z - P.pos.z) < 40) await useId(s.id); }
    return ok;
  };
  const useId = async (id, secs) => {
    // things registered before the bot arrived (people, shrines) are only known by where they are
    const known = reg.get(id), a = L.ANCHORS[id], q = id.startsWith('npc:') ? m.npcs.npcPos(id.slice(4)) : null;
    const it = known ?? (q ? { id, pos: q, radius: 3.1 } : a ? { id, pos: g.world.ground(a.x, a.z), radius: 3 } : null);
    if (!it) return false;
    await walk(it.pos.x, it.pos.z, Math.max(0.9, it.radius * 0.6), { label: 'use ' + id });
    lookYaw = null;
    const face = () => { lookYaw = Math.atan2(it.pos.x - P.pos.x, it.pos.z - P.pos.z); };
    intent = face;
    await wait(0.35);
    for (let tries = 0; tries < 3 && g.interact.current?.id !== id; tries++) { const a = tries * 2.1; intent = () => { face(); move(it.pos.x - P.pos.x + Math.sin(a), it.pos.z - P.pos.z + Math.cos(a)); }; await wait(0.5); intent = face; await wait(0.2); }
    if (g.interact.current?.id !== id) { intent = null; return false; }
    const n = Math.ceil(((secs ?? it.hold ?? 0) + 0.15) / DT);
    hold('KeyE', n);
    for (let i = 0; i < n + 3; i++) await frame();
    intent = null;
    await idle();
    return true;
  };

  /* ── the shopping and fiddling a player does between quests ── */
  const tidy = () => {
    const a = g.arsenal;
    while (a.count('potion') < 5 && a.count('truffle') >= 12 + 30) { a.takeItem('truffle', 12); a.addItem('potion', 1, true); }
    for (const slot of ['suit', 'melee', 'ranged']) fill(slot);
    // take a newly handed weapon only when it hits harder than the one already built up
    for (const slot of ['melee', 'ranged']) {
      const power = (id) => { a.equip(slot, id); fill(slot); return Object.values(a.weaponDamage(slot)).reduce((x, y) => x + y, 0) * (a.stat(slot, 'attackSpeed') || 1); };
      const own = a.ownedGear.filter((o) => a.gear[o.id].slot === slot);
      if (own.length < 2) continue;
      let best = a.equipped[slot], bv = power(best);
      for (const o of own) { const v = power(o.id); if (v > bv * 1.05) { bv = v; best = o.id; } }
      a.equip(slot, best);
    }
    for (const slot of ['melee', 'ranged']) fill(slot);
  };
  // fill mod slots: damage, health and shields first, then spend slop on what is in use
  const fill = (slot) => {
    const a = g.arsenal;
    const score = (md) => { const s = md.stats; return (s.damage || 0) * 5 + (s.health || 0) * 3 + (s.shield || 0) * 2 + (s.armor || 0) * 2 + (s.critChance || 0) + (s.critMult || 0) + (s.attackSpeed || 0) * 3 + (s.heat || s.cold || s.shock || s.toxin || 0) * 2 + 0.1; };
    {
      const gid = a.equipped[slot];
      const owned = a.ownedMods.filter((o) => a.mods[o.id].slot === slot).sort((x, y) => score(a.mods[y.id]) * (1 + y.rank) - score(a.mods[x.id]) * (1 + x.rank));
      const og = a.ownedGear.find((o) => o.id === gid);
      const have = () => og.builds[og.build];
      for (const o of owned) {
        if (have().includes(o.uid)) continue;
        for (let i = 0; i < 8; i++) if (!have()[i] && a.installMod(gid, i, o.uid) === null) break;
      }
      // spend slop on the mods in use, cheapest rank first
      for (let n = 0; n < 6; n++) {
        const used = have().filter(Boolean).map((u) => a.ownedMods.find((o) => o.uid === u)).filter((o) => o && o.rank < a.mods[o.id].maxRank && o.rank < 3);
        used.sort((x, y) => x.rank - y.rank);
        const o = used[0];
        if (!o) break;
        const c = a.rankUpCost(o.uid);
        if (c.truffles > a.count('truffle') - 60 || a.rankUpMod(o.uid) !== null) break;
      }
    }
  };
  const snapshot = () => {
    const a = g.arsenal;
    return { level: P.playerLevel(), xp: Math.round(P.xp), truffles: a.count('truffle'), hp: Math.round(P.maxHp), shield: Math.round(P.maxShield), potions: a.count('potion'), mods: a.ownedMods.length, melee: a.equipped.melee, ranged: a.equipped.ranged, suit: a.equipped.suit, ranks: a.ownedGear.map((o) => o.id + ':' + o.rank).join(' ') };
  };
  const stats = (reset) => {
    const out = { simMin: +(S.sim / 60).toFixed(1), fightMin: +(S.fightT / 60).toFixed(1), travelMin: +(S.travel / 60).toFixed(1), talkMin: +(S.talkT / 60).toFixed(1), walkedM: Math.round(S.walked), lines: S.lines, deaths: S.deaths, fights: S.fights, dodges: S.dodges, perfect: S.perfect, hitsTaken: S.hitsTaken, potions: S.potions, stuck: S.stuck, falls: S.falls, unreachable: S.unreachable, notes: S.notes };
    if (reset) for (const k in S) S[k] = Array.isArray(S[k]) ? [] : k === 'by' ? {} : 0;
    return out;
  };
  window.__bot = { render: (dt) => b0(dt), g, m, L, reg, S, frame, wait, idle, walk, go, useId, fight, hostiles, threat, dist, move, tap, hold, release, tidy, snapshot, stats, astar, cell, setIntent: (f) => (intent = f), look: (y, p) => { lookYaw = y; lookPitch = p ?? -0.2; } };
  return true;
};
`;
