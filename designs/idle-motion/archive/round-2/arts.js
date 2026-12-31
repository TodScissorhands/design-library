/*
 * Idle art experiments for Clio. Every style draws in one metal and moves continuously: nothing advances in beats.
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
uniform vec4 box; uniform float part, inked;               // room for words
uniform sampler2D mask; uniform vec2 scene;
float hash(vec2 p){ vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z); }
float noise(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
vec2 here(){ return vec2(gl_FragCoord.x, tall-gl_FragCoord.y)/ppc; } // scene CSS px, y down
// The words are treated as a drop of clear ink: the art is pushed aside, not covered.
vec2 parted(vec2 s, out float hole){
  vec2 q=(s-box.xy)/box.zw, qq=q*q; float n2=sqrt(dot(qq,qq));
  hole = part>.001 ? 1.-smoothstep(.92*part,1.3*part,n2) : 0.;
  return box.xy+box.zw*q*sqrt(max(0.,1.-part/max(n2,1e-4)));
}
// Words made of the art itself: 1 inside the letters.
float word(vec2 s){ return texture2D(mask, s/scene).a*inked; }
vec3 metal(float v){ v=clamp(v,0.,1.); return v<.3?mix(bg,sheen,v/.3):v<.62?mix(sheen,low,(v-.3)/.32):v<.92?mix(low,high,(v-.62)/.3):mix(high,glint,(v-.92)/.08); }
void show(vec3 c, float hole){ c=mix(c,bg*.92,hole); gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1.); }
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
/** Sets the metal and the words on the program in use. */
export function common(gl, u, env, t) {
  gl.uniform1f(u("ppc"), env.ppc); gl.uniform1f(u("tall"), gl.drawingBufferHeight); gl.uniform1f(u("t"), t);
  for (const k of ["bg", "sheen", "low", "high", "glint"]) gl.uniform3fv(u(k), env.metal[k]);
  words(gl, u, env);
}
function words(gl, u, env) {
  gl.uniform4fv(u("box"), env.box); gl.uniform1f(u("part"), env.part); gl.uniform1f(u("inked"), env.inked);
  gl.uniform2f(u("scene"), env.width, env.height); gl.uniform1i(u("mask"), 7);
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
/** Smooth (B-spline) reading of a low-resolution texture, four fetches; GPU Gems 2, chapter 20. */
const SMOOTH = `
vec4 smoothTex(sampler2D m, vec2 size, vec2 c){
  vec2 st=c-.5, i=floor(st), f=st-i, f2=f*f, f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w2=(1.+3.*f+3.*f2-3.*f3)/6., w3=f3/6.;
  vec2 g0=w0+w1, g1=w2+w3, h0=(i-1.+w1/g0+.5)/size, h1=(i+1.+w3/g1+.5)/size;
  return g0.y*(g0.x*texture2D(m,h0)+g1.x*texture2D(m,vec2(h1.x,h0.y)))+g1.y*(g0.x*texture2D(m,vec2(h0.x,h1.y))+g1.x*texture2D(m,h1));
}`;

/* ---- Wind: small hinged metal plates moved by gusts, after Ned Kahn's wind walls ---- */
function wind(gl) {
  const draw = screen(gl, `
void main(){
  vec2 s=here(); const float P=9.;
  vec2 id=floor(s/P), e=fract(s/P)-.5, at=(id+.5)*P; float hole; vec2 a=parted(at,hole);
  // Gusts travel across the wall; fine ripples ride on them where they are strong.
  vec2 w=vec2(a.x*.94+a.y*.34, a.y*.94-a.x*.34);
  float bend=noise(w*.0035+vec2(-t*.05,t*.03));
  float gust=noise(vec2(w.x*.0032-t*.16, w.y*.0055+bend*1.7+t*.02));
  float gust2=noise(vec2(w.x*.0085-t*.33, w.y*.013+bend*2.6+7.));
  float force=smoothstep(.25,.85,gust*.68+gust2*.32);
  float ripple=sin(w.x*.055-t*2.1+bend*16.+gust2*5.)*.5+.5;
  float own=hash(id);
  // How far the plate has swung, and how much light it throws back at that angle.
  float swing=force*(.62+.38*ripple)+(own-.5)*.10*(.3+force);
  float lit=.12+.10*own+.62*pow(swing,1.7)+.10*pow(max(0.,1.-abs(swing-.72)*7.),2.);
  lit=mix(lit,max(lit,.80+.16*swing),word(at)); 
  // Each plate is a little brighter towards its free lower edge.
  lit*=.90+.22*(e.y+.5)*(.4+swing);
  float gap=smoothstep(.5,.5-.9/(P*ppc)-.05,max(abs(e.x),abs(e.y)));
  show(mix(bg*.62,metal(lit*(1.-.8*hole)),gap), hole*.9);
}`);
  return { step() {}, draw };
}

/* ---- Endpaper: marbled paper. Ink drops spread on water and push each other aside ----
 * Drop mapping after S. Lu, A. Jaffer et al., "Mathematical Marbling" (IEEE CG&A 2012). */
const DROPS = 24;
function endpaper(gl, w, h, ppc, random) {
  const draw = screen(gl, `
uniform vec4 drop[${DROPS}]; uniform float rings[${DROPS}];
void main(){
  float hole; vec2 s0=here(), s=parted(s0,hole);
  // Air moving over the water bends everything slowly.
  vec2 p=s+46.*(vec2(noise(s*.0042+vec2(t*.017,3.)),noise(s*.0042+vec2(9.,-t*.015)))-.5)
          +13.*(vec2(noise(s*.013+vec2(4.,t*.03)),noise(s*.013+vec2(-t*.027,8.)))-.5);
  float phase=-1., id=0., k=0., edge=0.;
  for(int i=0;i<${DROPS};i++){
    vec2 d=p-drop[i].xy; float r2=drop[i].z, l2=dot(d,d);
    if(l2<r2){ k=l2/r2; phase=k*rings[i]; id=drop[i].w; break; }
    p=drop[i].xy+d*sqrt(1.-r2/l2);
  }
  float v;
  if(phase<0.){ // bare water between the drops: long, faint veins
    float n=p.y*.011+2.2*noise(p*.0035); phase=n; id=77.;
  }
  float n=floor(phase), f=phase-n, wide=clamp(fwidth(phase),1e-4,.5);
  float a=hash(vec2(n,id)), b=hash(vec2(n+1.,id));
  a=.10+.52*a*a+.05*mod(n,2.); b=.10+.52*b*b+.05*mod(n+1.,2.);
  v=mix(a,b,smoothstep(1.-wide,1.,f));
  // A fine lighter rim where two inks meet.
  float rim=1.-smoothstep(0.,wide*1.6,min(f,1.-f)); v+=.13*rim*(1.-smoothstep(.2,.5,wide));
  v=mix(v,.42+.62*v+.12,word(s0));
  show(metal(v),hole);
}`);
  const area = w * h, base = Math.sqrt(area / DROPS / Math.PI) * 1.35, LIFE = 160;
  const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const drops = Array.from({ length: DROPS }, (_, i) => ({ start: -(i + .4 * random()) / DROPS * LIFE, n: 0 }));
  const place = (d) => {
    // The emptiest of a few random places.
    let best = -1;
    for (let k = 0; k < 9; k++) {
      const x = random() * w, y = random() * h, away = Math.min(...drops.map((o) => (o === d || o.x === undefined ? 1e9 : Math.hypot(o.x - x, o.y - y))));
      if (away > best) { best = away; d.x = x; d.y = y; }
    }
    d.r = base * (.75 + .75 * random()); d.rings = 7 + Math.floor(random() * 13); d.id = Math.floor(random() * 500);
  };
  drops.forEach(place);
  const data = new Float32Array(DROPS * 4), ringData = new Float32Array(DROPS);
  return {
    step() {},
    draw(t, env) {
      for (const d of drops) if (t - d.start > LIFE) { d.start += LIFE; if (t - d.start > LIFE) d.start = t; place(d); }
      // Newest first. A drop starts and ends at nothing, so the order can change unseen.
      drops.sort((a, b) => b.start - a.start).forEach((d, i) => {
        const age = (t - d.start) / LIFE, r = d.r * Math.sqrt(smooth(age / .45)) * Math.sqrt(1 - smooth((age - .72) / .28));
        data.set([d.x, d.y, Math.max(.01, r * r), d.id], i * 4); ringData[i] = d.rings;
      });
      draw(t, env, (u) => { gl.uniform4fv(u("drop"), data); gl.uniform1fv(u("rings"), ringData); });
    },
  };
}

/* ---- Etching: a reaction and diffusion of two chemicals (Gray-Scott), lit like worked metal ---- */
function etching(gl, w, h, ppc, random) {
  const CELL = 2.5, cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL);
  const half = gl.getExtension("OES_texture_half_float"); gl.getExtension("OES_texture_half_float_linear");
  gl.getExtension("EXT_color_buffer_half_float"); gl.getExtension("OES_texture_float"); gl.getExtension("OES_texture_float_linear"); gl.getExtension("WEBGL_color_buffer_float");
  let type = 0;
  const targets = [0, 1].map(() => ({ tex: texture(gl, gl.LINEAR), fb: gl.createFramebuffer() }));
  for (const tryType of [gl.FLOAT, half?.HALF_FLOAT_OES]) {
    if (!tryType) continue;
    for (const x of targets) {
      gl.bindTexture(gl.TEXTURE_2D, x.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, tryType, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, x.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x.tex, 0);
    }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { type = tryType; break; }
  }
  if (!type) throw new Error("no float targets");
  const react = program(gl, `precision highp float;
uniform sampler2D m; uniform vec2 size; uniform float t, seed;
float hash(vec2 p){ vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z); }
void main(){
  vec2 p=gl_FragCoord.xy, o=1./size, c=p*o;
  if(seed>.5){ float on=step(.86,hash(floor(p/5.)+3.)); gl_FragColor=vec4(1.-.5*on,.27*on,0.,1.); return; }
  vec2 v=texture2D(m,c).rg;
  vec2 l=.2*(texture2D(m,c+vec2(o.x,0.)).rg+texture2D(m,c-vec2(o.x,0.)).rg+texture2D(m,c+vec2(0.,o.y)).rg+texture2D(m,c-vec2(0.,o.y)).rg)
        +.05*(texture2D(m,c+o).rg+texture2D(m,c-o).rg+texture2D(m,c+vec2(o.x,-o.y)).rg+texture2D(m,c+vec2(-o.x,o.y)).rg)-v;
  // The recipe drifts across the plate, so lines keep growing, splitting and dissolving, and it never settles.
  float a=sin(p.x*.0085+t*.050)+sin(p.y*.011-t*.041)+sin((p.x+p.y)*.0063+t*.033);
  float F=.0375+.0085*a/3.*1.3, k=.0605+.0012*sin(p.x*.007-p.y*.009+t*.027);
  float r=v.x*v.y*v.y;
  gl_FragColor=vec4(clamp(v+vec2(l.x-r+F*(1.-v.x), .5*l.y+r-(F+k)*v.y),0.,1.),0.,1.);
}`);
  let now = 0, clock = 0;
  const pass = (seed) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets[1 - now].fb); gl.bindTexture(gl.TEXTURE_2D, targets[now].tex);
    gl.uniform1f(react.u("seed"), seed); gl.drawArrays(gl.TRIANGLES, 0, 3); now = 1 - now;
  };
  const draw = screen(gl, `${SMOOTH}
uniform sampler2D m; uniform vec2 size;
float height(vec2 s){ return smoothTex(m,size,s/${CELL.toFixed(1)}).g; }
void main(){
  float hole; vec2 s0=here(), s=parted(s0,hole); float d=1.6;
  float z=height(s), zx=height(s+vec2(d,0.))-z, zy=height(s+vec2(0.,d))-z;
  float up=smoothstep(.10,.27,z), slope=clamp((-zx*.75-zy)*8.,-1.,1.);
  float roll=noise(s*.0025+vec2(t*.03,-t*.02));
  float v=.13+.05*roll+.24*up*(.75+.6*roll)+.30*slope*(.6+.5*roll);
  v=mix(v,.40+.95*v,word(s0));
  show(metal(v),hole);
}`);
  const quad = gl.createBuffer();
  const run = (n, seed = 0) => {
    gl.useProgram(react.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(react.u("m"), 0); gl.uniform2f(react.u("size"), cols, rows); gl.uniform1f(react.u("t"), clock);
    gl.viewport(0, 0, cols, rows); gl.disable(gl.BLEND);
    for (let i = 0; i < n; i++) pass(seed);
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  run(1, 1); run(500);
  let grown = 0; // it grows in quickly at first, then slows to its own pace
  return {
    step(dt) { clock += dt; grown += dt; run(Math.round(6 + 26 * Math.max(0, 1 - grown / 5))); },
    draw: (t, env) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets[now].tex); draw(t, env, (u) => { gl.uniform1i(u("m"), 0); gl.uniform2f(u("size"), cols, rows); }); },
  };
}

