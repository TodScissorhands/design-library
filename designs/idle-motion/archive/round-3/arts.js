/*
 * Idle art experiments for Clio: square metal plates, and sand. Every style draws in one metal and moves continuously: nothing advances in beats.
 * Each maker returns { step(dt), draw(t, env) }. Heavy state runs at low resolution; the drawing is at full resolution.
 *
 * The hash in the shaders is hash12/hash13 from "Hash without Sine", https://www.shadertoy.com/view/4djSRW,
 * MIT License, Copyright (c) 2014 David Hoskins (full text in THIRD-PARTY-NOTICES.md).
 */
import { createContourField, createRng, deriveSeed } from "./clio-art.js";

/* ---- Shared by every style ---- */
const HEAD = `#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform float ppc, tall, t;
uniform vec3 bg, sheen, low, high, glint;                  // the metal, dark to light
uniform vec2 scene;
float hash(vec2 p){ vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z); }
float noise(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
vec2 here(){ return vec2(gl_FragCoord.x, tall-gl_FragCoord.y)/ppc; } // scene CSS px, y down
vec3 metal(float v){ v=clamp(v,0.,1.); return v<.3?mix(bg,sheen,v/.3):v<.62?mix(sheen,low,(v-.3)/.32):v<.92?mix(low,high,(v-.62)/.3):mix(high,glint,(v-.92)/.08); }
void show(vec3 c){ gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1.); }
`;
const QUAD = "attribute vec2 q; void main(){ gl_Position=vec4(q,0.,1.); }";

function program(gl, fragment, vertex = QUAD) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, "q"); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  const at = {}, u = (name) => (name in at ? at[name] : (at[name] = gl.getUniformLocation(p, name)));
  return { p, u };
}
/** Sets the metal and the size on the program in use. */
export function common(gl, u, env, t) {
  gl.uniform1f(u("ppc"), env.ppc); gl.uniform1f(u("tall"), gl.drawingBufferHeight); gl.uniform1f(u("t"), t);
  for (const k of ["bg", "sheen", "low", "high", "glint"]) gl.uniform3fv(u(k), env.metal[k]);
  gl.uniform2f(u("scene"), env.width, env.height);
}
/** A full-screen style: one fragment shader, and what it needs besides `common`. */
function screen(gl, fragment) {
  gl.getExtension("OES_standard_derivatives");
  const prog = program(gl, HEAD + fragment), quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  return (t, env, more) => {
    gl.useProgram(prog.p); common(gl, prog.u, env, t); more?.(prog.u);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
function texture(gl, filter, wrap = gl.CLAMP_TO_EDGE) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return tex;
}
/* ---- Plates: a wall of small hinged metal squares. Every scene only decides how far each plate has swung. ---- */
const PLATE = 9;
/**
 * `scene` is GLSL that sets `v`, the light a plate throws back (and `w2`, a second value), from the plate's centre `a`.
 * It runs once per plate, into a picture with one dot per plate; the full-size drawing only reads that picture, so scenes stay cheap.
 */
function plates(gl, helpers, scene, face = METAL_PLATE) {
  const cols = Math.ceil(gl.drawingBufferWidth / PLATE), rows = Math.ceil(gl.drawingBufferHeight / PLATE); // enough at any pixel ratio
  const small = program(gl, `${HEAD}const float P=${PLATE}.; ${helpers}
void main(){ vec2 a=here(); float v=.1, w2=0.; ${scene}
  v=clamp(v,0.,1.)*255.; w2=clamp(w2,0.,1.)*255.; gl_FragColor=vec4(floor(v)/255.,fract(v),floor(w2)/255.,fract(w2)); }`);
  const tex = texture(gl, gl.NEAREST), fb = gl.createFramebuffer(), quad = gl.createBuffer();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const big = screen(gl, `uniform sampler2D each; uniform vec2 grid;
void main(){
  const float P=${PLATE}.; vec2 s=here(), id=floor(s/P), e=fract(s/P)-.5; float own=hash(id);
  vec4 A=texture2D(each,vec2(id.x+.5,grid.y-id.y-.5)/grid)*vec4(255.,1.,255.,1.); float v=(A.x+A.y)/255., w2=(A.z+A.w)/255.;
  ${face}
}`);
  return (t, env, more) => {
    gl.useProgram(small.p); common(gl, small.u, { ...env, ppc: 1 / PLATE }, t); gl.uniform1f(small.u("tall"), rows); more?.(small.u);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, cols, rows); gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    big(t, env, (u) => { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u("each"), 2); gl.uniform2f(u("grid"), cols, rows); });
  };
}
const METAL_PLATE = `v+=(own-.5)*.05;
  float tilt=smoothstep(.1,.8,v); v*=.92+.20*(e.y+.5)*(.35+tilt); // brighter towards the free lower edge
  float gap=smoothstep(.5,.5-.9/(P*ppc)-.05,max(abs(e.x),abs(e.y)));
  show(mix(bg*.62,metal(v),gap));`;

/* Wind: gusts cross the wall, after Ned Kahn's wind walls. */
function wind(gl) {
  return { step() {}, draw: plates(gl, "", `
  vec2 w=vec2(a.x*.94+a.y*.34, a.y*.94-a.x*.34);
  float bend=noise(w*.0035+vec2(-t*.05,t*.03));
  float gust=noise(vec2(w.x*.0032-t*.16, w.y*.0055+bend*1.7+t*.02)), gust2=noise(vec2(w.x*.0085-t*.33, w.y*.013+bend*2.6+7.));
  float force=smoothstep(.25,.85,gust*.68+gust2*.32), ripple=sin(w.x*.055-t*2.1+bend*16.+gust2*5.)*.5+.5, swing=force*(.62+.38*ripple);
  v=.17+.62*pow(swing,1.7)+.10*pow(max(0.,1.-abs(swing-.72)*7.),2.);`) };
}

