import * as THREE from 'three';
import type { Ctx, GfxApi, Quality, RegionId } from '../core/types';
import { skyColor, sunTransmittance } from './atmosphere';
import { G } from './globals';
import { lamps } from './lamps';
import { clamp01, lerp, smooth } from './noise';
import { disposeMaterials, mat, setAnisotropy } from './materials';
import { Post } from './post';
import { Sky, SKY_GAIN } from './sky';

/** Real minutes for a full day and night. */
const DAY_MINUTES = 24;
const SUN_E = 5.6;

interface Mood { fog: number; haze: number; tint: [number, number, number]; fogTint: [number, number, number]; shadow: [number, number, number]; sat: number; con: number; exp: number; vig: number; cloud: number }
const base: Mood = { fog: 1, haze: 1, tint: [1, 1, 1], fogTint: [1, 1, 1], shadow: [0, 0, 0.006], sat: 1.16, con: 0.5, exp: 1, vig: 0.22, cloud: 0 };
const MOODS: Record<RegionId, Mood> = {
  farm: { ...base, tint: [1.02, 1.0, 0.975] },
  wilds: base,
  folkvalley: { ...base, fog: 6.5, haze: 3, tint: [0.97, 1.02, 0.965], fogTint: [0.9, 1.06, 0.93], shadow: [-0.002, 0.008, 0.004], sat: 1.06, vig: 0.3, cloud: 0.12 },
  troutlake: { ...base, fog: 1.9, tint: [0.97, 1.0, 1.03], shadow: [0, 0.004, 0.012] },
  arcade: { ...base, haze: 1.5, tint: [1.0, 0.965, 1.05], fogTint: [1.06, 0.94, 1.12], shadow: [0.014, 0, 0.024], sat: 1.22, con: 0.55, vig: 0.3 },
  gened: { ...base, haze: 1.1, tint: [0.98, 1.0, 1.02], sat: 1.05 },
  kebab: { ...base, fog: 1.7, haze: 2.6, tint: [1.06, 1.0, 0.9], fogTint: [1.16, 1.0, 0.78], shadow: [0.012, 0.004, 0], sat: 1.14, con: 0.55, cloud: -0.18 },
  puyallup: { ...base, haze: 1.15, tint: [1.045, 1.0, 0.94], fogTint: [1.07, 1.0, 0.9], shadow: [0.006, 0.001, 0.004], sat: 1.18, con: 0.55, cloud: -0.08 },
  backrooms: { ...base, fog: 0, haze: 0, tint: [1.03, 1.0, 0.86], shadow: [0.012, 0.011, 0], sat: 0.96, con: 0.4, vig: 0.4 },
  i5: { ...base, fog: 1.1, haze: 1.3, tint: [0.99, 1.0, 1.01], sat: 1.08, cloud: 0.06 },
  war: { ...base, fog: 0, haze: 0, tint: [1.05, 1.0, 0.9], shadow: [0.014, 0.008, 0], sat: 0.84, con: 0.46, vig: 0.5 },
};
const plus = (a: THREE.Color, b: THREE.Color, s: number) => { a.r += b.r * s; a.g += b.g * s; a.b += b.b * s; return a; };
const num = (k: keyof Mood) => typeof base[k] === 'number';
const clone = (m: Mood): Mood => ({ ...m, tint: [...m.tint], fogTint: [...m.fogTint], shadow: [...m.shadow] });

const Q: Record<Quality, { near: number; far: number; cov: [number, number]; dpr: number; px: number }> = {
  low: { near: 1024, far: 1024, cov: [22, 80], dpr: 1, px: 2.1e6 },
  medium: { near: 1536, far: 1536, cov: [24, 105], dpr: 1, px: 2.4e6 },
  high: { near: 2048, far: 2048, cov: [24, 135], dpr: 1.25, px: 3.7e6 },
  ultra: { near: 4096, far: 4096, cov: [30, 185], dpr: 1.5, px: 8.3e6 },
};

/** Extra calls the renderer makes into the world module. */
type WorldHooks = { onQuality?(q: Quality): void; beforeRender?(c: Ctx): void };

