/**
 * Dish: a reaction that never settles, seen from above in a glass far larger than the window.
 *
 *   1. reaction  two mixed chemicals that keep turning into each other (the complex Ginzburg-Landau
 *                equation), on a small grid, six steps a second, while the liquid is slowly stirred
 *   2. light     the mixture read as a thin liquid lit from below, with a skin that catches the light
 */
function createDish(canvas, ink) {
  const G = openGL(canvas); if (!G) return null;
  const { gl } = G, NX = 384, NY = 240, CELL = 4.4, KEY = 1 / 6;
  const ramps = [0, 1].map(() => G.texture(512, 1, gl.RGBA8));
  const setMetal = m => { const c = STORM_INK[m] || { cool: METALS[m], warm: METALS[m] };
    ramps.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, rampPixels(i ? c.warm : c.cool)); }); };
  setMetal(ink);
  const mix = [0, 1].map(() => G.texture(NX, NY, gl.RGBA16F));
  const begin = G.program(`out vec4 o; void main(){ vec2 p=gl_FragCoord.xy; o=vec4(noise(p/23.)+.4*noise(p/9.),noise(p/25.+40.)+.4*noise(p/10.+9.),0,1)*.6; }`);
  const react = G.program(`uniform sampler2D uT; uniform float uTime; out vec4 o; const vec2 R=vec2(${NX}.,${NY}.);
float psi(vec2 p){ return noise(p/70.+vec2(0.,uTime*.0012))*80.+noise(p/33.+7.-vec2(uTime*.0015,0.))*16.; }
void main(){ vec2 p=gl_FragCoord.xy; vec2 v=vec2(psi(p+vec2(0,1))-psi(p-vec2(0,1)),psi(p-vec2(1,0))-psi(p+vec2(1,0)))*.5;
  vec2 q=(p-v*.055)/R,e=1./R; vec2 a=texture(uT,q).xy;
  vec2 l=(texture(uT,q+vec2(e.x,0)).xy+texture(uT,q-vec2(e.x,0)).xy+texture(uT,q+vec2(0,e.y)).xy+texture(uT,q-vec2(0,e.y)).xy)*.2
    +(texture(uT,q+e).xy+texture(uT,q-e).xy+texture(uT,q+vec2(e.x,-e.y)).xy+texture(uT,q+vec2(-e.x,e.y)).xy)*.05-a;
  float b=.62+.42*noise(p/90.+3.), m=dot(a,a);
  a+=.085*(a+4.4*l-m*vec2(a.x+b*a.y,a.y-b*a.x));
  o=vec4(a,0,1); }`);
  const show = G.program(`uniform sampler2D uA,uB,uCool,uWarm; uniform float uMix,uPx,uTime; uniform vec2 uRes; out vec4 o; const vec2 R=vec2(${NX}.,${NY}.)*${CELL};
// Smooth between the cells of the grid.
vec2 bs(sampler2D t,vec2 p){ p=p/${CELL}-.5; vec2 i=floor(p),f=p-i; vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3; vec2 s0=w0+w1,s1=w2+w3; vec2 r=vec2(${NX}.,${NY}.),a=(i-.5+w1/s0)/r,b=(i+1.5+w3/s1)/r;
  return (texture(t,a).xy*s0.x+texture(t,vec2(b.x,a.y)).xy*s1.x)*s0.y+(texture(t,vec2(a.x,b.y)).xy*s0.x+texture(t,b).xy*s1.x)*s1.y; }
vec2 A(vec2 p){ return mix(bs(uA,p),bs(uB,p),uMix); }
void main(){ vec2 P=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)*uPx;
  // The glass: one enormous ring, its far side out of sight.
  vec2 c=P-vec2(980.,760.); float r=length(c), edge=1010.-r, wall=smoothstep(0.,-16.,edge);
  vec2 a=A(P); float m=length(a), e=3.;
  // At the heart of a spiral the mixture is undecided. It is drawn as an even middle tone, never as a hole.
  float sure=smoothstep(.0,.7,m);
  vec2 gx=A(P+vec2(e,0))-A(P-vec2(e,0)),gy=A(P+vec2(0,e))-A(P-vec2(0,e));
  float h=a.x; vec2 g=vec2(gx.x,gy.x)/(2.*e)*sure;
  vec3 n=normalize(vec3(-g*34.,1.)); vec3 l=normalize(vec3(.5,-.62,.62));
  float key=max(dot(n,l),0.), glow=clamp(.5+.46*h,0.,1.);
  float fine=noise(P/5.)*.4+noise(P/17.)*.6;
  float tone=.17+.36*pow(glow,1.9)+.22*pow(key,2.2)*(.3+.7*glow)+.022*fine*(.4+glow);
  tone*=.16+1.05*smoothstep(980.,60.,length((P-vec2(820.,330.))*vec2(.8,1.)));
  tone+=.16*exp(-pow((edge-9.)/7.,2.))+.05*exp(-edge*edge/2600.);   // liquid climbing the glass
  float out_=.035+.02*noise(P/300.); float rim=.30*exp(-pow((edge+22.)/5.,2.))+.10*exp(-pow((edge+46.)/12.,2.));
  float dir=.35+.65*max(dot(normalize(c),normalize(vec2(-.55,-.8))),0.);
  tone=mix(tone,out_+rim*dir,wall);
  float i=.015+.95*(1.-exp(-1.35*tone))+(grain(gl_FragCoord.xy)-.5)/120.+(hash(gl_FragCoord.xy*.37)-.5)*.014;
  float w=smoothstep(-.55,.75,a.y)*(1.-wall);
  o=vec4(mix(texture(uCool,vec2(i,.5)).rgb,texture(uWarm,vec2(i,.5)).rgb,w),1); }`);
  let W, H, sw, n = -1, clock = 0, seen = null;
  const step = () => { mix.reverse(); G.into(mix[1], NX, NY); react.use({ uT: mix[0], uTime: n }); G.fill(); n++; };
  return {
    setMetal, still: 0,
    build(w, h, dpr, scale) { W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr); sw = w / scale;
      if (n < 0) { G.into(mix[1], NX, NY); begin.use({}); G.fill(); n = 0; for (let i = 0; i < 1200; i++) step(); n = 0; step(); } },
    /** The reaction only goes forward, so an earlier t holds it where it is. */
    frame(t) { if (seen !== null && t > seen) clock += Math.min(t - seen, 30); seen = t; while (clock >= n * KEY) step();
      G.into(null, W, H); show.use({ uA: mix[0], uB: mix[1], uCool: ramps[0], uWarm: ramps[1], uMix: Math.max(0, clock / KEY - n + 1), uPx: sw / W, uTime: clock, uRes: [W, H] }); G.fill(); },
  };
}