/* Ocean: a swell rolling in under a low moon. Sharpened sines that drag each other (GPU Gems 1, chapter 1). */
function ocean(gl) {
  return { step() {}, draw: plates(gl, `
// Height and slope of the sea at a place, faded by distance so far waves do not flicker.
vec3 sea(vec2 p, float far){
  float f=.62, amp=1., h=0., sum=0.; vec2 slope=vec2(0.);
  for(int i=0;i<8;i++){ float fi=float(i), ang=1.35+sin(fi*2.4)*.62; vec2 d=vec2(cos(ang),sin(ang));
    float x=dot(d,p)*f+t*(.62+.30*sqrt(f))*1.05+fi*2.1, w=exp(sin(x)-1.), g=w*cos(x), keep=exp(-far*f*.030);
    h+=w*amp*keep; slope+=d*g*f*amp*keep; p-=d*g*amp*.16; sum+=amp; f*=1.34; amp*=.74; }
  return vec3(h/sum,slope); }`, `
  float H=scene.y, base=H*.34, y=(a.y-base)/H; vec2 moon=vec2(scene.x*.62,base-H*.15); float r=length(a-moon);
  if(y<0.){
    float veil=noise(vec2(a.x*.0035-t*.02,a.y*.016))*.6+noise(vec2(a.x*.008-t*.03,a.y*.034+3.))*.4;
    v=.12+.24*exp(y*9.)+.30*exp(-r/(H*.13))*(.6+.8*veil)+.42*smoothstep(P*4.6,P*3.2,r)+.10*veil;
  } else {
    float z=1./(y+.075); vec2 p=vec2((a.x-moon.x)/H*z*1.1, z)*7.; vec3 w=sea(p,z*2.6);
    float crest=smoothstep(.27,.66,w.x), lean=smoothstep(-.35,.6,-w.z*1.1+w.y*.3);
    float wide=.07+.42*y, path=exp(-pow((a.x-moon.x)/(H*wide),2.)), far=exp(-y*7.);
    float swell=smoothstep(-.9,.7,-w.z*1.3+w.y*.5)*(1.-far); v=.06+.20*far+.17*swell+.42*crest*lean+.12*crest+path*(.12+.26*far+.60*lean*crest);
  }`) };
}

/* Night sea: every plate is a small lamp in the dark. Light wakes where currents fold, as plankton does. */
function night(gl) {
  return { step() {}, draw: plates(gl, `
mat2 turn(float a){ float c=cos(a), q=sin(a); return mat2(c,-q,q,c); }
float flow(vec2 p){ return .5*noise(turn(.6)*p)+.32*noise(turn(1.9)*p*1.7+5.)+.18*noise(turn(2.8)*p*3.1+11.); }
float field(vec2 a, out float spark){
  vec2 q=a*.0034, bend=vec2(flow(q+vec2(t*.030,1.)),flow(q+vec2(7.,-t*.026)))-.5; q+=bend*vec2(2.2,.9);
  float body=flow(q*vec2(.55,2.0)+vec2(-t*.045,t*.012)), ridge=1.-min(1.,abs(flow(q*vec2(.9,3.6)+vec2(-t*.06,9.))-.5)*7.);
  spark=smoothstep(.42,.68,body); return spark*(.30+.95*ridge*ridge); }`, `
  vec2 id=floor(a/P); float own=hash(id), late=hash(id+31.), f=field(a,w2), breath=.5+.5*sin(t*(.35+.5*late)+own*40.);
  // Few lamps are awake in still water, nearly all of them in a current.
  float awake=smoothstep(own-.10,own+.16,f*1.25), stray=smoothstep(.965,.995,own)*breath*.55; v=max(awake*(.35+.65*f)*(.78+.22*breath),stray);`, `
  float d=length(e)*P, lamp=smoothstep(2.1+1.1*v+.5/ppc,2.1+1.1*v-.5/ppc,d), halo=exp(-d*d*.055)*v;
  show(mix(mix(bg*.62,sheen,.08+.55*halo+.18*w2),metal(.16+.86*v),lamp*(.35+.65*smoothstep(0.,.2,v))));`) };
}

/* Rain: drops on still water, each ring crossing the others. */
function rain(gl) {
  return { step() {}, draw: plates(gl, `
float drops(vec2 p, float cell, float salt){
  vec2 c=floor(p/cell); float sum=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 k=c+vec2(float(i),float(j)); float own=hash(k+salt), life=6.+5.*own, n=t/life+own*17.+hash(k*1.7+salt), age=fract(n)*life, turn=floor(n);
    vec2 o=(k+.15+.7*vec2(hash(k+turn*3.1+salt),hash(k+turn*5.7+salt+9.)))*cell; float d=length(p-o)-age*cell*.155, q=age/life;
    sum+=cos(d*.125)*exp(-d*d/(700.+130.*age*age))*smoothstep(0.,.05,q)*pow(1.-q,1.6)*step(.25,hash(k+turn*1.3)); }
  return sum; }`, `
  float still=noise(a*.004+vec2(t*.05,-t*.04))+.5*noise(a*.011+vec2(-t*.07,t*.05));
  float w=drops(a,330.,1.)+.75*drops(a+77.,210.,40.);
  v=.12+.20*still*still+.62*max(0.,w)-.10*max(0.,-w);`) };
}

