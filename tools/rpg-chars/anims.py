"""KayKit clips retargeted to the game skeleton, plus hand-authored ones -> public/rpg/chars/anims.bin."""
import numpy as np, mh, kay
from kay import qmul, qinv, qrot, qnorm, qbetween, qaxis, nlerp

ANIM = ['hips', 'spine', 'spine2', 'chest', 'neck', 'head'] + [b + s for s in 'LR' for b in ('clav', 'arm', 'fore', 'twist', 'hand')] + [b + s for s in 'LR' for b in ('thigh', 'shin', 'foot', 'toe')]
AI = {b: i for i, b in enumerate(ANIM)}
ID = np.array([0, 0, 0, 1.])
X, Y, Z = np.eye(3)
# canonical proportions in leg lengths (hip to ankle = 1); close to every build in the cast
HIPW, THIGH, SHIN = .125, .5, .5
K_LEG = .227 + .149


def qpow(q, t): return nlerp(np.broadcast_to(ID, q.shape), q, t)
def twist_of(q, t):
    """Fraction t of the rotation of q about X."""
    a = 2 * np.arctan2(q[..., 0], q[..., 3]); a = (a + np.pi) % (2 * np.pi) - np.pi; return qaxis(X, a * t)


class Pose:
    """World rotations per bone over time + hips offset in leg lengths."""
    def __init__(s, n): s.n = n; s.W = {b: np.broadcast_to(ID, (n, 4)).copy() for b in ANIM}; s.h = np.zeros((n, 3))


def solve_leg(p, L, sg, foot, knee):
    """Two-bone IK in leg lengths; foot: ankle target, knee: rough knee direction."""
    hip = p.h + qrot(p.W['hips'], np.array([HIPW * sg, 0, 0.])); d = foot - hip; l = np.linalg.norm(d, axis=-1, keepdims=True); l2 = np.clip(l, .05, .9985); u = d / np.maximum(l, 1e-6)
    a = (THIGH ** 2 - SHIN ** 2 + l2 ** 2) / (2 * l2); h = np.sqrt(np.maximum(THIGH ** 2 - a ** 2, 0))
    k = knee - (knee * u).sum(-1, keepdims=True) * u; k /= np.maximum(np.linalg.norm(k, axis=-1, keepdims=True), 1e-6)
    kn = u * a + k * h; an = u * l2
    def orient(dirv):
        y = -dirv / np.linalg.norm(dirv, axis=-1, keepdims=True); x = np.cross(y, k); x /= np.linalg.norm(x, axis=-1, keepdims=True); z = np.cross(x, y)
        return np.array([kay.qmat(m) for m in np.stack([x, y, z], -1)])
    p.W['thigh' + L] = qnorm(orient(kn)); p.W['shin' + L] = qnorm(orient(an - kn))


def retarget(c, bowL=False, lift=1.):
    p = Pose(c.n); R, P, K0 = c.R, c.P, kay.REST
    p.W['hips'] = R['hips']; p.W['spine'] = nlerp(R['hips'], R['spine'], .5); p.W['spine2'] = nlerp(R['spine'], R['chest'], .5); p.W['chest'] = R['chest']
    p.W['neck'] = nlerp(R['chest'], R['head'], .5); p.W['head'] = R['head']
    s = 1 / K_LEG; hip0 = (K0['upperleg.l'][1] + K0['upperleg.r'][1]) / 2
    p.h = ((P['upperleg.l'] + P['upperleg.r']) / 2 - hip0) * s
    for L, sg in (('L', 1), ('R', -1)):
        k = '.' + L.lower()
        def seg(a, b, d): return qnorm(qmul(R[a + k], np.broadcast_to(qbetween(d, K0[b + k][1] - K0[a + k][1]), (c.n, 4))))
        p.W['arm' + L] = seg('upperarm', 'lowerarm', X * sg); p.W['fore' + L] = seg('lowerarm', 'wrist', X * sg); p.W['hand' + L] = R['hand' + k]
        # feet keep the source's ankle path, stretched to our legs; width is pulled in because the source is wide-hipped
        rel = (P['foot' + k] - K0['foot' + k][1]) * s; rel[:, 0] *= .8; rel[:, 1] *= lift
        foot = rel + [HIPW * sg * 1.05, -1, 0]
        knee = P['lowerleg' + k] - (P['upperleg' + k] + P['foot' + k]) / 2 + qrot(R['foot' + k], np.array([0, 0, .03])); knee[:, 0] *= .6
        p.W['foot' + L] = R['foot' + k]; p.W['toe' + L] = R['toes' + k]
        solve_leg(p, L, sg, foot, knee)
    if bowL: p.W['handL'] = qmul(about(qrot(p.W['handL'], X), np.full(c.n, np.pi / 2)), p.W['handL'])
    return p
