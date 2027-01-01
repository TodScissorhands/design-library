/** The wind: two-dimensional turbulence on a 512 x 256 grid that repeats at its edges. */
class Weather {
  /**
   * `state` holds five fields: the spin of the air as it opens, the jets and ovals that never change,
   * two sets of swirls, and where swirls are allowed. The two sets slide past each other for ever, so
   * the air is always being stirred anew. Left alone, it would calm down into a few great blobs.
   */
  constructor(state) {
    const nx = this.nx = 512, ny = this.ny = 256, n = nx * ny, part = i => state.slice(i * n, (i + 1) * n);
    this.w = part(0); this.fixed = part(1); this.east = part(2); this.west = part(3); this.where = part(4); this.slide = Weather.SLIDE; this.next = new Float32Array(n);
    this.re = new Float32Array(n); this.im = new Float32Array(n);
    this.cos = Float32Array.from({ length: nx / 2 }, (_, i) => Math.cos(2 * Math.PI * i / nx)); this.sin = Float32Array.from({ length: nx / 2 }, (_, i) => Math.sin(2 * Math.PI * i / nx));
  }
  line(o, st, n, sign) {
    const { re, im, cos, sin, nx } = this;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const p = o + i * st, q = o + j * st; let t = re[p]; re[p] = re[q]; re[q] = t; t = im[p]; im[p] = im[q]; im[q] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, k = nx / len;
      for (let i = 0; i < n; i += len) for (let j = 0; j < h; j++) {
        const wr = cos[j * k], wi = sign * sin[j * k], p = o + (i + j) * st, q = p + h * st, xr = re[q] * wr - im[q] * wi, xi = re[q] * wi + im[q] * wr;
        re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
      }
    }
  }
  /** Fast Fourier transform in place. Sign -1 goes to waves, 1 comes back. */
  fft(sign) {
    const { nx, ny, re, im } = this;
    for (let y = 0; y < ny; y++) this.line(y * nx, 1, nx, sign);
    for (let x = 0; x < nx; x++) this.line(x, nx, ny, sign);
    if (sign > 0) for (let i = 0; i < re.length; i++) { re[i] /= nx * ny; im[i] /= nx * ny; }
  }
  /** Moves the air on by dt and writes its wind, u and v in turn, into `out`. */
  step(dt, out) {
    const { nx, ny, re, im, w, next, fixed, east, west, where } = this;
    re.set(w); im.fill(0); this.fft(-1);
    for (let y = 0; y < ny; y++) {
      const ky = (y <= ny / 2 ? y : y - ny) * 2;
      for (let x = 0; x < nx; x++) {
        const i = y * nx + x, kx = x <= nx / 2 ? x : x - nx, q = kx * kx + ky * ky || Infinity, r = re[i] / q, s = im[i] / q;
        re[i] = kx * r - ky * s; im[i] = ky * r + kx * s;           // i·ky·ψ + i·(−i·kx·ψ), both winds in one transform
      }
    }
    this.fft(1);
    for (let i = 0; i < re.length; i++) { out[i * 2] = re[i]; out[i * 2 + 1] = im[i]; }
    // Each place takes the spin of the air that is arriving there.
    const d = Math.floor(this.slide), m = this.slide - d; this.slide += Weather.SPEED;
    const g = dt * nx / (2 * Math.PI), X = nx - 1, Y = ny - 1;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * nx + x, px = x - g * re[i], py = y - g * im[i], ix = Math.floor(px), iy = Math.floor(py), f = px - ix, h = py - iy;
      const a0 = f * (-0.5 + f * (1 - 0.5 * f)), a1 = 1 + f * f * (1.5 * f - 2.5), a2 = f * (0.5 + f * (2 - 1.5 * f)), a3 = f * f * (0.5 * f - 0.5);
      const b = [h * (-0.5 + h * (1 - 0.5 * h)), 1 + h * h * (1.5 * h - 2.5), h * (0.5 + h * (2 - 1.5 * h)), h * h * (0.5 * h - 0.5)];
      let z = 0; for (let j = 0; j < 4; j++) { const r = ((iy + j - 1) & Y) * nx; z += b[j] * (a0 * w[r + ((ix - 1) & X)] + a1 * w[r + (ix & X)] + a2 * w[r + ((ix + 1) & X)] + a3 * w[r + ((ix + 2) & X)]); }
      const r = y * nx, e = east[r + ((x - d - 1) & X)] * m + east[r + ((x - d) & X)] * (1 - m), o = west[r + ((x + d) & X)] * (1 - m) + west[r + ((x + d + 1) & X)] * m;
      next[i] = z + Weather.PULL * (fixed[i] + where[i] * (e + o) - z);
    }
    // Keep the storm as strong as it was when it opened. What the grid wears away is given back evenly.
    let v = 0; for (let i = 0; i < next.length; i++) v += next[i] * next[i];
    const lift = 1 + 0.06 * (Weather.FORCE / Math.sqrt(v / next.length) - 1); for (let i = 0; i < next.length; i++) next[i] *= lift;
    this.w = next; this.next = w;
  }
}
// As in weather-seed.c: how hard the air is held to its swirls, how far they slide each step, how far they had slid when Storm opens, and how strong the storm is kept.
Object.assign(Weather, { PULL: 0.01, SPEED: 0.12, SLIDE: 38.4, FORCE: 1.415 });