/* Starlings: a flock seen from far away, turning the plates as it passes over them. */
function starlings(gl, w, h, ppc, random) {
  const cols = Math.ceil(w / PLATE), rows = Math.ceil(h / PLATE), N = 5200, sum = new Float32Array(cols * rows), soft = new Float32Array(cols * rows), pixels = new Uint8Array(cols * rows);
  const birds = Array.from({ length: N }, () => { const a = random() * 6.2832, r = Math.sqrt(random()); return [Math.cos(a) * r, Math.sin(a) * r, random(), random() * 6.2832]; });
  const tex = texture(gl, gl.NEAREST), room = Math.min(w, h);
  const draw = plates(gl, "uniform sampler2D m; uniform vec2 flock;", `
  float n=texture2D(m,(floor(a/P)+.5)/flock).r;
  v=.12+.13*noise(a*.0032+vec2(t*.04,-t*.03))+.80*n;`);
  return {
    step() {},
    draw(t, env) {
      sum.fill(0);
      for (const [ox, oy, late, own] of birds) {
        // The flock follows a wandering path; those behind turn a little later, which folds it like cloth.
        const at = t * .17 - late * .75 - ox * .28, turn = at * 1.7 + Math.sin(at * 1.3) * 1.4, thin = .30 + .22 * Math.sin(at * 1.9 + 1), long = .62 - .5 * thin + .15 * Math.sin(at * 1.1);
        const cx = w * (.5 + .34 * Math.sin(at) + .10 * Math.sin(at * 2.3 + 2)), cy = h * (.44 + .26 * Math.sin(at * 1.37 + 1) + .07 * Math.cos(at * 2.9));
        const c = Math.cos(turn), s = Math.sin(turn), X = ox * long * room * .72, Y = (oy * thin + .16 * Math.sin(ox * 3.1 + at * 4)) * room * .62;
        const x = (cx + X * c - Y * s + 7 * Math.sin(t * 1.1 + own)) / PLATE, y = (cy + X * s + Y * c + 7 * Math.cos(t * 1.3 + own * 2)) / PLATE;
        const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
        if (ix < 0 || iy < 0 || ix >= cols - 1 || iy >= rows - 1) continue;
        const o = iy * cols + ix; sum[o] += (1 - fx) * (1 - fy); sum[o + 1] += fx * (1 - fy); sum[o + cols] += (1 - fx) * fy; sum[o + cols + 1] += fx * fy;
      }
      const k = 700 * 760 / (room * room);
      for (let i = 0; i < sum.length; i++) { const near = sum[i] * .4 + ((sum[i - 1] || 0) + (sum[i + 1] || 0) + (sum[i - cols] || 0) + (sum[i + cols] || 0)) * .15; soft[i] += (near / k - soft[i]) * .3; pixels[i] = 255 * (1 - Math.exp(-soft[i] * .85)); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, cols, rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, pixels);
      draw(t, env, (u) => { gl.uniform1i(u("m"), 0); gl.uniform2f(u("flock"), cols, rows); });
    },
  };
}

/* ---- Desert: dunes at low sun, sand running over them, and now and then something passing underneath ----
 * The dunes are ray marched once, into a picture of light and distance; each frame only lights that picture. */
const DESERT = `
const float CAM=74., FAR=2600.;
vec3 ray(vec2 s){ float H=max(scene.y,scene.x*.52); return normalize(vec3((s.x-scene.x*.5)/H, (scene.y*.30-s.y)/H, 1.05)); }
// Something large moves under the sand: x is how hard the ground shakes, y the raised back it leaves, z which side of it we are on.
vec3 worm(vec2 p, float T, vec2 from, vec2 to, float wide){
  float n=floor(t/T), k=fract(t/T); vec2 d=to-from; float len=length(d); d/=len; vec2 c=mix(from,to,smoothstep(0.,1.,k)*.35+k*.65)-p;
  float along=-dot(c,d), side=dot(vec2(-d.y,d.x),c)+wide*.9*sin((along+k*len)*.55/wide+n*2.);
  float ahead=exp(-(along*along*step(0.,along)*.10+side*side*.35)/(wide*wide)), wake=along<0.?exp(along/(wide*7.)):1.;
  float quiet=smoothstep(0.,.06,k)*smoothstep(1.,.90,k);
  return vec3(ahead*wake,exp(-side*side/(wide*wide*.22))*wake*exp(-max(along,0.)/wide*1.6),side/wide)*vec3(quiet,quiet,1.); }`;
