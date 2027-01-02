/**
 * Shared contract for the open-world RPG. Every subsystem talks to the others only through these
 * interfaces (via `Ctx`) and the event bus, so they can be built and tested apart.
 * Units: metres, seconds, radians. +X east, +Z south, +Y up. Yaw 0 faces +Z; forward = (sin yaw, 0, cos yaw).
 */
import type * as THREE from 'three';
import type { Bus } from './bus';
import type { Input } from './input';
import type { Physics } from './physics';
import type { SaveStore } from './save';

/* ───────────── regions ───────────── */
export type RegionId = 'farm' | 'folkvalley' | 'troutlake' | 'puyallup' | 'kebab' | 'arcade' | 'gened' | 'backrooms' | 'i5' | 'war' | 'wilds';

/* ───────────── systems ───────────── */
/** Everything with a lifecycle. Created in Game.ts in order; `init` may be async (loading). */
export interface System {
  readonly name: string;
  init?(ctx: Ctx): void | Promise<void>;
  /** dt is game time (0 while paused, scaled by slow motion). */
  update?(dt: number, ctx: Ctx): void;
  /** Runs after every update (camera-dependent work). */
  lateUpdate?(dt: number, ctx: Ctx): void;
  dispose?(): void;
}

export interface Ctx {
  /** Real elapsed time since boot, unscaled. */
  time: number;
  /** True while menus/dialogue freeze the world. */
  paused: boolean;
  /** Game-time scale (hit-stop, slow motion). Use `hitStop` instead of writing it. */
  timeScale: number;
  hitStop(seconds: number, scale?: number): void;
  quality: Quality;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  bus: Bus;
  input: Input;
  physics: Physics;
  save: SaveStore;
  gfx: GfxApi;
  chars: CharsApi;
  world: WorldApi;
  interact: InteractApi;
  player: PlayerApi;
  combat: CombatApi;
  arsenal: ArsenalApi;
  enemies: EnemiesApi;
  quests: QuestsApi;
  vfx: VfxApi;
  audio: AudioApi;
  ui: UiApi;
  /** Absent in headless tests. */
  coop?: CoopApi;
}

/* ───────────── graphics ───────────── */
export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export type MaterialId =
  | 'grass' | 'dirt' | 'forest' | 'rock' | 'mossrock' | 'sand' | 'sandstone' | 'gravel' | 'asphalt' | 'concrete'
  | 'planks' | 'bark' | 'wood' | 'woodfloor' | 'plaster' | 'plasterClay' | 'brickRed' | 'brickWhite' | 'stone' | 'tile'
  | 'metal' | 'rust' | 'gold' | 'copper' | 'fabric' | 'carpet' | 'leather' | 'hay' | 'roofTile' | 'shingle' | 'snow' | 'glass' | 'marble';

export interface GfxApi extends System {
  renderer: THREE.WebGLRenderer;
  render(dt: number): void;
  resize(): void;
  setQuality(q: Quality): void;
  /** Shared PBR material from the texture library. Same arguments → same instance. `repeat` = tiles per UV unit; build geometry UVs in metres and pass e.g. 0.5. Never mutate it: pass `unique: true` for your own copy. */
  mat(id: MaterialId, opts?: { repeat?: number; color?: number; roughness?: number; metalness?: number; normalScale?: number; emissive?: number; emissiveIntensity?: number; doubleSide?: boolean; unique?: boolean }): THREE.MeshStandardMaterial;
  /** Time of day in hours 0-24. Advances by itself (24 game minutes… per day). */
  hour: number;
  setHour(h: number): void;
  isNight(): boolean;
  /** Blend to a regional mood (fog, tint, exposure). Called when the region changes. */
  setMood(region: RegionId): void;
  weather: 'clear' | 'rain' | 'fog';
  setWeather(w: 'clear' | 'rain' | 'fog'): void;
  /** Post effect pulses, 0..1. */
  hurtFlash(a: number): void;
  setLowHealth(a: number): void;
}