def about(ax, ang): return np.concatenate([ax * np.sin(ang / 2)[:, None], np.cos(ang / 2)[:, None]], -1)


ARMSEG = (.36, .33)
def hands_together(p, src):
    """Two-handed grips: re-aim the left arm so its hand keeps the source's distance to the right hand."""
    P = src.P; S = sum(ARMSEG) / (.242 + .26); sh = {L: qrot(p.W['chest'], np.array([.19 * sg, .62, 0])) for L, sg in (('L', 1), ('R', -1))}
    wr = sh['R'] + qrot(p.W['armR'], -X * ARMSEG[0]) + qrot(p.W['foreR'], -X * ARMSEG[1]); d = wr + (P['wrist.l'] - P['wrist.r']) * S - sh['L']
    l = np.linalg.norm(d, axis=-1, keepdims=True); l2 = np.clip(l, .12, sum(ARMSEG) * .999); u = d / l
    el = qrot(p.W['armL'], X); k = el - (el * u).sum(-1, keepdims=True) * u; k /= np.linalg.norm(k, axis=-1, keepdims=True)
    a = (ARMSEG[0] ** 2 - ARMSEG[1] ** 2 + l2 ** 2) / (2 * l2); h = np.sqrt(np.maximum(ARMSEG[0] ** 2 - a * a, 0)); e = u * a + k * h; w = u * l2 - e
    p.W['armL'] = qnorm(qmul(qbetween(el, e), p.W['armL'])); f = qrot(p.W['foreL'], X); p.W['foreL'] = qnorm(qmul(qbetween(f, w), p.W['foreL']))


PAR = {'spine': 'hips', 'spine2': 'spine', 'chest': 'spine2', 'neck': 'chest', 'head': 'neck'}
for L in 'LR': PAR |= {'clav' + L: 'chest', 'arm' + L: 'clav' + L, 'fore' + L: 'arm' + L, 'hand' + L: 'fore' + L, 'thigh' + L: 'hips', 'shin' + L: 'thigh' + L, 'foot' + L: 'shin' + L, 'toe' + L: 'foot' + L}
def finish(p):
    """World -> local, with shoulder girdle and forearm twist filled in."""
    W = p.W
    for L, sg in (('L', 1), ('R', -1)):
        d = qrot(qinv(W['chest']), qrot(W['arm' + L], X * sg)); ref = np.array([np.cos(.85) * sg, -np.sin(.85), 0])
        W['clav' + L] = qmul(W['chest'], qpow(qbetween(np.broadcast_to(ref, d.shape), d), .2))
    Q = np.zeros((p.n, len(ANIM), 4))
    for b in ANIM:
        if b[:5] != 'twist': Q[:, AI[b]] = qnorm(qmul(qinv(W[PAR[b]]), W[b])) if b in PAR else W[b]
    for L in 'LR': Q[:, AI['twist' + L]] = twist_of(Q[:, AI['hand' + L]], .5)
    return Q * np.where(Q[..., 3:] < 0, -1, 1), p.h.copy()


def eul(r):
    """(rx, ry, rz) degrees, applied z, then y, then x."""
    r = np.radians(np.asarray(r, float)); return qmul(qaxis(X, r[..., 0]), qmul(qaxis(Y, r[..., 1]), qaxis(Z, r[..., 2])))
