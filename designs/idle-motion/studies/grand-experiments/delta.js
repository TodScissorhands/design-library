/**
 * Delta: branched flow. Thousands of rays cross ground that is only very slightly uneven, and
 * the unevenness alone gathers them into branches.
 */
function createDelta(canvas, metal) {
  const G = openGL(canvas); if (!G) return null;
  const { gl } = G; G.setMetal(metal);
  const RAYS = 6000, STEPS = 320, LEN = 2500, DX = LEN / (STEPS - 1);
  // The bumps: a periodic grid of smooth noise, one sheet sliding slowly over another.
  const N = 256, CELL = 9;
  const sheet = (seed, waves, lo, hi) => {
    const r = rng(seed), g = new Float32Array(N * N), ws = [];
    for (let i = 0; i < waves; i++) { const a = r() * 6.283, k = lo + (hi - lo) * Math.sqrt(r()); ws.push([Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), r() * 6.283]); }
    const c = Float32Array.from({ length: N }, (_, i) => Math.cos(i * 2 * Math.PI / N)), s = Float32Array.from({ length: N }, (_, i) => Math.sin(i * 2 * Math.PI / N));
    for (const [kx, ky, ph] of ws) { const cp = Math.cos(ph), sp = Math.sin(ph);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = (((kx * x + ky * y) % N) + N) % N; g[y * N + x] += (-(s[q] * cp + c[q] * sp)) * ky; } }
    const m = Math.sqrt(g.reduce((a, v) => a + v * v, 0) / g.length); return g.map(v => v / m);
  };
  const A = sheet(5, 60, 4, 15), B = sheet(9, 60, 5, 18);
  const look = (g, x, y) => { x = x / CELL; y = y / CELL; const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, a = (j & 255) * N, b = ((j + 1) & 255) * N, c = i & 255, d = (i + 1) & 255;
    return (g[a + c] * (1 - f) + g[a + d] * f) * (1 - h) + (g[b + c] * (1 - f) + g[b + d] * f) * h; };
  const FAN = 0.95, FORCE = 0.00155;
  /** Follows rays r0 to r1 over the ground as it lies at second t. */
  function trace(t, out, r0, r1) {
    // The ground sways around one arrangement, and never wanders off it.
    const ax = 32 + 17 * Math.sin(t / 19), ay = 18 + 13 * Math.sin(t / 27 + 1), bx = -22 + 15 * Math.sin(t / 23 + 2), by = 28 + 12 * Math.sin(t / 31);
    for (let r = r0; r < r1; r++) {
      let x = 0, y = 0, a = (r / (RAYS - 1) - 0.5) * FAN;
      for (let s = 0; s < STEPS; s++) {
        const k = (s * RAYS + r) * 2; out[k] = x; out[k + 1] = y;
        a += (look(A, x + ax, y + ay) + look(B, x + bx, y + by)) * FORCE * DX; x += Math.cos(a) * DX; y += Math.sin(a) * DX;
      }
    }
  }
  // Rays are followed once every two seconds, a few at a time. In between, every ray glides to its next place.
  const KEY = 2;
  const keys = [0, 1, 2].map(() => ({ k: NaN, done: 0, sent: false, a: new Float32Array(RAYS * STEPS * 2), t: G.texture(RAYS, STEPS, gl.RG32F, { filter: gl.NEAREST }) }));
  const ready = (key, k, part) => {
    if (key.k !== k) { key.k = k; key.done = 0; key.sent = false; }
    const to = Math.min(RAYS, Math.ceil(RAYS * part)); if (to > key.done) { trace(k * KEY, key.a, key.done, to); key.done = to; }
    if (part >= 1 && !key.sent) { key.sent = true; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, key.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RAYS, STEPS, gl.RG, gl.FLOAT, key.a); }
  };
  const rays = G.program(`in float i; out vec4 o; void main(){ o=vec4(i,0,0,1); }`, `#version 300 es
precision highp float; uniform sampler2D uA,uB; uniform float uMix; uniform vec2 uSize; out float i;
void main(){ ivec2 c=ivec2(gl_InstanceID,gl_VertexID); vec2 p=mix(texelFetch(uA,c,0).xy,texelFetch(uB,c,0).xy,uMix);
  p=vec2(1790.,-400.)+mat2(-.80,.60,-.60,-.80)*p; i=1.; gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0,1); }`);
  // The same density, softened at a quarter of the size: the broad swell under the threads.
  const soften = G.program(`uniform sampler2D uT; uniform float uRaw; uniform vec2 uTo,uStep; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/uTo; float s=0.,w=0.;
  for(int i=-7;i<8;i++){ float f=float(i),g=exp(-f*f/11.); w+=g; vec2 c=u+uStep*f/uTo; s+=g*(uRaw>0.?log(1.+.55*uRaw*textureLod(uT,c,2.).r):texture(uT,c).r); }
  o=vec4(s/w); }`);
  const show = G.program(`uniform sampler2D uD,uSoft,uRamp; uniform vec2 uRes; uniform float uPx; uniform vec2 uSun,uPool; out vec4 o;
float H(vec2 u,float l){ return log(1.+.55*uPx*uPx*textureLod(uD,u,l).r); }
void main(){ vec2 u=gl_FragCoord.xy/uRes, e=1.3/uRes, p=vec2(u.x,1.-u.y)*uRes*uPx; float h=mix(H(u,0.),H(u,1.),.45), wide=texture(uSoft,u).r;
  vec2 g=vec2(H(u+vec2(e.x,0),1.)-H(u-vec2(e.x,0),1.),H(u+vec2(0,e.y),1.)-H(u-vec2(0,e.y),1.))*1.1+vec2(texture(uSoft,u+7.*e*vec2(1,0)).r-texture(uSoft,u-7.*e*vec2(1,0)).r,texture(uSoft,u+7.*e*vec2(0,1)).r-texture(uSoft,u-7.*e*vec2(0,1)).r)*.9;
  float l=max(dot(normalize(vec3(-g,1)),normalize(vec3(uSun,.55))),0.);
  vec2 q=(p-uPool)/vec2(900.,640.); float pool=.25+.95*exp(-dot(q,q));
  float i=(.18*h*(.25+1.25*l)+.03*wide)*pool*1.25; i=.025+.93*(1.-exp(-1.5*i));
  o=vec4(texture(uRamp,vec2(i+(grain(gl_FragCoord.xy)-.5)/190.,.5)).rgb,1); }`);
  let W, H, sw, sh, tD, qw, qh, tSoft = [];
  return {
    setMetal: G.setMetal, still: 20,
    build(w, h, dpr, scale) { W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr); sw = w / scale; sh = h / scale; if (tD) gl.deleteTexture(tD); tD = G.texture(W, H, gl.RGBA16F, { mips: true });
      tSoft.forEach(x => gl.deleteTexture(x)); qw = Math.ceil(sw / 4); qh = Math.ceil(sh / 4); tSoft = [0, 1].map(() => G.texture(qw, qh, gl.R16F)); },
    frame(t) {
      const k = Math.floor(t / KEY), f = t / KEY - k;
      const pick = n => keys.find(x => x.k === n) || keys.find(x => !(x.k >= k && x.k <= k + 2));
      const now = pick(k); ready(now, k, 1); const next = pick(k + 1); ready(next, k + 1, 1); ready(pick(k + 2), k + 2, Math.min(1, f * 1.1));
      G.into(tD, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      rays.use({ uA: now.t, uB: next.t, uMix: f, uSize: [sw, sh] }); gl.bindVertexArray(G.empty); gl.drawArraysInstanced(gl.LINE_STRIP, 0, STEPS, RAYS);
      gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, tD); gl.generateMipmap(gl.TEXTURE_2D);
      const px = sw / W;
      G.into(tSoft[0], qw, qh); soften.use({ uT: tD, uRaw: px * px, uTo: [qw, qh], uStep: [1, 0] }); G.fill();
      G.into(tSoft[1], qw, qh); soften.use({ uT: tSoft[0], uRaw: 0, uTo: [qw, qh], uStep: [0, 1] }); G.fill();
      G.into(null, W, H); show.use({ uD: tD, uSoft: tSoft[1], uRamp: G.ramp, uRes: [W, H], uPx: px, uSun: [-0.55, 0.6], uPool: [820 + 330 * Math.sin(t / 41), 380 + 150 * Math.sin(t / 33 + 1)] }); G.fill();
    },
  };
}