/* ───────────── world ───────────── */
export interface WorldApi extends System {
  /** Ground height (terrain or interior floor) ignoring colliders. */
  heightAt(x: number, z: number): number;
  normalAt(x: number, z: number, out?: THREE.Vector3): THREE.Vector3;
  /** Water surface height at the point, or null. */
  waterAt(x: number, z: number): number | null;
  regionAt(x: number, z: number): RegionId;
  /** Region the player is in now. */
  region: RegionId;
  /** Point on the ground. */
  ground(x: number, z: number): THREE.Vector3;
  /** Groups per region; builders add their meshes here so far regions can be hidden. */
  regionGroup(id: RegionId): THREE.Group;
  /** Vegetation agent's tree/rock placement helpers, for region builders. `kind` ids are in world/vegetation.ts. */
  placeTree(region: RegionId, kind: string, x: number, z: number, scale?: number, yaw?: number): void;
  /** Keep grass and random trees out of a circle/rect. Call while building (before vegetation is scattered). */
  clear(x: number, z: number, r: number): void;
}

export interface Interactable {
  id: string;
  pos: THREE.Vector3;
  radius: number;
  /** e.g. "Talk to Rickley". Return null to hide right now. */
  prompt: string | (() => string | null);
  /** Hold-to-use seconds (0 = tap). */
  hold?: number;
  onUse(ctx: Ctx): void;
}
export interface InteractApi extends System {
  add(i: Interactable): () => void;
  remove(id: string): void;
  current: Interactable | null;
  /** 0..1 progress of a hold. */
  holdProgress: number;
}

/* ───────────── characters ───────────── */
export type CharId =
  | 'kenji' | 'rickley' | 'kingger' | 'allen' | 'kebabking' | 'charig' | 'kioff' | 'kian' | 'quincy' | 'earwhen'
  | 'trout' | 'pathguppy' | 'hog' | 'theodore'
  | 'guard' | 'guardArcher' | 'guardCaptain' | 'shawarma' | 'babaganoush' | 'falafelphil' | 'tzatziki'
  | 'mayorapple' | 'grannysmith' | 'ciderpete' | 'villagerM1' | 'villagerM2' | 'villagerF1' | 'villagerF2'
  | 'kebabM1' | 'kebabM2' | 'kebabF1' | 'kebabF2';

/** Logical animation names every humanoid supports. Non-humanoids map them to the closest thing they can do. */
export type AnimName =
  | 'idle' | 'idleB' | 'combatIdle' | 'combatIdle2H' | 'walk' | 'run' | 'sprint' | 'walkBack' | 'strafeL' | 'strafeR' | 'sneak' | 'crouch'
  | 'jumpStart' | 'jumpLoop' | 'jumpLand' | 'corkscrew' | 'flop' | 'cyclone' | 'tailwhip' | 'dodgeF' | 'dodgeB' | 'dodgeL' | 'dodgeR' | 'slide' | 'glide'
  | 'atk1H_chop' | 'atk1H_sliceD' | 'atk1H_sliceH' | 'atk1H_stab' | 'atk1H_jumpChop'
  | 'atk2H_chop' | 'atk2H_slice' | 'atk2H_spin' | 'atk2H_spinLoop' | 'atk2H_stab'
  | 'atkDual_chop' | 'atkDual_slice' | 'atkDual_stab' | 'punch' | 'kick' | 'headbutt'
  | 'block' | 'blockHit' | 'aim1H' | 'shoot1H' | 'aim2H' | 'shoot2H' | 'reload' | 'bowAim' | 'bowDraw' | 'bowRelease' | 'throw'
  | 'cast' | 'castLong' | 'castRaise' | 'summon'
  | 'hitA' | 'hitB' | 'deathA' | 'deathB' | 'getUp' | 'lie' | 'knockdown'
  | 'talk' | 'wave' | 'cheer' | 'interact' | 'pickup' | 'use' | 'eat' | 'sit' | 'work' | 'hammer' | 'dig' | 'fish' | 'taunt' | 'dance';

export type AttachSlot = 'handR' | 'handL' | 'back' | 'hip' | 'head';