def ease(t): return t * t * (3 - 2 * t)
def keys(n, k):
    """{fraction: {bone: tuple}} -> {bone: per-frame values}, eased between keys."""
    fr = sorted(k); t = np.linspace(0, 1, n); o = {}
    for b in {b for f in fr for b in k[f]}:
        ks = np.array([f for f in fr if b in k[f]]); v = np.array([k[f][b] for f in ks], float)
        if len(ks) == 1: o[b] = np.repeat(v, n, 0); continue
        i = np.clip(np.searchsorted(ks, t, side='right') - 1, 0, len(ks) - 2); u = ease(np.clip((t - ks[i]) / (ks[i + 1] - ks[i]), 0, 1))[:, None]
        o[b] = v[i] * (1 - u) + v[i + 1] * u
    return o
def arm_q(sg, down, fwd, roll):
    """Arm by angles: down from horizontal, swung forward, rolled about itself."""
    return qmul(qmul(qaxis(Y, -np.radians(fwd) * sg), qaxis(Z, -np.radians(down) * sg)), qaxis(X, np.radians(roll)))


def author(n, k):
    """Keys: hips/spine/spine2/chest/neck/head eulers; armL/R = (down, forward, roll); foreL/R = (flex,); handL/R eulers;
    h = hips offset; footL/R = (x, y, z, pitch) ankle offset from the stance in leg lengths; kneeL/R direction."""
    o = keys(n, {f: {b: tuple(v) + (0,) * ((4 if b[:4] == 'foot' else 3) - len(v)) for b, v in d.items()} for f, d in k.items()})
    p = Pose(n); W = p.W; z = np.zeros((n, 3)); g = lambda b, d=z: o.get(b, d)
    p.h = g('h').copy(); W['hips'] = eul(g('hips'))
    for b in ('spine', 'spine2', 'chest', 'neck', 'head'): W[b] = qmul(W[PAR[b]], eul(g(b)))
    for L, sg in (('L', 1), ('R', -1)):
        a = g('arm' + L, np.repeat([[74, 6, 0]], n, 0)); W['arm' + L] = qmul(W['chest'], arm_q(sg, a[:, 0], a[:, 1], a[:, 2]))
        W['fore' + L] = qmul(W['arm' + L], qaxis(Y, -np.radians(g('fore' + L, np.repeat([[14, 0, 0]], n, 0))[:, 0]) * sg)); W['hand' + L] = qmul(W['fore' + L], eul(g('hand' + L)))
        f = g('foot' + L, np.zeros((n, 4))); ank = f[:, :3] + [HIPW * sg * 1.1, -1, 0]; W['foot' + L] = eul(np.stack([f[:, 3], np.full(n, 8. * sg), z[:, 0]], 1)); W['toe' + L] = qmul(W['foot' + L], eul(np.stack([-np.maximum(f[:, 3], 0) * .6, z[:, 0], z[:, 0]], 1)))
        solve_leg(p, L, sg, ank, g('knee' + L, np.repeat([[.15 * sg, 0, 1.]], n, 0)))
    return p


def sub(c, a, b, speed=1.):
    """Trim a source clip to frames [a, b] and resample for speed."""
    n = max(2, round((b - a) / speed) + 1); t = np.linspace(a, b, n); i = np.clip(t.astype(int), 0, max(0, c.n - 2)); u = (t - i)[:, None]; o = kay.Clip(); o.name, o.n = c.name, n
    o.R = {k: nlerp(v[i], v[i + 1], u) for k, v in c.R.items()}; o.P = {k: v[i] * (1 - u) + v[i + 1] * u for k, v in c.P.items()}
    return o


