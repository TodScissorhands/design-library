/*
 * Idle art experiments for Clio: square metal plates, and sand. Every style draws in one metal and moves continuously: nothing advances in beats.
 * Each maker returns { step(dt), draw(t, env) }. Heavy state runs at low resolution; the drawing is at full resolution.
 *
 * The hash in the shaders is hash12/hash13 from "Hash without Sine", https://www.shadertoy.com/view/4djSRW,
 * MIT License, Copyright (c) 2014 David Hoskins (full text in THIRD-PARTY-NOTICES.md).
 */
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
  gl.getExtension("OES_standard_derivatives");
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
    big(t, env, (u) => { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u("each"), 4); gl.uniform2f(u("grid"), cols, rows); });
  };
}
const METAL_PLATE = `v+=(own-.5)*.05;
  float tilt=smoothstep(.1,.8,v); v*=.92+.20*(e.y+.5)*(.35+tilt); // brighter towards the free lower edge
  float gap=smoothstep(.5,.5-.9/(P*ppc)-.05,max(abs(e.x),abs(e.y)));
  show(mix(bg*.62,metal(v),gap));`;

/** A picture with one RGBA value per cell, filled in JS each frame. */
function sheet(gl, cols, rows, unit, filter) {
  const tex = texture(gl, filter), data = new Uint8Array(cols * rows * 4);
  return { data, send() { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.activeTexture(gl.TEXTURE0); } };
}

/*
 * Real moving air: a small 2D fluid (Stam, "Stable Fluids", 1999) on a coarse grid that wraps round, so nothing ever hits a wall.
 * Gusts push it, small swirls are let go at their sides, and the rest (curls, loops, calm pockets) is the air's own doing.
 */
const AIR = 18;
function air(w, h, random, { base, gusts, push, swirl, size, drag = 0 }) {
  const nx = Math.ceil(w / AIR) + 6, ny = Math.ceil(h / AIR) + 6, n = nx * ny, W = nx * AIR, H = ny * AIR;
  let u = new Float32Array(n).fill(base), v = new Float32Array(n), u2 = new Float32Array(n), v2 = new Float32Array(n);
  const p = new Float32Array(n), div = new Float32Array(n), curl = new Float32Array(n);
  const E = Int32Array.from({ length: n }, (_, i) => (i % nx === nx - 1 ? i - nx + 1 : i + 1)), L = Int32Array.from({ length: n }, (_, i) => (i % nx === 0 ? i + nx - 1 : i - 1));
  const S = Int32Array.from({ length: n }, (_, i) => (i + nx) % n), N = Int32Array.from({ length: n }, (_, i) => (i - nx + n) % n);
  let clock = random() * 100, next = 0, nextSwirl = 0; const live = [], spins = [];
  const patch = (x, y, r, each) => {
    const c = Math.ceil(r * 2 / AIR), cx = Math.round(x / AIR), cy = Math.round(y / AIR);
    for (let j = -c; j <= c; j++) for (let i = -c; i <= c; i++) { const dx = i * AIR, dy = j * AIR, k = Math.exp(-(dx * dx + dy * dy) / (r * r)); if (k > .02) each((((cy + j) % ny + ny) % ny) * nx + ((cx + i) % nx + nx) % nx, k, dx, dy); }
  };
  const at = (f, x, y) => { x /= AIR; y /= AIR; const fx = Math.floor(x), fy = Math.floor(y), a = x - fx, b = y - fy, o = (((fy % ny) + ny) % ny) * nx + ((fx % nx) + nx) % nx, e = E[o], d = S[o]; return (f[o] * (1 - a) + f[e] * a) * (1 - b) + (f[d] * (1 - a) + f[E[d]] * a) * b; };
  function step(dt) {
    clock += dt;
    const way = .22 * Math.sin(clock * .043) + .20 * Math.sin(clock * .027 + 2), bu = base * Math.cos(way), bv = base * Math.sin(way);
    if ((next -= dt) < 0 && live.length < gusts + 2) { next = (1.2 + 3.2 * random()) * 3 / gusts; const life = 3 + 4.5 * random(); live.push({ x: random() * W, y: random() * H, r: size * (.55 + .9 * random()), age: 0, life, a: way + (random() - .5) * 1.5, turn: (random() - .5) * .8, k: push * (.45 + .75 * random()) }); }
    if ((nextSwirl -= dt) < 0) { nextSwirl = (.5 + 1.6 * random()) * 3 / gusts; spins.push({ x: random() * W, y: random() * H, r: size * (.28 + .42 * random()), age: 0, life: 1.2 + 1.4 * random(), k: swirl * (random() < .5 ? -1 : 1) * (.5 + .7 * random()) }); }
    for (let g = live.length - 1; g >= 0; g--) {
      const o = live[g]; o.age += dt; if (o.age > o.life) { live.splice(g, 1); continue; }
      o.a += o.turn * dt; const f = Math.sin(Math.PI * o.age / o.life) ** 2 * o.k * dt, c = Math.cos(o.a) * f, d = Math.sin(o.a) * f;
      patch(o.x, o.y, o.r, (i, k) => { u[i] += c * k; v[i] += d * k; }); o.x += at(u, o.x, o.y) * dt * .8; o.y += at(v, o.x, o.y) * dt * .8;
    }
    for (let g = spins.length - 1; g >= 0; g--) {
      const o = spins[g]; o.age += dt; if (o.age > o.life) { spins.splice(g, 1); continue; }
      const f = Math.sin(Math.PI * o.age / o.life) ** 2 * o.k * dt / o.r; patch(o.x, o.y, o.r, (i, k, dx, dy) => { u[i] -= dy * k * f; v[i] += dx * k * f; }); o.x += at(u, o.x, o.y) * dt; o.y += at(v, o.x, o.y) * dt;
    }
    for (let i = 0; i < n; i++) { const over = Math.abs(u[i] - bu) + Math.abs(v[i] - bv), calm = Math.min(.5, (.30 + over * drag) * dt); u[i] += (bu - u[i]) * calm; v[i] += (bv - v[i]) * calm; curl[i] = (v[E[i]] - v[L[i]] - u[S[i]] + u[N[i]]) * .5; }
    for (let i = 0; i < n; i++) { // keep small eddies alive on the coarse grid
      const gx = Math.abs(curl[E[i]]) - Math.abs(curl[L[i]]), gy = Math.abs(curl[S[i]]) - Math.abs(curl[N[i]]), l = Math.sqrt(gx * gx + gy * gy) + 1, k = 1.7 * dt * curl[i] / l; u[i] += gy * k; v[i] -= gx * k;
    }
    for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) { const x = k * AIR - u[i] * dt, y = j * AIR - v[i] * dt; u2[i] = at(u, x, y); v2[i] = at(v, x, y); }
    [u, u2, v, v2] = [u2, u, v2, v];
    for (let i = 0; i < n; i++) div[i] = (u[E[i]] - u[L[i]] + v[S[i]] - v[N[i]]) * .5;
    for (let q = 0; q < 14; q++) for (let i = 0; i < n; i++) p[i] += 1.5 * ((p[E[i]] + p[L[i]] + p[S[i]] + p[N[i]] - div[i]) * .25 - p[i]);
    for (let i = 0; i < n; i++) { u[i] -= (p[E[i]] - p[L[i]]) * .5; v[i] -= (p[S[i]] - p[N[i]]) * .5; }
  }
  return { step, W, H, nx, ny, at, x: (x, y) => at(u, x, y), y: (x, y) => at(v, x, y) };
}

