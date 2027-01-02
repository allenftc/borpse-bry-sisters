# Playing the open world together

Up to four players, in `src/rpg/net/`. Choose **Play Together** on the title or pause screen, open your farm, and give friends the four-letter code.

## Ways to connect (`link.ts`)

| Where the game runs | What carries it |
| --- | --- |
| The claude.ai page | The page's shared room. Viewers must be signed in and have the page shared with them. |
| `npm run build && npm run server` | `server/relay.ts`, at `ws://host:PORT/rpg?farm=CODE`. To let friends in from outside your network, see [HOSTING.md](HOSTING.md). |
| The desktop app | The same server, inside the app. Only this computer can join unless it is started with **Host for friends**. |
| Tabs of one browser | `?coop=tabs`, for testing. |

## How it works

- There is no referee. Each enemy is run by the game that spawned it; everyone else shows a puppet (`bodies.ts`). Each player runs their own pig.
- Every player sends one small state about 15 times a second: where they are, their enemies near somebody else, and events. Events are numbered and repeated for a moment, so a lost packet loses nothing (`wire.ts`).
- Hitting a puppet sends the damage to its owner. An enemy hitting a friend sends the hit to the friend's game, which applies their dodge, block and shield.
- Camps are spawned once, by whoever gets there first (lowest id on a tie), and stay while anyone is near.
- Kills count for everyone within 75 m: XP, loot and quest progress. Quests, gear and saves stay each player's own.
- Time of day follows whoever last changed it. Menus do not pause the world, but nothing can hurt you in one.
- Everything from another player is checked before use (`num`, `str`, `arr`), but players trust each other's games about damage. It is for friends, not for strangers.

## Checks

```
npm run rpg:save:test
PORT=8080 npm run server    # then, in another terminal:
npm run rpg:relay:test
```