# name: (source, first frame, last frame (None = end), speed, loop, 1 = two-handed / 2 = bow)
LIB = {
    'idleB': ('Idle_B', 0, None, .8, 1), 'combatIdle': ('Melee_Unarmed_Idle', 0, None, 1, 1), 'combatIdle2H': ('Melee_2H_Idle', 0, None, 1, 1, 1),
    'walk': ('Walking_A', 0, None, 1, 1), 'run': ('Running_A', 0, None, 1, 1), 'walkBack': ('Walking_Backwards', 0, None, 1, 1), 'strafeL': ('Running_Strafe_Left', 0, None, 1, 1), 'strafeR': ('Running_Strafe_Right', 0, None, 1, 1),
    'sneak': ('Sneaking', 0, None, 1.6, 1), 'crouch': ('Crouching', 0, None, 1, 1),
    'jumpStart': ('Jump_Start', 8, None, 1, 0), 'jumpLoop': ('Jump_Idle', 0, None, 1, 1), 'jumpLand': ('Jump_Land', 4, 18, 1.1, 0),
    'dodgeF': ('Dodge_Forward', 0, None, .9, 0), 'dodgeB': ('Dodge_Backward', 0, None, .9, 0), 'dodgeL': ('Dodge_Left', 0, None, .9, 0), 'dodgeR': ('Dodge_Right', 0, None, .9, 0),
    'atk1H_chop': ('Melee_1H_Attack_Chop', 5, 29, 1.15, 0), 'atk1H_sliceD': ('Melee_1H_Attack_Slice_Diagonal', 2, 27, 1.15, 0), 'atk1H_sliceH': ('Melee_1H_Attack_Slice_Horizontal', 0, 24, 1, 0),
    'atk1H_stab': ('Melee_1H_Attack_Stab', 3, 30, 1.1, 0), 'atk1H_jumpChop': ('Melee_1H_Attack_Jump_Chop', 3, 36, 1.05, 0),
    'atk2H_chop': ('Melee_2H_Attack_Chop', 7, 44, 1.1, 0, 1), 'atk2H_slice': ('Melee_2H_Attack_Slice', 2, 30, 1, 0, 1), 'atk2H_spin': ('Melee_2H_Attack_Spin', 8, 50, 1.1, 0, 1),
    'atk2H_spinLoop': ('Melee_2H_Attack_Spinning', 0, None, 1, 1, 1), 'atk2H_stab': ('Melee_2H_Attack_Stab', 3, 34, 1.1, 0, 1),
    'atkDual_chop': ('Melee_Dualwield_Attack_Chop', 2, 34, 1.15, 0), 'atkDual_slice': ('Melee_Dualwield_Attack_Slice', 6, 33, 1, 0), 'atkDual_stab': ('Melee_Dualwield_Attack_Stab', 2, 30, 1.1, 0),
    'punch': ('Melee_Unarmed_Attack_Punch_A', 5, 28, 1.25, 0), 'kick': ('Melee_Unarmed_Attack_Kick', 0, 24, 1, 0),
    'block': ('Melee_Blocking', 0, None, 1, 1), 'blockHit': ('Melee_Block_Hit', 0, None, 1.3, 0),
    'aim1H': ('Ranged_1H_Aiming', 0, None, 1, 1), 'shoot1H': ('Ranged_1H_Shooting', 0, None, 2.6, 0), 'aim2H': ('Ranged_2H_Aiming', 0, None, 1, 1, 1), 'shoot2H': ('Ranged_2H_Shooting', 0, None, 1.8, 0, 1),
    'reload': ('Ranged_2H_Reload', 0, None, 1.1, 0, 1), 'bowAim': ('Ranged_Bow_Aiming_Idle', 0, None, 1, 1, 2), 'bowDraw': ('Ranged_Bow_Draw', 0, 26, 1.4, 0, 2), 'bowRelease': ('Ranged_Bow_Release', 0, 24, 1.2, 0, 2),
    'throw': ('Throw', 4, 36, 1.15, 0), 'cast': ('Ranged_Magic_Shoot', 0, None, 1, 0), 'castLong': ('Ranged_Magic_Spellcasting_Long', 0, None, 1.2, 0), 'castRaise': ('Ranged_Magic_Raise', 0, None, 1.15, 0), 'summon': ('Ranged_Magic_Summon', 0, None, 1.6, 0),
    'hitA': ('Hit_A', 0, None, 1.2, 0), 'hitB': ('Hit_B', 0, None, 1.2, 0), 'deathA': ('Death_A', 0, None, .9, 0), 'deathB': ('Death_B', 0, None, 1.1, 0), 'getUp': ('Lie_StandUp', 0, None, 1.5, 0), 'lie': ('Lie_Idle', 0, None, 1, 1),
    'wave': ('Waving', 0, None, 1, 0), 'cheer': ('Cheering', 0, None, 1, 1), 'interact': ('Interact', 0, None, 1.2, 0), 'pickup': ('PickUp', 0, None, 1.2, 0), 'use': ('Use_Item', 0, None, 1.1, 0),
    'sit': ('Sit_Chair_Idle', 0, None, 1, 1), 'work': ('Working_A', 0, None, 1, 1), 'hammer': ('Hammering', 0, None, 1, 1), 'dig': ('Digging', 0, None, 1, 1), 'fish': ('Fishing_Idle', 0, None, 1, 1),
}


