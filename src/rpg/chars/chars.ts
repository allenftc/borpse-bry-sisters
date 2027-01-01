import * as THREE from 'three';
import { stub } from '../core/stub';
import type { ActorView, CharsApi } from '../core/types';
export function createChars(): CharsApi {
  return stub<CharsApi>('chars', {
    create(_id, o) {
      const root = new THREE.Group();
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.9), new THREE.MeshStandardMaterial({ color: 0xffaa88 }));
      m.position.y = 0.8; root.add(m);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1), m.material); nose.position.set(0, 1.2, 0.35); root.add(nose);
      root.scale.setScalar(o?.scale ?? 1);
      return stub<ActorView>('view', { root, height: 1.6, radius: 0.4, play: () => 0.6, slotPos: (_s, out) => root.getWorldPosition(out).add(new THREE.Vector3(0, 1, 0)) });
    },
    portrait: () => '',
  });
}
