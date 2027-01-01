import { ANCHORS, type AnchorId } from '../../core/layout';
import type { Ctx } from '../../core/types';
import type { Builder } from './build';
import { glow } from './mats';

/**
 * Truffle Shrine: a glowing giant truffle on a carved plinth, ringed by lanterns. The player rests in front (+Z of the anchor).
 * Call once per shrine_* anchor, before builder.finish().
 */
export function buildShrine(b: Builder, ctx: Ctx, anchorId: AnchorId): void {
  const a = ANCHORS[anchorId];
  ctx.world.clear(a.x, a.z, 3.4);
  b.at(a.x, a.z, a.yaw, () => {
    const pale = { tint: 0xd9d2c2 };
    // paved octagon, two low steps
    for (const [r, y] of [[2.1, 0.1], [1.45, 0.24]]) {
      b.cyl('concrete', 0, y - 0.6, 0, r, 0.6, { seg: 8, ...pale });
      b.solidCyl(0, y - 0.6, 0, r * 0.96, 0.6);
    }
    b.near(60, () => { for (let i = 0; i < 8; i++) { const t = (i + 0.5) * (Math.PI / 4); b.local(Math.sin(t) * 1.66, 0.1, Math.cos(t) * 1.66, t, () => b.box('concrete', 0, -0.05, 0, 0.5, 0.075, 0.26, { tint: 0xc0b8a8, bevel: 0.02, vary: 0.14 })); } });
    // plinth: fluted drum between two mouldings
    b.lathe('concrete', 0, 0.2, 0, [[0.78, 0], [0.78, 0.14], [0.7, 0.18], [0.6, 0.2], [0.56, 0.28], [0.56, 0.88], [0.62, 0.95], [0.76, 1.0], [0.8, 1.04], [0.8, 1.14], [0.7, 1.16], [0, 1.16]], { seg: 24, ...pale });
    for (let i = 0; i < 12; i++) { const t = (i * Math.PI) / 6; b.cyl('concrete', Math.sin(t) * 0.57, 0.48, Math.cos(t) * 0.57, 0.055, 0.6, { ...pale, seg: 8, vary: 0.1 }); }
    b.solidCyl(0, 0, 0, 0.78, 1.36);
    // a carved snout on the front
    b.ball('concrete', 0, 0.82, 0.6, 0.17, { sz: 0.5, sy: 0.78, tint: 0xe2dac8 });
    for (const s of [-1, 1]) b.ball('concrete', s * 0.055, 0.82, 0.685, 0.03, { sy: 1.4, tint: 0x6e675c, seg: 8 });
    b.torus('gold', 0, 1.3, 0, 0.8, 0.022);
    // moss cushion and the truffle, slowly turning
    b.ball('mossrock', 0, 1.34, 0, 0.5, { sy: 0.22, lump: 0.12, tint: 0x9fc06a });
    const lume = glow(ctx, 0xffab3f, 5.5, 2.2, 0x6a431f);
    const g = b.moving(0, 1.86, 0, 0, () => {
      b.ball('bark', 0, 0, 0, 0.44, { sy: 0.9, lump: 0.14, tint: 0x8c6242, seg: 22 });
      for (let i = 0; i < 70; i++) { const y = 1 - (i / 69) * 2, r = Math.sqrt(1 - y * y), t = i * 2.4; b.ball(i % 4 ? 'bark' : lume, Math.sin(t) * r * 0.43, y * 0.385, Math.cos(t) * r * 0.43, i % 4 ? 0.052 : 0.038, { tint: i % 4 ? 0x6b4629 : 0xffffff, seg: 7, vary: 0.25 }); }
    });
    b.tick((_dt, t) => { g.rotation.y = t * 0.35; g.position.y = Math.sin(t * 1.3) * 0.045; }, 70);
    // motes circling the truffle
    const motes = b.moving(0, 1.9, 0, 0, () => { for (let i = 0; i < 9; i++) { const t = i * 2.4, r = 0.62 + (i % 3) * 0.13; b.ball(lume, Math.sin(t) * r, ((i * 37) % 10) / 12 - 0.35, Math.cos(t) * r, 0.016, { seg: 6 }); } });
    b.tick((_dt, t) => { motes.rotation.y = -t * 0.5; motes.position.y = Math.sin(t * 0.9) * 0.1; }, 50);
    for (const t of [0.75, 2.4, -2.4, -0.75]) b.prop('stoneLantern', Math.sin(t) * 2.35, b.gy(Math.sin(t) * 2.35, Math.cos(t) * 2.35), Math.cos(t) * 2.35, { yaw: t, scale: 0.85 });
    b.near(45, () => {
      b.prop('candle', 0.56, 1.36, 0.32, { scale: 1.2 }); b.prop('candle', -0.5, 1.36, 0.4); b.prop('candle', 0.3, 1.36, 0.58, { scale: 0.8 });
      b.prop('bottle', -0.95, 0.24, 0.75, { tint: 0x6f8f5a }); b.prop('appleBasket', 0.98, 0.24, 0.78, { solid: false, scale: 0.7 }); b.prop('flowers', -1.2, 0.2, 0.4, { tint: 0xf3c9d8, scale: 0.8 });
      for (let i = 0; i < 7; i++) { const t = 0.4 + i * 0.9; b.prop(i % 2 ? 'mushroom' : 'tuft', Math.sin(t) * 2.2, b.gy(Math.sin(t) * 2.2, Math.cos(t) * 2.2), Math.cos(t) * 2.2, { yaw: i, scale: 0.9 }); }
    });
    b.light(0, 2.4, 1, { color: 0xffb45a, intensity: 26, dist: 12 });
  });
}
