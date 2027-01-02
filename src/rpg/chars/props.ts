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

let shawl: THREE.CanvasTexture | null = null;
/** The black and white scarf and the wound sash of Kurdish dress, worn on top of somebody else's shape. */
export function jamana(bones: THREE.Bone[], d: { index: Record<string, number>; head: [number, number, number]; headh: number; height: number; offset: number[]; parent: number[] }): void {
  if (!shawl) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!; g.fillStyle = '#eceae2'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#17171a';
    // fishnet with a dot in every eye, and a solid border now and then
    g.lineWidth = 5; for (let i = -128; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); }
    g.fillStyle = '#17171a'; for (let y = 0; y < 128; y += 16) for (let x = y % 32 ? 0 : 16; x < 128; x += 32) g.fillRect(x - 3, y - 3, 6, 6);
    g.fillRect(0, 118, 128, 7);
    shawl = new THREE.CanvasTexture(c); shawl.wrapS = shawl.wrapT = THREE.RepeatWrapping; shawl.colorSpace = THREE.SRGBColorSpace; shawl.anisotropy = 8;
  }
  const H = d.height, pos = (b: string) => { const v = new THREE.Vector3(); for (let i = d.index[b]; i >= 0; i = d.parent[i]) v.add(new THREE.Vector3(d.offset[i * 3], d.offset[i * 3 + 1], d.offset[i * 3 + 2])); return v; };
  const ring = (n: number, turns: number, at: (a: number, v: number) => [number, number, number], rep: [number, number]) => {
    const g = new THREE.PlaneGeometry(1, 1, n, 10), p = g.attributes.position as THREE.BufferAttribute, u = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const a = u.getX(i) * Math.PI * 2 * turns, v = u.getY(i) * Math.PI * 2; p.setXYZ(i, ...at(a, v)); u.setXY(i, u.getX(i) * rep[0], u.getY(i) * rep[1]); }
    g.computeVertexNormals(); return g;
  };
  const cloth = (rep: THREE.Texture | null, c: number) => new THREE.MeshStandardMaterial({ map: rep, color: c, roughness: 0.92, side: THREE.DoubleSide });
  const add = (b: string, g: THREE.BufferGeometry, m: THREE.Material) => { const me = new THREE.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; bones[d.index[b]].add(me); return me; };
  const chest = pos('chest'), neckY = d.head[1] - d.headh * 0.62 - chest.y, r = 0.1 * H;
  // two loose turns round the neck, fuller in front
  for (const k of [0, 1]) add('chest', ring(48, 1, (a, v) => { const f = Math.max(0, Math.cos(a)), t = 0.027 * H * (1 + 0.35 * f) * (1 + 0.12 * Math.sin(a * 7 + k * 2) + 0.1 * Math.sin(v * 3 + a * 5)); const R = r * (1.06 + k * 0.1) + t * Math.cos(v); return [Math.sin(a) * R, neckY + 0.012 * H - k * 0.03 * H - f * 0.045 * H + t * 1.15 * Math.sin(v), 0.004 * H + Math.cos(a) * R * 1.04]; }, [9, 2]), cloth(shawl, 0xffffff));
  // the loose end over the chest
  const end = new THREE.PlaneGeometry(0.085 * H, 0.15 * H, 8, 8), ep = end.attributes.position as THREE.BufferAttribute, eu = end.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < ep.count; i++) { const x = ep.getX(i), y = ep.getY(i); ep.setZ(i, Math.sin(x * 90) * 0.006 * H); ep.setX(i, x * (1 - y * 1.2)); eu.setXY(i, eu.getX(i) * 2, eu.getY(i) * 3.4); }
  end.computeVertexNormals();
  const e = add('chest', end, cloth(shawl, 0xffffff)); e.position.set(0.035 * H, neckY - 0.155 * H, 0.138 * H); e.rotation.set(-0.16, 0.12, 0.1);
  // the sash: several turns of patterned cloth over the shirt
  const sy = 0.02 * H;
  for (let k = 0; k < 4; k++) add('hips', ring(40, 1, (a, v) => { const t = 0.012 * H; return [Math.sin(a) * (0.12 * H + t * Math.cos(v)), sy + (k - 1.5) * 0.017 * H + Math.sin(a + k) * 0.004 * H + t * Math.sin(v), 0.034 * H + Math.cos(a) * (0.108 * H + t * Math.cos(v))]; }, [6, 1]), cloth(null, [0x8a2b22, 0xb98a3a, 0x8a2b22, 0x5a1d18][k]));
}