/* ---- Veins: walkers that follow each other's trails, as slime mould does (Jones 2010; after Sage Jenson) ---- */
function veins(gl, w, h, ppc, random) {
  const CELL = 2.8, cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL), size = cols * rows, N = Math.round(size * .10);
  let trail = new Float32Array(size), next = new Float32Array(size);
  const seen = new Float32Array(size), pixels = new Uint8Array(size), x = new Float32Array(N), y = new Float32Array(N), a = new Float32Array(N);
  for (let i = 0; i < N; i++) { x[i] = random() * cols; y[i] = random() * rows; a[i] = random() * 6.2832; }
  let clock = 0;
  const COS = new Float32Array(1280); for (let i = 0; i < 1280; i++) COS[i] = Math.cos(i / 1024 * 2 * Math.PI); // sin(k) = COS[k + 768]
  const read = (px, py) => trail[((py + rows) % rows | 0) * cols + ((px + cols) % cols | 0)];
  const ahead = (X, Y, d, look) => { const k = (d * 162.97466 | 0) & 1023; const px = X + COS[k] * look, py = Y + COS[(k + 768) & 1023] * look; return px >= 0 && py >= 0 && px < cols && py < rows ? trail[(py | 0) * cols + (px | 0)] : read(px, py); };
  // The work is split over two frames: walk, then spread.
  function walk() {
    clock += 1 / 15;
    // How far they look ahead breathes, so the web keeps opening and closing.
    const look = 6.8 + 2.7 * Math.sin(clock * .045), wide = .5 + .16 * Math.sin(clock * .031 + 1), turn = .22, pace = 1;
    for (let i = 0; i < N; i++) {
      const d = a[i], X = x[i], Y = y[i];
      const f = ahead(X, Y, d, look), l = ahead(X, Y, d - wide, look), r = ahead(X, Y, d + wide, look);
      let to = d;
      if (f < l && f < r) to += Math.random() < .5 ? turn : -turn; else if (l > r && l > f) to -= turn; else if (r > f) to += turn;
      a[i] = to; const k = (to * 162.97466 | 0) & 1023; let nx = X + COS[k] * pace, ny = Y + COS[(k + 768) & 1023] * pace;
      if (Math.random() < .0008) { nx = random() * cols; ny = random() * rows; }
      if (nx < 0) nx += cols; else if (nx >= cols) nx -= cols; if (ny < 0) ny += rows; else if (ny >= rows) ny -= rows;
      x[i] = nx; y[i] = ny;
      trail[(ny | 0) * cols + (nx | 0)] += .42;
    }
  }
  function spread() {
    for (let Y = 0; Y < rows; Y++) {
      const o = Y * cols, u = ((Y + rows - 1) % rows) * cols, b = ((Y + 1) % rows) * cols;
      for (let X = 0; X < cols; X++) {
        const L = X ? X - 1 : cols - 1, R = X + 1 < cols ? X + 1 : 0;
        const v = Math.min(6, .955 * (.5 * trail[o + X] + .125 * (trail[o + L] + trail[o + R] + trail[u + X] + trail[b + X])));
        next[o + X] = v; seen[o + X] += (v - seen[o + X]) * .16;
      }
    }
    [trail, next] = [next, trail];
  }
  let odd = false, fresh = true;
  for (let i = 0; i < 200; i++) { walk(); spread(); }
  seen.set(trail);
  const tex = texture(gl, gl.LINEAR);
  const draw = screen(gl, `${SMOOTH}
uniform sampler2D m; uniform vec2 size;
void main(){
  float hole; vec2 s0=here(), s=parted(s0,hole);
  float z=smoothTex(m,size,s/${CELL.toFixed(1)}).r, zx=smoothTex(m,size,(s+vec2(2.,0.))/${CELL.toFixed(1)}).r-z, zy=smoothTex(m,size,(s+vec2(0.,2.))/${CELL.toFixed(1)}).r-z;
  float v=.10+.62*smoothstep(.10,.80,z)-(zx*.8+zy)*.75;
  v=mix(v,.38+.8*v,word(s0));
  show(metal(min(v,.90)),hole);
}`);
  return {
    step() { odd = !odd; if (odd) walk(); else { spread(); fresh = true; } },
    draw(t, env) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      if (fresh) {
        for (let i = 0; i < size; i++) { const v = seen[i]; pixels[i] = 255 * v / (v + 1.1); }
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, cols, rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, pixels); fresh = false;
      }
      draw(t, env, (u) => { gl.uniform1i(u("m"), 0); gl.uniform2f(u("size"), cols, rows); });
    },
  };
}

