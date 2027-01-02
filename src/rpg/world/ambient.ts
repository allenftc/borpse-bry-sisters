/** Small life and weather around the camera: fireflies, butterflies, falling leaves, birds and rain. All motion is in the shaders. */
import * as THREE from 'three';
import type { Ctx, Quality } from '../core/types';
import { rng } from './noise';
import { fieldTextures, HEIGHT_GLSL } from './terrain';

const HEAD = /* glsl */ `
uniform float uTime; uniform vec3 uCam; uniform float uK;
attribute vec4 aSeed;
${HEIGHT_GLSL}
/* keep a fixed cloud of things centred on the camera by wrapping it */
vec2 wrapXZ( vec2 p, float size ) { return uCam.xz + mod( p - uCam.xz + size * 0.5, size ) - size * 0.5; }
`;

/** `count` copies of a small triangle list, each with four random numbers. */
function swarm(count: number, verts: number[], seed: number) {
  const r = rng(seed), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(count * 4).map(() => r()), 4));
  g.instanceCount = count;
  return g;
}

export function createAmbient(ctx: Ctx) {
  const group = new THREE.Group();
  group.name = 'ambient';
  const time = { value: 0 }, cam = { value: new THREE.Vector3() }, height = { value: fieldTextures().height };
  const all: { mesh: THREE.Mesh | THREE.LineSegments; k: { value: number }; n: number }[] = [];
  const add = (n: number, verts: number[], body: string, frag: string, opts: THREE.ShaderMaterialParameters = {}, lines = false) => {
    const k = { value: 0 };
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: time, uCam: cam, uK: k, tHeight: height },
      vertexShader: HEAD + 'varying vec3 vC; varying vec2 vP;\nvoid main(){ vP = position.xy; vC = vec3( 1.0 ); vec3 w;\n' + body + '\n gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
      fragmentShader: 'uniform float uK; varying vec3 vC; varying vec2 vP;\nvoid main(){\n' + frag + '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
      side: THREE.DoubleSide, ...opts,
    });
    const geo = swarm(n, verts, 5 + all.length);
    const mesh = lines ? new THREE.LineSegments(geo, mat) : new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    group.add(mesh);
    all.push({ mesh, k, n });
    return all[all.length - 1];
  };
  const quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0];

  const flies = add(220, quad, `
    vec2 p = wrapXZ( aSeed.xy * 60.0 + vec2( sin( uTime * 0.31 + aSeed.z * 9.0 ), cos( uTime * 0.23 + aSeed.w * 9.0 ) ) * 2.5, 60.0 );
    vec3 c = vec3( p.x, terrainH( p ) + 0.35 + aSeed.z * 2.2 + sin( uTime * 0.9 + aSeed.w * 20.0 ) * 0.25, p.y );
    float blink = pow( max( 0.0, sin( uTime * ( 0.8 + aSeed.w ) + aSeed.z * 40.0 ) ), 3.0 );
    vec3 right = vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] ), top = vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] );
    w = c + ( right * position.x + top * position.y ) * 0.055;
    vC = vec3( 2.6, 3.2, 0.7 ) * blink;`,
  'float d = 1.0 - length( vP ); if ( d <= 0.0 ) discard; gl_FragColor = vec4( vC * d * d * uK, 1.0 );',
  { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });

  const flutter = add(26, [0, 0, -0.6, 1, 0, -1, 0.8, 0, 0.9, 0, 0, -0.6, 0.8, 0, 0.9, 0, 0, 0.6, 0, 0, -0.6, -0.8, 0, 0.9, -1, 0, -1, 0, 0, -0.6, 0, 0, 0.6, -0.8, 0, 0.9], `
    float t = uTime * ( 0.5 + aSeed.z * 0.4 ) + aSeed.w * 30.0;
    vec2 p = wrapXZ( aSeed.xy * 44.0 + vec2( sin( t * 0.7 ) + sin( t * 1.9 ) * 0.3, cos( t * 0.5 ) + cos( t * 1.3 ) * 0.3 ) * 3.0, 44.0 );
    vec2 head = normalize( vec2( cos( t * 0.7 ) * 0.7 + cos( t * 1.9 ) * 0.57, -sin( t * 0.5 ) * 0.5 - sin( t * 1.3 ) * 0.39 ) + 1e-4 );
    float flap = sin( uTime * 17.0 + aSeed.w * 60.0 ) * 1.1;
    vec3 l = position * 0.07; l = vec3( l.x * cos( flap ), abs( l.x ) * sin( flap ), l.z );
    w = vec3( p.x + head.y * l.x + head.x * l.z, terrainH( p ) + 0.6 + aSeed.z + 0.35 * sin( t * 2.3 ) + l.y, p.y - head.x * l.x + head.y * l.z );
    vC = aSeed.z < 0.35 ? vec3( 0.75, 0.33, 0.03 ) : aSeed.z < 0.7 ? vec3( 0.8, 0.75, 0.45 ) : vec3( 0.12, 0.28, 0.75 );`,
  'gl_FragColor = vec4( vC * uK, 1.0 );');

  const leaves = add(170, quad, `
    float fall = fract( aSeed.z - uTime * ( 0.035 + aSeed.w * 0.03 ) );
    vec2 p = wrapXZ( aSeed.xy * 50.0 + vec2( uTime * 0.6, uTime * 0.4 ) + sin( uTime * 1.4 + aSeed.w * 12.0 ) * 0.7, 50.0 );
    float a = uTime * ( 1.5 + aSeed.w * 2.0 ) + aSeed.x * 20.0;
    vec3 l = vec3( position.x * 0.075, 0.0, position.y * 0.04 );
    l = vec3( l.x * cos( a ) - l.z * sin( a ), l.x * sin( a * 0.7 ), l.x * sin( a ) + l.z * cos( a ) );
    w = vec3( p.x, terrainH( p ) + fall * 9.0, p.y ) + l;
    if ( distance( w, uCam ) < 3.5 ) w.y = -999.0;
    vC = mix( vec3( 0.20, 0.24, 0.03 ), vec3( 0.55, 0.20, 0.02 ), aSeed.w ) * uK;`,
  'if ( abs( vP.x ) + abs( vP.y ) > 1.35 ) discard; gl_FragColor = vec4( vC, 1.0 );');

  const birds = add(24, [0, 0, 0.5, 0, 0, -0.35, 1.6, 0, -0.35, 0, 0, 0.5, -1.6, 0, -0.35, 0, 0, -0.35], `
    float flock = floor( aSeed.x * 3.0 );
    float t = uTime * ( 0.07 + flock * 0.012 ) + flock * 2.1 + aSeed.y * 0.35;
    float R = 55.0 + flock * 35.0 + aSeed.z * 14.0;
    vec2 ce = floor( uCam.xz / 400.0 + 0.5 ) * 400.0;
    ce = mix( ce, uCam.xz, 0.5 );
    vec2 h = vec2( -sin( t ), cos( t ) );
    float flap = sin( uTime * 7.0 + aSeed.w * 50.0 ) * 0.7 * smoothstep( -0.2, 0.4, sin( uTime * 0.7 + aSeed.w * 30.0 ) );
    vec3 l = position * 0.55; l.y = abs( l.x ) * sin( flap );
    w = vec3( ce.x + cos( t ) * R + h.y * l.x + h.x * l.z, 55.0 + flock * 12.0 + aSeed.w * 8.0 + l.y, ce.y + sin( t ) * R - h.x * l.x + h.y * l.z );
    vC = vec3( 0.018, 0.016, 0.015 );`,
  'gl_FragColor = vec4( vC, 1.0 );');

  const rain = add(2200, [0, 0, 0, 0, 1, 0], `
    vec2 p = wrapXZ( aSeed.xy * 36.0, 36.0 );
    float y = uCam.y - 10.0 + mod( aSeed.z * 24.0 - uTime * ( 17.0 + aSeed.w * 5.0 ), 24.0 );
    w = vec3( p.x + position.y * 0.05, y + position.y * 0.55, p.y + position.y * 0.03 );
    if ( y < terrainH( p ) ) w.y = -999.0;`,
  'gl_FragColor = vec4( 0.55, 0.62, 0.72, 0.34 * uK );', { transparent: true, depthWrite: false }, true);

  let scale = 1;
  const setQuality = (q: Quality) => {
    scale = q === 'low' ? 0.35 : q === 'medium' ? 0.65 : 1;
    for (const a of all) (a.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.max(1, Math.round(a.n * scale));
  };
  setQuality(ctx.quality);
  const fade = (a: (typeof all)[number], target: number, dt: number) => {
    a.k.value += Math.sign(target - a.k.value) * Math.min(Math.abs(target - a.k.value), dt > 0 ? dt * 0.6 : 1);
    a.mesh.visible = a.k.value > 0.01;
  };

  return {
    group,
    setQuality,
    update(dt: number, c: Ctx) {
      time.value += dt;
      const r = c.world.region, w = c.gfx.weather, night = c.gfx.isNight(), dry = w !== 'rain';
      const green = r === 'farm' || r === 'folkvalley' || r === 'troutlake' || r === 'puyallup' || r === 'wilds';
      fade(flies, night && dry && green ? 1 : 0, dt);
      fade(flutter, !night && w === 'clear' && green ? 1 : 0, dt);
      fade(leaves, r === 'folkvalley' || r === 'puyallup' || r === 'farm' ? (night ? 0.18 : 1) : 0, dt);
      fade(birds, !night && dry && r !== 'backrooms' && r !== 'war' ? 1 : 0, dt);
      fade(rain, w === 'rain' && r !== 'backrooms' && r !== 'war' && r !== 'kebab' ? 1 : 0, dt);
    },
    beforeRender(camera: THREE.Camera) { cam.value.copy(camera.position); },
    dispose() { for (const a of all) { a.mesh.geometry.dispose(); (a.mesh.material as THREE.Material).dispose(); } group.removeFromParent(); },
  };
}
