"""Colours the render as if the salt were another chemical. The render's red, green and blue hold light that met a dye of
strength .05, .28 and 1, so any other strength can be read off between them. python salt-dye.py render.npy outdir [name ...]"""
import numpy as np, sys
from PIL import Image
S = np.array([.05, .28, 1.])
# For each: how strongly it soaks up red, green and blue, the colour of the light, exposure, and how deep the shadows sit.
DYES = {
  "graphite": ((.40, .37, .335), (.97, 1., 1.04), .72),
  "bluestone": ((.98, .50, .22), (1., .98, .93), .80),       # copper sulphate
  "permanganate": ((.56, 1.12, .50), (1., .97, .97), .74),   # potassium permanganate
  "nickel": ((.92, .36, .48), (1., .97, .94), .66),          # nickel sulphate
  "cobalt": ((.24, .62, .50), (1., .97, .96), .68),          # cobalt chloride
  "iodine": ((.30, .72, 1.10), (1., .97, .93), .74),
}
def dye(a, name, W=None):
    k, light, ex = DYES[name]; l = np.log(np.maximum(a, 1e-4)); out = []
    for s in k:                                   # light falls off smoothly with strength: a curve through the three, straight beyond
        m01 = (l[..., 1] - l[..., 0]) / (S[1] - S[0]); m12 = (l[..., 2] - l[..., 1]) / (S[2] - S[1]); c = (m12 - m01) / (S[2] - S[0])
        out.append(l[..., 0] + m01 * (s - S[0]) + c * (s - S[0]) * (s - S[1]) if s <= 1 else l[..., 2] + np.minimum(m12, 0) * .75 * (s - 1))
    v = np.exp(np.stack(out, -1)) * light; y = v @ [.2126, .7152, .0722]; v = v * .74 + y[..., None] * .26;   # never quite a pure colour, which would tire the eye
    v *= ex * .62 / np.percentile(y, 96)
    h, w = y.shape; yy, xx = np.mgrid[0:h, 0:w]; r = np.hypot((xx / w - .56) * 1.05, yy / h - .56); v *= (1 - .55 * np.clip((r - .25) / .6, 0, 1) ** 1.5)[..., None]   # falls away at the edges
    t = 1 - np.exp(-1.5 * v ** 1.12); t = .006 + .93 * t; t = np.where(t <= .0031308, 12.92 * t, 1.055 * t ** (1 / 2.4) - .055)
    g = np.random.default_rng(1).normal(0, 1, (h, w, 1)) * .006
    return (np.clip(t + g, 0, 1) * 255 + .5).astype("u1")
if __name__ == "__main__":
    a = np.load(sys.argv[1])
    for n in sys.argv[3:] or DYES: Image.fromarray(dye(a, n)).save(f"{sys.argv[2]}/salt-{n}.webp", quality=95, method=6)
