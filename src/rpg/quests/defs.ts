/** The shape of quest data. Content files are plain data in these types; engine.ts runs them. */
import type { EnemyKind, RegionId } from '../core/types';
import type { ArenaId, Group } from './bridge';
import type { Pos, Say, Script, Shot, Who } from './core';
import type { PropId } from './props';

export type NpcId = string;
interface Base {
  text: string;
  /** Waypoint; most types work it out themselves. */
  at?: Pos;
  /** Optional objective: doesn't hold up the stage. */
  opt?: boolean;
}
/** Talk to someone. `take` removes items first (the talk waits until you have them). */
export interface TalkObj extends Base { t: 'talk'; npc: NpcId; s: Script | (() => Script); take?: Record<string, number> }
export interface GotoObj extends Base { t: 'goto'; at: Pos; r?: number; /** must be dark */ night?: boolean; /** must not be wanted */ quiet?: boolean }
/** Defeat spawned camps, or any enemies matching `kinds`/`region`. */
export interface KillObj extends Base { t: 'kill'; n?: number; kinds?: EnemyKind[]; region?: RegionId; camps?: { at: Pos; g: Group; elite?: boolean; r?: number; say?: Say }[] }
/** Use/collect things at marked spots. */
export interface UseObj extends Base {
  t: 'use'; spots: Pos[]; n?: number; verb: string; hold?: number; prop?: PropId; keep?: boolean; item?: string; scale?: number;
  say?: readonly Say[]; /** one of `spots` only, others are wrong and say `wrong` */ quiet?: boolean; guard?: Group; night?: boolean; sfx?: string;
  /** No waypoint on the exact spot, only a search circle; twinkles when close. */
  search?: boolean;
  on?: (i: number) => void;
}
export interface HaveObj extends Base { t: 'have'; item: string; n: number; hint?: string }
/** Enemies of these kinds drop a quest-only thing. */
export interface DropObj extends Base { t: 'drop'; kinds: EnemyKind[]; label: string; n: number; chance: number }
/** Do something n times (bus events). */
export interface DoObj extends Base { t: 'do'; ev: DoEvent; n: number; r?: number; /** reset when hit */ clean?: boolean }
export type DoEvent = 'bulletJump' | 'dodge' | 'perfect' | 'parry' | 'heavy' | 'ranged' | 'light' | 'slam' | 'slide' | 'ability' | 'modInstall' | 'craft' | 'bounty' | 'rest' | 'glide' | 'combo' | 'buffet5' | 'fish' | 'harvest' | 'plant' | 'bake' | 'noteA' | 'status' | 'equip';
export interface DefendObj extends Base { t: 'defend'; at: Pos; r?: number; secs: number; waves: readonly Group[]; hp: number; label: string; /** where waves come in, for places with walls */ gates?: Pos[] }
export interface RaceObj extends Base { t: 'race'; pts: Pos[]; secs: number; verb: string; /** hits taken before failing */ hits?: number; lose?: Say }
export interface EscortObj extends Base { t: 'escort'; who: NpcId; path: Pos[]; speed?: number; chat?: readonly Say[]; ambush?: { i: number; g: Group }[] }
export interface BossObj extends Base { t: 'boss'; kind: EnemyKind; arena: ArenaId; lv: number; intro?: () => Shot[]; outro?: () => Shot[]; taunts?: readonly Say[] }
export interface StillObj extends Base { t: 'still'; at: Pos; r?: number; secs: number; chat: readonly Say[]; pest?: EnemyKind }
/** Perform attack sequences: L light, H heavy, R ranged, S slam, D dodge, J jump. */
export interface SeqObj extends Base { t: 'seq'; at?: Pos; r?: number; seqs: readonly string[]; names: readonly string[] }
/** Anything else. Return an updater. `ok(n)` adds progress. */
export interface CustomObj extends Base { t: 'custom'; n?: number; make(h: CustomHost): { update?(dt: number): void; pos?(): { x: number; z: number } | null; clean?(): void } }
export interface CustomHost { ok(n?: number): void; reset(): void; have(): number; level: number; tag: string }
export type Obj = TalkObj | GotoObj | KillObj | UseObj | HaveObj | DropObj | DoObj | DefendObj | RaceObj | EscortObj | BossObj | StillObj | SeqObj | CustomObj;

export interface Stage {
  o: Obj[];
  /** Radio chatter when the stage starts (not repeated on reload). */
  say?: readonly Say[];
  /** One-time scene or effect when the stage starts. */
  in?: () => void | Promise<void>;
}
export interface Reward { xp?: number; truffles?: number; items?: Record<string, number>; mods?: string[]; gear?: string[]; flags?: string[] }
export interface QuestDef {
  id: string; title: string; giver: NpcId; region: RegionId; kind: 'main' | 'side' | 'bounty' | 'event'; level: number; desc: string;
  req?: { done?: string[]; flags?: string[]; not?: string[]; level?: number; night?: boolean };
  /** Hidden from the journal until started. */
  secret?: boolean;
  offer: Script; yes?: string; no?: string;
  /** "Remind me?" line while it's running. */
  hint?: string;
  stages: Stage[];
  ready: Script;
  /** Where to hand it in, when not the giver. '' finishes on the spot. */
  turnIn?: NpcId;
  reward: Reward;
  onDone?: () => void;
}
export type { Who };
