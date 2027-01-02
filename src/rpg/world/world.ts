import * as THREE from 'three';
import { REGIONS, RIDGES, WORLD_HALF, realmAt, realmOf, regionAt } from '../core/layout';
import type { Ctx, Quality, RegionId, WorldApi } from '../core/types';
import { buildRegions } from '../regions';
import { createAmbient } from './ambient';
import { addClear, bakeGrass, buildField, heightAt, paintPath, waterLevelAt } from './field';
import { createGrass } from './grass';
import { texturesReady } from './materials';
import { createShadowCuller } from './shadows';
import { loadGround, makeBackdrop, Terrain } from './terrain';
import { createVegetation, plant } from './vegetation';
import { createWater } from './water';

/** World calls beyond the shared contract. */
export interface WorldExtra {
  /** Paint the ground itself (sharp asphalt, soft-edged dirt or sand) along a path. Call while building. */
  paint(kind: 'dirt' | 'asphalt' | 'sand', pts: [number, number][], width: number, strength?: number): void;
  onQuality(q: Quality): void;
  beforeRender(c: Ctx): void;
}
interface Sub { update?(dt: number, c: Ctx): void; beforeRender?(c: Ctx): void; setQuality?(q: Quality): void; dispose(): void }

export function createWorld(build: (c: Ctx) => void | Promise<void> = buildRegions): WorldApi & WorldExtra {
  const groups = new Map<RegionId, THREE.Group>();
  const subs: Sub[] = [];
  let c: Ctx;
  let terrain: Terrain;
  let backdrop: THREE.Mesh;
  let visited: { visited: Record<string, boolean> } | null = null;
  let started = false, tick = 0;
  const outdoor: THREE.Object3D[] = [];

  const enter = (r: RegionId) => {
    api.region = r;
    c.gfx.setMood(r);
    visited ??= c.save.section('world', () => ({ visited: {} as Record<string, boolean> }));
    const first = !visited.visited[r];
    visited.visited[r] = true;
    c.bus.emit('region:enter', { region: r, first });
  };

  const api: WorldApi & WorldExtra = {
    name: 'world', region: 'farm', heightAt, regionAt, waterAt: waterLevelAt, paint: paintPath, clear: addClear,
    normalAt(x, z, o = new THREE.Vector3()) {
      const e = 0.6;
      return o.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
    },
    ground: (x, z) => new THREE.Vector3(x, heightAt(x, z), z),
    regionGroup(id) {
      let g = groups.get(id);
      if (!g) { g = new THREE.Group(); g.name = 'region:' + id; groups.set(id, g); }
      return g;
    },
    placeTree(_region, kind, x, z, scale, yaw) { plant(c, kind, x, z, scale, yaw); },
    async init(ctx) {
      c = ctx;
      let mark = performance.now();
      const lap = (what: string) => { const n = performance.now(); console.info(`[world] ${what} ${Math.round(n - mark)}ms`); mark = n; };
      // yield between the heavy steps so the loading screen can paint
      const breathe = () => new Promise((r) => setTimeout(r, 0));
      await breathe();
      const tex = loadGround(ctx.quality === 'low' || ctx.quality === 'medium' ? 512 : 1024);
      buildField();
      lap('field');
      ctx.physics.heightAt = heightAt;
      await breathe();
      await build(ctx);
      lap('regions');
      bakeGrass((x, z) => {
        for (const k of ctx.physics.near(x, z, 0.3)) {
          if (k.y1 - heightAt(x, z) < 0.12 || k.y0 > heightAt(x, z) + 1.2) continue;
          const dx = x - k.x, dz = z - k.z;
          if (k.kind === 'cyl' ? Math.hypot(dx, dz) < k.r + 0.1 : Math.abs(dx * k.cos - dz * k.sin) < k.hx + 0.15 && Math.abs(dx * k.sin + dz * k.cos) < k.hz + 0.15) return true;
        }
        return false;
      });
      lap('bake grass');
      await breathe();
      const g = await tex;
      lap('ground textures');
      terrain = new Terrain(g);
      backdrop = makeBackdrop(g);
      lap('terrain');
      await breathe();
      outdoor.push(terrain.mesh, backdrop);
      const water = createWater(), grass = createGrass(ctx.quality), veg = await createVegetation(ctx), life = createAmbient(ctx);
      subs.push(
        { update: (dt) => water.update(dt), dispose: water.dispose },
        { beforeRender: (x) => grass.beforeRender(x.camera, heightAt), setQuality: grass.setQuality, dispose: grass.dispose },
        { update: veg.update, beforeRender: (x) => veg.beforeRender(x.camera), setQuality: veg.setQuality, dispose: veg.dispose },
        { update: life.update, beforeRender: (x) => life.beforeRender(x.camera), setQuality: life.setQuality, dispose: life.dispose },
      );
      const casters = createShadowCuller(groups.values());
      subs.push({ beforeRender: (x) => casters.update(x.camera.position), setQuality: casters.setQuality, dispose() {} });
      outdoor.push(water.group, grass.group, veg.group, life.group);
      for (const o of outdoor) ctx.scene.add(o);
      for (const gr of groups.values()) ctx.scene.add(gr);
      lap('water, plants, ambient');
      for (const r of RIDGES) for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
        ctx.physics.addBox((ax + bx) / 2, (az + bz) / 2, 20, l / 2 + 12, Math.atan2(dx, dz), -50, 900, { tag: 'edge', soft: true });
      }
      // the edge of the world
      const e = WORLD_HALF - 14;
      for (const s of [-1, 1]) {
        ctx.physics.addBox(s * (e + 5), 0, 5, WORLD_HALF + 20, 0, -50, 900, { tag: 'edge', soft: true });
        ctx.physics.addBox(0, s * (e + 5), WORLD_HALF + 20, 5, 0, -50, 900, { tag: 'edge', soft: true });
      }
      api.onQuality(ctx.quality);
      await texturesReady();
    },
    onQuality(q) { terrain?.setQuality(q); for (const s of subs) s.setQuality?.(q); },
    update(dt, ctx) {
      const p = ctx.player.pos;
      const r = regionAt(p.x, p.z);
      if (!started) { started = true; ctx.bus.on('game:start', () => { visited = null; enter(regionAt(ctx.player.pos.x, ctx.player.pos.z)); }); }
      if (r !== api.region) {
        // leave a region only once clearly outside it
        const cur = REGIONS.find((q) => q.id === api.region);
        if (r !== 'wilds' || !cur || realmOf(cur.id) !== 'valley' || Math.hypot(p.x - cur.x, p.z - cur.z) > cur.r + 10) enter(r);
      }
      if ((tick += dt) > 0.3 || dt === 0) {
        tick = 0;
        const cam = ctx.camera.position, realm = realmAt(cam.x, cam.z);
        for (const q of REGIONS) {
          const g = groups.get(q.id);
          if (g) g.visible = Math.hypot(cam.x - q.x, cam.z - q.z) < q.r + (g.visible ? 250 : 235) + (cam.x > 2000 ? 1200 : 0) && realmOf(q.id) === realm;
        }
      }
      for (const s of subs) s.update?.(dt, ctx);
    },
    beforeRender(ctx) {
      const inside = ctx.camera.position.x > 2000;
      for (const o of outdoor) o.visible = !inside;
      if (inside) return;
      terrain.update(ctx.camera);
      // hills only throw shadows worth paying for when the sun is low
      const h = ctx.gfx.hour;
      terrain.mesh.castShadow = ctx.quality === 'ultra' || (ctx.quality === 'high' && (h < 8.5 || h > 16.5));
      for (const s of subs) s.beforeRender?.(ctx);
    },
    dispose() { terrain?.dispose(); backdrop?.geometry.dispose(); for (const s of subs) s.dispose(); },
  };
  return api;
}