/*
 * Wind: plates hung in moving air, after Ned Kahn's wind walls. They lift where it blows. The ripples that run over them are carried by the air itself,
 * so a curl winds them up. Two copies of the ripples take turns: each is let go fresh while the other is the one you see.
 */
function wind(gl, w, h, ppc, random) {
  const blow = air(w, h, random, { base: 58, gusts: 7, push: 270, swirl: 480, drag: .0050, size: 160 * Math.max(.62, Math.min(1.2, Math.min(w, h) / 800)) }), { nx, ny, at } = blow, n = nx * ny, TURN = 5.6;
  const far = [0, 1].map(() => ({ x: new Float32Array(n), y: new Float32Array(n), x2: new Float32Array(n), y2: new Float32Array(n), age: 0 })); far[1].age = TURN / 2;
  const carried = sheet(gl, nx, ny, 1, gl.LINEAR), moving = sheet(gl, nx, ny, 2, gl.LINEAR), swing = new Float32Array(n), byte = (v) => Math.max(0, Math.min(255, v));
  function step(real) {
    const dt = real * .80; blow.step(dt); for (const f of far) if ((f.age += dt) > TURN) { f.age -= TURN; f.x.fill(0); f.y.fill(0); }
    for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) {
      const X = k * AIR, Y = j * AIR, a = blow.x(X, Y), b = blow.y(X, Y), speed = Math.sqrt(a * a + b * b), o = i * 4;
      for (let q = 0; q < 2; q++) { const f = far[q]; f.x2[i] = at(f.x, X - a * dt, Y - b * dt) - a * dt; f.y2[i] = at(f.y, X - a * dt, Y - b * dt) - b * dt; carried.data[o + q * 2] = byte(127.5 + f.x2[i] / 5); carried.data[o + q * 2 + 1] = byte(127.5 + f.y2[i] / 5); }
      const want = Math.max(0, Math.min(1, (speed - 54) / 165)), d = want - swing[i]; swing[i] += d * dt * (d > 0 ? 6 : 2.2); // a plate swings up quickly and settles slowly
      moving.data[o] = 255 * swing[i]; moving.data[o + 1] = byte(127.5 + a / 3); moving.data[o + 2] = byte(127.5 + b / 3);
    }
    for (const f of far) { [f.x, f.x2] = [f.x2, f.x]; [f.y, f.y2] = [f.y2, f.y]; }
  }
  for (let i = 0; i < 200; i++) blow.step(1 / 30); for (let i = 0; i < 150; i++) step(1 / 30);
  const draw = plates(gl, `uniform sampler2D m, m2; uniform vec2 cells; uniform float mixed;
float ripple(vec2 p, float salt){ vec2 w=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34); float bend=noise(w*.0042+salt), g=noise(vec2(w.x*.009,w.y*.014+bend*2.6+salt)), fine=noise(vec2(w.x*.030,w.y*.012+salt));
  float q=w.x*.058+bend*15.+g*5., x=mix(sin(q),0.,smoothstep(.9,2.2,fwidth(q)))*.5+.5; return x*.72+fine*.38; }`, `
  vec2 uv=(a/${AIR}.+.5)/cells; vec4 A=(texture2D(m,uv)-.5)*1275., M=texture2D(m2,uv);
  float rip=mix(ripple(a+A.xy,3.),ripple(a+A.zw,40.),mixed), lift=smoothstep(.02,.80,M.r); vec2 go=M.gb*2.-1.; float lean=dot(go,vec2(.80,-.60))/(length(go)+.05);
  float up=lift*(.30+.80*rip);
  v=.13+.05*noise(a*.004+vec2(-t*.03,0.))+.10*rip*(1.-lift)*(.35+lift)+.62*pow(up,1.5)*(.88+.22*lean)+.12*pow(max(0.,1.-abs(up-.80)*6.),2.);`);
  return { step, draw(t, env) { carried.send(); moving.send(); const k = far[1].age / TURN, seen = .5 - .5 * Math.cos(2 * Math.PI * k);
    draw(t, env, (u) => { gl.uniform1i(u("m"), 1); gl.uniform1i(u("m2"), 2); gl.uniform2f(u("cells"), nx, ny); gl.uniform1f(u("mixed"), seen); }); } };
}

