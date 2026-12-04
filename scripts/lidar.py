"""Sharamentsa from the air: Metashape tie-point export -> compact point file for the web.

    python3 scripts/lidar.py <export folder with points.ply, tracks.ply> assets/models/sharamentsa.bin

The export holds points.ply (x, y, z, track id) and tracks.ply (r, g, b per track). Metashape's
frame has no georeference here, so the ground plane is found by PCA (least-variance axis = up,
signed so the green canopy sits above the bare ground), the long axis becomes x. Outliers beyond
the 99.5th percentile of distance, and stray points well above or below the canopy, are dropped. Points are shuffled so any prefix is an even
sample (phones draw fewer).

File: 'PTC1', uint32 count, float32 scale[3], int16 xyz * count (normalised: value / 32767 * scale,
y up), uint8 rgb * count.
"""
import sys
import numpy as np

src, dst = sys.argv[1], sys.argv[2]


def read_ply(path, dtype):
    b = open(path, 'rb').read()
    i = b.index(b'end_header\n') + len(b'end_header\n')
    return np.frombuffer(b[i:], dtype=dtype)


pts = read_ply(f'{src}/points.ply', np.dtype([('x', '<f4'), ('y', '<f4'), ('z', '<f4'), ('id', '<u4')]))
trk = read_ply(f'{src}/tracks.ply', np.dtype([('r', 'u1'), ('g', 'u1'), ('b', 'u1')]))
P = np.stack([pts['x'], pts['y'], pts['z']], 1).astype(np.float64)
C = np.stack([trk['r'], trk['g'], trk['b']], 1)[pts['id']]

c = np.median(P, 0)
d = np.linalg.norm(P - c, axis=1)
keep = d < np.percentile(d, 99.5)
P, C = P[keep], C[keep]
P -= P.mean(0)
w, V = np.linalg.eigh(np.cov(P.T))
up, minor, major = V[:, 0], V[:, 1], V[:, 2]
h = P @ up
green = (C[:, 1].astype(int) > C[:, 0].astype(int) + 8) & (C[:, 1] > C[:, 2])
if h[green].mean() < h[~green].mean():
    up = -up
Q = np.stack([P @ major, P @ up, P @ np.cross(major, up)], 1)   # x major, y up, z = x × y (a proper rotation)
# Stray points far above or below the canopy (sky noise, mismatches) go.
lo, hi = np.percentile(Q[:, 1], [0.3, 99.7])
ok = (Q[:, 1] > lo - 0.3) & (Q[:, 1] < hi + 0.3)
Q, C = Q[ok], C[ok]
Q[:, 1] -= np.percentile(Q[:, 1], 2)             # ground at about 0

rng = np.random.default_rng(7)
order = rng.permutation(len(Q))
Q, C = Q[order], C[order]
scale = np.abs(Q).max(0) * 1.0001
q = np.round(Q / scale * 32767).astype('<i2')
with open(dst, 'wb') as f:
    f.write(b'PTC1')
    f.write(np.uint32(len(q)).tobytes())
    f.write(scale.astype('<f4').tobytes())
    f.write(q.tobytes())
    f.write(C.astype('u1').tobytes())
print(len(q), 'points; extent', (Q.max(0) - Q.min(0)).round(2), 'bytes', 16 + q.nbytes + C.nbytes)
