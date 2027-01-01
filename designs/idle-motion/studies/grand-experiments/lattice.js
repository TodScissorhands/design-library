/**
 * Lattice: the crystal plates of an iron meteorite, at the size of a wall.
 * Plates lie in four directions, large over small. Every direction returns the light differently,
 * so as the light turns, one family rises out of the dark while another sinks.
 */
function createLattice(canvas, metal) {
  const G = openGL(canvas); if (!G) return null;
  const { gl } = G; G.setMetal(metal);
  const DIRS = [0.27, 1.38, 2.36, 2.93];
  function plates(w, h, s) {
    const rand = rng(52), list = [];
    const level = (n, lo, hi, l0, l1, z) => { for (let i = 0; i < n; i++) {
      const d = DIRS[Math.floor(rand() * 4)], a = d + (rand() - 0.5) * 0.02, side = lo + (hi - lo) * rand() ** 2, run = 1 + Math.floor(rand() ** 2 * 5), cut = 0.5 / Math.tan(DIRS[(DIRS.indexOf(d) + 1 + Math.floor(rand() * 3)) % 4] - d);
      let x = rand() * 2600 - 300, y = rand() * 1800 - 300;
      for (let k = 0; k < run; k++) { const g = side * (1.2 + rand() ** 3 * 3); list.push({ x, y, a, w: side * (0.35 + 0.85 * rand()), l: l0 + (l1 - l0) * rand(), z, cut, t: rand() }); x -= Math.sin(a) * g; y += Math.cos(a) * g; } } };
    level(3000, 2, 6, 60, 420, 0.16); level(520, 6, 15, 260, 1100, 0.34); level(70, 20, 44, 900, 2600, 0.56); level(4, 50, 190, 6000, 6000, 0.84);
    const make = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); return g; };
    const A = make(), C = make(); A.fillStyle = "rgb(20,128,128)"; A.fillRect(0, 0, w, h); C.fillStyle = "rgb(50,0,0)"; C.fillRect(0, 0, w, h);
    for (const g of [A, C]) g.setTransform(s, 0, 0, s, 0, 0);
    for (const p of list) for (const [g, body, rim] of [
      [A, `rgb(${Math.round(255 * (p.z - 0.05 + 0.08 * p.t))},${Math.round(127.5 + 127 * Math.cos(2 * p.a))},${Math.round(127.5 + 127 * Math.sin(2 * p.a))})`, null],
      [C, `rgb(${Math.round(90 + 130 * p.t)},0,0)`, `rgb(${Math.round(90 + 130 * p.t)},255,0)`]]) {
      g.save(); g.translate(p.x, p.y); g.rotate(p.a);
      // A plate ends along the direction of its neighbours, not square like a plank.
      const bar = (l, w) => { const k = w * p.cut; g.beginPath(); g.moveTo(-l / 2 - k, -w / 2); g.lineTo(l / 2 - k, -w / 2); g.lineTo(l / 2 + k, w / 2); g.lineTo(-l / 2 + k, w / 2); g.fill(); };
      const e = Math.min(1.4, p.w * 0.2);
      if (rim) { g.fillStyle = rim; bar(p.l, p.w); } g.fillStyle = body; bar(p.l - (rim ? 2 * e : 0), p.w - (rim ? 2 * e : 0));
      g.restore();
    }
    return [A.canvas, C.canvas];
  }
  const show = G.program(`uniform sampler2D uP,uT,uRamp; uniform vec2 uRes,uPool; uniform float uPx,uAz; out vec4 o;
float H(vec2 u,float l){ return textureLod(uP,u,l).r; }
void main(){ vec2 u=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes, p=u*uRes*uPx; vec4 a=texture(uP,u); vec2 t=texture(uT,u).rg;
  vec2 d=a.gb*2.-1.; float ang=atan(d.y,d.x)*.5; vec2 L=vec2(cos(uAz),sin(uAz));
  float turn=.5+.5*cos(2.*(ang-uAz)+(t.r-.5)*.9); turn*=turn;
  // etched grain along each plate
  vec2 q=vec2(cos(ang)*p.x+sin(ang)*p.y,-sin(ang)*p.x+cos(ang)*p.y); float g=noise(q*vec2(.012,.55))*.6+noise(q*vec2(.004,.12))*.6;
  float sh=0.; for(int i=1;i<22;i++){ float k=float(i)*3.2; sh=max(sh,(H(u+L*k/(uRes*uPx),0.)-a.r)*190.-k*.8); }
  float s=1.-.8*smoothstep(0.,9.,sh); float ao=clamp(1.-(textureLod(uP,u,5.).r-a.r)*1.7,.25,1.15);
  vec2 c=(p-uPool)/vec2(820.,560.); float pool=.12+1.*exp(-dot(c,c));
  float i=(.10+.62*turn*s*(1.+.13*g)+.10*t.g*s)*(.16+1.05*a.r)*ao*(.75+.5*t.r)*pool*1.5;
  i=.02+.93*(1.-exp(-1.4*i)); o=vec4(texture(uRamp,vec2(i+(grain(gl_FragCoord.xy)-.5)/190.,.5)).rgb,1); }`);
  let W, H, sw, tx = [];
  return {
    setMetal: G.setMetal, still: 30,
    build(w, h, dpr, scale) { W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr); sw = w / scale; tx.forEach(t => gl.deleteTexture(t));
      tx = plates(W, H, W / sw).map(c => { const t = G.texture(W, H, gl.RGBA8, { mips: true }); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); return t; }); },
    frame(t) { G.into(null, W, H); show.use({ uP: tx[0], uT: tx[1], uRamp: G.ramp, uRes: [W, H], uPx: sw / W, uAz: -2.3 + 0.9 * Math.sin(t / 34), uPool: [700 + 330 * Math.sin(t / 39 + 0.5), 420 + 150 * Math.sin(t / 27)] }); G.fill(); },
  };
}
