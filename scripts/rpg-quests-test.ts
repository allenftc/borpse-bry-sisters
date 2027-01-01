/**
 * Plays the story in the running game (dev server on PORT, default 5199) by driving real objectives, then checks
 * save/reload, farm raids, wanted escalation, a bounty and the Midnight Buffet.
 *   node scripts/run-ts.mjs scripts/rpg-quests-test.ts [story|systems|all]
 */
import { execSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';

/** Runs in the page. Plain JavaScript. */
const DRIVER = String.raw`
window.__boot = async () => {
  const g = window.__game;
  const m = {};
  for (const k of ['engine', 'core', 'events', 'explore', 'kebab', 'npcs', 'bounties', 'index']) m[k] = await import('/src/rpg/quests/' + k + '.ts');
  window.__render = g.gfx.render;
  g.gfx.render = () => {};
  const asked = {};
  const seen = { lines: 0, choices: 0 };
  g.ui.dialogue = async (lines) => {
    seen.lines += lines.length;
    for (const l of lines) {
      if (!l.choices) continue;
      seen.choices++;
      const c = l.choices;
      let i = c.findIndex((x) => x.tag === 'Accept');
      if (i < 0) i = c.findIndex((x) => x.tag === 'Main quest');
      if (i < 0 && c.some((x) => x.tag === 'Leave')) i = c.findIndex((x) => x.tag === 'Leave');
      if (i < 0) { const n = (asked[l.text] = (asked[l.text] || 0) + 1); i = Math.min(n - 1, c.length - 1); }
      c[i].onPick();
    }
  };
  const tick = async (sec = 0.5) => {
    g.player.hp = g.player.maxHp; g.player.shield = g.player.maxShield;
    g.player.invulnerable = true;
    g.step(sec);
    await new Promise((r) => setTimeout(r, 0));
  };
  const idle = async () => { for (let i = 0; i < 400 && (m.core.G.busy || m.core.inCine()); i++) await tick(0.5); };
  const tp = async (p, dx = 0, dz = 0) => { g.player.teleport(p.x + dx, p.z + dz, 0); await tick(0.2); };
  const hit = (e) => g.combat.deal(e, { damage: { true: Math.max(50, e.maxHp * 0.2) }, critChance: 0, critMult: 1, statusChance: 0, stagger: 0, knockback: 0, dir: g.player.pos.clone().set(0, 0, 1), point: e.pos.clone(), source: g.player, kind: 'melee' });
  const killTag = (pred) => { let n = 0; for (const e of [...g.enemies.list]) if (e.alive && pred(e)) { e.invulnerable = false; hit(e); n++; } return n; };
  const use = async (id) => {
    await tick(0.15);
    const cur = g.interact.current;
    if (cur && cur.id === id) { cur.onUse(g); return true; }
    return false;
  };
  // every interactable, by id
  const reg = new Map();
  const add0 = g.interact.add.bind(g.interact);
  g.interact.add = (i) => { reg.set(i.id, i); const off = add0(i); return () => { if (reg.get(i.id) === i) reg.delete(i.id); off(); }; };
  window.__reg = reg;
  const press = (id) => { const i = reg.get(id); if (!i) return false; i.onUse(g); return true; };
  const talk = async (id) => {
    await idle();
    const p = m.npcs.npcPos(id);
    if (p) await tp(p, 0, 1.8);
    await tick(0.6);
    await m.npcs.talk(id);
    await tick(0.3);
    await idle();
    return !!p;
  };
  const E = m.engine;

  const doObjective = async (run, i) => {
    const o = run.stage.o[i];
    const tag = run.tag(i);
    const done = () => run.s?.st !== 'active' || run.stage?.o[i] !== o || run.isDone(i);
    const need = () => { const p = run.pos(i); return p; };
    let n = 0;
    while (!done() && n++ < 500) {
      await idle();
      if (done()) break;
      const p = need();
      switch (o.t) {
        case 'talk': {
          if (o.take) for (const k in o.take) if (g.arsenal.count(k) < o.take[k]) g.arsenal.addItem(k, o.take[k]);
          if (!await talk(o.npc)) { await tick(2); }
          break;
        }
        case 'goto': if (o.night) g.gfx.setHour(23); m.kebab.setWanted(0); await tp(p); await tick(0.5); break;
        case 'use': { if (o.quiet) { m.kebab.setWanted(0); m.kebab.wantedState.suspicion = 0; }
          const id = [...reg.keys()].find((k) => k.startsWith(tag + ':'));
          if (!id) { await tick(0.5); break; }
          if (o.night) g.gfx.setHour(23);
          await tp(reg.get(id).pos, 0.6, 0.6); await tick(0.2);
          press(id); await tick(0.5);
          break;
        }
        case 'kill': {
          if (o.camps) { if (p) await tp(p, 3, 3); await tick(0.7); killTag((e) => e.tag.startsWith(tag + ':')); }
          else { const k = o.kinds ? o.kinds[0] : 'grillbot'; g.enemies.spawn(k, g.world.ground(g.player.pos.x + 3, g.player.pos.z + 3), { level: 3, tag: 'test' }); await tick(0.2); killTag((e) => e.tag === 'test'); }
          await tick(0.3);
          break;
        }
        case 'have': g.arsenal.addItem(o.item, o.n); await tick(0.6); break;
        case 'drop': { const e = g.enemies.spawn(o.kinds[0], g.world.ground(g.player.pos.x + 3, g.player.pos.z + 3), { level: 3, tag: 'test' }); await tick(0.2); killTag((x) => x === e); await tick(0.3); break; }
        case 'defend': {
          if (p) await tp(p, 2, 2);
          await tick(1); killTag((e) => e.tag === tag); await tick(1);
          break;
        }
        case 'boss': {
          const b = g.enemies.boss;
          if (!b) { if (p) await tp(p, 0, 9); await tick(1); }
          else { b.invulnerable = false; hit(b); await tick(0.6); }
          break;
        }
        case 'race': {
          if (press(tag + ':go')) { for (const q of o.pts.slice(1)) { const s = m.core.spot(q, 1.3); await tp(s); await tick(0.3); if (done()) break; } }
          else await tick(0.5);
          break;
        }
        case 'escort': {
          if (p) await tp(p, 1.5, 1.5);
          killTag((e) => e.tag === tag);
          await tick(1);
          break;
        }
        case 'still': { await tp(p); await tick(o.secs + 2); break; }
        case 'seq': {
          if (p) await tp(p);
          const seq = o.seqs[run.have(i)];
          for (const c of seq) {
            const kind = { L: 'light', H: 'heavy', R: 'ranged', S: 'slam' }[c];
            if (kind) g.bus.emit('player:attack', { kind });
            else g.bus.emit('player:move', { kind: { D: 'dodge', J: 'jump', C: 'slide' }[c] });
            if (c === 'D') g.bus.emit('player:dodge', { perfect: false });
            await tick(0.2);
          }
          await tick(2);
          break;
        }
        case 'do': {
          if (p) await tp(p, 1, 1);
          if (o.ev === 'modInstall') {
            const a = g.arsenal, mod = a.ownedMods.find((x) => a.mods[x.id].slot === 'melee') || a.addMod('heavy_hoof');
            let ok = false;
            for (let s = 0; s < 8 && !ok; s++) ok = a.installMod(a.equipped.melee, s, mod.uid) === null;
            if (!ok) g.bus.emit('mod:install', { gearId: a.equipped.melee, modId: mod.id });
          } else if (o.ev === 'bounty') await doBounty();
          else if (o.ev === 'bulletJump' || o.ev === 'slide' || o.ev === 'glide') g.bus.emit('player:move', { kind: o.ev });
          else if (o.ev === 'dodge' || o.ev === 'perfect') g.bus.emit('player:dodge', { perfect: o.ev === 'perfect' });
          else if (o.ev === 'parry') g.bus.emit('player:parry', { enemy: g.player });
          else if (o.ev === 'combo') { g.player.combo = 0; await tick(0.1); g.player.combo = 16; g.player.comboTime = 5; }
          else g.bus.emit('player:attack', { kind: o.ev });
          await tick(0.4);
          break;
        }
        case 'custom': {
          const id = 'mg:' + tag;
          if (reg.has(id)) { await tp(reg.get(id).pos, 1, 1); press(id); await tick(0.33); }
          else {
            const k = m.kebab.king.pos();
            m.kebab.setWanted(0);
            m.kebab.wantedState.suspicion = 0;
            if (k) await tp(k, 19, 19); else if (p) await tp(p, 6, 6);
            await tick(1);
          }
          break;
        }
        default: await tick(1);
      }
    }
    if (!done()) throw new Error('stuck on ' + run.def.id + ' stage ' + run.s.stage + ' obj ' + i + ' (' + o.t + ': ' + o.text + ')');
  };

  async function doBounty() {
    m.bounties.refresh();
    const ids = m.bounties.bountyIds().filter((id) => !m.core.G.s.quests[id] || m.core.G.s.quests[id].st === 'active');
    // prefer a plain kill contract
    const id = ids.find((x) => E.QUESTS[x].stages[0].o.every((o) => o.t === 'kill' && o.camps)) || ids[0];
    g.quests.accept(id);
    await tick(0.3);
    const run = E.runs.get(id);
    if (!run) throw new Error('bounty did not start ' + id);
    for (let i = 0; run.s?.st === 'active' && i < run.stage.o.length; i++) await doObjective(run, i);
    await tick(1);
    return m.core.G.s.quests[id]?.st === 'done';
  }

  /** Play until quest id is done; stopAt = stage to stop at (for the reload test). */
  const playMain = async (id, stopAt) => {
    let guard = 0, asks = 0;
    while (guard++ < 200) {
      await idle();
      const s = m.core.G.s.quests[id];
      if (s?.st === 'done') return 'done';
      if (!s) { if (++asks > 6) throw new Error('could not accept ' + id); if (id === 'q1_bacon') await tick(2); else await talk('rickley'); continue; }
      if (s.st === 'ready') { await talk('rickley'); continue; }
      if (stopAt !== undefined && s.stage >= stopAt) return 'stopped';
      const run = E.runs.get(id);
      if (!run.objs.length) { await tick(1); continue; }
      const stage = s.stage;
      const pos = run.stage.o.map((o, i) => run.pos(i) || run.isDone(i));
      for (let i = 0; s.st === 'active' && s.stage === stage && i < run.stage.o.length; i++) {
        if (!run.isDone(i) && !pos[i]) (window.__noWaypoint ||= []).push(id + ':' + stage + ':' + i);
        await doObjective(run, i);
      }
      await tick(0.5);
    }
    throw new Error('no progress in ' + id);
  };
  window.__q = { g, m, tick, idle, tp, talk, press, reg, killTag, hit, playMain, doBounty, doObjective, seen };
  return Object.keys(m).length;
};
`;

const g = execSync('npm root -g').toString().trim();
const { chromium } = createRequire(g + '/')('playwright');
const base = `http://localhost:${process.env.PORT ?? 5199}/`;
const part = process.argv[2] ?? 'all';
const LOCK = '/tmp/rpg-shot.lock';
for (;;) {
  try { mkdirSync(LOCK); break; } catch {
    try { if (Date.now() - statSync(LOCK).mtimeMs > 300000) rmSync(LOCK, { recursive: true }); } catch { /* raced */ }
    await new Promise((r) => setTimeout(r, 500));
  }
}
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
const errors: string[] = [];
let failed = 0;
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  page.on('pageerror', (e: Error) => errors.push(e.message));
  page.on('console', (m: { type(): string; text(): string }) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  const boot = async (query: string) => {
    await page.goto(base + query, { timeout: 280000 });
    await page.waitForFunction('window.__game?.ready', null, { polling: 300, timeout: 280000 });
    await page.evaluate('window.__frozen = true');
    await page.evaluate(DRIVER);
    await page.evaluate('window.__boot()');
  };
  const t0 = Date.now();
  const run = async (name: string, js: string) => {
    try {
      const r = await page.evaluate(`(async () => { const q = window.__q, g = q.g, m = q.m; ${js} })()`);
      console.log(`PASS ${name}`, r === undefined ? '' : JSON.stringify(r), `(${Math.round((Date.now() - t0) / 1000)}s)`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${name}`, String((e as Error).message).slice(0, 600));
    }
  };
  if (part === 'story' || part === 'all') {
    await boot('?play&fresh&q=low');
    await run('fresh game: opening plays, then q1 starts', `let t = 0; while (!m.core.G.s.quests.q1_bacon && t < 120) { await q.tick(1); t++; } if (!m.core.G.s.quests.q1_bacon || m.core.G.busy || g.player.locked) throw new Error(JSON.stringify([t, m.core.G.busy, g.player.locked])); return { seconds: t };`);
  }
  await boot('?play&fresh&q=low&at=start');

  if (part === 'story' || part === 'all') {
    await run('q1_bacon', `return await q.playMain('q1_bacon');`);
    await run('q2_tusks to mid-quest', `return [await q.playMain('q2_tusks', 2), m.core.G.s.quests.q2_tusks];`);
    await run('save', `g.save.enabled = true; g.save.write(); window.__snap = JSON.stringify([m.core.G.s.quests.q2_tusks.stage, m.core.G.s.quests.q1_bacon.st]); sessionStorage.setItem('snap', window.__snap); return window.__snap;`);
    await boot('?play&q=low');
    await run('reload keeps q2 mid-quest', `await q.tick(1); const s = JSON.stringify([m.core.G.s.quests.q2_tusks.stage, m.core.G.s.quests.q1_bacon.st]); if (s !== sessionStorage.getItem('snap')) throw new Error('mismatch ' + s); if (!m.engine.runs.get('q2_tusks')?.objs.length) throw new Error('no live objectives'); return s;`);
    for (const id of ['q2_tusks', 'q3_path', 'q4_upstream', 'q5_lag', 'q6_office', 'q7_king', 'q8_apple', 'q9_feast']) {
      await run(id, `return await q.playMain('${id}');`);
    }
    await run('ending state', `for (let i = 0; i < 20 && g.ui.menu !== 'victory'; i++) await q.tick(1); window.__menu = g.ui.menu; g.ui.close(); await q.tick(1); return { menuAfterEnding: window.__menu, paused: g.paused, busy: m.core.G.busy, event: m.core.G.event, lines: q.seen.lines, noWaypoint: window.__noWaypoint || [], conquered: g.quests.flag('kebab.conquered'), level: g.player.playerLevel(), tier: m.index.worldTiers().max };`);
  }

  if (part === 'systems' || part === 'all') {
    if (part === 'systems') await run('setup', `for (const id of ['q1_bacon', 'q2_tusks']) m.core.G.s.quests[id] = { st: 'done', stage: 0, have: [], mask: [], d: {} }; for (const k in m.engine.QUESTS) {} m.engine.runs.clear(); return 'q1,q2 marked done';`);
    await run('placement: anchors, pages, chests and truffles are on open ground', `
      const L = await import('/src/rpg/quests/lore.ts'), P = await import('/src/rpg/quests/people.ts'), F = await import('/src/rpg/quests/folk.ts');
      const list = [...L.PAGES.map((p) => ['page ' + p.id, p.at]), ...L.CHESTS.map((p, i) => ['chest ' + i, p]), ...L.GOLDEN.map((p, i) => ['gold ' + i, p]), ...[...P.PEOPLE, ...F.FOLK()].map((n) => ['npc ' + n.id, typeof n.at === 'function' ? n.at() : n.at])];
      for (const d of Object.values(m.engine.QUESTS)) d.stages.forEach((st, s) => st.o.forEach((o, i) => { for (const [k, at] of (o.spots || []).entries()) list.push([d.id + ' ' + s + '.' + i + ' spot ' + k, at]); if (o.at) list.push([d.id + ' ' + s + '.' + i, o.at]); }));
      const bad = [];
      for (const [name, at] of list) {
        const w = m.core.xz(at), v = m.core.spot(at, 0.6);
        const moved = Math.hypot(v.x - w.x, v.z - w.z), lift = v.y - g.world.heightAt(v.x, v.z);
        const exact = name.startsWith('npc') && typeof at === 'string';
        if (!exact && (moved > 5 || !m.core.isFree(v.x, v.z, 0.5) || lift > 1.3)) bad.push(name + ' moved ' + moved.toFixed(1) + ' lift ' + lift.toFixed(1));
      }
      return { checked: list.length, bad };`);
    await run('Hwang Manor gate opens from both sides', `
      const a = (await import('/src/rpg/core/layout.ts')).ANCHORS.hwangGate, res = [];
      for (const dx of [-6, 6]) {
        await q.tp({ x: a.x - 60, z: a.z }); await q.tick(2);
        await q.tp({ x: a.x + dx, z: a.z });
        // region animation runs off the renderer, so draw for real while the leaves swing
        const off = g.gfx.render; g.gfx.render = window.__render;
        for (let i = 0; i < 25; i++) { await new Promise((r) => setTimeout(r, 60)); await q.tick(0.2); }
        g.gfx.render = off;
        const door = g.physics.near(a.x, a.z, 6, []).find?.((c) => c.tag === 'hwangGate');
        res.push(door ? door.enabled : 'open');
      }
      if (res.some((x) => x === true)) throw new Error('shut: ' + res);
      return res;`);
    await run('bounty', `const ok = await q.doBounty(); if (!ok) throw new Error('not paid'); return m.index.bountyMeta();`);
    await run('raid won', `const s = m.core.G.s.raid, won = s.won; m.events.startRaid(2); for (let i = 0; i < 300 && m.index.raidState(); i++) { await q.tp({ x: 0, z: 10 }); await q.tick(1); q.killTag((e) => e.tag === 'raid'); if (g.enemies.boss) { g.enemies.boss.invulnerable = false; q.hit(g.enemies.boss); } } if (s.won !== won + 1) throw new Error('not won ' + JSON.stringify([s, m.index.raidState()])); return s;`);
    await run('raid lost', `const s = m.core.G.s.raid, lost = s.lost; await q.tp({ x: 400, z: 120 }); m.events.startRaid(2); for (let i = 0; i < 400 && m.index.raidState(); i++) await q.tick(2); if (s.lost !== lost + 1) throw new Error('not lost ' + JSON.stringify(m.index.raidState())); return { lost: s.lost, trampled: s.trampled };`);
    await run('wanted escalation and escape', `
      delete m.core.G.s.flags['kebab.conquered'];
      const seenLv = [];
      const off = g.bus.on('wanted:change', (e) => seenLv.push(e.level));
      await q.tp({ x: 40, z: -440 });
      g.gfx.setHour(12);
      for (let i = 0; i < 6; i++) await q.tick(1);
      const guards = g.enemies.list.filter((e) => e.tag === 'kk:guard');
      if (!guards.length) throw new Error('no guards');
      // stand in front of one until spotted
      for (let i = 0; i < 40 && g.quests.wanted === 0; i++) { const e = guards.find((x) => x.alive); await q.tp({ x: e.pos.x + Math.sin(e.yaw) * 5, z: e.pos.z + Math.cos(e.yaw) * 5 }); await q.tick(0.3); }
      const spotted = g.quests.wanted;
      // swing at the King on his walk
      m.kebab.king.summon(); await q.tick(1);
      const k = m.kebab.king.pos();
      if (!k) throw new Error('the King is not out');
      await q.tp(k, 1.5, 1.5);
      g.bus.emit('player:attack', { kind: 'light' });
      for (let i = 0; i < 4; i++) await q.tick(1);
      const peak = g.quests.wanted;
      const hunters = g.enemies.countTag('kk:hunt');
      // escape: a hay cart, standing still
      await q.tp({ x: 20, z: -369 });
      const trace = [];
      for (let i = 0; i < 120 && g.quests.wanted > 0; i++) { await q.tick(2); const w = m.kebab.wantedState; if (i % 12 === 0) trace.push([w.level, w.hidden, Math.round(g.player.pos.x), Math.round(g.player.pos.z), Math.round(Math.hypot(g.player.vel.x, g.player.vel.z)*10)/10, g.player.mode, g.enemies.list.filter((e) => e.alive && Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z) < 5).map((e) => [e.tag, e.state, e.alerted])]); }
      window.__trace = trace;
      off();
      if (!spotted || peak <= spotted || g.quests.wanted !== 0) throw new Error(JSON.stringify({ spotted, peak, end: g.quests.wanted, seenLv, trace }));
      return { spotted, peak, hunters, levels: seenLv };`);
    await run('buffet two waves', `await q.tp({ x: 0, z: 10 }); if (!m.events.startBuffet()) throw new Error('would not start ' + m.core.G.event); for (let i = 0; i < 200 && m.core.G.s.buffet.best < 2; i++) { await q.tick(1); q.killTag((e) => e.tag === 'buffet'); } const best = m.core.G.s.buffet.best; m.events.stopBuffet(); if (best < 2) throw new Error('best ' + best); return { best };`);
    await run('jail and escape', `
      delete m.core.G.s.flags['kebab.conquered'];
      await q.tp({ x: 40, z: -440 });
      m.kebab.setWanted(2);
      g.bus.emit('player:death', { hit: null }); g.bus.emit('player:respawn', {});
      for (let i = 0; i < 4; i++) await q.tick(0.5);
      if (!m.kebab.wantedState.jailed) throw new Error('not jailed');
      if (!q.press('kk:lock')) throw new Error('no lock');
      await q.tick(0.5);
      return { jailed: m.kebab.wantedState.jailed, wanted: g.quests.wanted };`);
    await run('rematch and uprising', `
      for (const id of ['q3_path']) m.core.G.s.quests[id] = { st: 'done', stage: 0, have: [], mask: [], d: {} };
      if (!m.index.startRematch('boss_pathguppy')) throw new Error('rematch refused ' + m.core.G.event);
      for (let i = 0; i < 100 && !(m.core.G.s.rematch.boss_pathguppy > 0); i++) { await new Promise((r) => setTimeout(r, 100)); await q.tick(1); const b = g.enemies.boss; if (b) { b.invulnerable = false; q.hit(b); } }
      if (!(m.core.G.s.rematch.boss_pathguppy > 0)) throw new Error('rematch not won ' + m.core.G.event);
      m.core.G.s.flags['kebab.conquered'] = 1;
      await q.tp({ x: 40, z: -480 }); await q.tick(1);
      if (!m.events.startUprising()) throw new Error('no uprising ' + m.core.G.event);
      for (let i = 0; i < 200 && m.core.G.event === 'uprising'; i++) { await q.tick(1); q.killTag((e) => e.tag === 'uprising'); }
      return { rematches: m.core.G.s.rematch, uprisings: g.quests.flag('kebab.uprisings') };`);
    await run('shrine, garden, lore, handbook', `
      await q.tp({ x: -236, z: 364 }); await q.tick(0.3);
      if (g.interact.current?.id !== 'shrine_troutlake') throw new Error('no shrine prompt: ' + g.interact.current?.id);
      g.interact.current.onUse(g); await q.tick(1); await q.idle();
      g.arsenal.addItem('truffle', 100); if (m.core.G.s.plots[0].trampled) m.explore.plotAction(0); m.explore.plotAction(0); m.core.G.s.plots[0].g = 1; const t = g.arsenal.count('truffle'); m.explore.plotAction(0);
      await q.tp({ x: 0, z: 16 });
      const ok = m.index.travelTo('shrine_troutlake'); for (let i = 0; i < 8; i++) { await new Promise((r) => setTimeout(r, 400)); await q.tick(0.5); }
      if (!ok || Math.abs(g.player.pos.x + 236) > 6) throw new Error('travel failed ' + ok + ' ' + g.player.pos.x);
      if (g.arsenal.count('truffle') <= t) throw new Error('no harvest');
      return { shrines: m.index.shrines().filter((s) => s.found).length, lore: g.quests.lore().length, handbook: g.quests.handbook().length, markers: m.index.markers().length };`);
    await run('every side quest builds and starts', `let n = 0; const bad = []; for (const d of Object.values(m.engine.QUESTS)) { if (d.kind !== 'side') continue; try { m.engine.start(d.id, true); await q.tick(0.2); if (!m.engine.runs.get(d.id)) bad.push(d.id); else { n++; m.engine.abandon(d.id); } } catch (e) { bad.push(d.id + ' ' + e.message); } } if (bad.length) throw new Error(bad.join('; ')); return n;`);
    await run('side quests playable', `const done = [], bad = []; for (const id of (window.__sides || ['s_scarecrows', 's_glasses', 's_laps', 's_noodles', 's_combo', 's_steve', 's_pie', 's_boo'])) { try { m.engine.start(id, true); for (let k = 0; k < 40 && m.core.G.s.quests[id]?.st === 'active'; k++) { await q.idle(); await q.tick(0.5); const r = m.engine.runs.get(id); if (!r || !r.objs.length) continue; const st = r.s.stage; for (let i = 0; r.s?.st === 'active' && r.s.stage === st && i < r.stage.o.length; i++) await q.doObjective(r, i); } if (m.core.G.s.quests[id]?.st === 'ready') await q.talk(m.engine.QUESTS[id].turnIn || m.engine.QUESTS[id].giver); (m.core.G.s.quests[id]?.st === 'done' ? done : bad).push(id); } catch (e) { bad.push(id + ': ' + e.message); m.engine.abandon(id); } } if (bad.length) throw new Error(bad.join('; ') + ' | done ' + done.join()); return done.length;`);
  }
} finally {
  await browser.close();
  rmSync(LOCK, { recursive: true, force: true });
}
const uniq = [...new Set(errors)];
console.log(`${failed} failed, ${uniq.length} distinct console errors`);
for (const e of uniq.slice(0, 10)) console.log('  ', e);
process.exit(failed ? 1 : 0);