function desert(gl, w, h, ppc, asPlates, at = [0, 0]) {
  const k = Math.min(asPlates ? 1 : ppc, Math.sqrt(2.6e6 / (w * h))), W = Math.round(w * k), H = Math.round(h * k);
  const bake = program(gl, `${HEAD}${DESERT}
const float DX=${at[0].toFixed(1)}, DZ=${at[1].toFixed(1)};
float dune(vec2 p){
  p+=vec2(DX,DZ); vec2 w=p+vec2(210.,120.)*(vec2(noise(p*.0034),noise(p*.0040+9.))-.5);
  float u=(w.x+.42*w.y)*.0042+.35, a=fract(u), big=.35+.95*noise(p*.0029+31.);
  float one=a<.70?pow(a/.70,1.55):pow((1.-a)/.30,1.35);
  float u2=(w.x*.72-w.y*.55)*.0125, b=fract(u2), two=b<.68?pow(b/.68,1.5):pow((1.-b)/.32,1.3);
  return 66.*one*big+9.*two*(1.-.7*one)+10.*noise(p*.006+70.); }
void main(){
  vec3 o=vec3(0.,CAM,0.), d=ray(here()); float x=0., last=0.; bool hit=false;
  if(d.y<.06) for(int i=0;i<190;i++){ vec3 p=o+d*x; float gapY=p.y-dune(p.xz); if(gapY<.02+x*.0004){ hit=true; break; } last=x; x+=max(.35+x*.0016,gapY*.42); if(x>FAR) break; }
  if(!hit){ gl_FragColor=vec4(0.,0.,1.,1.); return; }
  for(int i=0;i<6;i++){ float m=(last+x)*.5; vec3 p=o+d*m; if(p.y<dune(p.xz)) x=m; else last=m; }
  vec3 p=o+d*x, sun=normalize(vec3(-.80,.34,.46)); float e=.4+x*.0016, z=dune(p.xz);
  vec3 n=normalize(vec3(z-dune(p.xz+vec2(e,0.)),e,z-dune(p.xz+vec2(0.,e))));
  float sh=1., q=2.+x*.004; for(int i=0;i<44;i++){ vec3 r=vec3(p.x,z+.3,p.z)+sun*q; float g=r.y-dune(r.xz); sh=min(sh,.5+7.*g/q); if(sh<0.||r.y>95.) break; q+=max(1.4,g*.7); }
  float lit=max(0.,dot(n,sun))*smoothstep(0.,1.,sh);
  float deep=clamp(x/FAR,0.,1.)*255., hi=floor(deep); float g=(hash(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor=vec4(sqrt(lit)+g, .5+.5*n.x+g, hi/255., deep-hi); }`);
  const fb = gl.createFramebuffer(), near = texture(gl, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, near, 0);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(bake.p); gl.uniform1f(bake.u("ppc"), k); gl.uniform1f(bake.u("tall"), H); gl.uniform2f(bake.u("scene"), w, h);
  gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); // in bands, so no single draw is long
  for (let y = 0; y < H; y += 64) { gl.scissor(0, y, W, 64); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
  gl.disable(gl.SCISSOR_TEST);
  const smooth = texture(gl, gl.LINEAR); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, W, H, 0);

  const LIGHT = `uniform sampler2D m, m2;
float desertAt(vec2 s, float fine){
  vec2 uv=vec2(s.x,scene.y-s.y)/scene; vec4 A=texture2D(m2,uv); vec2 L=texture2D(m,uv).rg; vec3 d=ray(s);
  float x=(A.b*255.+A.a)/255.*FAR, low=max(0.,d.y);
  // The sun is just outside the frame, on the left; the air glows towards it.
  float glow=exp(-length((s-vec2(-.04*scene.x,scene.y*.21))/vec2(scene.x*.62,scene.y*.42))*1.5);
  float air=.37+.52*glow;
  if(A.b>.996) { vec2 disc=(s-vec2(scene.x*.17,scene.y*.185))/min(scene.x,scene.y); return air*exp(-low*1.5)+.035*noise(vec2(s.x*.0022-t*.012,s.y*.012))+.24*smoothstep(.052,.047,length(disc))+.10*exp(-length(disc)*9.); }
  vec3 p=vec3(0.,CAM,0.)+d*x; float lit=L.r*L.r, near=exp(-x/260.);
  // Sand running low over the ground in long, thin streams.
  vec2 w=vec2(p.x*.93+p.z*.36,p.z*.93-p.x*.36); float wob=noise(w*.012+vec2(-t*.10,0.));
  float run=noise(vec2(w.x*.012-t*.55,w.y*.075+wob*3.))*.65+noise(vec2(w.x*.03-t*1.1,w.y*.17+wob*5.))*.35, breath=noise(vec2(w.x*.0016-t*.09,w.y*.003+t*.01));
  run=smoothstep(.50,.86,run)*smoothstep(.36,.72,breath);
  // Fine wind ripples close to us.
  float rip=sin(w.x*1.05+5.*noise(w*.05)+2.*noise(w*.21))*near*fine;
  // What passes underneath.
  vec3 W=worm(p.xz,74.,vec2(-620.,520.),vec2(520.,150.),36.);
  float back=W.y*exp(-x/1400.), shake=W.x*exp(-x/900.);
  float dance=noise(p.xz*.55+vec2(t*5.,-t*4.))-.5, ring=sin(W.z*9.-t*2.6);
  float v=.09+1.35*lit*(.86+.14*rip)+.07*glow;
  v+=run*(.05+.20*lit+.05*glow);
  v+=back*(-W.z)*.55+.08*back+shake*(.36*dance+.08*ring)*(.35+lit);
  return mix(v,air,1.-exp(-x*x/(1300.*1300.)-x/3000.)); }`;
  const textures = (u) => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, near); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, smooth); gl.uniform1i(u("m"), 0); gl.uniform1i(u("m2"), 1); };
  const draw = asPlates
    ? plates(gl, DESERT + LIGHT, "v=desertAt(a,0.);")
    : screen(gl, `${DESERT}${LIGHT}
void main(){ vec2 s=here(); float v=desertAt(s,1.); vec2 g=floor(s*1.4); float own=hash(g); v+=(own-.5)*(.02+.05*v)+.32*smoothstep(.9972,.9995,own)*(.5+.5*sin(t*.7+own*9e4))*smoothstep(.12,.4,v)*step(scene.y*.33,s.y); show(metal(v)); }`);
  return { step() {}, draw: (t, env) => draw(t, env, textures) };
}

/* ---- Tremor: looking straight down at rippled sand. Something passes, the ripples dissolve and dance, then heal ---- */
function tremor(gl) {
  return { step() {}, draw: screen(gl, `${DESERT}
float land(vec2 s, float shake){
  float bend=noise(s*.0052)*9.+noise(s*.017+5.)*2.4, x=(s.x*.35+s.y)*.40+bend*1.9, a=fract(x/6.2832+t*.004);
  float rip=(a<.68?a/.68:(1.-a)/.32); rip=rip*rip*(3.-2.*rip)*(.55+.75*noise(s*.009+20.));
  // Shaken sand stands in waves that cross each other, as on a drum.
  float q=0.; for(int i=0;i<5;i++){ float f=float(i)*1.2566+.3; q+=cos(dot(s,vec2(cos(f),sin(f)))*.235+t*(.9+.37*float(i))*(mod(float(i),2.)*2.-1.)); }
  return mix(rip*2.1, q*.62+.5, smoothstep(.04,.42,shake)); }
void main(){
  vec2 s=here(); float reach=scene.x*.5+520., wide=clamp(min(scene.x,scene.y)*.16,74.,130.);
  float side=mod(floor(t/44.),2.)*2.-1., lean=sin(floor(t/44.)*2.4)*.34*scene.y;
  vec2 mid=scene*.5; vec3 W=worm(s,44.,mid+vec2(-reach*side,-lean),mid+vec2(reach*side,lean),wide);
  float d=1.1, z=land(s,W.x), zx=land(s+vec2(d,0.),W.x)-z, zy=land(s+vec2(0.,d),W.x)-z;
  float slope=(zx*.62+zy*.55)/d, hills=noise(s*.0021+3.)+.45*noise(s*.0052+vec2(8.,t*.004));
  float lit=.5+slope*2.3;
  float v=.06+.24*hills+.42*clamp(lit,0.,1.)*(.45+.55*hills);
  v+=W.y*(-W.z)*.42*side+W.y*.10;                               // the long back it pushes up, lit from one side
  // Every grain has its own tone; near the tremor they jump.
  vec2 g=floor(s*1.35); float own=hash(g), k=t*9.+own*7., jump=mix(hash(g+floor(k)*1.7),hash(g+floor(k+1.)*1.7),smoothstep(0.,1.,fract(k)));
  v+=(own-.5)*.07+W.x*(jump-.5)*.26+.40*smoothstep(.9965,.999,own)*(.45+.55*sin(t*.6+own*7e4)*(1.-W.x));
  show(metal(v));
}`) };
}

