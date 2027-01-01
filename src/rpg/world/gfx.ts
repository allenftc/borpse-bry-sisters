import * as THREE from 'three';
import { stub } from '../core/stub';
import type { Ctx, GfxApi } from '../core/types';
export function createGfx(canvas: HTMLCanvasElement): GfxApi {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  let c: Ctx;
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const api = stub<GfxApi>('gfx', {
    renderer, hour: 12, weather: 'clear',
    init(ctx) { c = ctx; ctx.scene.background = new THREE.Color(0x9cc4e8); ctx.scene.add(new THREE.HemisphereLight(0xffffff, 0x556644, 1.5)); const s = new THREE.DirectionalLight(0xffffff, 2.5); s.position.set(50, 90, 30); ctx.scene.add(s); api.resize(); },
    resize() { renderer.setSize(innerWidth, innerHeight, false); c.camera.aspect = innerWidth / innerHeight; c.camera.updateProjectionMatrix(); },
    render() { renderer.render(c.scene, c.camera); },
    mat(id, o) { const k = id + JSON.stringify(o ?? {}); let m = mats.get(k); if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color: o?.color ?? 0x999988, side: o?.doubleSide ? THREE.DoubleSide : THREE.FrontSide }))); return m; },
    isNight: () => false, setHour() {},
  });
  return api;
}
