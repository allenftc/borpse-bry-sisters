import type * as THREE from 'three';

/**
 * Lanterns carried by characters. They borrow one of the fixed pool lights in gfx.ts: a real light of their own would
 * change the light count, and three.js then recompiles every shader in the game the moment its owner walks into view.
 */
export interface Lamp { color: number; intensity: number; range: number }
export const lamps = new Map<THREE.Object3D, Lamp>();