/* ---- Hall: a vast, plain hall with tall slots of sun, and dust in the light. Everything is worked out per pixel, no model ---- */
function hall(gl) {
  return { step() {}, draw: screen(gl, `
const float X=7., TOP=23., END=150., GAP=17.;
// Light through the tall slots in the left wall; blur grows with distance from the slot.
float slot(float y, float z, float blur){ float q=abs(mod(z+4.,GAP)-GAP*.5); return smoothstep(1.7+blur,1.7-blur,q)*smoothstep(6.-blur,6.+blur,y)*smoothstep(19.+blur,19.-blur,y); }
float sunAt(vec3 p, vec3 sun){ float k=(p.x+X)/sun.x; vec3 q=p-sun*k; return slot(q.y,q.z,.05+k*.030); }
void main(){
  vec2 s=here(); float H=max(scene.y,scene.x*.60);
  vec3 o=vec3(1.6,2.6,0.), d=normalize(vec3((s.x-scene.x*.54)/H,(scene.y*.57-s.y)/H,.78));
  // The sun moves so slowly that you only notice it has moved.
  vec3 sun=normalize(vec3(.80,-.76-.16*sin(t*.021),.30+.42*sin(t*.016+.6)));
  float kx=(d.x>0.?X-o.x:-X-o.x)/d.x, ky=(d.y>0.?TOP-o.y:-o.y)/d.y, kz=END/d.z, k=min(kz,min(abs(kx),abs(ky)));
  vec3 p=o+d*k; float v, sunny=sunAt(p,sun), haze=1.-exp(-k*.011);
  float wall=step(abs(kx),min(abs(ky),kz)), floor_=step(abs(ky),min(abs(kx),kz))*step(d.y,0.);
  vec2 face=wall>.5?p.zy:p.xz; float seam=1.-smoothstep(0.,.05+k*.0018,abs(mod(face.y+.01,wall>.5?5.75:8.5)-.03))*.35*wall;
  float tone=.86+.20*noise(face*vec2(.35,.9))+.10*noise(face*2.6);
  float corner=smoothstep(0.,5.,p.y)*.35+.65; corner*=.6+.4*smoothstep(0.,4.,X-abs(p.x)+(wall>.5?4.:0.));
  if(d.x<0.&&wall>.5){ float open=slot(p.y,p.z,.05+k*.001); v=mix(.20*tone*corner,.93,open); }
  else if(floor_>.5){ // sand has blown in and lies in soft ripples
    float rip=sin(p.x*2.6+p.z*1.1+4.*noise(p.xz*.22)); float drift=noise(p.xz*.13+3.); v=(.20+.10*drift+.03*rip/(1.+k*.05))*corner+sunny*(.56+.07*rip); }
  else v=(.23*tone*corner*seam)+sunny*.60*tone*seam*(1.-step(.5,1.-wall)*.4);
  v+=.05*exp(-abs(p.y-3.)*.12);                                   // light thrown back up from the floor
  // Dust in the beams, seen along the whole line of sight.
  float beam=0., j=hash(gl_FragCoord.xy); const int N=10;
  for(int i=0;i<N;i++){ float q=min(k,95.)*(float(i)+j)/float(N); vec3 r=o+d*q; float dust=.45+1.1*noise(vec2(r.x*.5+r.z*.32-t*.05,r.y*.38+t*.035)+r.z*.1); beam+=sunAt(r,sun)*dust*exp(-q*.014); }
  beam/=float(N); v+=beam*1.5; v=mix(v,.46+.5*beam,haze*.62);
  v+=.10*exp(-length((p.xy-vec2(0.,6.))*vec2(.22,.10))*2.)*step(kz-.01,k);
  v+=(hash(floor(s*1.5))-.5)*.016;
  show(metal(v));
}`) };
}

/* ---- Sandfall: a curtain of fine sand coming down through the light, in long brushed streaks ---- */
function sandfall(gl) {
  return { step() {}, draw: screen(gl, `
float line(float x){ return fract(sin(x*12.9898)*43758.5453); }
float thread(float x, float w){ x/=w; float i=floor(x), f=x-i; f=f*f*(3.-2.*f); return mix(line(i),line(i+1.),f); }
void main(){
  vec2 s=here(); float x=s.x+5.*(noise(vec2(s.x*.006,s.y*.004-t*.10))-.5)*2., y=s.y/scene.y;
  float fine=thread(x,1.3), mid=thread(x+300.,7.), broad=thread(x+900.,46.);
  // Each thread falls at its own pace, so the curtain never moves as one sheet.
  float fall=noise(vec2(x*.11,s.y*.0050-t*(.34+.22*mid)))*.6+noise(vec2(x*.60+40.,s.y*.013-t*(.8+.5*fine)))*.4;
  float sway=noise(vec2(s.x*.0021+t*.018,t*.03)), sway2=noise(vec2(s.x*.0060-t*.025,4.+t*.02));
  float edge=.30+.52*sway+.18*sway2+.10*(mid-.5)+.06*(fine-.5);      // how far down the light reaches
  float light=1.-smoothstep(edge-.42,edge+.20,y);
  float v=.07+light*(.16+.62*fall*(.55+.45*mid)+.20*(fine-.5)+.24*(broad-.5))+.05*fine*(1.-light);
  // Loose grains at the foot of it.
  vec2 g=floor(vec2(s.x*1.2,(s.y-t*7.)*1.2)); float own=hash(g), foot=smoothstep(.45,1.05,y)*noise(s*.011+vec2(t*.05,-t*.10));
  v+=.34*smoothstep(1.-.09*foot,1.,own)*(.4+.6*foot);
  show(metal(v));
}`) };
}

