import * as THREE from 'three';
import type { ActorView } from '../core/types';
import { view, HumanActor } from './actor';
import type { CharData } from './data';

const SIZE = 256;
/** Head-and-shoulders picture with studio light, drawn by the game's own renderer. */
export function portraitOf(r: THREE.WebGLRenderer, v: ActorView, d: CharData | null): string {
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.05, 30);
  const key = new THREE.DirectionalLight(0xfff1dc, 3.4), rim = new THREE.DirectionalLight(0xbcd2ff, 2.2), hemi = new THREE.HemisphereLight(0xe6eeff, 0x8a7a68, 2.1);
  key.position.set(1.4, 1.8, 2.4); rim.position.set(-2, 1.4, -2);
  sc.add(key, rim, hemi, v.root);
  const old = view.cam; view.cam = null;
  if (v instanceof HumanActor) v.stand(); else v.update(0);
  view.cam = old;
  const y = d ? d.head[1] - d.headh * 0.2 : v.height * 0.62, h = d ? d.headh * 2.05 : v.height * 1.1, z = d ? d.head[2] : 0;
  cam.position.set(h * 0.55, y + h * 0.08, z + h * 2.35); cam.lookAt(0, y, z);
  sc.updateMatrixWorld(true); cam.updateMatrixWorld();
  const rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const keep = { rt: r.getRenderTarget(), c: r.getClearColor(new THREE.Color()), a: r.getClearAlpha(), ac: r.autoClear, sh: r.shadowMap.autoUpdate, tm: r.toneMapping, ex: r.toneMappingExposure };
  r.shadowMap.autoUpdate = false; r.autoClear = true; r.toneMapping = THREE.NoToneMapping; r.setClearColor(0, 0);
  r.setRenderTarget(rt); r.render(sc, cam);
  const px = new Uint8Array(SIZE * SIZE * 4); r.readRenderTargetPixels(rt, 0, 0, SIZE, SIZE, px);
  r.setRenderTarget(keep.rt); r.setClearColor(keep.c, keep.a); r.autoClear = keep.ac; r.shadowMap.autoUpdate = keep.sh; r.toneMapping = keep.tm; r.toneMappingExposure = keep.ex; rt.dispose();
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const g = c.getContext('2d')!, im = g.createImageData(SIZE, SIZE);
  // render targets hold linear light: apply the display curve here
  for (let yy = 0; yy < SIZE; yy++) for (let x = 0; x < SIZE; x++) { const s = ((SIZE - 1 - yy) * SIZE + x) * 4, t = (yy * SIZE + x) * 4; for (let k = 0; k < 3; k++) im.data[t + k] = 255 * Math.min(1, px[s + k] / 255) ** (1 / 2.2); im.data[t + 3] = px[s + 3]; }
  g.putImageData(im, 0, 0);
  key.dispose(); rim.dispose(); hemi.dispose();
  return c.toDataURL('image/webp', 0.9);
}
