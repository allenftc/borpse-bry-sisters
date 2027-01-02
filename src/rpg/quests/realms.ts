/** Which ways lead where, and sending a waypoint to the right door when the goal is in another place. */
import * as THREE from 'three';
import { G, flag } from './core';
import { ANCHORS, realmAt, type AnchorId, type Realm } from '../core/layout';

const NEXT: Record<Realm, Partial<Record<Realm, AnchorId>>> = {
  valley: { puyallup: 'i5South', kebab: 'backroomsPortal', backrooms: 'backroomsPortal' },
  puyallup: { valley: 'i5North', kebab: 'i5North', backrooms: 'i5North' },
  kebab: { valley: 'kebabHole', puyallup: 'kebabHole', backrooms: 'kebabHole' },
  backrooms: { kebab: 'backroomsCore', valley: 'backroomsExit', puyallup: 'backroomsExit' },
  i5: {}, war: {},
};
const spots = new Map<AnchorId, THREE.Vector3>();
/** Where to walk for something at `pos`: itself, or the door that leads towards it. */
export function via(pos: THREE.Vector3 | null): THREE.Vector3 | null {
  if (!pos) return pos;
  const p = G.ctx.player.pos;
  if (realmAt(p.x, p.z) === 'i5') return null;
  const door = NEXT[realmAt(p.x, p.z)][realmAt(pos.x, pos.z)];
  if (!door) return pos;
  let v = spots.get(door);
  if (!v) spots.set(door, (v = G.ctx.world.ground(ANCHORS[door].x, ANCHORS[door].z).clone()));
  return v;
}
export const realm = () => realmAt(G.ctx.player.pos.x, G.ctx.player.pos.z);
const NAME: Record<Realm, string> = { valley: 'the valley', puyallup: 'Puyallup', kebab: 'the Kebab Kingdom', backrooms: 'the Backrooms', i5: 'the interstate', war: 'another year' };
/** Why a shrine cannot take you there from here, or '' when it can. */
export function barred(x: number, z: number): string {
  const a = realm(), b = realmAt(x, z);
  if (a === b) return '';
  if (a === 'backrooms') return 'No signal in the yellow rooms';
  if (a === 'i5' || a === 'war') return 'Not from here';
  if (a === 'kebab' || b === 'kebab') return `That is in another universe. Go through the Backrooms${a === 'kebab' ? ': the tear is outside the gate' : ''}`;
  if (!flag('i5.driven')) return `${NAME[b].replace(/^t/, 'T')} is a long way down I-5. Drive it once and the barrel will know the road`;
  return '';
}
