/** Plays one quest's objectives the way a player would. Runs in the page after rpg-playbot-page. */
export const QUEST = String.raw`
window.__questInit = () => {
  const b = window.__bot, { g, m, S, reg, L } = b, P = g.player, E = m.engine;
  const bars = new Map(), bar0 = g.ui.bar.bind(g.ui);
  g.ui.bar = (id, v) => { bars.set(id, v); bar0(id, v); };
  const DT = 1 / 30;
  const died = () => { if (S.died) { S.died = false; return true; } return false; };

  const talk = async (id) => {
    await b.idle();
    const p = m.npcs.npcPos(id);
    if (!p) { await b.wait(1); return false; }
    await b.go(p.x, p.z, 2.2, { label: 'talk ' + id });
    if (!await b.useId('npc:' + id)) { S.notes.push('no prompt for ' + id + ' at ' + [p.x | 0, p.z | 0] + ' cur ' + g.interact.current?.id + ' me ' + [P.pos.x | 0, P.pos.z | 0] + ' busy ' + m.core.G.busy + ' ev ' + m.core.G.event + ' p ' + JSON.stringify(reg.get('npc:' + id)?.prompt?.())); await m.npcs.talk(id); }
    await b.idle();
    return true;
  };
  const campsWith = (kinds) => L.CAMPS.filter((c) => c.kinds.some((k) => !kinds || kinds.includes(k))).sort((a, c) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(c.x - P.pos.x, c.z - P.pos.z));
  /** Gather by clearing the nearest camps, waiting for none to respawn. */
  const hunt = async (kinds, done, label) => {
    const inside = P.pos.x > 2000;
    let n = 0;
    for (const c of inside ? [] : campsWith(kinds)) {
      if (done() || n++ >= 6) break;
      await b.go(c.x, c.z, 6, { label });
      await b.wait(1);
      await b.fight((e) => Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < c.r + 14, { label });
      await b.wait(2);
      if (died()) n--;
    }
    return done();
  };

  const doObjective = async (run, i) => {
    const o = run.stage.o[i], tag = run.tag(i), label = run.def.id + ':' + run.s.stage + ':' + o.t;
    const done = () => run.s?.st !== 'active' || run.stage?.o[i] !== o || run.isDone(i);
    const mine = (e) => e.tag === tag || e.tag.startsWith(tag + ':');
    for (let n = 0; !done() && n < 14; n++) {
      await b.idle();
      if (done()) break;
      died();
      const p = run.pos(i);
      if (o.night && !g.gfx.isNight()) { g.gfx.setHour(22.5); S.notes.push('waited for night ' + label); }
      switch (o.t) {
        case 'talk':
          if (o.take) for (const k in o.take) if (g.arsenal.count(k) < o.take[k]) { S.notes.push('granted ' + k + ' x' + (o.take[k] - g.arsenal.count(k)) + ' for ' + label); g.arsenal.addItem(k, o.take[k] - g.arsenal.count(k)); }
          await talk(o.npc);
          break;
        case 'goto':
          if (p) await b.go(p.x, p.z, Math.max(1.5, (o.r ?? 7) * 0.5), { label, fightOnWay: !o.quiet });
          await b.wait(1);
          if (o.quiet && !done()) { m.kebab.setWanted(0); await b.wait(2); }
          break;
        case 'use': {
          if (o.quiet && m.kebab.wantedState.level > 0) { S.notes.push('wanted while sneaking ' + label); m.kebab.setWanted(0); }
          const ids = [...reg.keys()].filter((k) => k.startsWith(tag + ':')).sort((a, c) => reg.get(a).pos.distanceTo(P.pos) - reg.get(c).pos.distanceTo(P.pos));
          if (!ids.length) { await b.wait(1); break; }
          const it = reg.get(ids[n % ids.length === 0 ? 0 : 0]);
          await b.go(it.pos.x, it.pos.z, 7, { label, fightOnWay: !o.quiet });
          if (!o.quiet) await b.fight((e) => e.alerted && b.dist(e) < 18, { label, limit: 90 });
          await b.wait(0.5);
          const id = [...reg.keys()].find((k) => k.startsWith(tag + ':') && reg.get(k).pos.distanceTo(P.pos) < 12) ?? ids[0];
          if (!await b.useId(id)) {
            await b.fight((e) => b.dist(e) < 18, { label, limit: 60 });
            if (n > 3 && reg.has(id)) { S.notes.push('could not reach ' + id + ' ' + label + ' at ' + [reg.get(id).pos.x | 0, reg.get(id).pos.y.toFixed(1), reg.get(id).pos.z | 0] + ' me ' + [P.pos.x | 0, P.pos.y.toFixed(1), P.pos.z | 0] + ' cur ' + g.interact.current?.id); reg.get(id).onUse(g); }
          }
          await b.wait(0.5);
          break;
        }
        case 'kill': {
          if (o.camps) {
            if (p) await b.go(p.x, p.z, 8, { label });
            await b.wait(1);
            await b.fight(mine, { label, limit: 200 });
          } else await hunt(o.kinds, done, label);
          await b.wait(0.5);
          break;
        }
        case 'have': case 'drop': {
          const kinds = o.kinds ?? ['grillbot', 'spitter', 'skewerhound'];
          if (!await hunt(kinds, done, label) && o.t === 'have') { const short = o.n - g.arsenal.count(o.item); if (short > 0) { S.notes.push('granted ' + o.item + ' x' + short + ' ' + label); g.arsenal.addItem(o.item, short); } }
          await b.wait(1);
          break;
        }
        case 'defend': {
          if (p) await b.go(p.x, p.z, 3, { label });
          const t0 = S.sim, d0 = S.deaths.length, dmg = S.dmgTaken;
          for (let k = 0; k < 400 && !done() && !S.died; k++) {
            if (b.hostiles((e) => e.tag === tag).length) await b.fight((e) => e.tag === tag, { label, limit: 60 });
            else { if (p && Math.hypot(P.pos.x - p.x, P.pos.z - p.z) > 4) await b.walk(p.x, p.z, 3, { label, limit: 8 }); await b.wait(0.5); }
          }
          await b.wait(1);
          S.fights.push({ label: label + ' defend', sec: +(S.sim - t0).toFixed(0), pl: P.playerLevel(), hurt: +(S.dmgTaken - dmg).toFixed(2), died: S.deaths.length - d0, won: done() });
          break;
        }
        case 'boss': {
          const a = p ?? P.pos;
          if (!g.enemies.boss) await b.go(a.x, a.z, 7, { label });
          for (let k = 0; k < 30 && !g.enemies.boss && !done(); k++) { await b.idle(); await b.wait(1); if (!g.enemies.boss && k % 6 === 5) await b.go(a.x + (k % 12 > 5 ? 2 : -2), a.z, 2, { label }); }
          await b.idle();
          const boss = g.enemies.boss;
          if (boss) await b.fight((e) => e === boss || e.isBoss || (e.alerted && b.dist(e) < 24), { label: label + ' ' + boss.kind, limit: 780, until: () => !boss.alive });
          else S.notes.push('no boss appeared ' + label);
          await b.wait(6);
          await b.idle();
          break;
        }
        case 'race': {
          if (reg.has(tag + ':go')) { await b.useId(tag + ':go'); for (const q of o.pts.slice(1)) { if (done()) break; const s = m.core.spot(q, 1.3); await b.walk(s.x, s.z, 1.6, { label, fightOnWay: false, limit: 60 }); } }
          else await b.wait(1);
          break;
        }
        case 'escort': {
          if (p) await b.walk(p.x, p.z, 3.5, { label, limit: 120 });
          await b.fight(mine, { label, limit: 60 });
          await b.wait(1);
          n--; if (S.sim > (run.escT ??= S.sim + 600)) n = 99;
          break;
        }
        case 'still': if (p) await b.go(p.x, p.z, 1.5, { label }); await b.wait(o.secs + 2); break;
        case 'seq': {
          if (p) await b.go(p.x, p.z, 4, { label });
          await b.fight((e) => e.alerted && b.dist(e) < 14, { label });
          for (const c of o.seqs[run.have(i)] ?? '') {
            if (c === 'L') { b.tap('Mouse0'); await b.wait(0.5); }
            else if (c === 'H') { b.tap('KeyV'); await b.wait(0.9); }
            else if (c === 'R') { if (P.weaponMode !== 'ranged') { b.tap('KeyF'); await b.wait(0.4); } b.tap('Mouse0'); await b.wait(0.35); b.tap('KeyF'); await b.wait(0.2); }
            else if (c === 'D') { b.tap('ShiftLeft'); await b.wait(0.55); }
            else if (c === 'J') { b.tap('Space'); await b.wait(0.25); }
            else if (c === 'S') { b.tap('KeyV'); await b.wait(1.2); }
            else if (c === 'C') { b.setIntent(() => b.move(1, 0)); await b.wait(0.8); b.tap('KeyC'); await b.wait(0.5); b.setIntent(null); }
          }
          await b.wait(2);
          break;
        }
        case 'do': {
          if (p) await b.go(p.x, p.z, 6, { label });
          if (o.ev === 'modInstall') { b.tidy(); const a = g.arsenal, mod = a.ownedMods.find((x) => a.mods[x.id].slot === 'melee') || a.addMod('heavy_hoof'); if (!done()) { let ok = false; for (let s = 0; s < 8 && !ok; s++) ok = a.installMod(a.equipped.melee, s, mod.uid) === null; if (!ok) S.notes.push('mod install refused'); } }
          else if (o.ev === 'bounty') await doBounty();
          else for (let k = 0; k < o.n * 2 && !done(); k++) {
            const a = k % 2 ? 1 : -1;
            if (o.ev === 'bulletJump') { b.setIntent(() => b.move(a, 0)); await b.wait(0.9); b.hold('KeyC', 24); await b.wait(0.25); b.tap('Space'); await b.wait(0.9); b.setIntent(null); }
            else if (o.ev === 'slide') { b.setIntent(() => b.move(a, 0)); await b.wait(1); b.hold('KeyC', 20); await b.wait(0.8); b.setIntent(null); }
            else if (o.ev === 'glide') { b.tap('Space'); await b.wait(0.3); b.tap('Space'); await b.wait(0.2); b.hold('Mouse2', 40); await b.wait(1.4); }
            else if (o.ev === 'dodge' || o.ev === 'perfect') { if (o.ev === 'perfect') { if (!b.threat(20).length) await hunt(null, () => done() || b.threat(20).length, label); await b.fight((e) => e.alerted && b.dist(e) < 20, { label }); } else { b.tap('ShiftLeft'); await b.wait(0.8); } }
            else if (o.ev === 'parry' || o.ev === 'combo') { await hunt(null, done, label); }
            else if (o.ev === 'heavy') { b.tap('KeyV'); await b.wait(1); }
            else if (o.ev === 'ranged') { if (P.weaponMode !== 'ranged') { b.tap('KeyF'); await b.wait(0.4); } b.hold('Mouse0', 12); await b.wait(0.8); }
            else if (o.ev === 'slam') { b.tap('Space'); await b.wait(0.3); b.tap('KeyV'); await b.wait(1.2); }
            else { b.tap('Mouse0'); await b.wait(0.5); }
          }
          if (P.weaponMode === 'ranged') b.tap('KeyF');
          await b.wait(0.5);
          if (!done() && (o.ev === 'parry' || o.ev === 'combo' || o.ev === 'perfect')) { S.notes.push('emitted ' + o.ev + ' ' + label); for (let k = 0; k < o.n; k++) { if (o.ev === 'parry') g.bus.emit('player:parry', { enemy: P }); else if (o.ev === 'perfect') g.bus.emit('player:dodge', { perfect: true }); else { P.combo = 0; await b.wait(0.1); P.combo = 16; P.comboTime = 5; await b.wait(0.2); } } }
          break;
        }
        case 'custom': {
          const id = 'mg:' + tag;
          if (reg.has(id)) {
            await b.useId(id);
            let last = null, cool = 0;
            for (let k = 0; k < 2400 && !done(); k++) {
              if (S.died || g.player.pos.distanceTo(reg.get(id).pos) > 6) { S.notes.push('left the minigame ' + JSON.stringify([S.died, m.core.G.event, P.pos.x | 0, P.pos.z | 0])); S.died = false; break; }
              const v = bars.get(id);
              if (!v) { if (k > 30) break; }
              else {
                const mm = /\((\d+)–(\d+)\)/.exec(v.label);
                // a person reads the needle and presses a touch early or late
                if (mm && cool <= 0 && last !== null) { const next = v.value + (Math.random() - 0.5) * 8; if (next > +mm[1] && next < +mm[2]) { b.tap('KeyE'); cool = 20; } }
                last = v.value;
              }
              cool--;
              await b.frame();
            }
          } else {
            // tail: crouch behind him; if seen, get out of sight and let it cool, no cheating
            let spotted = 0, prev = null, hx = 0, hz = 1;
            for (let k = 0; k < 500 && !done(); k++) {
              const q = m.kebab.king.pos();
              if (q && prev) { const dx = q.x - prev[0], dz = q.z - prev[1], l = Math.hypot(dx, dz); if (l > 0.3) { hx = dx / l; hz = dz / l; } }
              if (q) prev = [q.x, q.z];
              if (g.quests.wanted > 0) {
                spotted++;
                await b.walk(20, -369, 3, { label: 'hide', fightOnWay: false, limit: 30 });
                for (let i = 0; i < 60 && g.quests.wanted > 0 && !S.died; i++) await b.wait(1);
                continue;
              }
              if (!q) { if (p) await b.walk(p.x, p.z, 6, { label, fightOnWay: false, limit: 10 }); await b.wait(1); continue; }
              const tx = q.x - hx * 15, tz = q.z - hz * 15;
              if (Math.hypot(tx - P.pos.x, tz - P.pos.z) > 5) await b.walk(tx, tz, 3, { label, fightOnWay: false, limit: 3 });
              b.hold('KeyC', 20);
              await b.wait(0.6);
            }
            if (spotted) S.notes.push('spotted ' + spotted + 'x while tailing the King');
          }
          await b.idle();
          break;
        }
        default: await b.wait(1);
      }
    }
    if (!done()) throw new Error('stuck on ' + label + ' obj ' + i + ' "' + o.text + '" have ' + run.have(i) + ' me ' + [P.pos.x | 0, P.pos.y.toFixed(1), P.pos.z | 0] + ' p ' + JSON.stringify(run.pos(i)) + ' busy ' + m.core.G.busy + ' ev ' + m.core.G.event);
  };

  const doBounty = async () => {
    m.bounties.refresh();
    const ids = m.bounties.bountyIds().filter((id) => !m.core.G.s.quests[id] || m.core.G.s.quests[id].st === 'active');
    const id = ids.find((x) => E.QUESTS[x].stages[0].o.every((o) => o.t === 'kill' && o.camps)) || ids[0];
    g.quests.accept(id);
    await b.wait(0.3);
    const run = E.runs.get(id);
    if (!run) throw new Error('bounty did not start ' + id);
    for (let i = 0; run.s?.st === 'active' && i < run.stage.o.length; i++) await doObjective(run, i);
    await b.wait(1);
    return m.core.G.s.quests[id]?.st === 'done';
  };

  const play = async (id, { stopAt, giver = 'rickley', onStage } = {}) => {
    let asks = 0;
    for (let guard = 0; guard < 120; guard++) {
      await b.idle();
      const s = m.core.G.s.quests[id], q = E.QUESTS[id];
      if (s?.st === 'done') return 'done';
      if (!s) {
        if (++asks > 4) throw new Error('could not accept ' + id);
        if (id === 'q1_bacon') await b.wait(3); else await talk(q.giver || giver);
        continue;
      }
      if (s.st === 'ready') { await talk(q.turnIn || q.giver); continue; }
      if (stopAt !== undefined && s.stage >= stopAt) return 'stopped';
      const run = E.runs.get(id);
      if (!run?.objs.length) { await b.wait(1); continue; }
      const stage = s.stage;
      b.tidy();
      console.log('PROGRESS ' + id + ' stage ' + stage + ' t ' + (S.sim | 0) + ' deaths ' + S.deaths.length + ' at ' + [P.pos.x | 0, P.pos.z | 0]);
      if (onStage) await onStage(run);
      for (let i = 0; s.st === 'active' && s.stage === stage && i < run.stage.o.length; i++) await doObjective(run, i);
      await b.wait(0.5);
    }
    throw new Error('no progress in ' + id);
  };
  window.__quest = { play, doObjective, doBounty, talk, hunt };
};
`;
