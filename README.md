# The Borpse Bry Sisters

An open-world farm RPG in the browser. You're Kenji the pig. Allen B. Hwang is hungry, he lives two
valleys over in Puyallup, and he has a bib with your face on it. Explore, take jobs, build up your
gear, and go stop him before he eats the crops, the pies, and you.

Built with React, Three.js, Tailwind and Vite. The original arena brawler (solo, with bots, or online
with up to 8 players) is still here as the **Classic Arena**, at `#classic`.

## The open world

- **Rickley** hands out the main quests and bounties. **Kingger** explains how everything works and runs the lab.
- Ten main quests and 29 side quests across the farm, haunted Folk Valley, Trout Lake, Crossroads (a public market
  with a stage, a food court, a giant chess set and Uncle's Games), the Gen Ed Campus, and Puyallup, down I-5.
  Kebab Kingdom is in another universe, through the Backrooms.
- People have news after every chapter, visit each other, come along when asked, and sit down to supper at the farm.
- Six bosses, seven melee and six ranged weapons, and seven suits with four abilities each, all customised with mods.
- Things to keep doing afterwards: bounties, farm raids, boss rematches, endless waves, Backrooms floors,
  and tougher world tiers.

| Action | Key |
|---|---|
| Move / look | `W` `A` `S` `D` / mouse |
| Light / heavy attack | Left click / middle click or `V` |
| Aim (then left click to fire) / reload / swap weapon | Right click / `R` / `F` |
| Jump / dodge / slide | `Space` / `Shift` / `C` or `X` |
| Sprint | Right `Shift` or `Caps Lock` |
| Block / lock on | `B` / `T` |
| Abilities / quick item | `1`–`4` / `Q` |
| Talk, use, pick up | `E` |
| Arsenal / map / journal / pause | `I` or `Tab` / `M` / `J` / `Esc` |

Keys can be rebound in Settings. There are controls for gamepads and touch screens too. The game saves
by itself in your browser. If it runs slowly, lower the graphics quality in Settings.

Design notes are in [docs/rpg](docs/rpg), and sources and licences in [docs/rpg/credits](docs/rpg/credits).

**Together:** up to four players can share the valley. See [docs/COOP.md](docs/COOP.md).
**Saves** can be downloaded, copied as a code and loaded elsewhere from the Save Files screen.
**Windows app:** see [docs/DESKTOP.md](docs/DESKTOP.md).

## Classic Arena

Open the game with `#classic` at the end of the address. Defend the farm through 8 courses, from the Appetizer to The Grand Feast and a finale boss. Between fights, spend truffles at
Rickley's shop and Kingger's lab, learn moves from Trout at the lake, and hunt for truffles and rebel
hogs in haunted Folk Valley. Ring the dinner bell when you're ready for the next course.

### Controls

| Action | Keyboard + mouse | Touch |
|---|---|---|
| Move | `W` `A` `S` `D` | Joystick (lower-left) |
| Look | Mouse (click the game first), arrow keys | Drag anywhere else |
| Headbutt (chain three for a finisher) | Left click / `J` | **BUTT** |
| Hog Charge | Right click / `K` | **DASH** |
| Dodge roll | `Shift` | **ROLL** |
| Jump | `Space` | **JUMP** |
| Abilities (once unlocked) | `Q` `F` `C` `V` `X` `G` or `1`–`6` | Extra buttons appear |
| Talk / use / dig | `E` | Tap the prompt |
| Ask Herb (in Folk Valley) | `R` | Button appears |
| Pause / mute | `Esc` or `P` / `M` | Pause button |

Every key can be rebound in **Settings**, and touch buttons can be moved around. Gamepads work too;
the game shows the controller layout once it sees one.

## Running it locally

Needs Node 20 or newer.

```bash
npm ci
npm run dev
```

Then open <http://localhost:5173>.

`node_modules` is checked into the repo, but it may not match your operating system. If `npm run dev`
fails with "Permission denied" or a missing native module, run `npm ci` again; it reinstalls cleanly.

### Online play locally

Run the game server next to the dev server. The dev page connects to it automatically:

```bash
npm run server
```

```bash
npm run dev
```

Type a name, press **Host a room**, and share the four-letter room code or the invite link. In a
room, other players' names float over their pigs, and the top-right corner shows your ping and where
the server is.

## Deploying

- **Website (GitHub Pages):** `.github/workflows/pages.yml` builds the game and deploys it on every
  push to `master`. Turn it on once under **Settings → Pages → Source: GitHub Actions**.
- **Game server:** a `Dockerfile` is included and runs on Fly.io, Render, Railway or any VPS. To let
  the Pages site use it, set the repository variable `GAME_SERVER_URL` to the server's `https://`
  address and re-run the Pages workflow.

[docs/HOSTING.md](docs/HOSTING.md) covers hosting from your own PC, tunnels, server settings (including
`SERVER_LOCATION` for the ping badge) and what doesn't work.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Builds the game into `dist/`: one `index.html` plus the `rpg/` and `music/` folders it loads |
| `npm run server` | Runs the multiplayer server from source (port 8080) |
| `npm run server:build` / `npm start` | Bundles the server, then runs the bundle |
| `npm run net:test` | End-to-end online test: real server plus several simulated browsers |
| `npm run sim:soak` | Headless bot herd plays the real simulation |
| `npm run allen:test` / `finale:test` / `hunt:test` | Focused simulation tests |

## Project layout

```
src/
  App.tsx            React shell: screens, HUD, touch controls
  rpg/               the open-world RPG (see docs/rpg/DESIGN.md)
  game/Game.ts       browser client: rendering, input, camera, effects, sound
  game/sim/          every game rule, with no Three.js or DOM, so the server can run it too
  game/net/          wire protocol and the browser's connection to the game server
  ui/                HUD, menus, shop, settings, touch controls
server/              Node game server: rooms, WebSockets, serves the built page
scripts/             headless tests
docs/                MULTIPLAYER.md (architecture), HOSTING.md (running a server)
```

## Credits

Original game by [allenftc](https://github.com/allenftc/borpse-bry-sisters). This fork adds touch
controls, online multiplayer and GitHub Pages hosting.