/* Clouds: a sky of slow heaps that form, roll over and thin away, lit from the upper left. */
function clouds(gl) {
  return { step() {}, draw: plates(gl, `
vec3 way(vec3 p){ vec3 q=fract(p*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yxx)*q.zyx)*2.-1.; }
float soft(vec3 p){ vec3 i=floor(p), f=p-i, k=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(dot(way(i),f),dot(way(i+vec3(1.,0.,0.)),f-vec3(1.,0.,0.)),k.x),mix(dot(way(i+vec3(0.,1.,0.)),f-vec3(0.,1.,0.)),dot(way(i+vec3(1.,1.,0.)),f-vec3(1.,1.,0.)),k.x),k.y),
    mix(mix(dot(way(i+vec3(0.,0.,1.)),f-vec3(0.,0.,1.)),dot(way(i+vec3(1.,0.,1.)),f-vec3(1.,0.,1.)),k.x),mix(dot(way(i+vec3(0.,1.,1.)),f-vec3(0.,1.,1.)),dot(way(i+1.),f-1.),k.x),k.y),k.z); }
float puff(vec2 p){ // heaps: rounded on top of each other, small ones turning over faster than big ones
  float v=0., a=.56, k=1.; vec2 go=vec2(t*.030,-t*.004);
  for(int i=0;i<5;i++){ float n=soft(vec3(p*k-go*(1.+.25*float(i))*k,t*.022*sqrt(k)*1.6+float(i)*7.)); v+=a*(i==0?n*2.1+.12:.42-abs(n)*2.3); a*=.53; k*=2.08; }
  return v; }`, `
  float size=max(scene.x,scene.y); vec2 p=(a-scene*.5)/size*2.7; p.y*=1.35; p+=.22*vec2(soft(vec3(p*.9,t*.02)),soft(vec3(p*.9+9.,t*.02)));
  float here_=puff(p), thick=smoothstep(.03,.40,here_), sun=0.; vec2 to=vec2(-.055,-.075);
  for(int i=1;i<5;i++) sun+=smoothstep(.03,.48,puff(p+to*float(i)));
  float shade=exp(-sun*.50), edge=thick*(1.-thick)*4.;
  v=.11+.09*(1.-a.y/scene.y)+thick*(.10+.92*shade)+.10*edge*shade;`) };
}

/* ---- The sea, from straight above ---- */
const SEA = `
// One train of waves: x is the height (sharp crests, wide troughs), yz the slope. Long waves run faster, as real ones do.
vec3 train(vec2 p, float ang, float len, float late){ float f=6.2832/len; vec2 d=vec2(cos(ang),sin(ang)); float x=dot(d,p)*f-t*2.9*sqrt(f)+late, w=exp(1.4*(sin(x)-1.)); return vec3(w,d*w*cos(x)*1.4); }
vec2 bend(vec2 p, float far, float size){ return far*(vec2(noise(p/size+vec2(t*.020,3.)),noise(p/size+vec2(9.,-t*.017)))-.5); }`;
/* Ruffled: a breeze on the water, patches of small waves, and light glancing off the few faces that point at it. */
function ruffled(gl) {
  return { step() {}, draw: plates(gl, SEA, `
  vec2 p=a+bend(a,46.,170.); float paw=smoothstep(.28,.72,noise(a*.0034+vec2(-t*.045,-t*.02))*.65+noise(a*.0085+vec2(-t*.09,-t*.03)+5.)*.35);
  vec3 W=vec3(0.); float amp=1., len=128.;
  for(int i=0;i<7;i++){ float fi=float(i); W+=train(p,.35+sin(fi*2.4+1.)*(.45+.10*fi),len,fi*2.3)*amp*mix(1.,.35+1.1*paw,min(1.,fi*.4)); len*=.76; amp*=.80; }
  W/=2.4; float face=dot(W.yz,vec2(-.80,-.60)), lie=dot(W.yz,vec2(.60,-.80));
  float glint=smoothstep(.17,.66,face)*exp(-lie*lie*10.);
  v=.10+.13*W.x+.07*paw+.30*smoothstep(-.08,.45,face)+(.12+.40*paw)*glint;`) };
}
/*
 * Beach: looking straight down at the edge of the sea. Each wave comes in along a front of its own, breaks, and throws a thin sheet of water up the sand.
 * The sheet then moves like a ball on a slope: fast up, slowing, and sliding back. Its foam rides with it, and the sand it leaves stays wet for a while.
 */