/* ---- Sand: grains on a singing metal plate gather where it stands still (Chladni figures) ---- */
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
  const ground = screen(gl, `void main(){ float hole; vec2 s0=here(), s=parted(s0,hole); show(metal(.10+.12*noise(s*.002+t*.02)+.26*word(s0)),hole); }`);
  const grains = program(gl, `${HEAD}varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(metal(.66+.30*a),(.50+.45*a)*(1.-smoothstep(.55,1.,d))); }`, `
attribute vec2 q; attribute float own; varying float a; uniform vec2 scene; uniform float ppc, part, inked; uniform vec4 box; uniform sampler2D mask;
void main(){
  // Grains near the words are pushed outwards, the reverse of the clearing's mapping.
  vec2 d=(q-box.xy)/box.zw, dd=d*d; float n2=sqrt(dot(dd,dd)); vec2 p=box.xy+box.zw*d*sqrt(1.+part*1.25/max(n2,1e-3));
  a=clamp(own*own+.8*texture2D(mask,p/scene).a*inked,0.,1.);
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

/* ---- Text: a page of the book you were reading, moving like cloth under a slow light ---- */
const PAGE = `Call me Ishmael. Some years ago—never mind how long precisely—having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world. It is a way I have of driving off the spleen and regulating the circulation. Whenever I find myself growing grim about the mouth; whenever it is a damp, drizzly November in my soul; whenever I find myself involuntarily pausing before coffin warehouses, and bringing up the rear of every funeral I meet; and especially whenever my hypos get such an upper hand of me, that it requires a strong moral principle to prevent me from deliberately stepping into the street, and methodically knocking people’s hats off—then, I account it high time to get to sea as soon as I can. This is my substitute for pistol and ball. With a philosophical flourish Cato throws himself upon his sword; I quietly take to the ship. There is nothing surprising in this. If they but knew it, almost all men in their degree, some time or other, cherish very nearly the same feelings towards the ocean with me. `;
function text(gl, w, h, ppc) {
  const S = 1024, scale = Math.max(2, Math.min(3, Math.ceil(ppc))) >= 3 ? 4 : 2, c = document.createElement("canvas"); c.width = c.height = S * scale;
  const g = c.getContext("2d"), LINE = S / 64; g.scale(scale, scale); g.fillStyle = "#fff"; g.textBaseline = "middle";
  g.font = `11px ui-monospace, "DejaVu Sans Mono", "Liberation Mono", monospace`;
  const adv = g.measureText("m").width, n = Math.round(S / adv), each = S / n; let at = 0;
  for (let row = 0; row < 64; row++) for (let i = 0; i < n; i++) g.fillText(PAGE[at++ % PAGE.length], i * each, (row + .5) * LINE);
  const tex = texture(gl, gl.LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D);
  const draw = screen(gl, `uniform sampler2D m;
float hill(vec2 s){ return noise(s*.0034+vec2(t*.021,-t*.013))+.35*noise(s*.0085+vec2(-t*.03,t*.024)); }
void main(){
  float hole; vec2 s0=here(), s=parted(s0,hole);
  float z=hill(s), zx=hill(s+vec2(6.,0.))-z, zy=hill(s+vec2(0.,6.))-z;
  vec2 p=s+vec2(26.*z+t*1.6,118.*z);
  float ink=texture2D(m,p/${S}.).r;
  float light=smoothstep(-.045,.055,-(zx*.6+zy)), v=.09+.13*light;
  float word_=word(s0);
  show(mix(metal(v+.27*word_),metal(mix(.52+.34*light,.97,word_)),ink*(.62+.38*light)),hole);
}`);
  return { step() {}, draw: (t, env) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); draw(t, env, (u) => gl.uniform1i(u("m"), 0)); } };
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
  float tile=1.-smoothstep(.77,.84,max(a.y,a.x*.8660254+a.y*.5)), on=texture2D(m,(id+${MARGIN}.5)/grid).r, own=hash(id+7.), hole;
  parted(at,hole);
  float v=.08+.10*own+.13*noise(at*.004+vec2(t*.05,-t*.04))+on*(.30+.14*noise(at*.003-t*.03)+.12*step(.975,own));
  v=mix(v,.72+.2*on,word(at)*.8);
  show(mix(bg*.8,metal(v*(1.-.85*hole)),tile),0.);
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
  return { step() {}, setMetal: () => field.setColours(look()), draw(t, env) { field.setRoom((u) => words(gl, u, env)); field.draw(t); } };
}

export const ARTS = {
  wind: { name: "Wind", say: "Thousands of small metal plates, stirred by gusts.", make: wind },
  endpaper: { name: "Endpaper", say: "Marbled paper, like the inside cover of an old book. Ink drops spread and push each other aside.", make: endpaper },
  etching: { name: "Etching", say: "Two chemicals reacting on a metal plate. The lines grow, split and dissolve.", make: etching },
  veins: { name: "Veins", say: "Slime mould looking for food. The web keeps rebuilding itself.", make: veins },
  sand: { name: "Sand", say: "Sand on a singing metal plate. It gathers where the plate is still, and the note slowly changes.", make: sand },
  text: { name: "Text", say: "A page of the book you were reading, moving like cloth.", make: text },
  hexagons: { name: "Hexagons", say: "Your wall, without the beat. Every tile now keeps its own time.", make: hexagons },
  contours: { name: "Contours", say: "Clio's own, to compare.", make: contours },
};