def swing_arms(p, fwd, flex, down=72, lean=0., bob=0., legs=True):
    """Replace the source's stubby arm swing with a natural one in step with the legs."""
    d = {L: qrot(p.W['thigh' + L], -Y)[:, 2] for L in 'LR'}; s = d['R'] - d['L']; s = s / (np.abs(s).max() + 1e-6)
    for L, sg in (('L', 1), ('R', -1)):
        k = s * sg; sw = np.roll(k, 1) * fwd; W = p.W; c = nlerp(W['chest'], qmul(qaxis(Y, np.zeros(p.n)), np.broadcast_to(ID, W['chest'].shape)), .4)
        W['arm' + L] = qmul(c, arm_q(sg, down - np.abs(sw) * .12, sw * 1. + 90 * 0, 0)) if 0 else qmul(c, qmul(qaxis(X, -np.radians(sw)), arm_q(sg, down, 4, 0)))
        W['fore' + L] = qmul(W['arm' + L], qmul(qaxis(X, np.full(p.n, .0)), qaxis(Y, -np.radians(flex[0] + flex[1] * np.clip(k, -1, 1)) * sg))); W['hand' + L] = qmul(W['fore' + L], eul(np.stack([np.zeros(p.n), np.full(p.n, -6. * sg), np.zeros(p.n)], 1)))
    return p
def swing_about(p, deg):
    q = qaxis(X, np.full(p.n, np.radians(deg)))
    for b in ('spine', 'spine2', 'chest', 'neck'): p.W[b] = qmul(qpow(q, {'spine': .4, 'spine2': .7}.get(b, 1.)), p.W[b])
def calm(p, k):
    """Tone down the source's cartoon body sway."""
    for b in ('hips', 'spine', 'spine2', 'chest', 'neck', 'head'): m = qnorm((p.W[b] * np.sign(p.W[b][:, 3:])).mean(0)); p.W[b] = nlerp(p.W[b], m, k)