function beach(gl, w, h, ppc, random) {
  const cols = Math.ceil(w / PLATE), rows = Math.ceil(h / PLATE), n = cols * rows, field = sheet(gl, cols, rows, 1, gl.NEAREST), size = Math.max(.72, Math.min(1.35, Math.min(w, h) / 800));
  const tilt = .20, nx = Math.sin(tilt), ny = Math.cos(tilt), mid = w * .5 * nx + h * .43 * ny; // the shore runs a little across the screen
  const Q0 = -h * nx - 40, STEP = 8, M = Math.ceil((w * ny + h * nx + 120) / STEP) + 2, edge = new Float32Array(M), flow = new Float32Array(M), coast = new Float32Array(M);
  let wet = new Float32Array(n), foam = new Float32Array(n), foam2 = new Float32Array(n), clock = 0, next = 0; const waves = [];
  // A smooth random line along the shore.
  const line = (len, k) => { const a = Array.from({ length: Math.ceil(M * STEP / len) + 3 }, random); return (q) => { const x = q / len + 1, i = Math.min(a.length - 2, Math.max(0, Math.floor(x))), f = x - i, s = f * f * (3 - 2 * f); return (a[i] * (1 - s) + a[i + 1] * s - .5) * 2 * k; }; };
  const c1 = line(420 * size, 34 * size), c2 = line(130 * size, 9 * size); for (let i = 0; i < M; i++) coast[i] = c1(i * STEP) + c2(i * STEP);
  const G = 13 * size, FAR = 460 * size, C = 50 * size; // slope, how far out waves appear, their speed
  function launch(ahead) {
    const late = line(520 * size, 1.5), late2 = line(150 * size, .38), force = line(330 * size, .26), force2 = line(95 * size, .09), big = .70 + .55 * random(), T0 = new Float32Array(M), U = new Float32Array(M);
    const lean = (random() - .5) * 2.4;
    for (let i = 0; i < M; i++) { const q = i * STEP; T0[i] = clock - ahead + late(q) + late2(q) + lean * (i / M - .5); U[i] = 60 * size * Math.max(.35, big * (1 + force(q) + force2(q))); }
    waves.push({ T0, U, big, born: clock - ahead, len: (46 + 34 * random()) * size });
  }
  const arrive = FAR / C; let t0 = 34; while (t0 > 0) { launch(t0); t0 -= 3.6 + 4.2 * random(); }
  next = 2.5;
  function step(dt) {
    clock += dt; if ((next -= dt) < 0) { launch(0); next = 3.2 + 4.6 * random(); }
    for (let k = waves.length - 1; k >= 0; k--) if (clock - waves[k].born > arrive + 16) waves.splice(k, 1);
    for (let i = 0; i < M; i++) { // the water's edge: whichever sheet reaches furthest, blended where two meet
      let top = -30 * size, go = 0, sum = Math.exp(top / (9 * size)), vsum = 0;
      for (const o of waves) { const a = clock - o.T0[i] - arrive; if (a < 0) continue; const back = 2 * o.U[i] / G * 1.25; if (a > back + 3) continue;
        const up = o.U[i] / G, s = a < up ? o.U[i] * a - G * a * a / 2 : o.U[i] * o.U[i] / 2 / G - G * .58 * (a - up) * (a - up) / 2, v = a < up ? o.U[i] - G * a : -G * .58 * (a - up); // slides back more slowly than it came
        if (s < -60 * size) continue; const e = Math.exp(s / (9 * size)); sum += e; vsum += e * v; }
      top = Math.log(sum) * 9 * size; go = vsum / sum; edge[i] = top; flow[i] = go;
    }
    const drain = Math.exp(-dt * .16), fade = Math.exp(-dt * .34), sandFade = Math.exp(-dt * .62), d = field.data;
    for (let y = 0, o = 0; y < rows; y++) for (let x = 0; x < cols; x++, o++) {
      const ax = (x + .5) * PLATE, ay = (y + .5) * PLATE, q = (ax * ny - ay * nx - Q0) / STEP, i = Math.max(0, Math.min(M - 2, q | 0)), f = Math.max(0, Math.min(1, q - i)), mix = (a) => a[i] * (1 - f) + a[i + 1] * f;
      const s = ax * nx + ay * ny - mid - mix(coast), e = mix(edge), v = mix(flow), deep = e - s; let F, high = 0, crest = 0;
      if (deep > 0) { // under water
        wet[o] = Math.min(1, wet[o] + dt * 6 * Math.min(1, deep / 14)); const ride = Math.exp(-Math.max(0, deep - 60 * size) / (120 * size)) * v * dt / PLATE; // foam rides with the sheet
        const px = x - nx * ride, py = y - ny * ride, X = Math.max(0, Math.min(cols - 2, px | 0)), Y = Math.max(0, Math.min(rows - 2, py | 0)), a = Math.max(0, Math.min(1, px - X)), b = Math.max(0, Math.min(1, py - Y)), g = Y * cols + X;
        F = ((foam[g] * (1 - a) + foam[g + 1] * a) * (1 - b) + (foam[g + cols] * (1 - a) + foam[g + cols + 1] * a) * b) * fade;
        const lip = Math.exp(-deep / (11 * size)) * Math.max(0, Math.min(1, .30 + v / (46 * size))); F = Math.max(F, lip);
        for (const w0 of waves) { const age = clock - mix(w0.T0), at = age * C - FAR, off = at - s; if (off < -40 * size || off > w0.len * 4) continue; // the wave itself, still coming in
          const in_ = Math.min(1, age / 2.5), hgt = (off < 0 ? Math.exp(-(off * off) / (110 * size * size)) : Math.exp(-off / w0.len)) * w0.big * in_; high = Math.max(high, hgt);
          const near = Math.max(0, Math.min(1, (s + 150 * size) / (95 * size))); if (near > 0) crest = Math.max(crest, near * Math.exp(-(off - 5 * size) * (off - 5 * size) / (170 * size * size)) * Math.min(1, w0.big)); }
        F = Math.max(F, crest * .95);
      } else { wet[o] *= drain; F = foam[o] * sandFade; }
      foam2[o] = F; const g = o * 4; d[g] = Math.max(0, Math.min(255, 128 + deep / size * .5)); d[g + 1] = 255 * wet[o]; d[g + 2] = 255 * F; d[g + 3] = 255 * Math.min(1, high);
    }
    [foam, foam2] = [foam2, foam];
  }
  for (let i = 0; i < 300; i++) step(1 / 30);
  const draw = plates(gl, `${SEA}uniform sampler2D m; uniform vec2 cells;
float lace(vec2 p){ p+=9.*(vec2(noise(p*.05),noise(p*.05+5.))-.5); return 1.-abs(2.*noise(p*.052)-1.)*.60-abs(2.*noise(vec2(p.x*.6-p.y*.8,p.x*.8+p.y*.6)*.10+7.)-1.)*.40; }`, `
  vec4 A=texture2D(m,(floor(a/P)+.5)/cells); float deep=(A.r*255.-128.)*2., water=smoothstep(-6.,10.,deep), open_=smoothstep(20.,230.,deep), web=lace(a+vec2(t*2.,t*1.3));
  vec3 W=train(a+bend(a,40.,160.),1.05,74.,1.)*.5+train(a+bend(a,30.,120.),1.55,47.,3.)*.4; float chop=dot(W.yz,vec2(-.6,-.8));
  float sand=.40+.08*noise(a*.010)+.05*(noise(a*.045+3.)-.5), damp=mix(sand,.20+.10*noise(a*.02+vec2(t*.05,0.)),smoothstep(.10,.85,A.g));
  damp+=.10*smoothstep(.55,1.,A.g)*(1.-water);                               // a thin sheen while the film drains
  float sea=mix(.25,.09,open_)+.07*A.a*(1.-open_)+.40*A.a*A.a*(.55+.45*open_)+.16*smoothstep(0.,.6,chop)*(.4+.6*open_);
  float f=A.b, thick=smoothstep(.62,.98,f), net=smoothstep(1.02-.95*f,1.30-.80*f,web+.12);
  v=mix(damp,sea,water)+(.62*thick+.36*net*(1.-thick)*smoothstep(.03,.35,f));`);
  return { step, draw(t, env) { field.send(); draw(t, env, (u) => { gl.uniform1i(u("m"), 1); gl.uniform2f(u("cells"), cols, rows); }); } };
}

