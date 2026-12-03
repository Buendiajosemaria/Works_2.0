"""Kara Solar boat, step 1 of 2: OBJ (Unreal export, unwelded, no materials) -> welded parts with material classes.

    python3 scripts/boat-prep.py "Bote Karasolar.OBJ" build/boat
writes build/boat.{pos,idx,cls,cmp,uv}.bin for scripts/boat.mjs.

The export is one object with every face unwelded (three vertices per triangle) and no materials.
Welding by position gives back the separate parts (hull, canopy, 28 solar panels, seats, motors...);
each part gets a material class from its size and place. Units become metres, centred on the hull,
bow toward +Z, hull bottom at y = 0.
"""
import sys
import numpy as np
import pandas as pd
import scipy.sparse as sp
import scipy.sparse.csgraph as cg

src, dst = sys.argv[1], sys.argv[2]
df = pd.read_csv(src, sep=r'\s+', header=None, names=['t', 'a', 'b', 'c'], comment='#', dtype=str, on_bad_lines='skip')
v = df[df.t == 'v'][['a', 'b', 'c']].astype(np.float32).to_numpy()
f = df[df.t == 'f'][['a', 'b', 'c']]
fi = np.stack([f[c].str.split('/').str[0].astype(np.int64).to_numpy() - 1 for c in 'abc'], 1)

# Weld at 0.1 mm, drop degenerate and duplicate faces.
q = np.round(v * 100).astype(np.int64)
u, inv = np.unique(q, axis=0, return_inverse=True)
P = (u / 100.0).astype(np.float64)
F = inv.ravel()[fi]
F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
_, keep = np.unique(np.sort(F, 1), axis=0, return_index=True)
F = F[np.sort(keep)]

# Parts = connected components.
n = len(P)
r = np.concatenate([F[:, 0], F[:, 1], F[:, 2]]); c = np.concatenate([F[:, 1], F[:, 2], F[:, 0]])
k, lab = cg.connected_components(sp.coo_matrix((np.ones(len(r)), (r, c)), shape=(n, n)), directed=False)
fl = lab[F[:, 0]]
mn = np.full((k, 3), 1e9); mx = np.full((k, 3), -1e9)
for j in range(3):
    np.minimum.at(mn, fl, P[F[:, j]]); np.maximum.at(mx, fl, P[F[:, j]])
cnt = np.bincount(fl, minlength=k)
sz = mx - mn
hull = int(np.argmax(sz[:, 2] * (mn[:, 1] < 100)))        # the long part low down
canopy = int(np.argmax(sz[:, 2] * (mn[:, 1] > 160) * (cnt < 400)))
frame = int(np.argmax(sz[:, 2] * (mn[:, 1] > 150) * (cnt > 1000)))

# Some panels are exported twice, one on top of the other: keep one of each.
sig = {}
dup = np.zeros(k, bool)
for i in range(k):
    s = (int(cnt[i]),) + tuple(np.round(mn[i]).astype(int)) + tuple(np.round(mx[i]).astype(int))
    if s in sig: dup[i] = True
    else: sig[s] = i

HULL, CANOPY, METAL, PANEL, SEAT, MOTOR, FITTING = range(7)
cls = np.full(k, FITTING)
for i in range(k):
    if i == hull: cls[i] = HULL
    elif i == canopy: cls[i] = CANOPY
    elif i == frame: cls[i] = METAL
    elif mn[i, 1] > 160 and sz[i, 0] > 30 and sz[i, 2] > 80: cls[i] = PANEL
    elif sz[i, 0] < 9 and sz[i, 2] < 9 and sz[i, 1] > 40: cls[i] = METAL          # canopy posts
    elif mx[i, 2] < -20: cls[i] = MOTOR                                           # outboards behind the transom
    elif cnt[i] in (320, 432) and 40 < mn[i, 1] < 60: cls[i] = SEAT               # seat backs and cushions
print('parts', k, 'dropped duplicates', int(dup.sum()), 'classes', np.bincount(cls[~dup], minlength=7))

keepF = ~dup[fl]
F, fl = F[keepF], fl[keepF]

# Solar panels: planar UVs across each panel (x across, z along), for the cell texture.
UV = np.zeros((n, 2), np.float32)
for i in np.where((cls == PANEL) & ~dup)[0]:
    vid = np.unique(F[fl == i])
    UV[vid, 0] = (P[vid, 0] - mn[i, 0]) / max(sz[i, 0], 1e-6)
    UV[vid, 1] = (P[vid, 2] - mn[i, 2]) / max(sz[i, 2], 1e-6)

# Metres, centred across the beam and along the hull, hull bottom at 0.
hb = (mn[hull] + mx[hull]) / 2
P = (P - np.array([hb[0], mn[hull, 1], hb[2]])) / 100.0
P.astype('<f4').tofile(dst + '.pos.bin')
F.astype('<u4').tofile(dst + '.idx.bin')
cls[fl].astype('<u1').tofile(dst + '.cls.bin')
fl.astype('<u2').tofile(dst + '.cmp.bin')
UV.astype('<f4').tofile(dst + '.uv.bin')
print('verts', n, 'faces', len(F), 'bounds', P.min(0).round(3), P.max(0).round(3))
