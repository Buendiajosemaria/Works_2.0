# Tileable asphalt textures (albedo, normal, roughness), 512 px, for the stage floor.
import numpy as np
from PIL import Image
rng = np.random.default_rng(7)
N = 512

def fractal(beta, seed):
    r = np.random.default_rng(seed)
    w = r.standard_normal((N, N))
    f = np.fft.fftfreq(N)
    fx, fy = np.meshgrid(f, f)
    k = np.sqrt(fx**2 + fy**2); k[0, 0] = 1
    spec = np.fft.fft2(w) / k**beta
    spec[0, 0] = 0
    n = np.real(np.fft.ifft2(spec))
    return (n - n.mean()) / n.std()

# Aggregate: small stones as soft bumps, wrapped so the tile repeats
height = np.zeros((N, N)); stones = np.zeros((N, N))
yy, xx = np.mgrid[0:N, 0:N]
for _ in range(2600):
    cx, cy = rng.uniform(0, N, 2); r = rng.uniform(1.2, 3.6); tone = rng.uniform(0.3, 1.0)
    dx = (xx - cx + N/2) % N - N/2; dy = (yy - cy + N/2) % N - N/2
    m = np.exp(-(dx*dx + dy*dy) / (2 * r * r))
    height = np.maximum(height, m * r / 3.6)
    stones = np.maximum(stones, m * tone)
low = fractal(1.6, 1)      # patches of wear and tar
mid = fractal(1.0, 2)      # grain
h = height * 0.8 + mid * 0.08 + low * 0.05

# Albedo: warm dark grey-brown, lighter stones, darker tar patches (sRGB values)
base = np.array([52, 47, 42], float)
stone = np.array([112, 103, 92], float)
alb = base[None, None, :] * (1 + 0.10 * mid[..., None] + 0.08 * low[..., None])
alb = alb * (1 - stones[..., None] * 0.9) + stone[None, None, :] * (stones[..., None] * 0.9) * (0.75 + 0.25 * mid[..., None])
alb = np.clip(alb, 0, 255).astype(np.uint8)
Image.fromarray(alb).save('asphalt-albedo.webp', quality=82, method=6)

# Normal map from the wrapped height gradient
s = 2.2
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s
gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
nrm = np.dstack([-gx, -gy, np.ones_like(h)])
nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
Image.fromarray(((nrm * 0.5 + 0.5) * 255).astype(np.uint8)).save('asphalt-normal.webp', quality=88, method=6)

# Roughness: matte asphalt, stones a little smoother (G channel is what three.js reads)
rough = np.clip(0.88 - stones * 0.22 + low * 0.03, 0.5, 1.0)
r8 = (rough * 255).astype(np.uint8)
Image.fromarray(np.dstack([r8, r8, r8])).save('asphalt-rough.webp', quality=85, method=6)
import os
for f in ('asphalt-albedo.webp', 'asphalt-normal.webp', 'asphalt-rough.webp'): print(f, os.path.getsize(f)//1024, 'KB')