/** A living thing on screen: animated character, robot or animal. */
export interface ActorView {
  /** Add to the scene, set position / rotation.y on this. Origin at the feet. */
  root: THREE.Group;
  height: number;
  radius: number;
  /** Play a one-shot or looping action. Returns its duration in seconds at the given speed (Infinity when looping). `layer: 'upper'` keeps the legs on locomotion. */
  play(name: AnimName, o?: { loop?: boolean; speed?: number; fade?: number; layer?: 'full' | 'upper'; hold?: boolean }): number;
  /** Stop the current action and fall back to locomotion. */
  stop(fade?: number): void;
  /** Base layer. vx/vz are local-space velocity (x = right, z = forward) in m/s. */
  locomotion(s: { vx: number; vz: number; grounded: boolean; stance?: 'normal' | 'combat' | 'combat2H' | 'aim' | 'sneak'; vy?: number }): void;
  attach(slot: AttachSlot, obj: THREE.Object3D | null): void;
  /** World position of a slot. */
  slotPos(slot: AttachSlot, out: THREE.Vector3): THREE.Vector3;
  /** Brief tint (hit flash). */
  flash(color: number, seconds: number): void;
  /** Persistent emissive tint for statuses; null clears. */
  tint(color: number | null, strength?: number): void;
  setOpacity(a: number): void;
  setTalking(on: boolean): void;
  /** Head/eyes look at a world point, or null. */
  lookAt(p: THREE.Vector3 | null): void;
  update(dt: number): void;
  dispose(): void;
}
export interface CharsApi extends System {
  create(id: CharId, o?: { scale?: number; lod?: boolean; seed?: number }): ActorView;
  /** Square portrait (data URL), rendered once and cached. */
  portrait(id: CharId): string;
}

/* ───────────── combat ───────────── */
export type PhysicalType = 'blunt' | 'pierce' | 'slash';
export type BaseElement = 'heat' | 'cold' | 'shock' | 'toxin';
/** Made by pairing base elements on a weapon (order matters, like Warframe). */
export type ComboElement = 'blast' | 'corrosive' | 'gas' | 'magnetic' | 'radiation' | 'viral';
export type DamageType = PhysicalType | BaseElement | ComboElement | 'true';
export type DamageMap = Partial<Record<DamageType, number>>;
export type Faction = 'pig' | 'kitchen' | 'kebab' | 'orchard' | 'wild' | 'glitch';
/** What their health bar is made of; changes damage multipliers. */
export type HealthClass = 'flesh' | 'machine' | 'armor' | 'produce' | 'digital';

export interface HitInfo {
  damage: DamageMap;
  critChance: number;
  critMult: number;
  statusChance: number;
  /** Stagger strength 0..; compare with the target's poise. */
  stagger: number;
  knockback: number;
  /** Direction of the hit (world, unit). */
  dir: THREE.Vector3;
  point: THREE.Vector3;
  source: Combatant | null;
  kind: 'melee' | 'ranged' | 'ability' | 'status' | 'hazard';
  tags?: string[];
}
export interface HitResult { total: number; crit: number; killed: boolean; blocked: boolean; procs: DamageType[] }

export interface StatusInstance { type: DamageType; stacks: number; time: number; dps: number }

