# Combat core (`src/rpg/combat`)

## For enemy / boss code (quick contract)
`ctx.combat` is a `CombatX` (see `combat/combat.ts`): cast with `ctx.combat as CombatX`.
- **Every frame multiply your AI/attack dt by `combat.timeScaleOf(e)`**: 0 = stunned or frozen, <1 = chilled. Status damage ticks by itself.
- `combat.isConfused(e)` (radiation): `isHostile`/`query`/`explode`/projectiles already let it hit its friends; just retarget to the nearest hostile.
- `combat.isOpen(e)`: parried, stands still waiting for a finisher (also stunned).
- **Stagger units**: light hit 8-14, heavy 35-60, slam 45, abilities 40-100, finisher 200. Suggested poise: small 12, medium 30, big 70, boss 200 (accumulates, drains ~20/s).
- **`enemy:killed` is emitted by combat** right after `onDeath`, unless your `onDeath` emitted it synchronously. Xp, gear xp and loot drops happen off that event, in `loot.ts`. For scripted deaths emit it yourself once.
- `explode()` draws its own explosion (tag `quiet` to suppress). `falloff` = share of damage lost at the edge.
- Growth helpers in `damage.ts`: `enemyHealth(base, lv)`, `enemyArmor(base, lv)`, `enemyDamage(base, lv)`. Good level-1 bases: small 55 hp, medium 110, big 260, boss 1400+; attack damage 8 / 14 / 24. Level-1 player: 150 effective hp, ~55 dps.
- Attack tags on your `HitInfo`: `unblockable` (ignores block and parry), `grab`, `quiet`.
- The player exposes `invisible: boolean` (wireframe suit): treat as undetectable beyond 3 m.
