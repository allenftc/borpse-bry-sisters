// Character viewer. ?ids=kenji,allen  turnaround of four views per character; &zoom=face  close-ups; &anim=walk&t=0.3  a pose; &lod=2; &pose=blink,open,half  face morphs, one column each
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ActorView, AnimName, CharId, Ctx } from '../src/rpg/core/types';
import { createChars, HumanActor, setCursed } from '../src/rpg/chars/chars';
import { ready } from '../src/rpg/chars/data';

const q = new URLSearchParams(location.search), canvas = document.getElementById('c') as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(1); r.setSize(innerWidth, innerHeight, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(), bg = new THREE.Color(0xd9d8d6); scene.background = bg;
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.5;
const key = new THREE.DirectionalLight(0xffffff, 1.7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012;
Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.6, bottom: -1 }); const hemi = new THREE.HemisphereLight(0xffffff, 0xd6d2ce, 0.8);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16 })); floor.receiveShadow = true;
scene.add(key, key.target, hemi, floor);
const ctx = { scene, camera: new THREE.PerspectiveCamera(), gfx: { renderer: r }, quality: 'high' } as unknown as Ctx;
const chars = createChars(); await chars.init(ctx); ctx.camera.position.set(0, 1, 3); ctx.camera.updateMatrixWorld();
const ids = (q.get('ids') ?? 'kenji').split(',') as CharId[], face = q.get('zoom') === 'face', lod = Number(q.get('lod') ?? 0);
ctx.camera.position.z = lod === 2 ? 40 : lod === 1 ? 15 : 3; ctx.camera.updateMatrixWorld();
const as = ids.map((id) => { const a = chars.create(id, { seed: 1 }); if (q.has('cured')) setCursed(a, false); return a; }) as ActorView[];
while (as.some((a) => a instanceof HumanActor && !ready.has(a.id))) await new Promise((f) => setTimeout(f, 50));
await new Promise((f) => setTimeout(f, 50));
const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
const YAW = (q.get('yaw') ?? (face ? '0,-40,-90' : '0,-90,180,90')).split(',').map(Number), pose = q.get('pose')?.split(','), anim = q.get('anim')?.split(',') as AnimName[] | undefined, ts = (q.get('t') ?? '0').split(',').map(Number);
function draw(mask = false) {
  const cols = anim ? anim.length * ts.length : pose ? pose.length : YAW.length, rows = as.length, W = innerWidth / cols, H = innerHeight / rows; r.setScissorTest(true);
  if (mask) { scene.overrideMaterial = white; scene.background = new THREE.Color(0); r.toneMapping = THREE.NoToneMapping; floor.visible = false; }
  as.forEach((a, j) => {
    for (const b of as) { scene.add(b.root); b.root.visible = a === b; }
    for (let i = 0; i < cols; i++) {
      if (anim) { const n = anim[Math.floor(i / ts.length)], t = ts[i % ts.length]; a.stop(0); a.locomotion({ vx: 0, vz: 0, grounded: true }); if (n === ('loco' as AnimName)) { a.locomotion({ vx: 0, vz: t, grounded: true }); for (let k = 0; k < 40; k++) a.update(0.05); } else { a.play(n, { fade: 0, hold: true }); a.update(1e-5); a.update(t * 4); } } else if (q.has('rest') && a instanceof HumanActor) a.bind(); else if (a instanceof HumanActor) a.stand();
      if (pose) a.root.traverse((o) => { const m = o as THREE.Mesh, inf = m.morphTargetInfluences, names = m.userData.part?.morphs as string[] | undefined; if (inf && names) names.forEach((n, k) => { if (n !== 'curse') inf[k] = pose[i] === 'half' && n === 'open' ? 0.5 : pose[i] === n ? 1 : 0; }); });
      a.root.rotation.y = (anim || pose ? Number(q.get('yaw') ?? (pose ? 0 : 35)) : YAW[i]) * Math.PI / 180; a.root.updateMatrixWorld(true);
      const d = a instanceof HumanActor ? ready.get(a.id)! : null, h = a.height, fov = 14, cam = new THREE.PerspectiveCamera(fov, W / H, 0.1, 50), hh = face && d ? d.headh * 1.75 : h * 1.16, y = face && d ? d.head[1] - d.headh * 0.04 : h * 0.5, dist = hh / 2 / Math.tan((fov * Math.PI) / 360) / Math.min(1, (W / H) / (face ? 1 : 0.62));
      cam.position.set(0, y + (face ? 0 : h * 0.12), dist); cam.lookAt(0, y, 0); key.position.set(-1.3, h * 0.6 + 2.6, 3); key.target.position.set(0, h * 0.5, 0);
      const vy = innerHeight - (j + 1) * H; r.setViewport(i * W, j * H, W, H); r.setScissor(i * W, j * H, W, H); void vy; r.render(scene, cam);
    }
  });
  scene.overrideMaterial = null; scene.background = bg; r.toneMapping = THREE.NeutralToneMapping; floor.visible = true;
}
draw();
Object.assign(window, { __ready: true, __mask: () => draw(true), __chars: chars, __as: as });
