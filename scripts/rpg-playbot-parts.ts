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