/* ---- Dust: grains lifting off the ground and thinning into the dark ---- */
function dust(gl) {
  return { step() {}, draw: screen(gl, `
mat2 turn(float a){ float c=cos(a), q=sin(a); return mat2(c,-q,q,c); }
float cloud(vec2 p){ return .42*noise(turn(.7)*p)+.28*noise(turn(1.9)*p*1.6+7.)+.18*noise(turn(2.7)*p*3.1+3.)+.12*noise(turn(.3)*p*6.+11.); }
// One layer of grains; each sits still in its layer and brightens as the cloud goes through it.
float grains(vec2 s, float size, vec2 go, float salt, float thick){
  vec2 q=(s+go*t)/size, i=floor(q), o=vec2(hash(i+salt),hash(i+salt+17.))*.6+.2; float own=hash(i+salt+51.), d=length(q-i-o);
  return smoothstep(1.-thick,1.-thick*.35,own)*smoothstep(.40,.12,d)*(.45+.55*hash(i+salt+80.)); }
void main(){
  vec2 s=here(), p=s*.0042; float y=s.y/scene.y;
  vec2 bend=vec2(cloud(p*.8+vec2(t*.03,0.)),cloud(p*.8+vec2(5.,t*.035)))-.5;
  float c=cloud(p*vec2(.8,1.)+bend*1.7+vec2(-t*.045,t*.05)), low=smoothstep(.02,.95,y+.55*(c-.5));
  float body=low*low*(.35+1.3*smoothstep(.36,.64,c)), thick=clamp(.015+.85*body,0.,.85);
  float v=.05+.40*body*(.55+.6*c)+.06*noise(p*.5+t*.01);
  v+=.42*grains(s,2.1,vec2(-5.,4.),1.,thick)*(.35+.65*body)+.55*grains(s,3.6,vec2(-9.,7.),30.,thick*.40)*(.4+.6*body)+.75*grains(s,6.5,vec2(-14.,11.),60.,.010+.05*body);
  show(metal(v));
}`) };
}

/* ---- Rock: folded stone in the dark, and a low light that travels round it. The stone is carved once; each frame only moves the light ---- */
function rock(gl, w, h, ppc) {
  const k = Math.min(ppc, Math.sqrt(2.6e6 / (w * h))), W = Math.round(w * k), H = Math.round(h * k);
  const carve = program(gl, `${HEAD}
mat2 turn(float a){ float c=cos(a), q=sin(a); return mat2(c,-q,q,c); }
float sum(vec2 p){ float a=.5, v=0.; for(int i=0;i<5;i++){ v+=a*noise(p); p=turn(.9)*p*2.03+3.7; a*=.5; } return v; }
float stone(vec2 s){
  vec2 p=turn(.35)*s*.0030; vec2 q=vec2(sum(p*.8),sum(p*.8+5.2)); vec2 r=p*vec2(.8,1.5)+q*2.4;
  float big=sum(r*.7), fold=1.-abs(2.*noise(r*1.6+q)-1.), fold2=1.-abs(2.*noise(turn(.5)*r*3.4+2.)-1.);
  return 150.*big+34.*pow(fold,2.4)+11.*pow(fold2,3.)+6.*sum(s*.045)+2.2*sum(s*.12); }
void main(){
  vec2 s=here(); float e=1.1, z=stone(s), zx=stone(s+vec2(e,0.))-z, zy=stone(s+vec2(0.,e))-z;
  float wide=(stone(s+vec2(9.,0.))+stone(s-vec2(9.,0.))+stone(s+vec2(0.,9.))+stone(s-vec2(0.,9.)))*.25-z;
  gl_FragColor=vec4(.5+.5*normalize(vec3(-zx,-zy,e*1.0)).xy, clamp(.5-wide*.045,0.,1.), clamp(z/200.,0.,1.)); }`);
  const fb = gl.createFramebuffer(), tex = texture(gl, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(carve.p); gl.uniform1f(carve.u("ppc"), k); gl.uniform1f(carve.u("tall"), H);
  gl.viewport(0, 0, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const draw = screen(gl, `uniform sampler2D m;
void main(){
  vec2 s=here(); vec4 A=texture2D(m,vec2(s.x,scene.y-s.y)/scene); vec3 n=vec3(A.xy*2.-1.,0.); n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));
  // The light circles slowly just above the surface; it also wanders, so near folds catch it at different times.
  vec2 at=scene*(.5+vec2(.62*cos(t*.055+2.6),.55*sin(t*.055+2.6)+.10*sin(t*.09))); vec3 to=vec3(at-s,min(scene.x,scene.y)*.34); float far=length(to)/length(scene); to=normalize(to);
  float lit=max(0.,dot(n,to)), wet=pow(max(0.,dot(n,normalize(to+vec3(0.,0.,1.)))),26.), ridge=smoothstep(.52,.86,A.b), pit=smoothstep(.15,.5,A.b);
  float fall=1./(1.+4.*far*far), v=.06+(.09+.78*lit*fall)*(.35+.65*pit)+.42*ridge*lit*fall+.34*wet*ridge*fall;
  v+=(hash(floor(s*1.4))-.5)*.02*(1.+2.*lit);
  show(metal(v));
}`);
  return { step() {}, draw: (t, env) => draw(t, env, (u) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u("m"), 0); }) };
}

