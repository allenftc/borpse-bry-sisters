/** Extra quest/world data for the map, compass and menus. Everything here is safe to call at any time (empty before the game starts). */
import type * as THREE from 'three';
import type { EnemyKind, RegionId } from '../core/types';
import type { ShopItem } from '../core/types';

export type MarkerKind = 'quest' | 'turnin' | 'available' | 'shrine' | 'npc' | 'shop' | 'event' | 'raid' | 'boss' | 'garden' | 'place';
export interface MapMarker { id: string; label: string; icon: string; pos: THREE.Vector3; kind: MarkerKind; /** belongs to the tracked quest */ tracked?: boolean }
export interface ShrineView { id: string; name: string; region: RegionId; pos: THREE.Vector3; found: boolean }
export interface RaidView { phase: 'warning' | 'fight'; /** seconds until it starts (warning) */ eta: number; wave: number; waves: number; farmHp: number; farmMax: number; allen: boolean }
export interface PlotView { id: number; pos: THREE.Vector3; planted: boolean; /** 0..1, ripe at 1 */ grow: number; wet: boolean; gold: boolean; trampled: boolean }
export interface BountyMeta { streak: number; bonus: number; doneTotal: number; /** real seconds until the board rotates */ refreshIn: number }
export interface RematchView { kind: EnemyKind; name: string; level: number; wins: number; unlocked: boolean }
export interface TierView { tier: number; max: number; names: string[] }

/** Filled in by the quest system when it boots. */
export const impl = {
  shrines: (): ShrineView[] => [],
  knows: (_r: string): boolean => false,
  travelTo: (_id: string): boolean => false,
  markers: (): MapMarker[] => [],
  raid: (): RaidView | null => null,
  buffet: (): { active: boolean; wave: number; best: number; unlocked: boolean } => ({ active: false, wave: 0, best: 0, unlocked: false }),
  garden: (): PlotView[] => [],
  golden: (): { found: number; total: number } => ({ found: 0, total: 30 }),
  chests: (): { found: number; total: number } => ({ found: 0, total: 0 }),
  bountyMeta: (): BountyMeta => ({ streak: 0, bonus: 0, doneTotal: 0, refreshIn: 0 }),
  rematches: (): RematchView[] => [],
  startRematch: (_k: EnemyKind): boolean => false,
  tiers: (): TierView => ({ tier: 0, max: 0, names: ['Rare', 'Medium Rare', 'Medium', 'Well Done', 'Burnt'] }),
  setTier: (_t: number): void => undefined,
  abandon: (_id: string): void => undefined,
  boughtFromShop: (_it: ShopItem): void => undefined,
};

/** Truffle Shrines (fast-travel points), found or not. */
export const shrines = (): ShrineView[] => impl.shrines();
/** Has this separate place been visited (for the map's sheets)? */
export const knows = (r: string): boolean => impl.knows(r);
/** Fast travel. False when it is not possible right now (not found, in a boss fight, wanted…); the reason is shown as a toast. */
export const travelTo = (id: string): boolean => impl.travelTo(id);
/** Everything worth a pin right now: objectives, quest givers, shrines, shops, events. */
export const markers = (): MapMarker[] => impl.markers();
/** The farm raid that is coming or running, or null. */
export const raidState = (): RaidView | null => impl.raid();
export const buffetState = () => impl.buffet();
export const gardenPlots = (): PlotView[] => impl.garden();
export const goldenTruffles = () => impl.golden();
export const chestCount = () => impl.chests();
export const bountyMeta = (): BountyMeta => impl.bountyMeta();
export const rematches = (): RematchView[] => impl.rematches();
export const startRematch = (k: EnemyKind): boolean => impl.startRematch(k);
export const worldTiers = (): TierView => impl.tiers();
export const setWorldTier = (t: number): void => impl.setTier(t);
/** Drop a side quest or bounty (main quests can't be dropped). */
export const abandonQuest = (id: string): void => impl.abandon(id);
