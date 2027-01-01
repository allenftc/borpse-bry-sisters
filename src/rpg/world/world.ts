import * as THREE from 'three';
import { PADS, REGIONS } from '../core/layout';
import { stub } from '../core/stub';
import type { RegionId, WorldApi } from '../core/types';
import { buildRegions } from '../regions';
export function createWorld(): WorldApi {
  const groups = new Map<RegionId, THREE.Group>();
  const h = (x: number, z: number) => {
    if (x > 2000) return 0;
    let y = 12 + Math.sin(x * 0.01) * 6 + Math.cos(z * 0.012) * 6;
    for (const p of PADS) { const d = Math.hypot(x - p.x, z - p.z); const t = 1 - THREE.MathUtils.smoothstep(d, p.r, p.r + p.f); y += (p.h - y) * t; }
    return y;
  };
  const api: WorldApi = stub<WorldApi>('world', {
    region: 'farm', heightAt: h, normalAt: (_x, _z, o = new THREE.Vector3()) => o.set(0, 1, 0), waterAt: () => null,
    regionAt: (x, z) => REGIONS.find((r) => Math.hypot(x - r.x, z - r.z) < r.r)?.id ?? 'wilds',
    ground: (x, z) => new THREE.Vector3(x, h(x, z), z),
    regionGroup(id) { let g = groups.get(id); if (!g) groups.set(id, (g = new THREE.Group())); return g; },
    async init(ctx) {
      ctx.physics.heightAt = h;
      const g = new THREE.PlaneGeometry(1600, 1600, 200, 200).rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i)));
      g.computeVertexNormals();
      ctx.scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x5f7f3f })));
      await buildRegions(ctx);
      for (const gr of groups.values()) ctx.scene.add(gr);
    },
    update(_dt, ctx) { const r = api.regionAt(ctx.player.pos.x, ctx.player.pos.z); if (r !== api.region) { api.region = r; ctx.bus.emit('region:enter', { region: r, first: false }); } },
  });
  return api;
}
