# The Borpse Bry Sisters: open-world RPG design

Third-person open-world action RPG in three.js. Photoreal look, deadpan-absurd writing. You are Kenji.
Code lives in `src/rpg/`. Systems only know each other through `core/types.ts` and the event bus.
`core/layout.ts` is the map. The original arena brawler is untouched and reachable at `#classic`.

## Canon
- **The Borpse Bry Sisters are exactly three people: Kenji, Kingger and Rickley.** They live on Borpse Bry Farm. Nobody else is a sister, and nobody else lives there.
- **Kenji** (player): chubby pig-eared kid in a cream onesie and red neckerchief. Snout, curly tail. Fights with tusks, trotters and whatever is lying around.
- **Rickley**: farmer, quilted brown jacket, plaid shirt, wheat stalk in the mouth, permanent squint. Drawl ("Hwang fella", "'fore", "ain't"). **Gives the main quests and bounties.**
- **Kingger**: inventor, curly dark hair, glasses, beige hoodie, tool belt. Dry, precise, overconfident statistics. **Explains every mechanic**, runs the lab (crafting, mods). Afraid of "the tickling of Earwhen".
- **Allen B. Hwang**: the villain. Orange chef's coat, orange bow tie, grey trousers, giant fork and chopsticks. Always hungry, rude about it, refuses tofu. Lives in **Puyallup**, apple country, in Hwang Manor. Raids the farm now and then, otherwise stays home.
- **The Kebab King**: ruler of Kebab Kingdom; secretly Allen's alter ego (crown, cape, same face, everybody pretends not to notice). Spots you → sends guards with kebab skewers.
- **Earwhen**: Allen's backup. Huge, sky-blue hoodie, backwards red cap, cream tank on his back, whipped-cream cannon ("Did somebody say… DINNER?"). Runs the Creamery in Puyallup.
- **Charig** (Smash Battles Strip): Allen's former best friend from the old school lab. Big curly hair, green shirt, and a **cursed phone** running Smash Battles that gave him glowing red eyes and a colossal tongue. Perfectly friendly and articulate about it. Speedrunner.
- **Kioff** (Gen Ed Campus): graphics wizard, purple hoodie, headphones, drawing tablet. Opened a portal to the Backrooms by accident.
- **Trout** (Trout Lake): an actual trout, martial-arts sensei with a headband. Teaches melee combos.
- **Herb** (Folk Valley): lantern-carrying truffle hog; the rebel hogs Eric, Farsight, Marin, emulsifiedhorsemeat and evilwitchwhoisachicken (a chicken, a witch) live there too.
- **Path Guppy** (Folk Valley): a bipedal guppy in waders who jump-scares people on HIS path.
- Backstory: the AL vs Gen Ed war at school; Allen, Charig and Kioff shared the lab; Allen ate the lab's experiments, was kicked out, and never stopped being hungry.
- Tone: slapstick. No blood, no gore. People are knocked out, robots fall apart, produce bursts.

## Story spine (Rickley hands out every main quest)
1. **Bacon at Dawn**: farm, first grillbots, Kingger's crash course. 2. **Tusks Out**: training yard, first mods, first bounty. 3. **The Path**: Folk Valley, Herb, truffles, Path Guppy.
4. **Upstream**: Trout's trials. 5. **Lag Spike**: Charig's cursed phone, glitch boss, curse tamed. 6. **Office Hours**: Kioff, the Backrooms, the Wireframe.
7. **Long Live the King**: infiltrate Kebab Kingdom, the Falafel Resistance, conquer it. 8. **Apple Country**: Puyallup, the orchards, Earwhen's creamery. 9. **The Grand Feast**: Allen + Earwhen at Hwang Court.
MacGuffin: the three sacred ingredients of the **Tofu of Satisfaction**, the one meal that can fill Allen. Ending: he finally tries the tofu.
Repeatable: bounties, farm raids, boss rematches, Midnight Buffet (endless waves), Backrooms floors, kingdom uprisings, world tiers (Rare → Medium Rare → Medium → Well Done → Burnt).

## Item ids (arsenal owns definitions; anyone may grant/require them)
Currency/material: `truffle` (money), `slop` (ranks up mods), `scrap` (kitchen bots), `circuit`, `chilicore`, `boarhide`, `mushcap`, `guppyscale`, `pixel` (glitch), `polygon` (gen ed), `almondwater`, `skewer`, `spice`, `goldleaf`, `apple`, `cider`, `cream`, `rareapple`, `charcoal`, `supercharger`, `polarizer`.
Consumables: `potion` (heal), `energydrink` (energy), `pie` (regen), `chilioil` (heat buff), `tofu` (shield).
Key items: `goldentruffle`, `dojobelt`, `cursedphone`, `tabletpen`, `kingdomdisguise`, `kebabcrown`, `creamvalve`, `silkentofu`, `sacredsoy`, `hundredspice`.
Gear ids — suits: `suit_classic`, `suit_tesla`, `suit_rivermonk`, `suit_speedrunner`, `suit_wireframe`, `suit_kebabking`. Melee: `tusks`, `pitchfork`, `rollingpin`, `troutblades`, `greatfork`, `tenderizer`, `royalskewer`. Ranged: `corncannon`, `slingshot`, `zapper`, `chopstickbow`, `creamcannon`, `applelauncher`.

## Budgets
60 fps on a mid-range laptop GPU at `high`. Instancing/merging everywhere, under ~700 draw calls in view, far regions hidden, ≤ 40 active actors. Whole download under ~70 MB, first load under ~25 MB. No runtime dependencies besides three and react.