export interface Combatant {
  id: number;
  name: string;
  faction: Faction;
  level: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  radius: number;
  height: number;
  hp: number; maxHp: number;
  shield: number; maxShield: number;
  armor: number;
  healthClass: HealthClass;
  alive: boolean;
  invulnerable: boolean;
  statuses: StatusInstance[];
  view: ActorView;
  isPlayer: boolean;
  isBoss: boolean;
  /** Called by combat after damage is applied. */
  onHit?(hit: HitInfo, res: HitResult): void;
  /** Return a modified hit, or null to negate it (blocking, parries, i-frames). */
  preHit?(hit: HitInfo): HitInfo | null;
  onDeath?(hit: HitInfo): void;
  /** Another player's pig: hits go to whoever steers it. */
  relay?(hit: HitInfo): HitResult;
  /** An enemy run by another player's game: damage is worked out here and sent there. */
  echo?: true;
}
export interface CombatApi extends System {
  /** Build one of each pooled effect, so the loading screen can show it to the graphics card. */
  warm?(): void;
  combatants: Combatant[];
  register(c: Combatant): void;
  unregister(c: Combatant): void;
  isHostile(a: Combatant, b: Combatant): boolean;
  deal(target: Combatant, hit: HitInfo): HitResult;
  heal(target: Combatant, amount: number): void;
  applyStatus(target: Combatant, type: DamageType, dps: number, source: Combatant | null, stacks?: number): void;
  /** Everyone hostile to `src` inside a cone/sphere. arc in radians (2π = all round). */
  query(src: Combatant, center: THREE.Vector3, radius: number, dir?: THREE.Vector3, arc?: number): Combatant[];
  /** Hit everyone hostile in a radius, with falloff 0..1 at the edge. */
  explode(src: Combatant | null, center: THREE.Vector3, radius: number, hit: Omit<HitInfo, 'dir' | 'point' | 'source'>, falloff?: number): void;
  projectile(p: ProjectileSpec): void;
  /** Ground telegraph, then `onDone`. Purely visual + timer. */
  telegraph(shape: { kind: 'circle' | 'cone' | 'line'; pos: THREE.Vector3; radius: number; yaw?: number; arc?: number; length?: number }, seconds: number, color?: number, onDone?: () => void): () => void;
}
export interface ProjectileSpec {
  from: THREE.Vector3; vel: THREE.Vector3; gravity?: number; radius?: number; life?: number;
  source: Combatant; hit: Omit<HitInfo, 'dir' | 'point' | 'source'>;
  /** Punch through this many targets. */
  pierce?: number; bounces?: number; homing?: number;
  /** Radius of an explosion where it lands. */
  blast?: number;
  mesh?: THREE.Object3D; trail?: number;
  /** Only for show: somebody else's game does the hitting. */
  ghost?: boolean;
  onLand?(p: THREE.Vector3, hit: Combatant | null): void;
}

/* ───────────── player ───────────── */
export interface PlayerApi extends Omit<System, "name">, Combatant {
  stamina: number; maxStamina: number;
  energy: number; maxEnergy: number;
  xp: number;
  /** Melee combo counter and its multiplier. */
  combo: number; comboMult: number; comboTime: number;
  /** Camera yaw/pitch. */
  camYaw: number; camPitch: number;
  aiming: boolean;
  /** Set by dialogue/cutscenes: input ignored. */
  locked: boolean;
  sneaking: boolean;
  teleport(x: number, z: number, yaw?: number): void;
  /** Rest at a shrine: heal, refill. */
  restore(): void;
  addXp(n: number): void;
  /** Level from xp, 1..40. */
  playerLevel(): number;
  /** Current mode for the HUD. */
  weaponMode: 'melee' | 'ranged';
  ammo: number; mag: number; reserve: number; reloading: boolean;
  abilityStates(): { id: string; name: string; icon: string; cost: number; cd: number; ready: boolean; active: boolean }[];
  /** Consumable quick slot. */
  quick: { id: string; count: number } | null;
}

/* ───────────── arsenal (Warframe-style gear) ───────────── */
export type Polarity = 'tusk' | 'trotter' | 'snout' | 'curl';
export type GearSlot = 'suit' | 'melee' | 'ranged';
export type StatId =
  | 'health' | 'shield' | 'armor' | 'energy' | 'stamina' | 'speed' | 'abilityStrength' | 'abilityDuration' | 'abilityRange' | 'abilityEfficiency'
  | 'damage' | 'blunt' | 'pierce' | 'slash' | 'heat' | 'cold' | 'shock' | 'toxin'
  | 'critChance' | 'critMult' | 'statusChance' | 'statusDuration' | 'attackSpeed' | 'reach' | 'comboDuration' | 'heavyDamage' | 'slideCrit'
  | 'fireRate' | 'magazine' | 'reload' | 'multishot' | 'punch' | 'lifesteal' | 'lootLuck' | 'xpGain' | 'dodge';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';