/* ---- Figures: grains on a singing metal plate gather where it stands still (Chladni figures) ---- */
function sand(gl, w, h, ppc, random) {
  const N = Math.min(80000, Math.round(w * h / 18)), pos = new Float32Array(N * 2), own = new Float32Array(N), vel = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { pos[i * 2] = random() * w; pos[i * 2 + 1] = random() * h; own[i] = random(); }
  const side = Math.max(340, Math.min(w, h) * .66), TAB = 2048, ox = w / 2 - side / 2, oy = h / 2 - side / 2;
  const NOTES = [[2, 5, .55], [3, 5, -.8], [1, 6, .9], [4, 7, -.45], [2, 7, 1], [3, 8, -.7], [5, 6, .35], [1, 5, -.6]], HOLD = 24;
  const tab = (n) => { const c = new Float32Array(TAB), s = new Float32Array(TAB); for (let i = 0; i < TAB; i++) { const p = i / TAB * 2 * Math.PI * n; c[i] = Math.cos(p); s[i] = -n * Math.sin(p); } return [c, s]; };
  const tables = NOTES.map(([n, m, b]) => [tab(n), tab(m), b]);
  let clock = 0, turn = 0;
  function step(dt) {
    clock += dt;
    // One note melts into the next; there is no moment where it changes.
    const at = clock / HOLD, k = Math.floor(at) % NOTES.length, f = at - Math.floor(at), mixed = f * f * (3 - 2 * f);
    const [[an, dan], [am, dam], p] = tables[k], [[bn, dbn], [bm, dbm], q] = tables[(k + 1) % NOTES.length], keep = Math.exp(-dt * 4.4), scale = TAB / 2 / side;
    turn = 1 - turn;
    for (let i = turn; i < N; i += 2) { // half the grains look around each frame; all of them move
      const X = pos[i * 2], Y = pos[i * 2 + 1], ix = ((X - ox) * scale | 0) & (TAB - 1), iy = ((Y - oy) * scale | 0) & (TAB - 1);
      const u = (1 - mixed) * (an[ix] * am[iy] + p * am[ix] * an[iy]) + mixed * (bn[ix] * bm[iy] + q * bm[ix] * bn[iy]);
      const ux = (1 - mixed) * (dan[ix] * am[iy] + p * dam[ix] * an[iy]) + mixed * (dbn[ix] * bm[iy] + q * dbm[ix] * bn[iy]);
      const uy = (1 - mixed) * (an[ix] * dam[iy] + p * am[ix] * dan[iy]) + mixed * (bn[ix] * dbm[iy] + q * bm[ix] * dbn[iy]);
      const g = Math.sqrt(ux * ux + uy * uy) + 1.2, off = Math.max(0, Math.abs(u) - .05 - .30 * own[i] * own[i]), push = -Math.sign(u) * Math.min(1, off * 2.2) * 24 / g, shake = 5 + 30 * off;
      vel[i * 2] = vel[i * 2] * keep + (push * ux + (Math.random() - .5) * shake * 2) * (1 - keep); vel[i * 2 + 1] = vel[i * 2 + 1] * keep + (push * uy + (Math.random() - .5) * shake * 2) * (1 - keep);
      if (Math.random() < .0014) { pos[i * 2] = Math.random() * w; pos[i * 2 + 1] = Math.random() * h; }
    }
    for (let i = 0; i < N * 2; i++) pos[i] += vel[i] * dt;
  }
  for (let i = 0; i < 260; i++) step(1 / 12);
  const ground = screen(gl, `void main(){ vec2 s=here(); show(metal(.10+.12*noise(s*.002+t*.02))); }`);
  const grains = program(gl, `${HEAD}varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(metal(.66+.30*a),(.50+.45*a)*(1.-smoothstep(.55,1.,d))); }`, `
attribute vec2 q; attribute float own; varying float a; uniform vec2 scene; uniform float ppc;
void main(){
  // Grains near the words are pushed outwards, the reverse of the clearing's mapping.
  vec2 p=q;
  a=clamp(own*own,0.,1.);
  gl_Position=vec4(p.x/scene.x*2.-1.,1.-p.y/scene.y*2.,0.,1.); gl_PointSize=(1.45+.9*own)*ppc;
}`);
  const pb = gl.createBuffer(), ob = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, ob); gl.bufferData(gl.ARRAY_BUFFER, own, gl.STATIC_DRAW);
  return {
    step,
    draw(t, env) {
      ground(t, env);
      gl.useProgram(grains.p); common(gl, grains.u, env, t);
      gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const l = gl.getAttribLocation(grains.p, "own"); gl.bindBuffer(gl.ARRAY_BUFFER, ob); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 1, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.POINTS, 0, N); gl.disableVertexAttribArray(l);
    },
  };
}

/* ---- Hexagons: the Game of Life wall from The Ball Game (MIT, (c) 2026 TodScissorhands), without its beat ----
 * Every tile keeps its own time: a generation reaches the tiles one after another, spread over the whole
 * interval, and each eases in and out with no sudden start. */
