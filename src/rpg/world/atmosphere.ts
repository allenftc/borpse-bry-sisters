import * as THREE from 'three';

/** Single-scattering atmosphere (Rayleigh, Mie, ozone) with a cheap multiple-scattering fill. Units: km. */
export const ATMOS_GLSL = /* glsl */ `
const float RP = 6360.0; const float RA = 6420.0;
const vec3 BR = vec3( 5.802e-3, 13.558e-3, 33.1e-3 ); const float BM = 4.5e-3; const float BMA = 0.5e-3; const vec3 BO = vec3( 0.65e-3, 1.881e-3, 0.085e-3 );
float raySphere( vec3 o, vec3 d, float r ) { float b = dot( o, d ), c = dot( o, o ) - r * r, h = b * b - c; return h < 0.0 ? -1.0 : - b + sqrt( h ); }
vec3 dens( float h ) { return vec3( exp( - h / 8.0 ), exp( - h / 1.2 ), max( 0.0, 1.0 - abs( h - 25.0 ) / 15.0 ) ); }
vec3 ext( vec3 o ) { return exp( - ( BR * o.x + ( BM + BMA ) * o.y + BO * o.z ) ); }
vec3 sunTrans( vec3 p, vec3 s ) {
  float b = dot( p, s ), c = dot( p, p ) - RP * RP;
  if ( b < 0.0 && b * b - c > 0.0 ) return vec3( 0.0 );
  float L = raySphere( p, s, RA ); vec3 o = vec3( 0.0 );
  for ( int i = 0; i < 6; i ++ ) { float t0 = float( i ) / 6.0, t1 = float( i + 1 ) / 6.0; t0 *= t0; t1 *= t1; o += dens( length( p + s * L * 0.5 * ( t0 + t1 ) ) - RP ) * L * ( t1 - t0 ); }
  return ext( o );
}
vec3 atmosphere( vec3 d, vec3 s ) {
  vec3 p = vec3( 0.0, RP + 0.15, 0.0 );
  d.y = max( d.y, 0.0005 );
  float L = raySphere( p, d, RA ), mu = dot( d, s );
  float pr = 0.0596831 * ( 1.0 + mu * mu );
  float g = 0.78, pm = 0.1193662 * ( 1.0 - g * g ) * ( 1.0 + mu * mu ) / ( ( 2.0 + g * g ) * pow( 1.0 + g * g - 2.0 * g * mu, 1.5 ) );
  vec3 o = vec3( 0.0 ), sum = vec3( 0.0 );
  for ( int i = 0; i < 20; i ++ ) {
    float t0 = float( i ) / 20.0, t1 = float( i + 1 ) / 20.0; t0 *= t0; t1 *= t1;
    float dt = L * ( t1 - t0 ); vec3 q = p + d * L * 0.5 * ( t0 + t1 );
    vec3 r = dens( length( q ) - RP ) * dt;
    vec3 T = ext( o + r * 0.5 ), st = sunTrans( q, s );
    o += r;
    sum += T * ( st * ( BR * r.x * pr + BM * r.y * pm ) + ( BR * r.x + BM * r.y ) * mix( vec3( 0.0 ), vec3( 0.055 ), smoothstep( -0.14, 0.35, s.y ) ) * ( 0.35 + 0.65 * st ) );
  }
  return sum;
}
`;

const BR = [5.802e-3, 13.558e-3, 33.1e-3], BM = 4.5e-3, BE = 5e-3, BO = [0.65e-3, 1.881e-3, 0.085e-3];
const RP = 6360, RA = 6420;
const exit = (py: number, dy: number, px = 0, dx = 0) => { const b = py * dy + px * dx, h = b * b - (py * py + px * px) + RA * RA; return -b + Math.sqrt(Math.max(0, h)); };
const ss = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Sunlight left after crossing the air from height `h0` km, for a sun at elevation sine `sy`. */
function trans(px: number, py: number, pz: number, sx: number, sy: number, sz: number, out: number[]) {
  const b = px * sx + py * sy + pz * sz, c = px * px + py * py + pz * pz;
  if (b < 0 && b * b - (c - RP * RP) > 0) { out[0] = out[1] = out[2] = 0; return; }
  const L = -b + Math.sqrt(Math.max(0, b * b - c + RA * RA));
  let r = 0, m = 0, o = 0;
  for (let i = 0; i < 6; i++) {
    const t0 = (i / 6) ** 2, t1 = ((i + 1) / 6) ** 2, t = (L * (t0 + t1)) / 2, dt = L * (t1 - t0);
    const h = Math.hypot(px + sx * t, py + sy * t, pz + sz * t) - RP;
    r += Math.exp(-h / 8) * dt; m += Math.exp(-h / 1.2) * dt; o += Math.max(0, 1 - Math.abs(h - 25) / 15) * dt;
  }
  for (let k = 0; k < 3; k++) out[k] = Math.exp(-(BR[k] * r + BE * m + BO[k] * o));
}
const T3 = [0, 0, 0];
export function sunTransmittance(s: THREE.Vector3, out: THREE.Color): THREE.Color {
  trans(0, RP + 0.15, 0, s.x, s.y, s.z, T3);
  return out.setRGB(T3[0], T3[1], T3[2]);
}
/** CPU twin of `atmosphere()`, for the handful of fog colours. */
export function skyColor(dx: number, dy: number, dz: number, s: THREE.Vector3, out: THREE.Color): THREE.Color {
  const py = RP + 0.15;
  const L = exit(py, dy), mu = dx * s.x + dy * s.y + dz * s.z;
  const pr = 0.0596831 * (1 + mu * mu), g = 0.78;
  const pm = (0.1193662 * (1 - g * g) * (1 + mu * mu)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
  let or = 0, om = 0, oo = 0, R = 0, Gr = 0, B = 0;
  const ms = 0.055 * ss(-0.14, 0.35, s.y);
  for (let i = 0; i < 20; i++) {
    const t0 = (i / 20) ** 2, t1 = ((i + 1) / 20) ** 2, dt = L * (t1 - t0), t = (L * (t0 + t1)) / 2;
    const qx = dx * t, qy = py + dy * t, qz = dz * t;
    const h = Math.hypot(qx, qy, qz) - RP;
    const r = Math.exp(-h / 8) * dt, m = Math.exp(-h / 1.2) * dt, o = Math.max(0, 1 - Math.abs(h - 25) / 15) * dt;
    trans(qx, qy, qz, s.x, s.y, s.z, T3);
    const f = (k: number) => Math.exp(-(BR[k] * (or + r / 2) + BE * (om + m / 2) + BO[k] * (oo + o / 2))) * (T3[k] * (BR[k] * r * pr + BM * m * pm) + (BR[k] * r + BM * m) * ms * (0.35 + 0.65 * T3[k]));
    R += f(0); Gr += f(1); B += f(2);
    or += r; om += m; oo += o;
  }
  return out.setRGB(R, Gr, B);
}
