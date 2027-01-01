"""Who everybody is: body morphs, proportions, face, hair and wardrobe."""
AS, EU, AF = {'asian': 1}, {'caucasian': 1}, {'african': 1}
U = 'expression/units/'

CHARS = {}
CHARS['kenji'] = dict(
    macro=dict(age=5.5, weight=.95, muscle=.45, race=AS), height=1.18,
    warp=dict(head=1.62, neck=(.55, 1.15, 1.15), hips=(1, 1.06, 1.1), spine=(.92, 1.12, 1.2), spine2=(.92, 1.06, 1.08), chest=(.95, .96, .95),
              armL=(.82, 1.02, 1.02), armR=(.82, 1.02, 1.02), foreL=(.84, 1, 1), foreR=(.84, 1, 1), thighL=(.72, 1.08, 1.08), thighR=(.72, 1.08, 1.08), shinL=(.74, 1.08, 1.08), shinR=(.74, 1.08, 1.08), footL=1.12, footR=1.12),
    morph={'cheek/~-cheek-volume-incr': .9, 'head/head-fat-incr': .6, 'head/head-round': .5, 'neck/neck-double-incr': .5, 'stomach/stomach-pregnant-incr': .35,
           'chin/chin-prominent-decr': .3, 'nose/nose-scale-horiz-decr': .2, 'forehead/forehead-scale-vert-incr': .3,
           U + 'asian/mouth-corner-puller': .9, U + 'asian/mouth-open': .3, U + 'asian/mouth-elevation': .3, U + 'asian/eye-~-slit': .15, 'mouth/mouth-scale-horiz-incr': .2, 'eyebrows/eyebrows-trans-up': .3})
CHARS['allen'] = dict(
    macro=dict(age=7.5, weight=.95, muscle=.5, race=AS), height=1.34,
    warp=dict(head=1.24, neck=(.6, 1.15, 1.15), hips=(1, 1.03, 1.02), spine=(1, 1.1, 1.06), spine2=(1, 1.08, 1.04), chest=(1, 1.06, 1.04),
              armL=(.9, 1.1, 1.1), armR=(.9, 1.1, 1.1), foreL=(.9, 1.1, 1.1), foreR=(.9, 1.1, 1.1), handL=1.08, handR=1.08, thighL=(.84, 1.1, 1.1), thighR=(.84, 1.1, 1.1), shinL=(.84, 1.1, 1.1), shinR=(.84, 1.1, 1.1)),
    morph={'cheek/~-cheek-volume-incr': .7, 'head/head-fat-incr': .5, 'neck/neck-double-incr': .6, 'head/head-rectangular': .3, 'chin/chin-width-incr': .4, 'nose/nose-scale-horiz-incr': .3, 'nose/nose-width3-incr': .3,
           'mouth/mouth-upperlip-volume-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .5, 'eyes/~-eye-height2-decr': .25, U + 'asian/mouth-open': .12, U + 'asian/mouth-upward-retraction': .25, U + 'asian/eyebrows-~-inner-up': -.3, 'mouth/mouth-scale-horiz-decr': .1})
CHARS['kingger'] = dict(
    macro=dict(age=15, weight=.55, muscle=.45, race=EU), height=1.66,
    warp=dict(head=1.1, neck=(.9, 1, 1)),
    morph={'head/head-oval': .5, 'chin/chin-prominent-incr': .2, 'nose/nose-scale-vert-incr': .2, 'nose/nose-hump-incr': .15, U + 'caucasian/mouth-corner-puller': .55, U + 'caucasian/mouth-open': .18, 'eyebrows/eyebrows-trans-up': .2})
CHARS['rickley'] = dict(
    macro=dict(age=10, weight=.58, muscle=.5, race={'caucasian': .5, 'african': .2, 'asian': .3}), height=1.42,
    warp=dict(head=1.14, neck=(.8, 1, 1), shinL=(.94, 1, 1), shinR=(.94, 1, 1)),
    morph={'eyes/~-eye-scale-incr': .35, U + 'caucasian/eyebrows-~-down': .55, U + 'caucasian/eye-~-slit': .2, 'mouth/mouth-upperlip-volume-incr': .25, 'mouth/mouth-lowerlip-volume-incr': .25, 'mouth/mouth-angles-down': .25, 'nose/nose-width3-incr': .15, 'cheek/~-cheek-volume-incr': .2, 'mouth/mouth-scale-horiz-decr': .15})
CHARS['charig'] = dict(
    macro=dict(age=24, weight=.66, muscle=.55, height=.35, race={'caucasian': .6, 'african': .2, 'asian': .4}), height=1.68,
    warp=dict(head=1.24, neck=(.7, 1.1, 1.1), thighL=(.9, 1, 1), thighR=(.9, 1, 1), shinL=(.9, 1, 1), shinR=(.9, 1, 1)),
    morph={'nose/nose-width3-incr': .4, 'nose/nose-scale-horiz-incr': .3})
