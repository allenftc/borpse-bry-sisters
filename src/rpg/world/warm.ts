/**
 * Shows the graphics card everything once, behind the loading screen. Without this, each new place, enemy or attack
 * freezes the game the first time it is seen, while its shaders compile and its textures and models upload.
 */
import * as THREE from 'three';
import { loadChar } from '../chars/data';
import { effectSamples } from '../enemies/bosses/common';
import { BOSSES } from '../enemies/bosses';
import { KINDS } from '../enemies/kinds';
import { REGIONS } from '../core/layout';
import type { ActorView, CharId, Ctx } from '../core/types';
import { everyCreature, type CreatureView } from '../chars/creatures';
import { mapArt } from '../ui/mapArt';
import type { GfxExtra } from './gfx';

const CAST: CharId[] = ['kenji', 'rickley', 'kingger', 'allen', 'kebabking', 'charig', 'kioff', 'kian', 'quincy', 'earwhen', 'guard', 'guardArcher', 'guardCaptain', 'shawarma', 'babaganoush', 'falafelphil', 'tzatziki', 'mayorapple', 'grannysmith', 'ciderpete', 'villagerM1', 'villagerM2', 'villagerF1', 'villagerF2', 'kebabM1', 'kebabM2', 'kebabF1', 'kebabF2'];

/** Makes everything under `roots` drawable for one frame, and returns the undo. */
function expose(roots: THREE.Object3D[]): () => void {
  const undo: (() => void)[] = [];
  for (const r of roots) r.traverse((o) => {
    const v = o.visible, f = o.frustumCulled, m = o as THREE.InstancedMesh;
    if ((o as THREE.Light).isLight) return;
    o.visible = true; o.frustumCulled = false;
    const n = m.isInstancedMesh ? m.count : -1;
    if (n === 0) m.count = 1;
    undo.push(() => { o.visible = v; o.frustumCulled = f; if (n === 0) m.count = 0; });
  });
  return () => { for (const u of undo) u(); };
}

export async function warmUp(ctx: Ctx, progress: (f: number) => void): Promise<void> {
  const gfx = ctx.gfx as typeof ctx.gfx & GfxExtra, small = ctx.quality === 'low';
  const breathe = () => new Promise((r) => setTimeout(r, 0));
  const stage = new THREE.Group();
  stage.name = 'warm-up';
  const views: ActorView[] = [];
  const add = (v: ActorView) => { views.push(v); stage.add(v.root); };
  // phones keep only what is near: less memory, and their drivers compile simple shaders quickly
  const cast = small ? CAST.slice(0, 3) : CAST;
  await Promise.all(cast.map((id) => loadChar(id).catch(() => undefined)));
  progress(0.15);
  let t = performance.now();
  const rest = async () => { if (performance.now() - t > 40) { await breathe(); t = performance.now(); } };
  for (const id of cast) { add(ctx.chars.create(id)); await rest(); }
  if (small) add(ctx.chars.create('hog', { seed: 0 }));
  else for (const v of everyCreature()) { add(v); await rest(); }
  for (const d of Object.values({ ...KINDS, ...BOSSES })) for (let s = 0; s < (small ? 1 : d.seeds ?? 1); s++) { add(d.view(ctx, s)); await rest(); }
  for (const m of effectSamples()) stage.add(m);
  ctx.combat.warm?.();
  ctx.enemies.warm?.();
  ctx.scene.add(stage);
  progress(0.3);
  await breathe();

  // let the driver compile in parallel before anything has to wait for it
  const hide = expose([ctx.scene]);
  await gfx.precompile();
  hide();
  progress(0.55);

  const groups = REGIONS.map((r) => ctx.world.regionGroup(r.id));
  const was = groups.map((g) => g.visible);
  const p = ctx.player.pos;
  const shown = groups.filter((_, i) => !small || Math.hypot(REGIONS[i].x - p.x, REGIONS[i].z - p.z) < REGIONS[i].r + 250);
  for (const g of groups) g.visible = false;
  // the stage and the open country first, then one region at a time
  const others = ctx.scene.children.filter((o) => !groups.includes(o as THREE.Group) && !(o as THREE.Light).isLight);
  let back = expose(others);
  gfx.warm();
  // coarser bodies and the see-through variant used while fading in and out
  const swaps: [THREE.Mesh, THREE.BufferGeometry, THREE.BufferGeometry[]][] = [];
  for (const v of views) for (const m of (v as unknown as { meshes?: THREE.Mesh[] }).meshes ?? []) swaps.push([m, m.geometry, (m.userData.part as { lods?: THREE.BufferGeometry[] } | undefined)?.lods ?? []]);
  for (let l = 1; l < 3; l++) { for (const [m, , lods] of swaps) if (lods[l]) m.geometry = lods[l]; gfx.warm(); await breathe(); }
  for (const [m, g] of swaps) m.geometry = g;
  for (const v of views) (v as CreatureView).setOpacity(0.6);
  gfx.warm();
  // far bodies have no moving faces, which is another shader: they fade in from a distance too
  for (let l = 1; l < 3; l++) { for (const [m, , lods] of swaps) if (lods[l]) m.geometry = lods[l]; gfx.warm(); await breathe(); }
  for (const [m, g] of swaps) m.geometry = g;
  back();
  progress(0.7);
  await breathe();
  stage.removeFromParent();
  const hidden = others.filter((o) => o !== stage).map((o) => [o, o.visible] as const);
  for (const [o] of hidden) o.visible = false;
  for (let i = 0; i < shown.length; i++) {
    back = expose([shown[i]]);
    gfx.warm();
    back();
    shown[i].visible = false;
    progress(0.7 + (0.3 * (i + 1)) / shown.length);
    await breathe();
  }
  for (const [o, v] of hidden) o.visible = v;
  groups.forEach((g, i) => { g.visible = was[i]; });
  // faces for the talking heads: reading a picture back makes the whole graphics queue wait
  for (const id of [...cast.filter((c) => !/^(villager|kebab[MF])/.test(c)), ...(small ? [] : ['trout', 'pathguppy', 'hog'] as CharId[])]) { ctx.chars.portrait(id); await rest(); }
  mapArt.finish(ctx);
  // geometry and shaders are shared and stay; the stand-ins go
  for (const v of views) v.dispose();
}
