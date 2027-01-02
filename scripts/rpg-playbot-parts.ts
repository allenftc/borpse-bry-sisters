/** The test plans of the honest-play bot. */
import type { Harness } from './rpg-playbot';
import { QUEST } from './rpg-playbot-quest';

export const MAIN = ['q1_bacon', 'q2_tusks', 'q3_path', 'q4_upstream', 'q5_lag', 'q6_office', 'q7_king', 'q8_apple', 'q9_feast'];
export const load = async (h: Harness, snapshot?: string | null, query?: string) => {
  await h.boot(snapshot, query);
  await h.js(QUEST.replace('window.__questInit = () => {', 'const init = () => {') + ' init();');
};

export const PARTS: Record<string, (h: Harness, args: string[]) => Promise<void>> = {
  /** Fresh save, or the save from the quest before, played honestly. */
  async story(h, [from = '1', to = '3']) {
    const a = Number(from), z = Number(to);
    await load(h, a === 1 ? null : `after_q${a - 1}.json`, a === 1 ? 'play&fresh&q=low' : 'play&q=low');
    for (let n = a; n <= z; n++) {
      const id = MAIN[n - 1];
      try {
        await h.js(`return window.__quest.play('${id}');`);
        await h.js(`await b.wait(4); await b.idle(); g.ui.close(); b.tidy();`);
        h.report(id, await h.js(`return { ...b.snapshot(), ...b.stats(true) };`));
        await h.save(`after_q${n}.json`);
      } catch (e) {
        h.fail(id, e);
        h.report(id + ' partial', await h.js(`return { ...b.snapshot(), ...b.stats(true) };`).catch(() => null));
        await h.save(`fail_q${n}.json`);
        return;
      }
    }
  },
  /** boss <kind> <arena> <level> <snapshot> [tries]: the fight alone, from a story save. */
  async boss(h, [kind, arena, level, snap, tries = '3']) {
    for (let i = 0; i < Number(tries); i++) {
      await load(h, snap);
      h.report(`${kind} try ${i + 1}`, await h.js(`
        const En = await import('/src/rpg/enemies/index.ts'), A = m.core ? b.L.ARENAS['${arena}'] : null;
        b.S.died = 0; g.player.restore(); g.ui.close(); g.enemies.ambient = false; b.tidy();
        m.kebab.setWanted(0); for (const t of ['kk:guard', 'kk:hunt']) g.enemies.clear(t);
        while (g.arsenal.count('potion') < 5) g.arsenal.addItem('potion', 1, true);
        g.player.teleport(A.x, A.z + 10, Math.PI); await b.wait(1);
        const e = En.startBoss(g, '${kind}', '${arena}', ${Number(level)}); await b.wait(0.5); await b.idle();
        const won = await b.fight((x) => x === e || x.isBoss || x.alerted, { limit: 600, label: 'lab', until: () => !e.alive });
        const by = JSON.parse(JSON.stringify(b.S.by)), s = b.stats(true), r = { won: !e.alive, sec: +(s.fightMin * 60).toFixed(0), left: +(e.hp / e.maxHp).toFixed(2), deaths: s.deaths.length, potions: s.potions, hurt: +(s.fights[0]?.hurt ?? 0), by };
        En.endBoss(g); g.enemies.clear(e.tag); g.player.statuses.length = 0; await b.wait(3); return r;`));
    }
  },
};
/** probe <snapshot>: weapon and survivability numbers of a story save. */
PARTS.probe = async (h, [snap]) => {
  await load(h, snap);
  h.report('probe', await h.js(`
    const a = g.arsenal, out = { level: g.player.playerLevel(), hp: g.player.maxHp | 0, shield: g.player.maxShield | 0, armor: a.stat('suit', 'armor') | 0 };
    for (const o of a.ownedGear) { const d = a.gear[o.id]; if (d.slot === 'suit') continue; a.equip(d.slot, o.id); b.tidy(); if (a.equipped[d.slot] !== o.id) a.equip(d.slot, o.id);
      const w = a.weaponDamage(d.slot); out[o.id] = { rank: o.rank, dmg: Math.round(Object.values(w).reduce((x, y) => x + y, 0)), aspd: +(a.stat(d.slot, 'attackSpeed') || 0).toFixed(2), cap: a.capacity(o.id), mods: o.builds[o.build].filter(Boolean).map((u) => { const m = a.ownedMods.find((x) => x.uid === u); return m.id + m.rank; }).join() }; }
    out.unused = a.ownedMods.map((m) => m.id + m.rank).join(); return out;`));
};
/** sides <chunk> <of> [snapshot]: every side quest from a story save, played through. */
PARTS.sides = async (h, [chunk = '0', of = '1', snap = 'after_q9.json', only]) => {
  await load(h, snap);
  const ids = await h.js<string[]>(`g.enemies.ambient = true; return Object.values(m.engine.QUESTS).filter((q) => q.kind === 'side').map((q) => q.id);`);
  const mine = only ? only.split(',') : ids.filter((_, i) => i % Number(of) === Number(chunk));
  for (const id of mine) {
    try {
      const r = await h.js(`
        g.player.restore(); g.ui.close(); b.S.died = 0;
        if (m.core.G.s.quests['${id}']?.st === 'done') return 'already';
        delete m.core.G.s.quests['${id}']; m.engine.runs.delete('${id}');
        const q = m.engine.QUESTS['${id}'];
        if (!m.engine.runs.get('${id}')) m.engine.start('${id}', true);
        b.tidy(); await b.wait(0.5);
        const t0 = b.S.sim;
        const timeout = new Promise((_, no) => { const iv = setInterval(() => { if (b.S.sim - t0 > 1500) { clearInterval(iv); no(new Error('over 25 sim minutes: stage ' + m.core.G.s.quests['${id}']?.stage)); } }, 500); });
        await Promise.race([window.__quest.play('${id}'), timeout]);
        await b.wait(2); await b.idle();
        const s = b.stats(true);
        return { min: s.simMin, deaths: s.deaths.length, by: s.deaths.map((d) => d.by).slice(0, 4), notes: s.notes.slice(0, 5), stuck: s.stuck.slice(0, 2), unreachable: s.unreachable.slice(0, 2), falls: s.falls.slice(0, 2) };`);
      h.report(id, r);
    } catch (e) {
      h.fail(id, e);
      await h.save('side_tmp.json');
      await load(h, snap);
    }
  }
};
/** walk [roads|things]: every road on foot, then a path and a prompt for every collectible, shrine and person. */
PARTS.walk = async (h, [what = 'all', snap = 'after_q9.json']) => {
  await load(h, snap);
  await h.js(`g.enemies.ambient = false; for (const t of ['kk:guard', 'kk:hunt']) g.enemies.clear(t); m.kebab.setWanted(0); m.core.G.s.raid.next = 1e12;`);
  if (what !== 'things') {
    const n = await h.js<number>(`return b.L.ROADS.length;`);
    for (let r = 0; r < n; r++) {
      h.report(`road ${r}`, await h.js(`
        const pts = b.L.ROADS[${r}].pts, out = {};
        for (const dir of [1, -1]) {
          const p = dir > 0 ? pts : [...pts].reverse();
          g.player.teleport(p[0][0], p[0][1]); await b.wait(0.5);
          for (const q of p.slice(1)) { const ok = await b.walk(q[0], q[1], 4, { fightOnWay: false, limit: 90, label: 'road ${r}' }); if (!ok) g.player.teleport(q[0], q[1]); }
        }
        const s = b.stats(true); return { m: s.walkedM, stuck: s.stuck.map((x) => [x.at, x.to]).slice(0, 4), falls: s.falls.slice(0, 3), unreachable: s.unreachable.slice(0, 3), notes: s.notes.slice(0, 3) };`));
    }
  }
  if (what !== 'roads') {
    h.report('things', await h.js(`
      const Lo = await import('/src/rpg/quests/lore.ts'), Pe = await import('/src/rpg/quests/people.ts'), Fo = await import('/src/rpg/quests/folk.ts');
      const list = [...Lo.PAGES.map((p) => ['page ' + p.id, p.at, 'page:' + p.id]), ...Lo.CHESTS.map((p, i) => ['chest ' + i, p, 'chest:' + i]), ...Lo.GOLDEN.map((p, i) => ['gold ' + i, p, 'gold:' + i]),
        ...Object.keys(b.L.ANCHORS).filter((k) => k.startsWith('shrine')).map((k) => [k, k]), ...[...Pe.PEOPLE, ...Fo.FOLK()].map((p) => ['npc ' + p.id, typeof p.at === 'function' ? p.at() : p.at, 'npc:' + p.id])];
      // forget what was picked up, so the prompts come back
      m.core.G.s.lore.length = 0; m.core.G.s.chests.length = 0; m.core.G.s.golden.length = 0;
      const bad = [], shrines = m.index.shrines().map((s) => b.L.ANCHORS[s.id]);
      let n = 0;
      for (const [name, at] of list) {
        if (!at) continue;
        const v = m.core.spot(at, 0.6), x = v.x, z = v.z;
        // come from 14 m away, on whichever side has a way in
        let ok = false, why = 'no path';
        g.player.teleport(x, z); await b.wait(0.8);
        const inBack = x > 2000;
        for (let a = 0; a < 6.28 && !ok; a += 0.8) {
          const sx = x + Math.sin(a) * 14, sz = z + Math.cos(a) * 14;
          if (!b.cell(Math.round(sx / 1.25), Math.round(sz / 1.25)).ok) continue;
          const path = b.astar(sx, sz, x, z, 2, 6000);
          if (!path) continue;
          g.player.teleport(sx, sz); await b.wait(0.3);
          const got = await b.walk(x, z, 2, { fightOnWay: false, limit: 25, label: name });
          if (!got) { why = 'could not walk in'; continue; }
          ok = true;
        }
        if (ok) { await b.wait(0.4); const cur = g.interact.current?.id; const s0 = cur ?? ''; const want = name.split(' ')[0]; if (!s0) { ok = false; why = 'no prompt, dy ' + (g.player.pos.y - v.y).toFixed(1); } }
        else if (Math.abs(g.player.pos.y - v.y) > 2) why += ', y ' + g.player.pos.y.toFixed(1) + ' vs ' + v.y.toFixed(1);
        if (!ok) bad.push(name + ' [' + x.toFixed(0) + ',' + v.y.toFixed(1) + ',' + z.toFixed(0) + '] ' + why);
        n++;
      }
      b.stats(true);
      return { checked: n, bad };`));
  }
};
/** js <snapshot> <code>: run a snippet against a story save (debugging). */
PARTS.js = async (h, [snap, code]) => { await load(h, snap); h.report('js', await h.js(code)); };
/** Play any needle game that is showing its bar (cooking, fishing, pies). Used by `misc`. */
const NEEDLE = `
  const bars = new Map(), bar0 = g.ui.bar.bind(g.ui); g.ui.bar = (i, x) => { bars.set(i, x); bar0(i, x); };
  const needle = async (prefix, done, limit = 2400) => { let cool = 0; for (let k = 0; k < limit && !done(); k++) { const v = [...bars].find(([i, x]) => i.startsWith(prefix) && x)?.[1]; const mm = v && /\\((\\d+)–(\\d+)\\)/.exec(v.label); if (mm && cool <= 0) { const n = v.value + (Math.random() - 0.5) * 8; if (n > +mm[1] && n < +mm[2]) { b.tap('KeyE'); cool = 20; } } cool--; await b.frame(); } return done(); };`;
