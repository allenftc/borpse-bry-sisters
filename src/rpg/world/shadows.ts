/**
 * Keeps the region builders' shadow casters affordable: small things only cast close to the camera, and big instanced
 * batches (paving, crenels, crowds of props) stop casting on lower settings.
 */
import * as THREE from 'three';
import type { Quality } from '../core/types';

/** [reach for small, medium and large casters in metres, most triangles an instanced batch may cast]. */
const RULES: Record<Quality, [number, number, number, number]> = {
  low: [12, 22, 40, 0],
  medium: [20, 40, 80, 12000],
  high: [30, 65, 150, 30000],
  ultra: [60, 130, 300, Infinity],
};

export function createShadowCuller(groups: Iterable<THREE.Object3D>) {
  const list: { mesh: THREE.Mesh; center: THREE.Vector3; radius: number; size: number; batch: number }[] = [];
  for (const g of groups) {
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      const m = o as THREE.InstancedMesh & { isSkinnedMesh?: boolean };
      if (!m.isMesh || !m.castShadow || m.isSkinnedMesh || m.userData.ownShadow) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      if (m.isInstancedMesh && !m.boundingSphere) m.computeBoundingSphere();
      const s = (m.isInstancedMesh ? m.boundingSphere! : m.geometry.boundingSphere!).clone().applyMatrix4(m.matrixWorld);
      const tris = (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
      const size = m.isInstancedMesh ? m.geometry.boundingSphere!.radius : s.radius;
      list.push({ mesh: m, center: s.center, radius: s.radius, size, batch: m.isInstancedMesh ? tris * m.count : 0 });
    });
  }
  let q: Quality = 'high';
  const last = new THREE.Vector3(1e9, 0, 0);
  return {
    setQuality(nq: Quality) { q = nq; last.x = 1e9; },
    update(cam: THREE.Vector3) {
      if (cam.distanceToSquared(last) < 9) return;
      last.copy(cam);
      const [a, b, c, most] = RULES[q];
      for (const e of list) {
        const reach = e.size < 1.5 ? a : e.size < 7 ? b : c;
        e.mesh.castShadow = e.batch <= most && cam.distanceTo(e.center) - e.radius < reach;
      }
    },
  };
}