const R = 15, MARGIN = 12, RATE = 1.7;
function hexagons(gl, w, h, ppc, random) {
  const cols = Math.ceil((w / (R * 1.5) + 2 * MARGIN) / 2) * 2, rows = Math.ceil(h / (R * Math.sqrt(3))) + 2 * MARGIN, size = cols * rows;
  let cells = new Uint8Array(size), next = new Uint8Array(size), older = new Uint8Array(size), beat = 0;
  const shown = new Uint8Array(size), stuck = new Uint8Array(size), glow = new Float32Array(size), speed = new Float32Array(size), delay = new Float32Array(size), pixels = new Uint8Array(size), near = new Int32Array(size * 6);
  for (let i = 0; i < size; i++) delay[i] = random();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const up = ((y + rows - 1) % rows) * cols, o = y * cols, down = ((y + 1) % rows) * cols, l = (x + cols - 1) % cols, r = (x + 1) % cols, a = x & 1 ? o : up, b = x & 1 ? down : o;
    near.set([up + x, down + x, a + l, b + l, a + r, b + r], (o + x) * 6);
  }
  const colony = () => { const x = Math.floor(random() * cols), y = Math.floor(random() * rows); for (let k = 0; k < 5; k++) cells[((y + Math.floor(random() * 3)) % rows) * cols + (x + Math.floor(random() * 3)) % cols] = 1; };
  function generation() {
    let alive = 0;
    for (let i = 0; i < size; i++) {
      const k = i * 6, n = cells[near[k]] + cells[near[k + 1]] + cells[near[k + 2]] + cells[near[k + 3]] + cells[near[k + 4]] + cells[near[k + 5]];
      const on = cells[i] ? n === 3 || n === 4 : n === 2; // six neighbours: born on 2, lives on with 3 or 4
      next[i] = on ? 1 : 0;
      if (next[i] === older[i] && (on || cells[i])) { if (++stuck[i] > 9 + (i * 7) % 8) { next[i] = 0; stuck[i] = 0; } } else stuck[i] = 0;
      alive += next[i];
    }
    [older, cells, next] = [cells, next, older];
    for (let k = 0; k < Math.max(1, Math.round(size / 380)); k++) if (alive < size * .14 && random() < .45) colony();
  }
  function step(dt) {
    beat += dt * RATE;
    if (beat >= 1) { for (let i = 0; i < size; i++) shown[i] = cells[i]; beat -= 1; generation(); }
    for (let i = 0; i < size; i++) {
      const goal = delay[i] <= beat ? cells[i] : shown[i], stiff = goal > glow[i] ? 1.9 : 1.15; // a soft spring, so light has no sudden start
      speed[i] += ((goal - glow[i]) * stiff * stiff - 2 * stiff * speed[i]) * dt; glow[i] += speed[i] * dt;
    }
  }
  for (let k = 0; k < size / 260; k++) colony();
  for (let k = 0; k < 900; k++) step(.1);
  const tex = texture(gl, gl.NEAREST);
  const draw = screen(gl, `uniform sampler2D m; uniform vec2 grid;
void main(){
  vec2 s=here(), q=s/${R}.; vec3 h=vec3(q.x*.6666667,0.,-q.x*.3333333+q.y*.5773503); h.y=-h.x-h.z;
  vec3 n=floor(h+.5), d=abs(n-h); if(d.x>d.y&&d.x>d.z) n.x=-n.y-n.z; else if(d.y<=d.z) n.z=-n.x-n.y;
  vec2 at=vec2(1.5*n.x,1.7320508*(n.z+n.x*.5)), a=abs(q-at), id=vec2(n.x,n.z+(n.x-mod(n.x,2.))*.5); at*=${R}.;
  float tile=1.-smoothstep(.77,.84,max(a.y,a.x*.8660254+a.y*.5)), on=texture2D(m,(id+${MARGIN}.5)/grid).r, own=hash(id+7.);
  float v=.08+.10*own+.13*noise(at*.004+vec2(t*.05,-t*.04))+on*(.30+.14*noise(at*.003-t*.03)+.12*step(.975,own));
  show(mix(bg*.8,metal(v),tile));
}`);
  return {
    step, glow,
    draw(t, env) {
      for (let i = 0; i < size; i++) pixels[i] = 255 * Math.min(1, Math.max(0, glow[i]));
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, cols, rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, pixels);
      draw(t, env, (u) => { gl.uniform1i(u("m"), 0); gl.uniform2f(u("grid"), cols, rows); });
    },
  };
}

/* ---- Contours: Clio's own, to compare ---- */
function contours(gl, w, h, ppc, random, look) {
  const field = createContourField(gl, createRng(deriveSeed(1, 75)), { density: 50, width: .9, drift: 1 }, ppc, look(), w, h);
  return { step() {}, setMetal: () => field.setColours(look()), draw(t, env) { field.draw(t); } };
}

export const ARTS = {
  wind: { set: "Plates", name: "Wind", say: "Gusts crossing the wall.", make: wind },
  ocean: { set: "Plates", name: "Ocean", say: "A swell rolling in under a low moon.", make: ocean },
  night: { set: "Plates", name: "Night sea", say: "Tiny lights waking where the currents fold.", make: night },
  rain: { set: "Plates", name: "Rain", say: "Drops on still water.", make: rain },
  starlings: { set: "Plates", name: "Starlings", say: "A flock folding and turning, far away.", make: starlings },
  dunes: { set: "Plates", name: "Dunes", say: "The desert, drawn in plates. Every minute or so, something passes under it.", make: (gl, w, h, ppc) => desert(gl, w, h, ppc, true) },
  desert: { set: "Sand", name: "Desert", say: "Low sun, and sand running over the dunes. Every minute or so, something passes underneath.", make: (gl, w, h, ppc) => desert(gl, w, h, ppc, false) },
  tremor: { set: "Sand", name: "Tremor", say: "Straight down at the sand. Something large goes by, the ripples dance, then heal.", make: tremor },
  hall: { set: "Sand", name: "Hall", say: "A huge quiet hall. The sun moves, and dust hangs in the light.", make: hall },
  sandfall: { set: "Sand", name: "Sandfall", say: "Fine sand coming down through the light.", make: sandfall },
  dust: { set: "Sand", name: "Dust", say: "Grains lifting off the ground into the dark.", make: dust },
  rock: { set: "Sand", name: "Rock", say: "Folded stone, and a low light going slowly round it.", make: rock },
  figures: { set: "Sand", name: "Figures", say: "The one you liked: sand on a singing plate.", make: sand },
  hexagons: { set: "Compare", name: "Hexagons", say: "Your wall, to compare.", make: hexagons },
  contours: { set: "Compare", name: "Contours", say: "Clio's own, to compare.", make: contours },
};