/* Night sea: the sea from above after dark, drawn in small lamps. Every lamp is lit by the slope of the water under it, so brightness runs smoothly from crest to trough. */
function night(gl) {
  return { step() {}, draw: plates(gl, `${SEA}
vec3 roll(vec2 p, float ang, float len, float late){ float f=6.2832/len; vec2 d=vec2(cos(ang),sin(ang)); float x=dot(d,p)*f-t*4.6*sqrt(f)+late, q=x+.45*sin(x); return vec3(.5+.5*cos(q),d*-sin(q)); }`, `
  vec2 p=a+bend(a,150.,420.)+bend(a+300.,44.,130.); float set=.55+.75*noise(a*.0026+vec2(-t*.05,-t*.03));
  vec3 W=roll(p,.95,300.,0.)*set+roll(p*1.01+40.,.35,190.,2.)*.55*(1.5-set)+roll(p,1.45,118.,4.)*.34+roll(p,.75,66.,1.)*.17*set; W/=1.75;
  float face=dot(W.yz,vec2(-.62,-.78)), high=W.x;
  // Moonlight lies in a broad, wandering sheet over all of it.
  float moon=.45+.75*smoothstep(.25,.75,noise(a*.0017+vec2(t*.022,-t*.017)+20.));
  v=clamp((.07+.80*high*high+.62*smoothstep(-.25,.75,face)*high)*moon+.30*pow(max(0.,face),3.),0.,1.); w2=high;`, `
  float d=length(e)*P, r=1.5+2.35*sqrt(v), lamp=smoothstep(r+.5/ppc,r-.5/ppc,d), halo=exp(-d*d*.05)*v;
  show(mix(mix(bg*.60,sheen,.05+.50*halo+.20*w2),metal(.20+.80*v),lamp*(.25+.75*smoothstep(0.,.35,v))));`) };
}

/*
 * Starlings: a real flock in 3D, after the StarDisplay model (Hildenbrandt, Carere & Hemelrijk 2010).
 * Every bird keeps nearly the same speed, follows its seven nearest neighbours, banks into turns and is drawn back over the roost. No path is set:
 * the folds come from the birds. Bands are what they are in nature: a roll, copied from bird to bird, that shows more wing.
 */