def authored():
    A = {}
    hands = lambda f: {'foreL': (f,), 'foreR': (f,)}
    br = lambda z: {'spine2': (1.5 * z, 0, 0), 'chest': (-2.2 * z, 0, 0), 'neck': (1 * z, 0, 0)}
    A['idle'] = (author(97, {0: {'h': (0, -.012, 0), 'hips': (0, 0, 1.2), 'spine': (1, 0, -1.2), 'armL': (72, 6, 0), 'armR': (71, 8, 0), 'foreL': (20,), 'foreR': (22,), 'handL': (0, 0, -4), 'handR': (0, 0, 4), 'head': (0, 0, 0), 'chest': (0, 0, 0)}, .25: {'chest': (-2.2, 0, 0), 'head': (1, 5, 0), 'armL': (70.5, 6, 0), 'armR': (69.5, 8, 0)}, .5: {'h': (.014, -.014, 0), 'hips': (0, 0, -1.2), 'spine': (1, 0, 1.2), 'chest': (0, 0, 0), 'head': (-1, 2, 1), 'armL': (72, 7, 0), 'armR': (71, 6, 0), 'foreL': (23,), 'foreR': (19,)}, .75: {'chest': (-2.2, 0, 0), 'head': (0, -6, 0), 'armL': (70.5, 6, 0), 'armR': (69.5, 8, 0)}, 1: {'h': (0, -.012, 0), 'hips': (0, 0, 1.2), 'spine': (1, 0, -1.2), 'armL': (72, 6, 0), 'armR': (71, 8, 0), 'foreL': (20,), 'foreR': (22,), 'head': (0, 0, 0), 'chest': (0, 0, 0)}}), 1)
    A['talk'] = (author(85, {0: {'armL': (66, 14, 0), 'armR': (64, 16, 0), 'foreL': (62,), 'foreR': (58,), 'handL': (-50, 0, 0), 'handR': (-50, 0, 0), 'head': (0, 0, 0), 'chest': (0, 0, 0)}, .18: {'armR': (54, 30, 0), 'foreR': (82,), 'handR': (-70, 0, 12), 'head': (4, 4, 2), 'chest': (1, 4, 0)}, .36: {'armR': (60, 20, 0), 'foreR': (66,), 'armL': (60, 20, 0), 'foreL': (70,), 'head': (-3, -3, -2)}, .55: {'armL': (50, 32, 0), 'foreL': (88,), 'handL': (-75, 0, -12), 'head': (5, -6, -3), 'chest': (1, -4, 0)}, .75: {'armL': (62, 18, 0), 'armR': (56, 26, 0), 'foreR': (76,), 'foreL': (66,), 'head': (-2, 3, 0)}, 1: {'armL': (66, 14, 0), 'armR': (64, 16, 0), 'foreL': (62,), 'foreR': (58,), 'handL': (-50, 0, 0), 'handR': (-50, 0, 0), 'head': (0, 0, 0), 'chest': (0, 0, 0)}}), 1)
    A['eat'] = (author(44, {0: {'armR': (64, 20, 0), 'foreR': (70,), 'armL': (62, 20, 0), 'foreL': (74,), 'head': (4, 0, 0)}, .3: {'armR': (38, 62, -20), 'foreR': (128,), 'handR': (-40, 20, 0), 'head': (12, 0, 0), 'chest': (6, 0, 0)}, .42: {'head': (-4, 0, 0)}, .55: {'armR': (40, 60, -20), 'foreR': (124,), 'head': (8, 0, 0)}, .7: {'head': (-2, 4, 0), 'chest': (0, 0, 0)}, 1: {'armR': (64, 20, 0), 'foreR': (70,), 'handR': (0, 0, 0), 'head': (4, 0, 0)}}), 1)
    A['headbutt'] = (author(22, {0: {'h': (0, -.04, 0), 'armL': (70, 6, 0), 'armR': (70, 6, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0), 'footL': (0, 0, 0, 0), 'footR': (0, 0, 0, 0), 'foreL': (30,), 'foreR': (30,)}, .28: {'h': (0, -.16, -.2), 'hips': (-6, 0, 0), 'spine': (-10, 0, 0), 'chest': (-12, 0, 0), 'neck': (-8, 0, 0), 'head': (-14, 0, 0), 'armL': (40, -30, 0), 'armR': (40, -30, 0), 'foreL': (70,), 'foreR': (70,), 'footL': (.02, 0, .08, 0), 'footR': (-.04, 0, -.34, 14)}, .48: {'h': (0, -.2, .34), 'hips': (16, 0, 0), 'spine': (18, 0, 0), 'chest': (16, 0, 0), 'neck': (10, 0, 0), 'head': (14, 0, 0), 'armL': (38, -62, 0), 'armR': (38, -62, 0), 'foreL': (20,), 'foreR': (20,), 'footL': (.02, 0, .5, 0), 'footR': (-.04, .05, -.36, 44)}, .62: {'h': (0, -.2, .33), 'spine': (15, 0, 0), 'head': (8, 0, 0)}, 1: {'h': (0, -.04, .0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0), 'armL': (70, 6, 0), 'armR': (70, 6, 0), 'foreL': (30,), 'foreR': (30,), 'footL': (0, 0, 0, 0), 'footR': (0, 0, 0, 0)}}), 0)
    sl = {'h': (0, -.66, -.1), 'hips': (-34, 14, 0), 'spine': (8, 0, 0), 'chest': (14, 0, 0), 'neck': (10, 0, 0), 'head': (8, -10, 0), 'armL': (30, 20, 0), 'foreL': (30,), 'armR': (34, -55, 0), 'foreR': (16,), 'footL': (.06, .06, .78, -38), 'footR': (-.16, .02, .18, -4), 'kneeR': (-.9, 1, .5)}
    A['slide'] = (author(21, {0: sl, .5: {**sl, 'h': (0, -.645, -.1), 'armL': (24, 20, 0), 'armR': (38, -55, 0)}, 1: sl}), 1)
    gl = {'h': (0, 0, 0), 'hips': (62, 0, 0), 'spine': (-6, 0, 0), 'chest': (-10, 0, 0), 'neck': (-22, 0, 0), 'head': (-26, 0, 0), 'armL': (4, -8, 0), 'armR': (4, -8, 0), 'foreL': (6,), 'foreR': (6,), 'footL': (.1, .5, -.84, 58), 'footR': (-.1, .46, -.86, 58), 'kneeL': (.2, -1, .6), 'kneeR': (-.2, -1, .6)}
    A['glide'] = (author(41, {0: gl, .25: {**gl, 'armL': (-4, -6, 0), 'armR': (10, -10, 0), 'hips': (62, 0, 4), 'footL': (.1, .54, -.82, 58)}, .5: gl, .75: {**gl, 'armL': (10, -10, 0), 'armR': (-4, -6, 0), 'hips': (62, 0, -4), 'footR': (-.1, .5, -.84, 58)}, 1: gl}), 1)
    d0 = {'h': (0, -.07, 0), 'hips': (0, 0, 0)}
    def groove(s): return {'h': (.07 * s, -.13, 0), 'hips': (4, 14 * s, 7 * s), 'spine2': (0, -12 * s, -9 * s), 'head': (6, 6 * s, 8 * s), 'armL': (40 - 34 * s, 40, 0), 'armR': (40 + 34 * s, 40, 0), 'foreL': (95 + 15 * s,), 'foreR': (95 - 15 * s,), 'footL': (.05, max(0, -s) * .1, 0, max(0, -s) * 20), 'footR': (-.05, max(0, s) * .1, 0, max(0, s) * 20)}
    def up(s): return {'h': (0, -.02, 0), 'hips': (0, 0, 0), 'spine2': (0, 0, 0), 'head': (-6, 0, 0), 'armL': (20, 30, 0), 'armR': (20, 30, 0), 'foreL': (70,), 'foreR': (70,), 'footL': (.05, 0, 0, 0), 'footR': (-.05, 0, 0, 0)}
    A['dance'] = (author(61, {0: up(0), .125: groove(1), .25: up(0), .375: groove(-1), .5: up(0), .625: groove(1), .75: up(0), .875: groove(-1), 1: up(0)}), 1)
    A['taunt'] = (author(54, {0: {'armL': (70, 6, 0), 'armR': (70, 6, 0), 'foreL': (20,), 'foreR': (20,), 'chest': (0, 0, 0), 'head': (0, 0, 0), 'h': (0, 0, 0)}, .18: {'armL': (20, 20, 0), 'armR': (20, 20, 0), 'foreL': (40,), 'foreR': (40,), 'chest': (-12, 0, 0), 'head': (-10, 0, 0)}, .32: {'armR': (52, 34, 0), 'foreR': (105,), 'armL': (50, -30, 0), 'foreL': (100,), 'chest': (8, 10, 0), 'head': (6, 8, 0), 'h': (0, -.05, 0)}, .42: {'armR': (40, 30, 0), 'foreR': (85,)}, .52: {'armR': (54, 34, 0), 'foreR': (108,), 'chest': (9, 10, 0)}, .62: {'armR': (40, 30, 0), 'foreR': (85,)}, .74: {'armR': (54, 34, 0), 'foreR': (108,), 'chest': (9, 10, 0), 'head': (-6, 8, 4)}, 1: {'armL': (70, 6, 0), 'armR': (70, 6, 0), 'foreL': (20,), 'foreR': (20,), 'chest': (0, 0, 0), 'head': (0, 0, 0), 'h': (0, 0, 0)}}), 0)
    return A


