/**
 * Plates: the crystal plates of an iron meteorite, at the size of a building.
 * Four depths of plates in four directions, drawn once. Then two things move: the view drifts a
 * little, so near plates slide over far ones, and the light turns, so one direction comes up out of
 * the dark while another sinks. Only the middle distance is in focus.
 */
function createLattice(canvas, metal) {
  const G = openGL(canvas); if (!G) return null;
  const { gl } = G; G.setMetal(metal);
  const DIRS = [0.27, 1.38, 2.36, 2.93], EDGE = 70;
  /** One picture for each depth: direction in red and green, tone in blue, cover in alpha. */
  function plates(w, h, s) {
    const rand = rng(52), levels = [];
    const level = (n, lo, hi, l0, l1) => {
      const list = [];
      for (let i = 0; i < n; i++) {
        const d = DIRS[Math.floor(rand() * 4)], a = d + (rand() - 0.5) * 0.02, side = lo + (hi - lo) * rand() ** 2, run = 1 + Math.floor(rand() ** 2 * 5);
        const cut = 0.5 / Math.tan(DIRS[(DIRS.indexOf(d) + 1 + Math.floor(rand() * 3)) % 4] - d);
        let x = rand() * 2600 - 300, y = rand() * 1800 - 300;
        for (let k = 0; k < run; k++) { const g = side * (1.2 + rand() ** 3 * 3); list.push({ x, y, a, w: side * (0.35 + 0.85 * rand()), l: l0 + (l1 - l0) * rand(), cut, t: rand() }); x -= Math.sin(a) * g; y += Math.cos(a) * g; }
      }
      levels.push(list);
    };
    level(3000, 2, 6, 60, 420); level(520, 6, 15, 260, 1100); level(70, 20, 44, 900, 2600); level(4, 50, 190, 6000, 6000);
    return levels.map(list => {
      const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
      for (const p of list) {
        const bar = (l, b, blue) => { const k = b * p.cut; g.fillStyle = `rgb(${Math.round(127.5 + 127 * Math.cos(2 * p.a))},${Math.round(127.5 + 127 * Math.sin(2 * p.a))},${blue})`; g.beginPath(); g.moveTo(-l / 2 - k, -b / 2); g.lineTo(l / 2 - k, -b / 2); g.lineTo(l / 2 + k, b / 2); g.lineTo(-l / 2 + k, b / 2); g.fill(); };
        g.setTransform(s, 0, 0, s, EDGE * s, EDGE * s); g.translate(p.x, p.y); g.rotate(p.a);
        const e = Math.min(1.6, p.w * 0.2), tone = Math.round(50 + 130 * p.t); bar(p.l, p.w, tone + 60); bar(p.l - 2 * e, p.w - 2 * e, tone);
      }
      return c;
    });
  }
  const show = G.program(`uniform sampler2D u0,u1,u2,u3,uRamp; uniform vec2 uRes,uPool,uCam,uWorld; uniform float uPx,uAz,uTime; out vec4 o;
vec2 P,L; float J;
vec2 at(vec2 p,float near){ return (p+uCam*near+${EDGE}.)/uWorld; }
// A soft look at one depth: four turned samples, so the blur has no squares in it.
vec4 look(sampler2D t,vec2 p,float near,float r){ vec4 s=vec4(0); float l=log2(max(r/uPx,1.))*.8;
  for(int i=0;i<4;i++){ float a=J+float(i)*1.5708; vec4 c=textureLod(t,at(p+vec2(cos(a),sin(a))*r*.75,near),l); s+=vec4(c.rgb*c.a,c.a); } return vec4(s.rgb/max(s.a,1e-3),s.a*.25); }
float cover(sampler2D t,vec2 p,float near,float r){ float s=0.,l=log2(max(r/uPx,1.)); for(int i=0;i<4;i++){ float a=J+.8+float(i)*1.5708; s+=textureLod(t,at(p+vec2(cos(a),sin(a))*r,near),l).a; } return s*.25; }
float lit(vec4 a,float shade,float streak){ float ang=atan(a.g*2.-1.,a.r*2.-1.)*.5;
  float turn=.5+.5*cos(2.*(ang-uAz)+(a.b-.5)*.8); turn*=turn;
  vec2 q=vec2(cos(ang)*P.x+sin(ang)*P.y,-sin(ang)*P.x+cos(ang)*P.y); float g=noise(q*vec2(.006,.16))*.6+noise(q*vec2(.003,.05))*.6;
  return (.10+.80*turn*(1.-.82*shade)*(1.+streak*g))*(.62+.7*a.b)*(1.-.35*shade); }
void main(){ P=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)*uPx; L=vec2(cos(uAz),sin(uAz)); J=6.2832*grain(gl_FragCoord.xy);
  // Smoke between the depths, drifting.
  float smoke=.5+.3*noise(P/420.+vec2(uTime*.022,-uTime*.009))+.2*noise(P/190.+vec2(-uTime*.016,uTime*.02));
  vec2 c=(P-uPool)/vec2(860.,600.); float pool=.14+1.05*exp(-dot(c,c)), air=(.06+.27*smoke)*pool;
  vec4 a=look(u0,P,.18,4.2); float s=max(max(cover(u1,P+L*9.,.36,6.),cover(u2,P+L*26.,.62,14.)),cover(u3,P+L*60.,1.,30.));
  float i=mix(.01,lit(a,s,0.)*.42*pool,a.a); i=mix(i,air,.60);
  a=look(u1,P,.36,2.2); s=max(cover(u2,P+L*17.,.62,9.),cover(u3,P+L*48.,1.,24.)); i=mix(i,lit(a,s,.05)*.66*pool,a.a); i=mix(i,air,.34);
  a=look(u2,P,.62,1.); s=cover(u3,P+L*30.,1.,15.); i=mix(i*(1.-.35*cover(u2,P+L*8.,.62,9.)*(1.-a.a)),lit(a,s,.08)*.92*pool,a.a); i=mix(i,air,.13);
  a=look(u3,P,1.,2.6); i=mix(i*(1.-.45*cover(u3,P+L*16.,1.,18.)*(1.-a.a)),lit(a,0.,.08)*1.0*pool,a.a); i=mix(i,air,.04);
  i=.015+.93*(1.-exp(-1.55*i)); o=vec4(texture(uRamp,vec2(i+(grain(gl_FragCoord.xy+7.)-.5)/150.,.5)).rgb,1); }`);
  let W, H, sw, sh, tx = [];
  return {
    setMetal: G.setMetal, still: 6,
    build(w, h, dpr, scale) {
      W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr); sw = w / scale; sh = h / scale; tx.forEach(t => gl.deleteTexture(t));
      const s = W / sw, tw = Math.round((sw + 2 * EDGE) * s), th = Math.round((sh + 2 * EDGE) * s);
      tx = plates(tw, th, s).map(c => { const t = G.texture(tw, th, gl.RGBA8, { mips: true }); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); return t; });
    },
    frame(t) {
      G.into(null, W, H);
      show.use({ u0: tx[0], u1: tx[1], u2: tx[2], u3: tx[3], uRamp: G.ramp, uRes: [W, H], uPx: sw / W, uWorld: [sw + 2 * EDGE, sh + 2 * EDGE], uTime: t,
        uCam: [58 * Math.sin(t / 21), 34 * Math.sin(t / 29 + 1)], uAz: -2.3 + 1.35 * Math.sin(t / 20), uPool: [700 + 360 * Math.sin(t / 19 + 0.5), 420 + 150 * Math.sin(t / 14)] }); G.fill();
    },
  };
}