export interface ModDef {
  id: string; name: string; desc: string; slot: GearSlot | 'any'; rarity: Rarity; polarity: Polarity; icon: string;
  /** Drain at rank 0; +1 per rank. */
  drain: number; maxRank: number;
  /** Per-rank additive bonus (0.2 = +20% at each rank; rank 0 already gives one step). */
  stats: Partial<Record<StatId, number>>;
  /** Unique behaviour handled in code. */
  special?: string;
  /** Mods sharing a set give extra bonuses together. */
  set?: string;
}
export interface OwnedMod { uid: number; id: string; rank: number }
export interface GearDef { id: string; slot: GearSlot; name: string; desc: string; icon: string; polarities: (Polarity | null)[]; source: string; base: Record<string, number>; kind: string }
export interface OwnedGear { id: string; xp: number; /** 0..30 */ rank: number; /** capacity doubler installed */ supercharged: boolean; polarities: (Polarity | null)[]; builds: (number | null)[][]; build: number }
export interface ArsenalApi extends System {
  mods: Record<string, ModDef>;
  gear: Record<string, GearDef>;
  ownedMods: OwnedMod[];
  ownedGear: OwnedGear[];
  equipped: Record<GearSlot, string>;
  items: Record<string, number>;
  addItem(id: string, n: number, silent?: boolean): void;
  takeItem(id: string, n: number): boolean;
  count(id: string): number;
  itemInfo(id: string): { name: string; desc: string; icon: string; rarity: Rarity };
  addMod(id: string, rank?: number): OwnedMod;
  grantGear(id: string): boolean;
  equip(slot: GearSlot, id: string): void;
  /** Mod slots: 8 + (suits) 1 aura. Returns an error string, or null when it worked. */
  installMod(gearId: string, slotIdx: number, modUid: number | null): string | null;
  rankUpMod(uid: number): string | null;
  rankUpCost(uid: number): { slop: number; truffles: number };
  dissolveMod(uid: number): number;
  supercharge(gearId: string): string | null;
  polarize(gearId: string, slotIdx: number, p: Polarity): string | null;
  setBuild(gearId: string, build: number): void;
  capacity(gearId: string): { used: number; max: number };
  /** Final numbers for the arsenal screen: label, base, modded. */
  statSheet(gearId: string): { label: string; base: string; value: string; better: boolean }[];
  /** Final multipliers for gameplay. */
  stat(slot: GearSlot, id: StatId): number;
  /** Final damage by type (after elemental combining) for a weapon. */
  weaponDamage(slot: 'melee' | 'ranged'): DamageMap;
  /** Recipes at Kingger's lab. */
  recipes(): { id: string; name: string; desc: string; out: string; kind: 'gear' | 'item' | 'mod'; cost: Record<string, number>; owned: boolean; locked: string | null }[];
  craft(id: string): string | null;
  /** Bumped on any change, so the UI can re-render. */
  version: number;
}

/* ───────────── enemies ───────────── */
export type EnemyKind =
  | 'grillbot' | 'spitter' | 'skewerhound' | 'tenderizer' | 'bomber'
  | 'kebabGuard' | 'kebabArcher' | 'kebabCaptain' | 'tandoorGolem'
  | 'rottenApple' | 'codlingDrone' | 'scarecrow'
  | 'mushling' | 'boar' | 'guppyling'
  | 'lunchLad' | 'lunchLobber'
  | 'glitchFighter' | 'glitchTurret' | 'nullMesh' | 'hallCrawler'
  | 'boss_allen' | 'boss_earwhen' | 'boss_kebabking' | 'boss_pathguppy' | 'boss_glitchcharig' | 'boss_wireframe';
export interface Enemy extends Combatant {
  kind: EnemyKind;
  state: string;
  alerted: boolean;
  elite: boolean;
  /** Free-form label set by the spawner (quest id, camp id…). */
  tag: string;
  home: THREE.Vector3;
  despawn(): void;
}
export interface EnemiesApi extends System {
  warm?(): void;
  list: Enemy[];
  spawn(kind: EnemyKind, pos: THREE.Vector3, o?: { level?: number; elite?: boolean; tag?: string; alerted?: boolean; leash?: number }): Enemy;
  clear(tag: string): void;
  countTag(tag: string): number;
  /** Level for ambient enemies here, including the world tier. */
  levelAt(x: number, z: number): number;
  /** New Game+ style tiers: 0 Rare, 1 Medium Rare, 2 Medium, 3 Well Done… */
  worldTier: number;
  /** Turn wandering/camp spawns on or off (cutscenes, interiors). */
  ambient: boolean;
  boss: Enemy | null;
}