function starlings(gl, w, h, ppc, random, close) {
  const cols = Math.ceil(w / PLATE), rows = Math.ceil(h / PLATE), sum = new Float32Array(cols * rows), soft = new Float32Array(cols * rows), pixels = new Uint8Array(cols * rows);
  const tex = texture(gl, gl.NEAREST), N = close ? 2600 : 3200, K = 7, DT = 1 / 30, span = Math.max(w, h * 1.3);
  // The flock lives in its own space, much larger than the screen, and never knows where the screen ends.
  const zoom = close ? Math.max(1.25, span / 760) : Math.max(.55, span / 1250), V = close ? 58 : 80, NEAR = close ? 34 : 46, C = close ? 34 : 44, BOX = 900;
  const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), VX = new Float32Array(N), VY = new Float32Array(N), VZ = new Float32Array(N);
  const bank = new Float32Array(N), roll = new Float32Array(N).fill(9), delay = new Float32Array(N), nb = new Int16Array(N * K).fill(-1);
  const gx = Math.ceil(2 * BOX / C), gy = gx, gz = gx, head = new Int16Array(gx * gy * gz), next = new Int16Array(N), found = new Float32Array(K);
  const cell = (v) => Math.max(0, Math.min(gx - 1, ((v + BOX) / C) | 0));
  for (let i = 0; i < N; i++) {
    const a = random() * 6.2832, b = Math.acos(2 * random() - 1), r = Math.cbrt(random()) * (close ? 190 : 270);
    X[i] = 1.5 * r * Math.sin(b) * Math.cos(a); Y[i] = .6 * r * Math.cos(b); Z[i] = r * Math.sin(b) * Math.sin(a);
    VX[i] = V * .9; VY[i] = V * .1 * (random() - .5); VZ[i] = V * .3;
  }
  let clock = random() * 100, tick = 0, alarm = 5, lookX = 0, lookY = 0, goX = 0, goY = 0;
  function neighbours(i) {
    const cx = cell(X[i]), cy = cell(Y[i]), cz = cell(Z[i]), at = i * K; let n = 0, seen = 0;
    found.fill(Infinity); for (let k = 0; k < K; k++) nb[at + k] = -1;
    for (let c = 0; c < 27 && seen < 150; c++) {
      const o = ORDER[c], x = cx + o[0], y = cy + o[1], z = cz + o[2]; if (x < 0 || y < 0 || z < 0 || x >= gx || y >= gy || z >= gz) continue;
      for (let j = head[(z * gy + y) * gx + x]; j >= 0; j = next[j]) {
        if (j === i) continue; seen++;
        const dx = X[j] - X[i], dy = Y[j] - Y[i], dz = Z[j] - Z[i], d = dx * dx + dy * dy + dz * dz; if (d >= found[K - 1]) continue;
        let k = K - 1; while (k > 0 && found[k - 1] > d) { found[k] = found[k - 1]; nb[at + k] = nb[at + k - 1]; k--; } found[k] = d; nb[at + k] = j; n++;
      }
    }
  }
  function move() {
    clock += DT; tick++;
    head.fill(-1);
    for (let i = 0; i < N; i++) { const c = (cell(Z[i]) * gy + cell(Y[i])) * gx + cell(X[i]); next[i] = head[c]; head[c] = i; }
    for (let i = tick % 4; i < N; i += 4) neighbours(i);
    // They like the air above the roost, but there is no edge: the further out, the more a bird leans towards home, so the flock wheels round in long curves.
    const home = close ? 260 : 420, mx = Math.sin(clock * .11), my = Math.cos(clock * .083), mz = Math.sin(clock * .067 + 2); let gxs = 0, gys = 0;
    if ((alarm -= DT) < 0) { // now and then one bird startles, and the roll runs through the flock
      alarm = 7 + 12 * random(); let edge = 0, best = -Infinity; const a = random() * 6.2832, c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < N; i++) { const q = X[i] * c + Y[i] * s; if (q > best) { best = q; edge = i; } }
      if (roll[edge] > 3) { roll[edge] = 0; delay[edge] = .12; }
    }
    for (let i = 0; i < N; i++) {
      let cx = 0, cy = 0, cz = 0, ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0, n = 0, wake = false;
      for (let k = i * K; k < i * K + K; k++) {
        const j = nb[k]; if (j < 0) break; n++;
        const dx = X[j] - X[i], dy = Y[j] - Y[i], dz = Z[j] - Z[i], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + .01;
        cx += dx; cy += dy; cz += dz; ax += VX[j]; ay += VY[j]; az += VZ[j];
        if (d < NEAR) { const p = (NEAR - d) / (NEAR * d); sx -= dx * p; sy -= dy * p; sz -= dz * p; }
        if (roll[j] > delay[j] && roll[j] < .5) wake = true;
      }
      if (n) { ax = ax / n - VX[i]; ay = ay / n - VY[i]; az = az / n - VZ[i]; cx /= n; cy /= n; cz /= n; }
      const ox = X[i], oy = Y[i], oz = Z[i], out = Math.sqrt(ox * ox + oy * oy * 3 + oz * oz), lean = 30 * out / (home + out) + Math.max(0, out - home) * .10, len = out + 1;
      // Slow currents that differ from place to place pull the flock apart and fold it.
      const wx = 15 * Math.sin(oy * .011 + clock * .23 + mx * 2) + 9 * Math.sin(oz * .017 - clock * .19), wy = 11 * Math.sin(ox * .010 - clock * .21 + my * 2) + 6 * Math.sin(oz * .014 + clock * .27), wz = 15 * Math.sin(ox * .012 + clock * .17 + mz * 2) + 8 * Math.sin(oy * .02 - clock * .25);
      gxs += ox; gys += oy;
      let fx = ax * 1.9 + cx * .7 + sx * 95 - lean * ox / len + wx, fy = ay * 1.9 + cy * .7 + sy * 95 - 1.7 * lean * oy / len + wy - VY[i] * .16, fz = az * 1.9 + cz * .7 + sz * 95 - lean * oz / len + wz;
      if (n < 3) { fx -= ox * .5; fy -= oy * .5; fz -= oz * .5; }
      const v = Math.sqrt(VX[i] * VX[i] + VY[i] * VY[i] + VZ[i] * VZ[i]) + .01, along = (fx * VX[i] + fy * VY[i] + fz * VZ[i]) / (v * v);
      fx -= along * VX[i]; fy -= along * VY[i]; fz -= along * VZ[i]; // only turning; speed is kept
      const f = Math.sqrt(fx * fx + fy * fy + fz * fz), most = 130, q = f > most ? most / f : 1;
      bank[i] += (Math.min(1, f / 95) - bank[i]) * .10;
      fy += bank[i] * 5;                                        // a banking bird sinks a little
      VX[i] += fx * q * DT + (random() - .5) * 2.4; VY[i] += fy * q * DT + (random() - .5) * 1.6; VZ[i] += fz * q * DT + (random() - .5) * 2.4;
      const u = (V + (v - V) * .9) / (Math.sqrt(VX[i] * VX[i] + VY[i] * VY[i] + VZ[i] * VZ[i]) + .01); VX[i] *= u; VY[i] *= u; VZ[i] *= u;
      X[i] += VX[i] * DT; Y[i] += VY[i] * DT; Z[i] += VZ[i] * DT;
      roll[i] += DT; if (wake && roll[i] > 4) { roll[i] = 0; delay[i] = .11 + .09 * random(); }
    }
    // The eye follows loosely, like someone turning their head.
    const tx = gxs / N, ty = gys / N, k = close ? 1.1 : .10; goX += ((tx - lookX) * k - goX) * DT * 1.6; goY += ((ty - lookY) * k - goY) * DT * 1.6; lookX += goX * DT; lookY += goY * DT;
  }
  const spread = (x, y, v) => {
    x = x / PLATE - .5; y = y / PLATE - .5; const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; if (ix < 0 || iy < 0 || ix >= cols - 1 || iy >= rows - 1) return;
    const o = iy * cols + ix; sum[o] += (1 - fx) * (1 - fy) * v; sum[o + 1] += fx * (1 - fy) * v; sum[o + cols] += (1 - fx) * fy * v; sum[o + cols + 1] += fx * fy * v;
  };
  for (let i = 0; i < 240; i++) move();
  let owed = 0; const MORE = close ? 7 : 4, own = Float32Array.from({ length: N }, random);
  const draw = plates(gl, "uniform sampler2D m; uniform vec2 flock, look;", `
  float n=texture2D(m,(floor(a/P)+.5)/flock).r;
  v=.11+.10*noise((a+look)*.0028+vec2(t*.02,-t*.015))+.05*smoothstep(0.,1.,a.y/scene.y)+.84*n;`);
  return {
    step(dt) { owed = Math.min(owed + dt, .1); while (owed >= DT - 1e-4) { move(); owed -= DT; } },
    draw(t, env) {
      sum.fill(0);
      for (let i = 0; i < N; i++) {
        const r = roll[i], turned = r < .75 ? Math.sin(Math.PI * r / .75) ** 2 : 0, far = zoom * (1 + Z[i] / 1500), v = (.34 + .55 * bank[i] + 1.15 * turned) * (1 + Z[i] / 1500);
        const x = w / 2 + (X[i] - lookX) * far, y = h * .5 + (Y[i] - lookY) * far; spread(x, y, v);
        if (x > -60 && y > -60 && x < w + 60 && y < h + 60) for (let k = 0; k < MORE; k++) { const j = nb[i * K + k % K]; if (j >= 0) { const q = .22 + .56 * ((k * .618 + own[i]) % 1), side = (((k * .383 + own[i] * 3) % 1) - .5) * 16 * zoom; spread(x + (X[j] - X[i]) * far * q + side, y + (Y[j] - Y[i]) * far * q - side * .6, v * .8); } } // birds between the ones we follow
      }
      const k = close ? 1.35 : 1.25;
      for (let i = 0; i < sum.length; i++) { soft[i] += (sum[i] * k - soft[i]) * .42; pixels[i] = 255 * (1 - Math.exp(-soft[i] * .23)); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, cols, rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, pixels);
      draw(t, env, (u) => { gl.uniform1i(u("m"), 0); gl.uniform2f(u("flock"), cols, rows); gl.uniform2f(u("look"), lookX * zoom * .5, lookY * zoom * .5); });
    },
    birds: { X, Y, Z, N, roll },
  };
}
// The 27 cells around a bird, nearest first.
const ORDER = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

