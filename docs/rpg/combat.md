# Combat core (`src/rpg/combat`)

## For enemy / boss code (quick contract)
`ctx.combat` is a `CombatX` (see `combat/combat.ts`): cast with `ctx.combat as CombatX`.
- **Every frame multiply your AI/attack dt by `combat.timeScaleOf(e)`**: 0 = stunned or frozen, <1 = chilled. Status damage ticks by itself.
- `combat.isConfused(e)` (radiation): `isHostile`/`query`/`explode`/projectiles already let it hit its friends; just retarget to the nearest hostile.
- `combat.isOpen(e)`: parried, stands still waiting for a finisher (also stunned).
- **Stagger units**: light hit 8-14, heavy 35-60, slam 45, abilities 40-100, finisher 200. Suggested poise: small 12, medium 30, big 70, boss 200 (accumulates, drains ~20/s).
- **`enemy:killed` is emitted by combat** right after `onDeath`, unless your `onDeath` emitted it synchronously. Xp, gear xp and drops come off that event (`loot.ts`). For scripted deaths emit it yourself once.
- `explode()` draws its own explosion (tag `quiet` to suppress). `falloff` = share of damage lost at the edge.
- Scaling in `damage.ts`: `enemyHealth`, `enemyArmor`, `enemyDamage` (takes level-1 base stats) and `BOSS_HP` (per-boss health multiplier, applied in `enemies/foe.ts`).
- Attack tags on your `HitInfo`: `unblockable` (ignores block and parry), `grab`, `quiet`.
- The player exposes `invisible` (Unrendered): undetectable beyond 3 m.

## What is in it
- **Movement** (`player.ts`, `camera.ts`): sprint, double jump, wall kick, mantle, slide, bullet jump (slide + jump), aim glide, dodge with i-frames and perfect-dodge slow-mo, sneaking, swimming, lock-on, wall/ceiling-aware camera, death and shrine respawn.
- **Melee** (`melee.ts`, `stances.ts`): 7 weapons with their own move sets, 4 stance mods, heavy, slam, slide and dodge attacks, parry into finisher, combo multiplier, hit-stop, magnetism.
- **Ranged** (`ranged.ts`): 6 weapons (arrow-like, automatic, beam, charge, splash), reload, spread, weak spots.
- **Abilities** (`abilities/`): 6 suits x 4, keys 1-4; suit passives in `hooks.ts` and `loot.ts`.
- **Arsenal** (`arsenal.ts`, `gear.ts`, `mods.ts`): 99 mods, elements combine in slot order, 4 sets, polarity, capacity, ranks, 3 builds, gear ranks 0-30, supercharger, polarizer, recipes.
- **Loot** (`loot.ts`): xp, gear xp, pickups (truffles, slop, materials, mods, health, energy, ammo) that fly to Kenji.

## Balance
Model and assertions: `node scripts/run-ts.mjs scripts/rpg-combat-test.ts` (levels 1, 10, 20, 30 with plausible builds).
Grillbot 2-5 light hits; Kebab Guard takes Kenji down in 6-8 blows, a Tenderizer in 6-7, bosses in 6-9; boss fights 3-6 minutes for an honest story build (measured with scripts/rpg-playbot.ts)
(assumes attacking 45% of the time, abilities adding 25%).