/* ───────────── quests / narrative ───────────── */
export interface ObjectiveView { text: string; have: number; need: number; done: boolean; pos: THREE.Vector3 | null }
export interface QuestView {
  id: string; title: string; giver: string; region: RegionId; kind: 'main' | 'side' | 'bounty' | 'event'; level: number;
  desc: string; status: 'locked' | 'available' | 'active' | 'ready' | 'done'; objectives: ObjectiveView[]; rewards: string[]; tracked: boolean;
}
export interface QuestsApi extends System {
  list(): QuestView[];
  tracked(): QuestView | null;
  track(id: string): void;
  isDone(id: string): boolean;
  isActive(id: string): boolean;
  /** Story flags shared by everyone (e.g. 'kebab.conquered', 'charig.cured'). */
  flag(k: string): number;
  setFlag(k: string, v?: number): void;
  bounties(): QuestView[];
  accept(id: string): void;
  /** Kebab Kingdom alert, 0 unseen … 5 the King's own guard. */
  wanted: number;
  /** 0..1 how close you are to being spotted. */
  suspicion: number;
  /** Lore pages found. */
  lore(): { id: string; title: string; text: string; found: boolean; region: RegionId }[];
  /** Kingger's handbook entries unlocked so far. */
  handbook(): { id: string; title: string; text: string; unlocked: boolean }[];
}

/* ───────────── feedback ───────────── */
export interface VfxApi extends System {
  hit(p: THREE.Vector3, type: DamageType, crit: number): void;
  number(p: THREE.Vector3, amount: number, type: DamageType, crit: number): void;
  text(p: THREE.Vector3, s: string, color?: string): void;
  explosion(p: THREE.Vector3, r: number, color?: number): void;
  ring(p: THREE.Vector3, r: number, color: number, seconds?: number): void;
  /** Lightning between two points. */
  bolt(a: THREE.Vector3, b: THREE.Vector3, color?: number): void;
  burst(p: THREE.Vector3, o: { count?: number; color?: number; speed?: number; size?: number; life?: number; gravity?: number; up?: number }): void;
  dust(p: THREE.Vector3, n?: number): void;
  /** Ribbon following an object (weapon swings); call the returned function to stop. */
  trail(getA: (o: THREE.Vector3) => void, getB: (o: THREE.Vector3) => void, color: number): () => void;
  beam(p: THREE.Vector3, color: number): { remove(): void; move(p: THREE.Vector3): void };
  shake(amount: number, seconds?: number): void;
}
export type Mood = 'title' | 'farm' | 'forest' | 'lake' | 'puyallup' | 'kebab' | 'arcade' | 'gened' | 'backrooms' | 'fight' | 'boss' | 'earwhen' | 'silence';
export interface AudioApi extends System {
  /** Short effect by name (see audio/sfx.ts for the list). Unknown names are ignored. */
  sfx(name: string, o?: { pos?: THREE.Vector3; volume?: number; pitch?: number }): void;
  music(mood: Mood): void;
  setVolume(kind: 'master' | 'music' | 'sfx' | 'voice', v: number): void;
  getVolume(kind: 'master' | 'music' | 'sfx' | 'voice'): number;
  /** Babble for dialogue, pitched per character. */
  voice(who: string, text: string): void;
  unlock(): void;
}

/* ───────────── UI ───────────── */
export type MenuId = 'none' | 'title' | 'pause' | 'arsenal' | 'map' | 'journal' | 'craft' | 'shop' | 'bounties' | 'settings' | 'dialogue' | 'death' | 'handbook' | 'victory' | 'travel' | 'saves' | 'coop';
export interface DialogueChoice { text: string; /** small tag such as [Quest] or [Leave] */ tag?: string; onPick(): void }
export interface DialogueLine { who: string; char?: CharId; text: string; choices?: DialogueChoice[] }
export interface ShopItem { id: string; kind: 'item' | 'mod' | 'gear'; price: number; currency: string; stock?: number; locked?: string | null }
export interface UiApi extends System {
  menu: MenuId;
  open(m: MenuId, data?: unknown): void;
  close(): void;
  /** Play lines one by one; choices on the last line (or any). Resolves when the box closes. */
  dialogue(lines: DialogueLine[]): Promise<void>;
  /** Short line over gameplay, no pause. */
  subtitle(who: string, text: string, seconds?: number): void;
  toast(title: string, sub?: string, icon?: string, rarity?: Rarity): void;
  banner(title: string, sub?: string, style?: 'area' | 'quest' | 'boss' | 'danger' | 'victory'): void;
  /** Kingger's tutorial card: shown until `seconds` pass or dismissed. */
  tutorial(id: string, title: string, text: string, keys?: string[]): void;
  shop(title: string, who: CharId, items: ShopItem[]): void;
  fade(toBlack: boolean, seconds?: number): Promise<void>;
  /** Letterbox for cutscenes. */
  cinematic(on: boolean): void;
  /** Extra HUD bar, e.g. raid: farm health. null removes. */
  bar(id: string, v: { label: string; value: number; max: number; color: string } | null): void;
}

