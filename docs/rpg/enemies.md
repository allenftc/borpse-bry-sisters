# Enemies and bosses

`src/rpg/enemies/` (AI, bosses), `src/rpg/chars/creatures*` (non-human models, preview page `dev/enemies.html`).

## API (`enemies/index.ts`, plus `ctx.enemies`)
- `ctx.enemies.spawn(kind, pos, { level, elite, tag, alerted, leash })`, `clear(tag)`, `countTag(tag)`, `worldTier`, `ambient`, `boss`.
- `spawnWave(ctx, { kinds, n, level, center, radius, tag, elite, affix, passive })`
- `setPatrol(enemy, points, speed)`, `setPassive(enemy, on)`
- `startBoss(ctx, kind, arenaId, level)`, `endBoss(ctx)`. Events: `boss:start`, `boss:phase`, `boss:end { kind, won }`.

Camps come from `CAMPS` and road patrols from `ROADS` (`core/layout.ts`). Elites get an affix: Extra Crispy, Frozen Dinner, Electrified, Juicy, Double Portion, Marinated.

## Bosses (three phases each; stagger them for a free hit)
| Boss | Arena | Moves and counterplay |
|---|---|---|
| Allen | hwangCourt, farmYard | fork swipes, slam, chopstick volley, Wok Guard (flank or crack), spin then dizzy, dash (bait into a wall), soy rain, snack carts (interrupt), Sauce Shield (smash jars), brigade; Earwhen joins at phase 3 in Hwang Court |
| Earwhen | Puyallup | spray sweep, cream stream, Mega Dollop (interrupt; slippery puddles), flaming robots, belly slam (jump the ring), snack breaks |
| Kebab King | kebabArena | lance thrusts, doner dance (jump the blades), royal guards, skewer tiles, garlic zones, joust, disguise slip below 25% |
| Path Guppy | guppyEnd | fog ambushes, lantern charge, fishing hook, guppylings, flees and returns |
| Charig | arcadeArena | dash-cancels, tongue whip and grapple, lag teleport, clones (the real one sheds pixels), reversed-controls patch; ends cured, not hurt |
| Wireframe | backroomsCore | polygon lasers, shard volleys, de-rezzing tiles, vertex nova; fewer polygons and faster each phase |

Boss scripts are generators run by `plan()` in `bosses/common.ts`. Use `try/finally` for anything a move creates: staggers and deaths close the script part-way.
