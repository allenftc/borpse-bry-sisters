/** Learning Trout-Fu: all five come with the trials at the dojo, and Trout sells the grown-up version of each. */
import type { Kenji } from '../combat/player';
import { TROUT_FU } from '../combat/troutfu';
import { G, flag, questDone, setFlag, sfx, stageOf, type Opt } from './core';
import { addTopics } from './npcs';

const learned = () => questDone('q4_upstream') || stageOf('q4_upstream') >= 1;
let t = 0;
export function syncTroutFu(dt: number) {
  if ((t -= dt) > 0) return;
  t = 0.5;
  const fu = (G.ctx.player as unknown as Kenji).fu, on = learned();
  for (const f of TROUT_FU) fu[f.id] = on ? 1 + flag('fu.' + f.id) : 0;
  if (on && !flag('fu.told')) {
    setFlag('fu.told');
    G.ctx.ui.toast('Trout-Fu learned: five moves', `${TROUT_FU[0].name}: roll, then hit. The rest are in the Handbook`, '🥋', 'rare');
  }
}
export function initTroutFu() {
  t = 0;
  addTopics('trout', 'fu', (): Opt[] => {
    if (!learned()) return [];
    const inp = G.ctx.input, show = (f: (typeof TROUT_FU)[number]) => f.keys.map((k) => inp.label(k)).join(', ');
    const buy = TROUT_FU.filter((f) => !flag('fu.' + f.id));
    return [
      { t: 'Show me the five moves again.', tag: 'Trout-Fu', r: TROUT_FU.map((f): [string, string] => ['trout', `${f.name}. ${f.how} That's ${show(f)}.`]) as Opt['r'] },
      ...(buy.length ? [{ t: 'Teach me the next level.', tag: 'Training', r: [{ ask: ['trout', 'Which part of the river are we deepening?'], o: [
        ...buy.map((f): Opt => ({ t: `${f.name}: ${f.level2}`, tag: `${f.cost} truffles`, r: () => {
          if (!G.ctx.arsenal.takeItem('truffle', f.cost)) return [['trout', "You're short. Of truffles, I mean. I don't do height jokes. I'm a trout."]];
          setFlag('fu.' + f.id); t = 0; sfx('levelup');
          G.ctx.ui.toast(f.master, f.level2, '🥋', 'legendary');
          return [['trout', `*forty slaps later* There. That one is called ${f.master} now. Don't use it indoors.`]];
        } })),
        { t: 'Not today.' },
      ] }] } as Opt] : []),
    ];
  });
}
