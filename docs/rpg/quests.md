# Quests, narrative and world events (`src/rpg/quests/`)

## Layout
- `quests.ts` boots everything and implements `QuestsApi`; `index.ts` is the read API for map and menus (`shrines`, `travelTo`, `markers`, `raidState`, `gardenPlots`, `rematches`, `worldTiers`…).
- `engine.ts` + `objectives.ts` run quest data (`defs.ts`). `main.ts` is the nine story quests, `side.ts` 27 side quests, `bounties.ts` the rotating board.
- `npcs.ts`, `people.ts`, `folk.ts`, `shops.ts`: everyone, their talk, stock and strolls. Add menu entries with `addTopics(npc, key, fn)`.
- `tutorial.ts`: 31 handbook entries, one-time cards, and "Kingger, explain…".
- `kebab.ts`: sight, suspicion, wanted 1-5, hiding, posters, jail, the King's walk. Data in `regions/kebab/patrols.ts`.
- `events.ts`: farm raids, Midnight Buffet, boss rematches, uprisings, world tiers. `backrooms.ts`: endless floors.
- `explore.ts` + `lore.ts`: 7 shrines, 37 pages, 24 chests, 30 golden truffles, garden, pies, fishing, road encounters.

## Where players find the repeatables
Rickley: bounties, Buffet, rematches, world tier (after q9). Phil: uprisings. Backrooms wall: floors. Raids come by themselves every 20-35 minutes of play after q2.

## Saving
One section, `quests`. Each quest stores stage, per-objective counts and a used-spot mask; live objects are rebuilt on load. Raids, Buffet waves and wanted level are deliberately not saved.

## Test
`node scripts/run-ts.mjs scripts/rpg-quests-test.ts [story|systems|all]` (dev server running).
It drives real objectives but shortcuts fighting (large hits), material gathering (`have` items are granted) and player actions for "do N dodges" style goals (bus events), with the player invulnerable. It does not test difficulty, pacing or audio.