/* ---- Hall: a vast, plain hall with tall slots of sun, and dust in the light. Everything is worked out per pixel, no model ---- */
function hall(gl) {
  return { still: true, step() {}, draw: screen(gl, `
const float NOW=60.;
const float X=7., TOP=23., END=150., GAP=17.;
// Light through the tall slots in the left wall; blur grows with distance from the slot.
float slot(float y, float z, float blur){ float q=abs(mod(z+4.,GAP)-GAP*.5); return smoothstep(1.7+blur,1.7-blur,q)*smoothstep(6.-blur,6.+blur,y)*smoothstep(19.+blur,19.-blur,y); }
float sunAt(vec3 p, vec3 sun){ float k=(p.x+X)/sun.x; vec3 q=p-sun*k; return slot(q.y,q.z,.05+k*.030); }
void main(){
  vec2 s=here(); float H=max(scene.y,scene.x*.60);
  vec3 o=vec3(1.6,2.6,0.), d=normalize(vec3((s.x-scene.x*.54)/H,(scene.y*.57-s.y)/H,.78));
  // The sun moves so slowly that you only notice it has moved.
  vec3 sun=normalize(vec3(.80,-.76-.16*sin(NOW*.021),.30+.42*sin(NOW*.016+.6)));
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
  float beam=0., j=hash(gl_FragCoord.xy); const int N=40;
  for(int i=0;i<N;i++){ float q=min(k,95.)*(float(i)+j)/float(N); vec3 r=o+d*q; float dust=.45+1.1*noise(vec2(r.x*.5+r.z*.32-NOW*.05,r.y*.38+NOW*.035)+r.z*.1); beam+=sunAt(r,sun)*dust*exp(-q*.014); }
  beam/=float(N); v+=beam*1.5; v=mix(v,.46+.5*beam,haze*.62);
  v+=.10*exp(-length((p.xy-vec2(0.,6.))*vec2(.22,.10))*2.)*step(kz-.01,k);
  v+=(hash(floor(s*1.5))-.5)*.016;
  show(metal(v));
}`) };
}

/* ---- Ashes: grains lifting off the ground and thinning into the dark ---- */
function ashes(gl, w, h) {
  // The cloud they ride on is soft, so it is worked out in a small picture and only the grains are drawn at full size.
  const K = 6, W = Math.ceil(w / K), H = Math.ceil(h / K), small = program(gl, `${HEAD}
mat2 turn(float a){ float c=cos(a), q=sin(a); return mat2(c,-q,q,c); }
float cloud(vec2 p){ return .42*noise(turn(.7)*p)+.28*noise(turn(1.9)*p*1.6+7.)+.18*noise(turn(2.7)*p*3.1+3.)+.12*noise(turn(.3)*p*6.+11.); }
void main(){ vec2 p=here()*.0042, bend=vec2(cloud(p*.8+vec2(t*.03,0.)),cloud(p*.8+vec2(5.,t*.035)))-.5;
  gl_FragColor=vec4(clamp((cloud(p*vec2(.8,1.)+bend*1.7+vec2(-t*.045,t*.05))-.2)/.6+(hash(gl_FragCoord.xy+fract(t)*60.)-.5)/255.,0.,1.),noise(p*.5+t*.01),0.,1.); }`);
  const tex = texture(gl, gl.LINEAR), fb = gl.createFramebuffer(), quad = gl.createBuffer();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const draw = screen(gl, `uniform sampler2D m; uniform vec2 room;
// One layer of grains; each sits still in its layer and brightens as the cloud goes through it.
float grains(vec2 s, float size, vec2 go, float salt, float thick){
  vec2 q=(s+go*t)/size, i=floor(q); float own=hash(i+salt+51.); if(own<1.-thick) return 0.;
  vec2 o=vec2(hash(i+salt),hash(i+salt+17.))*.6+.2; float d=length(q-i-o);
  return smoothstep(1.-thick,1.-thick*.35,own)*smoothstep(.40,.12,d)*(.45+.55*hash(i+salt+80.)); }
void main(){
  vec2 s=here(); float y=s.y/scene.y; vec4 A=texture2D(m,vec2(s.x,room.y-s.y)/room); float c=.2+.6*A.r, low=smoothstep(.02,.95,y+.55*(c-.5));
  float body=low*low*(.35+1.3*smoothstep(.33,.68,c)), thick=clamp(.015+.85*body,0.,.85), v=.05+.40*body*(.55+.6*c)+.06*A.g;
  v+=.42*grains(s,2.1,vec2(-5.,4.),1.,thick)*(.35+.65*body)+.55*grains(s,3.6,vec2(-9.,7.),30.,thick*.40)*(.4+.6*body)+.75*grains(s,6.5,vec2(-14.,11.),60.,.010+.05*body);
  show(metal(v));
}`);
  return { step() {}, draw(t, env) {
    gl.useProgram(small.p); common(gl, small.u, { ...env, ppc: 1 / K }, t); gl.uniform1f(small.u("tall"), H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    draw(t, env, (u) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u("m"), 0); gl.uniform2f(u("room"), W * K, H * K); });
  } };
}