PARTS.misc = async (h, [what = 'conquered,floors,games,encounters,raid,buffet', snap = 'after_q9.json']) => {
  const parts: Record<string, string> = {
    conquered: `const k = g.scene.getObjectByName('kebab:king'), f = g.scene.getObjectByName('kebab:free'); await b.wait(1);
      return { flag: g.quests.flag('kebab.conquered'), kingDressing: k?.visible, freeDressing: f?.visible };`,
    floors: `const a = b.L.ANCHORS.backroomsPortal; let went = 0, quit = false; const out = [];
      const d0 = g.ui.dialogue; g.ui.dialogue = async (lines) => { for (const l of lines) if (l.choices) { let i = l.choices.findIndex((c) => c.tag === 'Challenge' || c.tag === 'Deeper'); if (went >= 4) i = l.choices.length - 1; if (i >= 0) { went++; l.choices[i].onPick(); } else l.choices[l.choices.length - 1].onPick(); } };
      g.player.teleport(a.x - 2, a.z + 2); await b.wait(1); if (!await b.useId('br:in')) { b.setIntent(() => b.look(Math.atan2(a.x - g.player.pos.x, a.z - g.player.pos.z))); await b.wait(1); b.tap('KeyE'); await b.wait(3); }
      for (let k = 0; k < 60 && g.player.pos.x < 2000; k++) { await b.wait(0.2); await new Promise((r) => setTimeout(r, 100)); }
      await b.wait(1); await b.idle();
      for (let n = 0; n < 4 && g.player.pos.x > 2000; n++) {
        const t0 = b.S.sim, best = m.core.G.s.floors, d = b.S.deaths.length;
        for (let k = 0; k < 400 && m.core.G.event === 'floor' && !b.S.died; k++) { if (b.threat(60).length || b.hostiles((e) => e.tag === 'br:floor').length) await b.fight((e) => e.tag === 'br:floor', { limit: 60, label: 'floor' }); else { await b.walk(3000, 2964, 4, { limit: 5 }); await b.wait(1); } }
        out.push({ floor: n + 1, sec: (b.S.sim - t0) | 0, died: b.S.deaths.length - d, best: m.core.G.s.floors });
        b.S.died = 0; for (let k = 0; k < 60 && m.core.G.event !== 'floor'; k++) { await b.wait(0.2); await new Promise((r) => setTimeout(r, 100)); }
      }
      g.ui.dialogue = d0; return { out, x: g.player.pos.x | 0, event: m.core.G.event };`,
    games: `${NEEDLE} const a = g.arsenal, res = {};
      a.addItem('apple', 3); const pies = a.count('pie'); const pa = m.core.spot(['farmhouse', -5, 8], 0.7);
      await b.go(pa.x, pa.z, 2); await b.wait(0.5); res.piePrompt = g.interact.current?.id; b.tap('KeyE'); await b.wait(0.5);
      res.pie = await needle('mg:', () => a.count('pie') > pies); res.apples = a.count('apple');
      const fa = m.core.spot([-266, 376], 0.7); const n0 = m.core.G.s.flags.fish || 0;
      await b.go(fa.x, fa.z, 2); await b.wait(0.5); res.fishPrompt = g.interact.current?.id; res.fishAt = [fa.x, fa.y, fa.z].map((v) => +v.toFixed(1)); b.tap('KeyE'); await b.wait(0.5);
      res.fish = await needle('mg:', () => (m.core.G.s.flags.fish || 0) > n0); return res;`,
    encounters: `const out = []; g.enemies.ambient = false;
      for (const [x, z] of [[-150, -36], [60, 290], [260, 70], [25, -260]]) for (let k = 0; k < 4; k++) {
        g.player.teleport(x, z); g.player.restore(); await b.wait(1); const a = g.arsenal, t = a.count('truffle'), p = a.count('pie');
        m.explore.startEncounter(k); await b.wait(0.3);
        const mk = m.index.markers().find((q) => q.id === 'encounter'); if (!mk) { out.push(k + ':no marker'); continue; }
        if (k < 2) { await b.walk(mk.pos.x, mk.pos.z, 6, { fightOnWay: false, limit: 20 }); await b.fight((e) => e.tag === 'encounter', { limit: 90 }); await b.wait(2); }
        else if (k === 3) { await b.useId('enc:cart'); await b.wait(1); }
        else { const ok = await b.useId('enc:shop'); await b.wait(0.3); out.push('shop ' + ok + ' ' + g.ui.menu); g.ui.close(); }
        const left = !!m.index.markers().find((q) => q.id === 'encounter');
        if (k !== 2 && (left || (a.count('truffle') === t && a.count('pie') === p))) out.push([x, z, k, 'unresolved', left, b.hostiles((e) => e.tag === 'encounter').map((e) => [e.kind, e.pos.x | 0, +e.pos.y.toFixed(1), e.pos.z | 0])]);
      }
      return out;`,
    raid: `const out = [];
      for (const allen of [false, true]) {
        const s = m.core.G.s.raid; for (let k = 0; k < 900 && m.index.raidState(); k++) { g.player.restore(); m.events.tickEvents?.(1); await b.fight((e) => e.tag === 'raid' || e.isBoss, { limit: 20 }); await b.wait(1); } b.stats(true); s.count = allen ? 2 : 0; s.next = 1e12; const won = s.won, lost = s.lost;
        g.player.restore(); g.player.teleport(0, 16); b.tidy(); await b.wait(1); const t0 = b.S.sim, far = [];
        m.events.startRaid(3);
        for (let k = 0; k < 1200 && m.index.raidState(); k++) {
          if (b.hostiles((e) => e.tag === 'raid' || e.isBoss).length) await b.fight((e) => e.tag === 'raid' || e.isBoss, { limit: 30, label: 'raid' }); else { await b.walk(0, 12, 4, { limit: 5 }); await b.wait(1); }
          if (k % 5 === 4) for (const e of g.enemies.list) if (e.alive && e.tag === 'raid' && Math.hypot(e.pos.x, e.pos.z - 10) > 45) far.push([e.kind, e.pos.x | 0, +e.pos.y.toFixed(1), e.pos.z | 0]);
          if (b.S.died) { b.S.died = 0; await b.wait(2); }
        }
        const sec = (b.S.sim - t0) | 0, st = b.stats(true); out.push({ allen, won: s.won - won, lost: s.lost - lost, sec, deaths: st.deaths.map((d) => d.by), far: far.slice(0, 4), stuck: st.stuck.slice(0, 3), notes: st.notes.slice(0, 3) });
      }
      return out;`,
    buffet: `g.player.restore(); g.player.teleport(0, 10); b.tidy(); await b.wait(1); if (!m.events.startBuffet()) return 'refused ' + m.core.G.event; const t0 = b.S.sim;
      for (let k = 0; k < 300 && m.core.G.event === 'buffet' && m.core.G.s.buffet.best < 10 && !b.S.died; k++) { if (b.hostiles((e) => e.tag === 'buffet').length) await b.fight((e) => e.tag === 'buffet', { limit: 30, label: 'buffet' }); else await b.wait(1); }
      const r = { best: m.core.G.s.buffet.best, sec: (b.S.sim - t0) | 0, died: !!b.S.died }; m.events.stopBuffet(); await b.wait(3); b.stats(true); return { ...r, event: m.core.G.event };`,
  };
  for (const name of what.split(',')) {
    await load(h, snap);
    try { h.report(name, await h.js(parts[name])); } catch (e) { h.fail(name, e); }
  }
};
/** What must survive a reload. Runs in the page. */
const DIGEST = `const a = g.arsenal, Q = m.core.G.s;
  return { xp: Math.round(g.player.xp), equipped: a.equipped, gear: a.ownedGear, mods: a.ownedMods, items: a.items,
    quests: Q.quests, lore: Q.lore, chests: Q.chests, golden: Q.golden, plots: Q.plots.length, flags: Q.flags, floors: Q.floors, tracked: Q.tracked, raid: [Q.raid.won, Q.raid.lost], buffet: Q.buffet,
    shrines: m.index.shrines().filter((s) => s.found).map((s) => s.id), tier: g.enemies.worldTier, pos: [Math.round(g.player.pos.x), Math.round(g.player.pos.z)] };`;