def build():
    C = kay.load(); out = {}
    for name, d in LIB.items():
        src, a, b, sp, loop = d[:5]; th = d[5] if len(d) > 5 else 0; c = C[src]; c = sub(c, a, c.n - 1 if b is None else b, sp); p = retarget(c, th == 2, .55 if name in ("walk", "walkBack") else 1.)
        if th == 1: hands_together(p, c)
        if name in ('walk', 'walkBack'): calm(p, .55); swing_arms(p, 30 if name == 'walk' else 18, (22, 10))
        elif name == 'run': calm(p, .3); swing_arms(p, 46, (78, 14), 68)
        elif name in ('strafeL', 'strafeR'): calm(p, .3); swing_arms(p, 16, (62, 6), 62)
        out[name] = (p, loop)
    c = sub(C['Running_B'], 0, C['Running_B'].n - 1, 1.25); p = retarget(c); calm(p, .3); swing_arms(p, 62, (88, 16), 70); swing_about(p, 12); out['sprint'] = (p, 1)
    c = sub(C['Death_A'], 0, C['Death_A'].n - 1, .8); out['knockdown'] = (retarget(c), 0)
    for k in ('walk', 'run', 'sprint', 'walkBack', 'strafeL', 'strafeR', 'sneak'):  # same foot forward at phase 0, so gaits can be blended
        p = out[k][0]; z = qrot(p.W['thighL'], -Y)[:-1, 2]; f = np.angle((z * np.exp(-2j * np.pi * np.arange(p.n - 1) / (p.n - 1))).sum()); r = int(round(f / (2 * np.pi) * (p.n - 1)))
        ro = lambda a: (lambda b: np.concatenate([b, b[:1]]))(np.roll(a[:-1], r, 0))
        for b in p.W: p.W[b] = ro(p.W[b])
        p.h = ro(p.h)
    out.update(authored()); return out


