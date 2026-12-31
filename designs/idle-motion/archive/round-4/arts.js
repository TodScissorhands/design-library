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

/* ---- Ocean: straight from above, flat across the whole wall. Three ways to see the same water. ---- */
const SEA = `
// One train of waves: x is the height (sharp crests, wide troughs), yz the slope. Long waves run faster, as real ones do.
vec3 train(vec2 p, float ang, float len, float late){ float f=6.2832/len; vec2 d=vec2(cos(ang),sin(ang)); float x=dot(d,p)*f-t*2.9*sqrt(f)+late, w=exp(1.4*(sin(x)-1.)); return vec3(w,d*w*cos(x)*1.4); }
vec2 bend(vec2 p, float far, float size){ return far*(vec2(noise(p/size+vec2(t*.020,3.)),noise(p/size+vec2(9.,-t*.017)))-.5); }`;
/* Swell: long waves from a far storm, crossed by a second, older swell. */
function swell(gl) {
  return { step() {}, draw: plates(gl, SEA, `
  vec2 p=a+bend(a,120.,380.)+bend(a+500.,26.,95.); float set=noise(a*.0024+vec2(-t*.030,-t*.022)), set2=noise(a*.0030+vec2(t*.012,-t*.035)+40.);
  vec3 A=train(p,.62,185.,0.)*(.45+.95*set), B=train(p+30.,1.55,270.,2.)*(.25+.75*set2), C=train(p*1.02,.20,88.,4.)*(.10+.38*set2), W=A+B*.62+C*.55;
  float face=dot(W.yz,vec2(-.80,-.60)), high=W.x; // light from the upper left
  v=.13+.17*high+.42*smoothstep(-.05,.85,face)+.24*smoothstep(.95,1.6,high)-.10*smoothstep(0.,.6,-face);`) };
}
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
/* Foam: crests that whiten as they pass, and the lace they leave behind, thinning until it is gone. */
function foam(gl) {
  return { step() {}, draw: plates(gl, `${SEA}
float lace(vec2 p){ return 1.-abs(2.*noise(p*.030)-1.)*.62-abs(2.*noise(vec2(p.x*.6-p.y*.8,p.x*.8+p.y*.6)*.062+7.)-1.)*.38; }
float wake(vec2 a, float ang, float len, float speed, float late, out float crest){
  vec2 d=vec2(cos(ang),sin(ang)), p=a+bend(a+late*90.,150.,330.)+bend(a+late*40.,30.,90.); float x=dot(d,p)/len-t*speed/len+late, turn=floor(x), since=1.-(x-turn);
  since=mod(since,1.); float along=dot(vec2(-d.y,d.x),p), here_=smoothstep(.42,.74,noise(vec2(along*.0052+turn*7.3,turn*3.1+late))); // only stretches of a crest break
  crest=exp(-min(since,1.-since)*13.);
  float front=smoothstep(0.,.035,since), old=since*1.15, web=smoothstep(.40+.52*old,.80+.32*old,lace(a+d*since*22.+turn*37.));
  return here_*front*smoothstep(1.,.75,since)*(web*exp(-since*1.7)+.75*exp(-since*22.)); }`, `
  float c1, c2, f=wake(a,.70,300.,27.,.0,c1), g=wake(a,1.18,430.,21.,.37,c2);
  v=.11+.08*noise(a*.006+vec2(-t*.03,t*.01))+.13*c1+.09*c2+.62*max(f,g*.85);`) };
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

/*
 * Starlings: a real flock in 3D, after the StarDisplay model (Hildenbrandt, Carere & Hemelrijk 2010).
 * Every bird keeps nearly the same speed, follows its seven nearest neighbours, banks into turns and is drawn back over the roost. No path is set:
 * the folds come from the birds. Bands are what they are in nature: a roll, copied from bird to bird, that shows more wing.
 */
function starlings(gl, w, h, ppc, random) {
  const cols = Math.ceil(w / PLATE), rows = Math.ceil(h / PLATE), sum = new Float32Array(cols * rows), soft = new Float32Array(cols * rows), pixels = new Uint8Array(cols * rows);
  const tex = texture(gl, gl.NEAREST), room = Math.min(w, h * 1.25), S = Math.max(.62, room / 900), N = 2100, K = 7, V = 82 * S, NEAR = 36 * S, DT = 1 / 30;
  const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), VX = new Float32Array(N), VY = new Float32Array(N), VZ = new Float32Array(N);
  const bank = new Float32Array(N), roll = new Float32Array(N).fill(9), delay = new Float32Array(N), nb = new Int16Array(N * K).fill(-1);
  const C = 34 * S, M = 260 * S, gx = Math.ceil((w + 2 * M) / C), gy = Math.ceil((h + 2 * M) / C), gz = Math.ceil(2 * 340 * S / C), head = new Int16Array(gx * gy * gz), next = new Int16Array(N), found = new Float32Array(K);
  const cell = (v, off, n) => Math.max(0, Math.min(n - 1, ((v + off) / C) | 0));
  for (let i = 0; i < N; i++) {
    const a = random() * 6.2832, b = Math.acos(2 * random() - 1), r = Math.cbrt(random()) * 165 * S;
    X[i] = w * .42 + 1.5 * r * Math.sin(b) * Math.cos(a); Y[i] = h * .45 + .6 * r * Math.cos(b); Z[i] = r * Math.sin(b) * Math.sin(a);
    VX[i] = V * .9; VY[i] = V * .1 * (random() - .5); VZ[i] = V * .3;
  }
  let clock = random() * 100, tick = 0, alarm = 5;
  function neighbours(i) {
    const cx = cell(X[i], M, gx), cy = cell(Y[i], M, gy), cz = cell(Z[i], 340 * S, gz), at = i * K; let n = 0, seen = 0;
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
    for (let i = 0; i < N; i++) { const c = (cell(Z[i], 340 * S, gz) * gy + cell(Y[i], M, gy)) * gx + cell(X[i], M, gx); next[i] = head[c]; head[c] = i; }
    for (let i = tick % 4; i < N; i += 4) neighbours(i);
    // The roost they stay above wanders slowly; its edge is what makes them turn.
    const rx = w * (.5 + .08 * Math.sin(clock * .071)), ry = h * (.47 + .06 * Math.sin(clock * .13 + 1)), rz = 60 * S * Math.sin(clock * .11), wide = Math.min(w * .23, h * .50), tall = h * .235, deep = 170 * S;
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
      const ox = X[i] - rx, oy = Y[i] - ry, oz = Z[i] - rz, out = Math.sqrt((ox * ox) / (wide * wide) + (oz * oz) / (deep * deep)), pull = Math.max(0, out - .45) * 74 * S, len = Math.hypot(ox, oz) + 1;
      const up = Math.max(0, Math.abs(oy) / tall - .25) ** 2 * 60 * S * Math.sign(oy);
      let fx = ax * 1.9 + cx * .65 + sx * 95 * S - pull * ox / len, fy = ay * 1.9 + cy * .65 + sy * 95 * S - up - VY[i] * .10, fz = az * 1.9 + cz * .65 + sz * 95 * S - pull * oz / len;
      if (n < 3) { fx -= ox * .5; fy -= oy * .5; fz -= oz * .5; }
      const v = Math.sqrt(VX[i] * VX[i] + VY[i] * VY[i] + VZ[i] * VZ[i]) + .01, along = (fx * VX[i] + fy * VY[i] + fz * VZ[i]) / (v * v);
      fx -= along * VX[i]; fy -= along * VY[i]; fz -= along * VZ[i]; // only turning; speed is kept
      const f = Math.sqrt(fx * fx + fy * fy + fz * fz), most = 150 * S, q = f > most ? most / f : 1;
      bank[i] += (Math.min(1, f / (105 * S)) - bank[i]) * .10;
      fy += bank[i] * 5 * S;                                        // a banking bird sinks a little
      VX[i] += fx * q * DT + (random() - .5) * 2.4 * S; VY[i] += fy * q * DT + (random() - .5) * 1.6 * S; VZ[i] += fz * q * DT + (random() - .5) * 2.4 * S;
      const u = (V + (v - V) * .9) / (Math.sqrt(VX[i] * VX[i] + VY[i] * VY[i] + VZ[i] * VZ[i]) + .01); VX[i] *= u; VY[i] *= u; VZ[i] *= u;
      X[i] += VX[i] * DT; Y[i] += VY[i] * DT; Z[i] += VZ[i] * DT;
      roll[i] += DT; if (wake && roll[i] > 4) { roll[i] = 0; delay[i] = .11 + .09 * random(); }
    }
  }
  const spread = (x, y, v) => {
    x = x / PLATE - .5; y = y / PLATE - .5; const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; if (ix < 0 || iy < 0 || ix >= cols - 1 || iy >= rows - 1) return;
    const o = iy * cols + ix; sum[o] += (1 - fx) * (1 - fy) * v; sum[o + 1] += fx * (1 - fy) * v; sum[o + cols] += (1 - fx) * fy * v; sum[o + cols + 1] += fx * fy * v;
  };
  for (let i = 0; i < 240; i++) move();
  let owed = 0;
  const draw = plates(gl, "uniform sampler2D m; uniform vec2 flock;", `
  float n=texture2D(m,(floor(a/P)+.5)/flock).r;
  v=.11+.10*noise(a*.0028+vec2(t*.02,-t*.015))+.05*smoothstep(0.,1.,a.y/scene.y)+.84*n;`);
  return {
    step(dt) { owed = Math.min(owed + dt, .1); while (owed >= DT - 1e-4) { move(); owed -= DT; } },
    draw(t, env) {
      sum.fill(0);
      for (let i = 0; i < N; i++) {
        const r = roll[i], turned = r < .75 ? Math.sin(Math.PI * r / .75) ** 2 : 0, near = 1 + Z[i] / (1300 * S), v = (.34 + .55 * bank[i] + 1.15 * turned) * near;
        const x = w / 2 + (X[i] - w / 2) * near, y = h / 2 + (Y[i] - h / 2) * near; spread(x, y, v);
        for (let k = 0; k < 3; k++) { const j = nb[i * K + k * 2]; if (j >= 0) { const q = .33 + .17 * k; spread(x + (X[j] - X[i]) * q, y + (Y[j] - Y[i]) * q, v * .8); } } // birds between the ones we follow
      }
      const k = 1.05 * (S * S);
      for (let i = 0; i < sum.length; i++) { soft[i] += (sum[i] * k - soft[i]) * .42; pixels[i] = 255 * (1 - Math.exp(-soft[i] * .23)); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, cols, rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, pixels);
      draw(t, env, (u) => { gl.uniform1i(u("m"), 0); gl.uniform2f(u("flock"), cols, rows); });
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

/* ---- Sandfall: a curtain of fine sand coming down through the light, in long brushed streaks ---- */
function sandfall(gl) {
  return { step() {}, draw: screen(gl, `
float line(float x){ return fract(sin(x*12.9898)*43758.5453); }
float thread(float x, float w){ x/=w; float i=floor(x), f=x-i; f=f*f*(3.-2.*f); return mix(line(i),line(i+1.),f); }
void main(){
  vec2 s=here(); float x=s.x+9.*(noise(vec2(s.x*.004,s.y*.0022-t*.03))-.5), y=s.y/scene.y;
  float fine=thread(x,1.6), mid=thread(x+300.,11.), broad=noise(vec2(x*.010+t*.010,t*.02));
  // Soft veils, each sinking slowly at its own pace.
  float fall=noise(vec2(x*.030,s.y*.0042-t*(.10+.05*mid)))*.62+noise(vec2(x*.13+40.,s.y*.010-t*(.20+.10*mid)))*.38;
  float sway=noise(vec2(s.x*.0019+t*.012,t*.02)), light=1.-smoothstep(.15,1.35,y+.30*(sway-.5));
  float v=.17+light*(.11+.30*broad+.26*smoothstep(.25,.85,fall)+.055*(fine-.5))+.03*fine;
  vec2 g=floor(vec2(s.x*1.1,(s.y-t*9.)*1.1)); v+=.16*smoothstep(.996,1.,hash(g))*(.3+.7*light); // a few loose grains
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

export const ARTS = {
  wind: { set: "Plates", name: "Wind", say: "Gusts crossing the wall.", make: wind },
  night: { set: "Plates", name: "Night sea", say: "Tiny lights waking where the currents fold.", make: night },
  starlings: { set: "Plates", name: "Starlings", say: "Two thousand birds, each following its seven nearest. Now and then a roll runs through them.", make: starlings },
  swell: { set: "Ocean", name: "Swell", say: "The sea from straight above: long waves, crossed by an older swell.", make: swell },
  ruffled: { set: "Ocean", name: "Ruffled", say: "A breeze on the water, and light glancing off the small waves.", make: ruffled },
  foam: { set: "Ocean", name: "Foam", say: "Crests whiten as they pass and leave lace that slowly thins away.", make: foam },
  sandfall: { set: "Sand", name: "Sandfall", say: "Thin veils of sand, sinking slowly.", make: sandfall },
  dust: { set: "Sand", name: "Dust", say: "Grains lifting off the ground into the dark.", make: dust },
  rock: { set: "Sand", name: "Rock", say: "Folded stone, and a low light going slowly round it.", make: rock },
  hall: { set: "Still", name: "Hall", say: "A huge quiet hall. A still picture: it is drawn once.", make: hall },
};