export interface GlowHandle { pos: THREE.Vector3; intensity: number; remove(): void }
/** What the world exposes on `ctx.gfx` beyond the shared contract. */
export interface GfxExtra {
  /** A lamp without a light per lamp: the few nearest registered lamps share a small pool of real point lights. */
  addGlow(x: number, y: number, z: number, color: number, intensity?: number, range?: number, nightOnly?: boolean): GlowHandle;
  /** 0 dry .. 1 soaked. */
  readonly wetness: number;
  /** Daylight 0..1. */
  readonly daylight: number;
  /** The graphics card in use, in plain words. */
  readonly card: string;
  /** Share of full resolution being drawn. */
  readonly scale: number;
  /** Compile every material in the scene, in parallel where the driver can. */
  precompile(): Promise<unknown>;
  /** Draw the scene once, tiny and off screen: uploads and compiles whatever is visible. */
  warm(): void;
}

export function createGfx(canvas: HTMLCanvasElement): GfxApi & GfxExtra {
  let saved: string | null = null;
  try { saved = localStorage.getItem('borpse-rpg-quality'); } catch { /* storage blocked */ }
  const lowStart = /[?&]q=low/.test(location.search) || saved === 'low' || matchMedia('(pointer: coarse)').matches;
  const r = new THREE.WebGLRenderer({ canvas, antialias: lowStart, powerPreference: 'high-performance', stencil: false });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.AgXToneMapping;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.debug.checkShaderErrors = import.meta.env.DEV; // asking makes the driver finish compiling on the spot
  setAnisotropy(Math.min(8, r.capabilities.getMaxAnisotropy()));

  let c: Ctx;
  let q: Quality = 'high';
  let sky: Sky, post: Post;
  const sun = [new THREE.DirectionalLight(0xffffff, 1), new THREE.DirectionalLight(0xffffff, 0)];
  const hemi = new THREE.HemisphereLight(0xffffff, 0x554433, 0);
  const sunDir = new THREE.Vector3(0, 1, 0), moonDir = new THREE.Vector3(0, -1, 0), keyDir = new THREE.Vector3(0, 1, 0), shadowDir = new THREE.Vector3(0, 0, 0);
  const keyCol = new THREE.Color(), tmpC = new THREE.Color(), tmpD = new THREE.Color();
  const mood = clone(MOODS.farm);
  let target = MOODS.farm, moodRegion: RegionId = 'farm', indoor = false;
  let wet = 0, rain = 0, mist = 0, cover = 0.38, nextWeather = 200 + Math.random() * 200, flash = 0, day = 1;
  let envHour = -99, envKey = '', inEnv: THREE.Texture | null = null;
  let scale = 1, lastFrame = 0, warm = 0, frameNo = 0, fogHour = -99;

  // ── lamps ──
  interface Glow extends GlowHandle { color: THREE.Color; range: number; night: boolean; d: number }
  const glows = new Set<Glow>();
  const pool: { l: THREE.PointLight; g: Glow | null; k: number }[] = [];
  const POOL = 4;
  let glowT = 0;
  const near: Glow[] = [];
  const carried = new Map<THREE.Object3D, GlowHandle>();
  const inScene = (o: THREE.Object3D) => { let p: THREE.Object3D | null = o; while (p) { if (!p.visible) return false; if (p === c.scene) return true; p = p.parent; } return false; };
  const updateGlows = (dt: number) => {
    glowT -= dt;
    if (glowT <= 0) {
      glowT = 0.25;
      near.length = 0;
      for (const [o, h] of carried) if (!lamps.has(o) || !inScene(o)) { h.remove(); carried.delete(o); }
      for (const [o, l] of lamps) if (!carried.has(o) && inScene(o)) carried.set(o, api.addGlow(0, -999, 0, l.color, l.intensity, l.range, false));
      for (const [o, h] of carried) h.pos.setFromMatrixPosition(o.matrixWorld);
      const p = c.camera.position, dark = indoor ? 1 : 1 - day;
      for (const g of glows) {
        if (g.night && dark < 0.15) continue;
        g.d = g.pos.distanceToSquared(p);
        if (g.d > 70 * 70) continue;
        let i = near.length;
        while (i > 0 && near[i - 1].d > g.d) i--;
        if (i < POOL) { near.splice(i, 0, g); if (near.length > POOL) near.length = POOL; }
      }
    }
    for (const s of pool) if (s.g && (!near.includes(s.g) || !glows.has(s.g))) { s.k -= dt * 3; if (s.k <= 0) { s.g = null; s.k = 0; } } else if (s.g) s.k = Math.min(1, s.k + dt * 3);
    for (const g of near) if (!pool.some((s) => s.g === g)) { const f = pool.find((s) => !s.g); if (f) { f.g = g; f.k = 0; f.l.position.copy(g.pos); f.l.color.copy(g.color); f.l.distance = g.range; } }
    for (const [o, h] of carried) h.pos.setFromMatrixPosition(o.matrixWorld);
    for (const s of pool) {
      if (s.g) s.l.position.copy(s.g.pos);
      s.l.intensity = s.g ? s.g.intensity * s.k * (s.g.night ? (indoor ? 1 : 1 - day) : 1) : 0;
    }
  };

  const placeSun = (h: number) => {
    // sunrise 5:30 in the east, noon high in the south, sunset 19:30 in the west
    const t = (h - 5.5) / 14;
    const a = t * Math.PI;
    const el = Math.sin(a) * 0.98;
    sunDir.set(Math.cos(a), el > 0 ? el : el * 0.9, 0.62 * (0.4 + 0.6 * Math.abs(Math.sin(a)))).normalize();
    const m = ((h - 19 + 24) % 24) / 11 * Math.PI; // moon 19:00 → 6:00
    moonDir.set(Math.cos(m) * 0.8, h > 6 && h < 19 ? -0.3 : Math.sin(m) * 0.75 + 0.06, 0.55).normalize();
  };

  const updateLight = () => {
    const h = api.hour;
    placeSun(h);
    day = smooth(-0.1, 0.16, sunDir.y);
    const grey = Math.max(rain, mist * 0.7);
    const sunUp = smooth(-0.012, 0.05, sunDir.y);
    const moonUp = smooth(0.02, 0.16, moonDir.y) * smooth(0.0, -0.12, sunDir.y);
    if (sunUp > 0) {
      keyDir.copy(sunDir);
      sunTransmittance(sunDir, keyCol).multiplyScalar(SUN_E * sunUp);
      keyCol.b *= 1.04;
    } else { keyDir.copy(moonDir); keyCol.setRGB(0.32, 0.42, 0.62).multiplyScalar(moonUp * 0.62); }
    keyDir.y = Math.max(keyDir.y, 0.09);
    keyDir.normalize();
    const block = 1 - 0.86 * grey;
    sun[0].color.copy(keyCol).multiplyScalar(indoor ? 0 : block);
    sun[0].intensity = 1;
    // step the shadow direction so edges hold still between steps
    if (shadowDir.angleTo(keyDir) > 0.009) shadowDir.copy(keyDir);

    sky.u.sun.value.copy(sunDir);
    sky.u.moon.value.copy(moonDir);
    sky.u.night.value = smooth(0.02, -0.16, sunDir.y);
    sky.u.grey.value = grey;
    sky.u.cover.value = clamp01(lerp(cover + mood.cloud, 1.15, grey));
    sky.u.sunCol.value.copy(sunTransmittance(sunDir, tmpC)).multiplyScalar(SUN_E * smooth(-0.05, 0.02, sunDir.y) * (1 - grey));
    skyColor(0, 1, 0.0001, sunDir, tmpC).multiplyScalar(SKY_GAIN);
    const n = sky.u.night.value;
    plus(sky.u.cloudLit.value.copy(keyCol).multiplyScalar(0.25 * (1 - 0.8 * grey)), tmpC, 1.0 + grey * 0.3).add(tmpD.setRGB(0.010, 0.013, 0.021).multiplyScalar(n));
    plus(sky.u.cloudDark.value.copy(keyCol).multiplyScalar(0.055), tmpC, 0.8 - 0.25 * grey).add(tmpD.setRGB(0.003, 0.0045, 0.009).multiplyScalar(n));
    if (Math.abs(h - fogHour) > 0.02 || frameNo % 20 === 0) { fogHour = h; updateFog(n, grey); }
    sky.updateLut();
    const gl = 0.09 * (keyCol.g * Math.max(0.1, keyDir.y) * block + tmpC.g * 2.5);
    sky.u.ground.value.setRGB(gl * 1.05, gl, gl * 0.72);

    G.bbSunDir.value.x = keyDir.x; G.bbSunDir.value.y = keyDir.y; G.bbSunDir.value.z = keyDir.z;
    hemi.intensity = indoor ? 0.55 : 0.08 + n * 0.55;
    hemi.color.setRGB(0.5, 0.6, 0.85); hemi.groundColor.setRGB(0.16, 0.15, 0.14);
    if (indoor) { hemi.color.setRGB(1, 0.95, 0.72); hemi.groundColor.setRGB(0.4, 0.36, 0.2); }
  };

  const fogC = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
  const updateFog = (night: number, grey: number) => {
    const hx = Math.hypot(sunDir.x, sunDir.z) || 1, sx = sunDir.x / hx, sz = sunDir.z / hx;
    const e = 0.05, ce = Math.cos(e), se = Math.sin(e);
    const dirs = [[sx, sz], [-sz, sx], [-sx, -sz]];
    const slots = [G.bbFogSun.value, G.bbFogSide.value, G.bbFogAnti.value];
    for (let i = 0; i < 3; i++) {
      const f = skyColor(dirs[i][0] * ce, se, dirs[i][1] * ce, sunDir, fogC[i]).multiplyScalar(SKY_GAIN);
      const g = (f.r * 0.3 + f.g * 0.5 + f.b * 0.2) * 0.9;
      f.lerp(tmpD.setRGB(g, g, g * 1.03), grey * 0.85);
      // real haze is bluer and darker than the bare horizon
      f.multiplyScalar(0.84);
      f.r += 0.016 * night; f.g += 0.022 * night; f.b += 0.038 * night;
      f.r *= mood.fogTint[0]; f.g *= mood.fogTint[1]; f.b *= mood.fogTint[2];
      if (indoor) f.setRGB(0.20, 0.175, 0.085);
      slots[i].x = f.r; slots[i].y = f.g; slots[i].z = f.b;
    }
    const k = indoor ? 0 : 0.055 * (1 - grey);
    const s = sky.u.sunCol.value;
    G.bbFogGlow.value.x = s.r * k; G.bbFogGlow.value.y = s.g * k; G.bbFogGlow.value.z = s.b * k;
    const h = api.hour, morning = smooth(4, 6, h) * smooth(10, 7, h) + 0.45 * smooth(19, 21.5, h) + 0.45 * smooth(5, 3, h);
    const A = G.bbFogA.value, B = G.bbFogB.value;
    A.x = indoor ? 0.012 : (0.00022 + 0.0022 * morning + 0.0045 * rain + 0.018 * mist) * (0.4 + 0.6 * mood.fog);
    A.y = indoor ? 0.0001 : 0.045;
    A.z = 11;
    B.x = indoor ? 0 : 0.00013 * mood.haze + 0.0012 * rain + 0.0022 * mist;
    B.y = 9;
    B.z = 1;
  };

  // ── shadows ──
  const snap = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3();
  const updateShadows = () => {
    const cam = c.camera;
    cam.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    for (let i = 0; i < 2; i++) {
      const l = sun[i], cov = Q[q].cov[i], size = i ? Q[q].far : Q[q].near;
      if (i === 1 && frameNo % 2 && !window.__frozen) continue;
      // centre the map ahead of the camera, where the view is
      snap.copy(cam.position).addScaledVector(fwd, cov * (i ? 0.62 : 0.66));
      if (!indoor) snap.y = c.world.heightAt(snap.x, snap.z); else snap.y = 1;
      if (i === 0) snap.y = lerp(snap.y, c.player?.pos?.y ?? snap.y, 0.5);
      right.set(0, 1, 0).cross(shadowDir).normalize();
      up.copy(shadowDir).cross(right);
      const t = (cov * 2) / size;
      const a = Math.round(snap.dot(right) / t) * t, b = Math.round(snap.dot(up) / t) * t, d = Math.round(snap.dot(shadowDir) / 4) * 4;
      l.target.position.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(shadowDir, d);
      l.position.copy(l.target.position).addScaledVector(shadowDir, 160);
      l.target.updateMatrixWorld();
      l.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    }
  };
  const setupShadows = () => {
    for (let i = 0; i < 2; i++) {
      const l = sun[i], s = l.shadow, size = i ? Q[q].far : Q[q].near, cov = Q[q].cov[i];
      l.castShadow = true;
      s.autoUpdate = false;
      if (s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); s.map = null; }
      const k = s.camera;
      k.left = k.bottom = -cov; k.right = k.top = cov; k.near = 1; k.far = 420;
      k.updateProjectionMatrix();
      const texel = (cov * 2) / size;
      s.bias = i ? -0.0009 : -0.0003;
      s.normalBias = texel * (i ? 2.2 : 1.6);
      s.radius = 1;
    }
  };

  const api: GfxApi & GfxExtra = {
    name: 'gfx', renderer: r, hour: 8.5, weather: 'clear', mat,
    get wetness() { return wet; },
    get daylight() { return day; },
    get scale() { return scale; },
    card: cardName(r.getContext()),
    precompile() {
      r.setRenderTarget(tiny());
      const done = r.compileAsync(c.scene, c.camera);
      r.setRenderTarget(null);
      return Promise.race([done, new Promise((f) => setTimeout(f, 20000))]);
    },
    warm() {
      for (const l of sun) l.shadow.needsUpdate = true;
      r.setRenderTarget(tiny());
      r.render(c.scene, c.camera);
      r.setRenderTarget(null);
      keepPrograms();
    },
    init(ctx) {
      c = ctx;
      q = ctx.quality;
      ctx.camera.far = 6500;
      ctx.camera.near = 0.15;
      sky = new Sky(r);
      post = new Post(r);
      ctx.scene.add(sky.mesh, hemi, sun[0], sun[0].target, sun[1], sun[1].target);
      for (let i = 0; i < POOL; i++) { const l = new THREE.PointLight(0xffffff, 0, 16, 1.8); pool.push({ l, g: null, k: 0 }); ctx.scene.add(l); }
      sun[1].intensity = 0;
      ctx.scene.fog = new THREE.FogExp2(0x9ab0c4, 0.001);
      ctx.scene.background = null;
      api.setQuality(q);
      updateLight();
      refreshEnv(true);
      api.resize();
    },
    resize() {
      const w = innerWidth, h = innerHeight;
      r.setPixelRatio(1);
      // a pixel budget, so a 4K laptop screen does not cost three times a normal one
      const full = Math.min(devicePixelRatio || 1, Q[q].dpr, Math.sqrt(Q[q].px / (w * h))), dpr = full * scale;
      r.setSize(Math.round(w * (q === 'low' ? dpr : full)), Math.round(h * (q === 'low' ? dpr : full)), false);
      post.resize(w * dpr, h * dpr);
      c.camera.aspect = w / h;
      c.camera.updateProjectionMatrix();
    },
    setQuality(nq) {
      q = nq;
      c.quality = nq;
      scale = 1; useless = raised = 0; lastDrop = -1e9;
      post.setQuality(nq);
      setupShadows();
      api.resize();
      (c.world as WorldHooks | undefined)?.onQuality?.(nq);
    },
    setHour(h) { api.hour = ((h % 24) + 24) % 24; envHour = -99; fogHour = -99; if (c) { updateLight(); refreshEnv(true); } },
    isNight: () => api.hour < 5.4 || api.hour > 19.7,
    setMood(region) {
      if (region === moodRegion) return;
      moodRegion = region;
      target = MOODS[region];
      const was = indoor;
      indoor = region === 'backrooms' || region === 'war';
      if (was !== indoor) { Object.assign(mood, clone(target)); sky.mesh.visible = !indoor; envKey = ''; fogHour = -99; updateLight(); refreshEnv(true); }
    },
    setWeather(w) { api.weather = w; nextWeather = 240 + Math.random() * 300; },
    hurtFlash(a) { flash = Math.max(flash, clamp01(a)); },
    setLowHealth(a) { post.low = clamp01(a); },
    addGlow(x, y, z, color, intensity = 12, range = 14, nightOnly = true) {
      const g: Glow = { pos: new THREE.Vector3(x, y, z), intensity, color: new THREE.Color(color), range, night: nightOnly, d: 0, remove: () => { glows.delete(g); } };
      glows.add(g);
      return g;
    },
    update(dt, ctx) {
      if (!ctx.paused || ctx.coop?.active) {
        api.hour = (api.hour + (dt * 24) / (DAY_MINUTES * 60)) % 24;
        nextWeather -= dt;
        if (nextWeather <= 0) {
          const k = Math.random(), dry = moodRegion === 'kebab';
          api.setWeather(api.weather !== 'clear' ? 'clear' : k < 0.3 && !dry ? 'rain' : k < 0.42 && !dry ? 'fog' : 'clear');
          cover = 0.22 + Math.random() * 0.4;
        }
      }
      const arid = moodRegion === 'kebab' ? 0.25 : 1;
      const to = (v: number, t: number, s: number) => v + Math.sign(t - v) * Math.min(Math.abs(t - v), dt / s);
      rain = to(rain, api.weather === 'rain' ? arid : 0, 14);
      mist = to(mist, api.weather === 'fog' ? arid : 0, 18);
      wet = to(wet, api.weather === 'rain' && !indoor ? arid : 0, api.weather === 'rain' ? 22 : 70);
      flash = Math.max(0, flash - dt * 2.4);
      const k = 1 - Math.exp(-dt * 1.1);
      for (const key of Object.keys(base) as (keyof Mood)[]) {
        if (num(key)) (mood[key] as number) = lerp(mood[key] as number, target[key] as number, k);
        else for (let i = 0; i < 3; i++) (mood[key] as number[])[i] = lerp((mood[key] as number[])[i], (target[key] as number[])[i], k);
      }
      const S = G.bbSky.value;
      S.x = indoor ? 0 : wet; S.y = indoor ? 0 : 0.62 * (1 - rain) * day; S.z = sky.u.cover.value * 0.8; S.w = ctx.time;
      const W = G.bbWind.value;
      W.z = (0.75 + 0.35 * Math.sin(ctx.time * 0.13) + 0.9 * rain) * (indoor ? 0 : 1); W.w = ctx.time;
      sky.u.time.value = ctx.time; sky.u.other.value = lerp(sky.u.other.value, moodRegion === 'kebab' ? 1 : 0, Math.min(1, dt * 2));
      post.time = ctx.time % 1000;
    },
    lateUpdate(dt) { updateLight(); updateGlows(dt); },
    render() {
      frameNo++;
      const cam = c.camera;
      cam.updateMatrixWorld();
      G.bbCam.value.x = cam.position.x; G.bbCam.value.y = cam.position.y; G.bbCam.value.z = cam.position.z;
      (c.world as WorldHooks).beforeRender?.(c);
      updateShadows();
      refreshEnv(false);
      const g = post.grade, dark = 1 - day;
      g.exposure = (indoor ? 1.15 : lerp(1.3, 2.7, dark) * (1 + 0.45 * rain + 0.3 * mist)) * mood.exp;
      g.tint.setRGB(...mood.tint); g.shadow.setRGB(...mood.shadow);
      g.sat = mood.sat - (indoor ? 0 : 0.22 * dark); g.con = mood.con; g.vignette = mood.vig + 0.12 * dark; g.bloom = 0.10 + 0.12 * dark + 0.06 * mist;
      post.hurt = flash;
      // sun position on screen for the shafts
      snap.copy(sunDir).multiplyScalar(1000).add(cam.position).project(cam);
      cam.getWorldDirection(fwd);
      const face = fwd.dot(sunDir);
      post.sun.uv.set(snap.x * 0.5 + 0.5, snap.y * 0.5 + 0.5);
      post.sun.k = indoor || face < 0.1 ? 0 : smooth(0.1, 0.7, face) * smooth(1.9, 1.0, Math.max(Math.abs(snap.x), Math.abs(snap.y))) * (0.05 + 0.07 * smooth(0.5, 0.05, sunDir.y));
      post.sun.col.copy(sky.u.sunCol.value);
      if (q === 'low') {
        r.toneMappingExposure = g.exposure * 1.12;
        r.setRenderTarget(null);
        r.render(c.scene, cam);
        post.overlay();
      } else post.render(c.scene, cam);
      keepPrograms();
      adapt();
    },
    dispose() { tinyTarget?.dispose(); sky.dispose(); post.dispose(); disposeMaterials(); r.dispose(); },
  };

  /** Same kind of target as the real one, so the same shaders are picked. */
  let tinyTarget: THREE.WebGLRenderTarget | null = null;
  const tiny = () => (q === 'low' ? null : (tinyTarget ??= new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType })));
  /** three.js throws a shader away with its last user, then compiles it again for the next enemy or attack. Hold on to them all. */
  let kept = 0;
  const held = new WeakSet<object>();
  const keepPrograms = () => {
    const l = r.info.programs!;
    if (l.length === kept) return;
    kept = l.length;
    for (const p of l) if (!held.has(p)) { held.add(p); (p as unknown as { usedTimes: number }).usedTimes++; }
  };

  const refreshEnv = (force: boolean) => {
    const dusk = Math.abs(sunDir.y) < 0.25 ? 0.12 : 0.4;
    const key = indoor ? 'in' : 'out';
    if (!force && key === envKey && (indoor || Math.abs(api.hour - envHour) < dusk)) return;
    envKey = key; envHour = api.hour;
    c.scene.environment = indoor ? (inEnv ??= sky.bakeIndoor()) : sky.bakeEnv();
    c.scene.environmentIntensity = indoor ? 0.9 : 1.0;
  };

  /**
   * Trade resolution for frame rate. Judged on two seconds of frames by how many come late, not by the average: every
   * other frame arriving late averages out fine and looks terrible. Each change rebuilds the render targets, which is a
   * small hitch itself, so there are few of them and no hunting up and down.
   */
  const times = new Float32Array(120), sorted = new Float32Array(120);
  let filled = 0, good = 0, useless = 0, raised = 0, lastDrop = -1e9, typical = 0;
  const adapt = () => {
    const now = performance.now(), ms = now - lastFrame;
    lastFrame = now;
    if (window.__frozen || ms > 400 || document.hidden || c.paused) { warm = filled = 0; return; }
    if (++warm < 120) return;
    times[filled++] = ms;
    if (filled < times.length) return;
    filled = 0;
    sorted.set(times); sorted.sort();
    const mid = sorted[60], late = sorted[102];
    if (typical) { useless = mid > typical * 0.94 ? useless + 1 : 0; typical = 0; }
    const min = q === 'ultra' ? 0.7 : q === 'high' ? 0.6 : 0.5;
    if (late > 21 && scale > min && useless < 2) {
      if (raised && now - lastDrop < 60000) raised = 9; // going back up did not hold
      lastDrop = now; good = 0; typical = mid;
      scale = Math.max(min, scale * (mid > 30 ? 0.75 : mid > 21 ? 0.84 : 0.92));
      warm = 0; api.resize();
    } else if (sorted[114] < 17.9) {
      if (++good > 12 && scale < 1 && raised < 2) { good = 0; raised++; lastDrop = now; scale = Math.min(1, scale * 1.12); warm = 0; api.resize(); }
    } else good = 0;
  };
  return api;
}

function cardName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const x = gl.getExtension('WEBGL_debug_renderer_info');
  const s = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  // ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002503) Direct3D11 vs_5_0 ps_5_0, D3D11)
  const m = /^ANGLE \([^,]+, (?:ANGLE Metal Renderer: )?([^,]+)/.exec(s);
  return (m ? m[1] : s).replace(/\s*(\(0x|Direct3D|OpenGL|\/PCIe).*$/, '').trim();
}
/** The low-power graphics built into the processor, on a Windows PC that may well have a real card too. */
export const weakCard = (name: string) => /Intel.*(Iris|UHD|HD Graphics)|^Intel\(R\) Graphics|AMD Radeon\(TM\) Graphics|Radeon\(TM\) Vega/i.test(name) && /Windows/.test(navigator.userAgent);