def stride(p):
    """Ground covered by one cycle, in leg lengths, from how fast the planted foot moves back."""
    sp = []
    for L, sg in (('L', 1), ('R', -1)):
        a = p.h + qrot(p.W['hips'], np.array([HIPW * sg, 0, 0.])) + qrot(p.W['thigh' + L], -Y * THIGH) + qrot(p.W['shin' + L], -Y * SHIN); v = np.linalg.norm(np.gradient(a, axis=0)[:, [0, 2]], axis=1); k = a[:, 1] < a[:, 1].min() + .05; sp.append(np.median(v[k]))
    return float(np.mean(sp) * (p.n - 1))


def skin(v, W, rig, Q, h, f):
    """Pose a body for checking: verts at frame f."""
    from scipy.spatial.transform import Rotation as Ro
    off = rig.rest_offsets(); n = len(rig.names); G = [None] * n; T = [None] * n; L = np.linalg.norm(rig.J[rig.names.index('footL')] - rig.J[rig.names.index('thighL')])
    for i, p in enumerate(rig.parent):
        b = rig.names[i]; q = Ro.from_quat(Q[f, AI[b]]).as_matrix() if b in AI else np.eye(3)
        if p < 0: G[i] = q; T[i] = off[i] + h[f] * L
        else: G[i] = G[p] @ q; T[i] = T[p] + G[p] @ off[i]
    o = np.zeros_like(v)
    for i in range(W.shape[1]):
        k = W[:, i] > 0
        if k.any(): M = G[i] @ rig.R[i].T; o[k] += W[k, i, None] * (T[i] + (v[k] - rig.J[i]) @ M.T)
    return o
