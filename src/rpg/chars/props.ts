import * as THREE from 'three';

const mat = (color: number, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };

/** Allen's oversized dinner fork, gripped near the end, tines along +Y. */
export function dinnerFork(): THREE.Group {
  const g = new THREE.Group(), m = mat(0xc9ccd1, 1, 0.24), s = new THREE.Shape();
  s.moveTo(-0.013, -0.16); s.quadraticCurveTo(0, -0.18, 0.013, -0.16); s.lineTo(0.007, 0.2); s.quadraticCurveTo(0.01, 0.27, 0.042, 0.31); s.lineTo(0.042, 0.47);
  for (let i = 0; i < 4; i++) { const x = 0.042 - i * 0.0232; s.lineTo(x - 0.007, 0.485); s.lineTo(x - 0.0145, 0.46); if (i < 3) { s.lineTo(x - 0.0145, 0.345); s.lineTo(x - 0.0232, 0.345); s.lineTo(x - 0.0232, 0.46); } }
  s.lineTo(-0.042, 0.31); s.quadraticCurveTo(-0.01, 0.27, -0.007, 0.2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 8 }), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) - 0.003 + Math.max(0, y - 0.24) ** 2 * 0.9 - Math.max(0, y - 0.34) * 0.16); }
  geo.computeVertexNormals(); g.add(mesh(geo, m));
  return g;
}

/** A pair of wooden chopsticks. */
export function chopsticks(): THREE.Group {
  const g = new THREE.Group(), m = mat(0x8a5330, 0, 0.55);
  for (const k of [-1, 1]) { const c = mesh(new THREE.CylinderGeometry(0.0045, 0.0026, 0.34, 8), m); c.position.set(k * 0.006, -0.07, 0.004 * k); c.rotation.z = k * 0.035; g.add(c); }
  return g;
}

export function disposeProp(o: THREE.Object3D) { o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