PARTS.save = async (h) => {
  const round = async (name: string, snap: string, setup: string, o: { write?: boolean } = {}) => {
    await load(h, snap);
    await h.js(setup);
    const before = await h.js<Record<string, unknown>>(DIGEST);
    // `write: false` reloads without asking for a save, like closing the tab
    await h.js(`g.save.enabled = true; ${o.write === false ? '' : 'g.save.write();'}`);
    await load(h, undefined);
    await h.js(`await b.wait(1);`);
    const after = await h.js<Record<string, unknown>>(DIGEST);
    const diff: Record<string, unknown> = {};
    for (const k of Object.keys(before)) if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) diff[k] = [JSON.stringify(before[k]).slice(0, 140), JSON.stringify(after[k]).slice(0, 140)];
    const state = await h.js(`return { ev: m.core.G.event, busy: m.core.G.busy, boss: !!g.enemies.boss, wanted: g.quests.wanted, alive: g.player.alive, locked: g.player.locked, hp: +(g.player.hp / g.player.maxHp).toFixed(2), region: g.world.region, y: +g.player.pos.y.toFixed(1), ground: +g.world.heightAt(g.player.pos.x, g.player.pos.z).toFixed(1), live: [...m.engine.runs.keys()] };`);
    h.report(name, { diff, state });
  };
  await round('gear, mods, builds, money', 'after_q9.json', `
    const a = g.arsenal, id = a.equipped.melee; a.addItem('supercharger', 2); a.addItem('polarizer', 2); a.addItem('truffle', 1234);
    a.supercharge(id); a.polarize(id, 1, 'snout'); a.setBuild(id, 2); a.installMod(id, 0, a.ownedMods.find((o) => a.mods[o.id].slot === 'melee').uid);
    const other = a.ownedGear.find((o) => a.gear[o.id].slot === 'suit' && o.id !== a.equipped.suit); if (other) a.equip('suit', other.id);
    m.core.G.s.chests.push('3'); m.core.G.s.golden.push(2); g.quests.setFlag('test.flag', 7); g.enemies.worldTier = 1; m.core.G.s.tier = 1;
    await b.go(-318, -38, 3); await b.useId('shrine_folkvalley'); await b.wait(2); await b.walk(-300, -46, 2);`);
  await round('tab closed without a manual save', 'after_q5.json', `g.save.enabled = true; g.arsenal.addItem('truffle', 55); await b.walk(140, 440, 2);`, { write: false });
  await round('side quest half done', 'after_q9.json', `delete m.core.G.s.quests.s_glasses; m.engine.start('s_glasses', true); await b.wait(1); const r = m.engine.runs.get('s_glasses'); await window.__quest.doObjective(r, 0); await b.wait(1);`);
  await round('mid boss', 'after_q6.json', `g.player.teleport(40, -540); const En = await import('/src/rpg/enemies/index.ts'); En.startBoss(g, 'boss_kebabking', 'kebabArena', 20); await b.wait(8); await b.idle(); m.core.G.s.flags.x = 1;`);
  await round('mid quest boss (q3 guppy)', 'after_q2.json', `m.engine.start('q3_path', true); const r = m.engine.runs.get('q3_path'); while (r.s.stage < 8) r.next(); await b.wait(1); g.player.teleport(-548, -80); for (let i = 0; i < 40 && !g.enemies.boss; i++) { await b.wait(1); await b.idle(); } await b.wait(5); if (!g.enemies.boss) b.S.notes.push('no boss');`);
  await round('inside the Backrooms', 'after_q9.json', `const a = b.L.ANCHORS.backroomsEntry; g.player.teleport(a.x, a.z); await b.wait(3);`);
  await round('inside the kingdom', 'after_q9.json', `g.player.teleport(40, -470); await b.wait(3);`);
  await round('while wanted', 'after_q6.json', `g.player.teleport(40, -440); m.kebab.setWanted(3); await b.wait(5);`);
  await round('during a farm raid', 'after_q9.json', `g.player.teleport(0, 16); m.events.startRaid(2); await b.wait(8);`);
  await round('dead', 'after_q5.json', `g.player.teleport(-100, -20); await b.wait(1); g.combat.deal(g.player, { damage: { true: 1e6 }, critChance: 0, critMult: 1, statusChance: 0, stagger: 0, knockback: 0, dir: g.player.pos.clone().set(0, 0, 1), point: g.player.pos.clone(), source: null, kind: 'hazard' }); for (let i = 0; i < 20; i++) g.tick(1 / 30);`);
};
/** soak [minutes]: long mixed play, watching for errors and things that only ever grow. */
PARTS.soak = async (h, [minutes = '20', snap = 'after_q9.json']) => {
  await load(h, snap);
  await h.js(`
    const count = () => { let objs = 0; const geos = new Set(), mats = new Set(); g.scene.traverse((o) => { objs++; if (o.geometry) geos.add(o.geometry.uuid); if (o.material) for (const x of [o.material].flat()) mats.add(x.uuid); });
      let listeners = 0; for (const s of g.bus.map.values()) listeners += s.size; const cols = new Set(); for (const l of g.physics.grid.values()) for (const c of l) cols.add(c);
      const r = g.gfx.renderer.info.memory;
      return { objs, geos: geos.size, mats: mats.size, gpuGeo: r.geometries, tex: r.textures, listeners, colliders: cols.size, combatants: g.combat.combatants.length, enemies: g.enemies.list.length, dom: document.getElementsByTagName('*').length, heapMB: (performance.memory?.usedJSHeapSize / 1e6) | 0 }; };
    // listeners added to window or document
    window.__added = 0; for (const t of [window, document]) { const add = t.addEventListener.bind(t), rem = t.removeEventListener.bind(t); t.addEventListener = (...x) => { window.__added++; add(...x); }; t.removeEventListener = (...x) => { window.__added--; rem(...x); }; }
    window.__count = count;`);
  const spots = [[0, 16], [-330, -46], [-236, 362], [140, 455], [480, -345], [40, -470], [420, 115], [600, 150], [60, 290]];
  const total = Number(minutes) * 60;
  let cycle = 0, sim = 0;
  while (sim < total) {
    const [x, z] = spots[cycle % spots.length];
    const r = await h.js<{ sim: number; c: unknown; note: string[] }>(`
      const a = g.arsenal; g.player.restore(); g.ui.close(); b.S.died = 0; g.enemies.ambient = true;
      g.player.teleport(${x}, ${z}); g.gfx.setHour(${(cycle * 7) % 24}); b.render(0.016); await b.wait(2);
      // stroll, fight whatever turns up, call up trouble, poke menus and gear
      m.explore.startEncounter(${cycle % 4});
      if (${cycle % 9} === 0) m.events.startRaid(2);
      if (${cycle % 9} === 3) m.events.startBuffet();
      g.enemies.spawn(['grillbot', 'spitter', 'tenderizer', 'bomber', 'skewerhound', 'kebabGuard', 'rottenApple', 'nullMesh', 'glitchFighter'][${cycle % 9}], g.world.ground(g.player.pos.x + 6, g.player.pos.z + 4), { alerted: true, tag: 'soak' });
      for (let k = 0; k < 6; k++) { await b.fight((e) => (e.alerted && b.dist(e) < 30) || e.tag === 'soak', { limit: 18 }); b.tap('Digit' + (1 + k % 4)); b.tap('KeyF'); b.setIntent(() => b.move(Math.sin(k * 2.1), Math.cos(k * 2.1))); await b.wait(3); b.tap('Space'); b.setIntent(null); await b.wait(1); b.render(0.016); }
      const q = a.ownedGear.filter((o) => a.gear[o.id].slot === ['melee', 'ranged', 'suit'][${cycle % 3}]); a.equip(a.gear[q[0].id].slot, q[${cycle} % q.length].id);
      for (const menu of ['arsenal', 'map', 'journal', 'pause']) { g.ui.open(menu); await new Promise((r) => setTimeout(r, 60)); g.ui.close(); }
      if (m.core.G.event === 'buffet') m.events.stopBuffet();
      g.enemies.clear('soak'); await b.wait(8); b.render(0.016);
      const st = b.stats(false), s = st.simMin * 60; const note = st.notes.slice(-2); const out = { sim: s, note, c: { ...window.__count(), added: window.__added, deaths: st.deaths.length } }; b.stats(true); return out;`);
    sim += r.sim;
    h.report(`soak ${(sim / 60).toFixed(1)}m cycle ${cycle}`, r.c);
    cycle++;
  }
};