/* ---- Dust: motes everywhere in the air of a room, carried by small draughts. A few are close to the eye and out of focus ---- */
function dust(gl, w, h, ppc, random) {
  const blow = air(w, h, random, { base: 5, gusts: 3, push: 34, swirl: 95, size: 130 }), N = Math.round(Math.min(9000, Math.max(1100, w * h / 210))), F = 5, data = new Float32Array(N * F);
  const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), VX = new Float32Array(N), VY = new Float32Array(N), own = new Float32Array(N), A = 40, W = w + 2 * A, H = h + 2 * A;
  for (let i = 0; i < N; i++) { X[i] = random() * W; Y[i] = random() * H; Z[i] = random() ** 3.2; own[i] = random(); }
  let clock = 0;
  function step(dt) {
    blow.step(dt); clock += dt;
    for (let i = 0; i < N; i++) { // near motes cross the eye faster; each also wanders a little by itself
      const k = .65 + 1.5 * Z[i], q = own[i] * 40, x = X[i], y = Y[i], keep = 1 - dt * (3.2 - 1.6 * own[i]);
      const wx = blow.x(x, y) * k + 5 * Math.sin(clock * (.5 + own[i]) + q), wy = blow.y(x, y) * k + 5 * Math.cos(clock * (.4 + own[i] * .8) + q * 1.7) + 1.4;
      VX[i] = wx + (VX[i] - wx) * keep; VY[i] = wy + (VY[i] - wy) * keep; X[i] = (x + VX[i] * dt + W) % W; Y[i] = (y + VY[i] * dt + H) % H;
    }
  }
  for (let i = 0; i < 200; i++) blow.step(1 / 30);
  const LIGHT = `float light(vec2 s, vec2 room, float t){ float q=(s.x*.80-s.y*.60)/max(room.x,room.y); return .34+.62*exp(-pow((q-.20-.03*sin(t*.05))*4.2,2.))+.24*exp(-pow((q+.24)*6.,2.)); }`;
  const back = screen(gl, `${LIGHT} void main(){ vec2 s=here(); show(metal(.05+.24*light(s,scene,t)*(.8+.4*noise(s*.003+vec2(t*.02,-t*.015))))); }`);
  const motes = program(gl, `${HEAD}varying vec3 a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(metal(a.x),a.y*smoothstep(1.,1.-a.z,d)); }`, `
precision highp float; attribute vec2 q; attribute vec3 own; varying vec3 a; uniform vec2 scene; uniform float ppc, t; ${LIGHT}
void main(){ float z=own.x, l=light(q,scene,t), tumble=.5+.5*sin(t*(.5+1.7*own.y)+own.z*40.), near=smoothstep(.45,1.,z);
  a=vec3(.52+.55*l*(.55+.45*tumble),min(1.,(.40+.80*tumble*tumble)*l*1.5)*mix(1.,.24,near),mix(.55,.95,near));
  gl_Position=vec4(q.x/scene.x*2.-1.,1.-q.y/scene.y*2.,0.,1.); gl_PointSize=(1.9+2.4*z+12.*near*near+1.1*own.y)*ppc; }`);
  gl.useProgram(motes.p); const buffer = gl.createBuffer(), at = gl.getAttribLocation(motes.p, "own");
  return { step, draw(t, env) {
    back(t, env); for (let i = 0; i < N; i++) { const o = i * F; data[o] = X[i] - A; data[o + 1] = Y[i] - A; data[o + 2] = Z[i]; data[o + 3] = own[i]; data[o + 4] = (own[i] * 7.31) % 1; }
    gl.useProgram(motes.p); common(gl, motes.u, env, t); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, F * 4, 0); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 3, gl.FLOAT, false, F * 4, 8);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.POINTS, 0, N); gl.disable(gl.BLEND); gl.disableVertexAttribArray(at);
  } };
}

/* ---- Rock: folded stone in the dark, and a low light from one side. A still picture: carved once, lit once ---- */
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
  // The light sits just above the surface.
  vec2 at=scene*vec2(.10,.16); vec3 to=vec3(at-s,min(scene.x,scene.y)*.34); float far=length(to)/length(scene); to=normalize(to);
  float lit=max(0.,dot(n,to)), wet=pow(max(0.,dot(n,normalize(to+vec3(0.,0.,1.)))),26.), ridge=smoothstep(.52,.86,A.b), pit=smoothstep(.15,.5,A.b);
  float fall=1./(1.+4.*far*far), v=.06+(.09+.78*lit*fall)*(.35+.65*pit)+.42*ridge*lit*fall+.34*wet*ridge*fall;
  v+=(hash(floor(s*1.4))-.5)*.02*(1.+2.*lit);
  show(metal(v));
}`);
  return { still: true, step() {}, draw: (t, env) => draw(t, env, (u) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u("m"), 0); }) };
}

export const ARTS = {
  wind: { set: "Plates", name: "Wind", say: "Moving air: gusts, curls and calm patches.", make: wind },
  clouds: { set: "Plates", name: "Clouds", say: "Slow heaps that form, roll over and thin away.", make: clouds },
  near: { set: "Birds", name: "Close", say: "Starlings, from close by. The view drifts along with them.", make: (gl, w, h, ppc, random) => starlings(gl, w, h, ppc, random, true) },
  wide: { set: "Birds", name: "Whole sky", say: "Starlings over the whole sky, leaving the screen and coming back.", make: (gl, w, h, ppc, random) => starlings(gl, w, h, ppc, random, false) },
  beach: { set: "Sea", name: "Beach", say: "Waves running up the sand, leaving foam, and sliding back.", make: beach },
  ruffled: { set: "Sea", name: "Ruffled", say: "A breeze on open water, and light glancing off the small waves.", make: ruffled },
  night: { set: "Sea", name: "Night sea", say: "Long waves after dark, in small lamps.", make: night },
  dust: { set: "Air", name: "Dust", say: "Motes everywhere, wandering through the light.", make: dust },
  ashes: { set: "Air", name: "Ashes", say: "Grains lifting off the ground into the dark.", make: ashes },
  rock: { set: "Still", name: "Rock", say: "Folded stone in low light. Drawn once.", make: rock },
  hall: { set: "Still", name: "Hall", say: "A huge quiet hall. Drawn once.", make: hall },
};