/* ───────────── co-op ───────────── */
export interface PalView { peer: string; name: string; char: CharId; pos: THREE.Vector3; yaw: number; hp: number; maxHp: number; level: number; height: number; alive: boolean; away: boolean }
/** What combat and the enemies tell the other players' games about. Null hooks = playing alone. */
export interface NetHooks {
  shot(p: ProjectileSpec): void;
  telegraph(s: { kind: 'circle' | 'cone' | 'line'; pos: THREE.Vector3; radius: number; yaw?: number; arc?: number; length?: number }, seconds: number, color: number): void;
  boom(p: THREE.Vector3, r: number, type: DamageType): void;
  zone(z: { kind: string; pos: THREE.Vector3; r: number; life: number }): void;
  hurt(t: Combatant, shield: number, health: number, hit: HitInfo): void;
  status(t: Combatant, type: DamageType, dps: number, stacks: number): void;
  stun(t: Combatant, seconds: number): void;
  stick(t: Combatant, seconds: number): void;
  open(t: Combatant, seconds: number): void;
  /** Does this kill count for the player here? */
  credit(t: Combatant, hit: HitInfo, mine: boolean): boolean;
}
export interface CoopApi extends System {
  active: boolean;
  code: string;
  pals: PalView[];
  hooks: NetHooks | null;
  /** Other players up and about within `r` of a point. */
  near(x: number, z: number, r: number): number;
  /** Start telling the others about this enemy's animations. */
  watch(e: Enemy): void;
  join(code: string, host?: boolean): Promise<void>;
  leave(why?: string): void;
  ping(): void;
  say(line: number): void;
}

/* ───────────── events ───────────── */
export interface Events {
  'game:start': { fresh: boolean };
  'region:enter': { region: RegionId; first: boolean };
  'enemy:alert': { enemy: Enemy };
  'enemy:killed': { enemy: Enemy; byPlayer: boolean; hit: HitInfo };
  'player:hit': { amount: number; hit: HitInfo };
  'player:death': { hit: HitInfo | null };
  'player:respawn': Record<string, never>;
  'player:dodge': { perfect: boolean };
  'player:parry': { enemy: Combatant };
  'player:attack': { kind: 'light' | 'heavy' | 'ranged' | 'slam' | 'slide' };
  'player:ability': { id: string };
  'player:level': { level: number };
  'player:move': { kind: 'jump' | 'doubleJump' | 'bulletJump' | 'slide' | 'glide' | 'dodge' };
  'item:gain': { id: string; n: number };
  'mod:gain': { id: string };
  'gear:gain': { id: string };
  'mod:install': { gearId: string; modId: string };
  'combat:deal': { target: Combatant; hit: HitInfo; res: HitResult };
  'combat:parry': { target: Combatant };
  'npc:talk': { npc: string };
  'interact': { id: string };
  'quest:start': { id: string };
  'quest:ready': { id: string };
  'quest:done': { id: string };
  'flag:set': { key: string; value: number };
  'raid:start': { region: RegionId };
  'raid:end': { won: boolean };
  'boss:start': { enemy: Enemy };
  'boss:phase': { enemy: Enemy; phase: number };
  'boss:end': { kind: EnemyKind; won: boolean };
  'wanted:change': { level: number };
  'shrine:found': { id: string };
  'rest': { id: string };
  'save': Record<string, never>;
  'menu': { menu: MenuId };
}
