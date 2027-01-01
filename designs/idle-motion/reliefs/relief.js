/**
 * Metal wall reliefs: Mantle and Hollow. AGPL-3.0-only, like the rest of this folder.
 *
 *   const art = mountRelief(canvas, { piece: "mantle", metal: "steel" });
 *   art.wake(); art.setMetal("bronze"); art.destroy();
 *
 * The object is made once and never moves. Only the light moves.
 *
 *   1. form     a height map of the relief, and the direction its grooves run       (once)
 *   2. strands  Hair's strands, traced along that direction and cut into the metal  (once)
 *   3. shadow   how much of the low light each place sees, at half size             (four times a second)
 *   4. light    form + strands + shadow, then the metal's colours                   (each frame)
 *
 * The scene is always SCENE units large and is scaled to cover the whole screen, not the window. A
 * window shows it from the top-left corner, so resizing uncovers more and never rebuilds anything.
 */
const SCENE = [1600, 1000];
const METALS = {
  bronze: ["#EBCFA8", "#BD8A55", "#7A4F2A", "#2C190B"],
  copper: ["#F4CDB6", "#D98B62", "#9C4F2E", "#3E1A0D"],
  steel: ["#D6DEE6", "#8E9CAB", "#4D5A68", "#18202A"],
  graphite: ["#D3D5D8", "#8A8E93", "#3A3E43", "#040507"],
  // New shades, 1 January 2027: metals with a surface that time or heat has changed.
  verdigris: ["#D3E0D6", "#82A396", "#3D5C55", "#111F1E"],
  blued: ["#CBD5E6", "#7488AC", "#364663", "#0E1524"],
  rust: ["#EBC7B2", "#AD664C", "#5F3026", "#1C0F0D"],
  tempered: ["#EEDCB6", "#B08F86", "#504A68", "#131728"],
  silver: ["#FAFAFA", "#CDCDCE", "#8B8B8E", "#2F2F32"],
};

// ---- The two forms ------------------------------------------------------------------------
// form(p, id) returns the height; flow(p) the direction of the grooves. Strands stop where id changes.

const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y)*2.-1.; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
`;

const PIECES = {
  mantle: {
    centre: [680, 440],
    seed: 11, strand: [1.1, 1.8], length: [200, 700], groove: 0.47,
    light: t => ({
      az: -1.75 + 0.5 * Math.sin(t / 19), tan: 0.46 + 0.07 * Math.sin(t / 31 + 1),
      x: 640 + 380 * Math.sin(t / 23 + 0.4), y: 430 + 170 * Math.sin(t / 17 + 2), rx: 640, ry: 460, rot: 0.5,
    }),
    still: 14,
    glsl: `
// Everything hangs from one point beyond the top right corner and widens as it falls.
float spread(float x){ float X=max((1750.-x)/1750.,0.); return 90.+900.*X*X+260.*X; }
float psi(vec2 p){
  float X=(1750.-p.x)/1750.;
  float top=-330.+620.*sin(3.14159*clamp(pow(max(X,0.),1.15)*.86,0.,1.3));
  float v=(p.y-top)/spread(p.x);
  return v+.05*noise(vec2(p.x/980.+.37,v*1.3+4.))+.008*noise(p/260.+8.);
}
// Uneven widths: one enormous fold, with tight ones gathered beside it.
float ease(float v){ return v<1.?v:1.+.55*log(1.+(v-1.)/.55); }
float lay(float v){ v=ease(v); return 2.6*v+.56*sin(4.1*v+.4); }
float ridge(float f){ float r=f*f*(3.-2.*f); r=mix(f,r,.3); float q=pow(r,.76); return pow(max(sin(3.14159*q),0.),1.5); }
float form(vec2 p,out float id){ id=0.;
  float v=psi(p), w=spread(p.x), u=lay(v);
  float wide=w/max((lay(v+.01)-lay(v-.01))/.02,.3); wide=min(wide,mix(620.,9000.,smoothstep(1.3,2.,v))); // the cap gives the great fold its hard lower edge
  float i=floor(u), h=.50*wide*ridge(u-i)*(.75+.4*hash(vec2(i,3.)));
  float u2=u*3.+.5*noise(vec2(u*1.3,p.x/500.)), part=smoothstep(-.1,.7,noise(vec2(u*1.1+9.,p.x/520.)));
  h+=.085*wide*ridge(fract(u2))*part;
  h*=1.-smoothstep(1590.,1750.,p.x);                // past the pivot there is nothing to cast a shadow
  return h+90.*exp(-dot((p-vec2(360.,560.))/vec2(520.,380.),(p-vec2(360.,560.))/vec2(520.,380.)));
}
vec2 flow(vec2 p){ float e=2.; vec2 g=vec2(psi(p+vec2(e,0))-psi(p-vec2(e,0)),psi(p+vec2(0,e))-psi(p-vec2(0,e)));
  return normalize(vec2(g.y,-g.x)); }
`,
  },
  hollow: {
    centre: [720, 500],
    seed: 23, strand: [0.8, 1.2], length: [140, 520], groove: 0.3, burnish: 0.7, gain: 1.4,
    light: t => ({
      az: -2.45 + 0.55 * Math.sin(t / 21 + 0.6), tan: 0.54 + 0.06 * Math.sin(t / 29),
      x: 740 + 380 * Math.sin(t / 25 + 1.1), y: 470 + 170 * Math.sin(t / 18 + 0.3), rx: 700, ry: 480, rot: -0.4,
    }),
    still: 20,
    glsl: `
// Openings inside openings, broad on the left and crowded on the right. The last one runs out of the
// window, so the dark has no far side.
float size(int i){ return i==0?1330.:i==1?1050.:i==2?765.:i==3?625.:490.; }
float ell(vec2 p,int i){
  float k=float(i), R=size(i);
  vec2 c=i==0?vec2(1040.,560.):i==1?vec2(1150.,490.):i==2?vec2(1245.,440.):i==3?vec2(1300.,395.):vec2(1345.,370.);
  vec2 q=rot(.42+.13*sin(k*2.1))*(p-c);
  float a=atan(q.y,q.x);
  q.y*=1.62; float r=length(q);
  r*=1.+.075*sin(a*2.+k*1.3)+.05*sin(a*3.-k*.9+1.)+.014*noise(p/190.+k);
  return r/R;
}
float form(vec2 p,out float id){
  float lv=0.; id=0.; float d1=ell(p,0);
  float h=90.*pow(smoothstep(1.5,1.,d1),1.6);
  for(int i=0;i<5;i++){
    float d=ell(p,i), e=(1.-d)*size(i); lv-=74.;
    float s;
    if(i<4){ float d2=ell(p,i+1); float r=smoothstep(1.7,1.,d2); s=lv+(i==1?165.:105.)*r*r; }
    else s=lv-700.*smoothstep(-10.,250.,e);
    h=mix(h,s,smoothstep(-9.,11.,e)); if(e>0.) id=float(i+1);
  }
  return h+8.*noise(p/260.);
}
vec2 flow(vec2 p){ float id; form(p,id); int i=int(min(id,4.)); float e=2.;
  vec2 g=vec2(ell(p+vec2(e,0),i)-ell(p-vec2(e,0),i),ell(p+vec2(0,e),i)-ell(p-vec2(0,e),i));
  // Brushed across each lip, not along it: lines that follow the rims read as the rings of a tree.
  float a=(mod(id,2.)<.5?1.25:1.05)+.12*noise(p/400.+id);
  return rot(a)*normalize(vec2(g.y,-g.x)+1e-6); }
`,
  },
};

// ---- Daylight and moonlight ------------------------------------------------------------------

/**
 * The light at a real moment, staged rather than true. The sun crosses from left to right between
 * sunrise and sunset, the moon between sunset and sunrise, and the hours are pushed apart: low and raking
 * in the morning and evening, high, wide and bright at noon, one narrow patch at night. It needs only the
 * clock: day length is that of 30 degrees north, and the moon is up every night, as bright as its phase.
 * `s` is the slow drift, in seconds, that keeps the light alive once it has arrived.
 */
function skyLight(piece, date, s) {
  const TAU = 2 * Math.PI, ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const year = date.getFullYear(), winter = Math.max(new Date(year, 0, 1).getTimezoneOffset(), new Date(year, 6, 1).getTimezoneOffset());
  const h = date.getHours() + date.getMinutes() / 60 + (date.getSeconds() + date.getMilliseconds() / 1000) / 3600 - (winter - date.getTimezoneOffset()) / 60;
  const day = (date - new Date(year, 0, 1)) / 864e5;
  const tilt = -0.409 * Math.cos((TAU * (day + 10)) / 365.25), half = (Math.acos(-Math.tan(0.5236) * Math.tan(tilt)) * 12) / Math.PI;
  const sun = (h - 12 + half) / (2 * half), isDay = sun >= 0 && sun <= 1;
  const along = isDay ? sun : ((h - 12 - half + 24) % 24) / (24 - 2 * half); // 0 at rising, 1 at setting
  const high = Math.sin(Math.PI * along);
  const age = (((date.getTime() / 864e5 - 10962.76) / 29.530588) % 1 + 1) % 1, full = 0.5 - 0.5 * Math.cos(TAU * age);
  // One light at a time: each fades out completely before the other appears, and the sky's glow fills the gap.
  const key = isDay ? (1.05 + 0.2 * high) * ease(0, 0.14, high) : (0.62 + 0.28 * full) * ease(0.02, 0.22, high);
  const fill = isDay ? 1.3 + 1.1 * high * high : 1.3 - 0.5 * ease(0, 0.4, high);
  const base = piece.light(0), side = (along - 0.5) * key;
  const [cx, cy] = piece.centre, wide = isDay ? 1 + 0.5 * high * high : 1 - 0.28 * ease(0, 0.4, high);
  return {
    az: Math.PI + 0.25 + (Math.PI - 0.85) * along + 0.09 * Math.sin(s / 19),
    tan: 0.34 + (isDay ? 0.3 : 0.16) * high * high + 0.03 * Math.sin(s / 27 + 1),
    x: cx + 420 * side + 170 * Math.sin(s / 23 + 0.4), y: cy + 110 * Math.sin(s / 17 + 2),
    rx: base.rx * wide, ry: base.ry * wide, rot: base.rot, key, fill, glow: [-0.45, -0.89],
  };
}

// ---- Shaders --------------------------------------------------------------------------------

// The form reaches past the window on every side, so what lies outside still casts its shadow in.
const MARGIN = 480;
const HEAD = `#version 300 es
#define MARGIN 480.
#define AT(p) (((p)+MARGIN)/vec2(textureSize(uForm,0)))
precision highp float; precision highp sampler2D;
`;
const QUAD = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;

const bakeForm = src => `${HEAD}${NOISE}${src}
uniform vec2 uSize; uniform float uCell; out vec4 o;
void main(){ vec2 p=gl_FragCoord.xy*uCell-MARGIN; float i,j; float h=form(p,i);
  o=vec4(h,(form(p+vec2(.8,0),j)-form(p-vec2(.8,0),j))/1.6,(form(p+vec2(0,.8),j)-form(p-vec2(0,.8),j))/1.6,i); }`;
const bakeFlow = src => `${HEAD}${NOISE}${src}
uniform vec2 uSize; uniform float uCell; out vec4 o;
void main(){ vec2 p=gl_FragCoord.xy*uCell; float i; form(p,i); o=vec4(flow(p),i,1.); }`;

const STRAND_V = `#version 300 es
in vec2 aPos; in vec4 aMix; uniform vec2 uSize; out vec3 v; out float vTone;
void main(){ gl_Position=vec4(aPos/uSize*2.-1.,0.,1.); v=aMix.xyz; vTone=aMix.w; }`;
const STRAND_F = `${HEAD}in vec3 v; in float vTone; out vec4 o;
void main(){ vec2 c=v.xy*v.z; o=vec4(c*.5+.5,vTone,1.-v.z*v.z); }`;

// The march reads blurrier heights further away, so shadows soften with distance as real ones do.
const SHADOW_F = `${HEAD}uniform sampler2D uForm; uniform vec2 uSize,uL; uniform float uTan,uCell; out vec4 o;
void main(){ vec2 p=gl_FragCoord.xy*uCell; float h=texture(uForm,AT(p)).r+1.5; float occ=0.;
  float t=5.+3.*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); // uneven starts hide the steps
 
  for(int i=0;i<84;i++){
    float q=textureLod(uForm,AT(p+uL*t),clamp(log2(t/120.),0.,1.)).r;
    occ=max(occ,((q-h-t*uTan)/(3.+t*.12)+.5)*(1.-smoothstep(560.,900.,t))); t=t*1.037+1.6; }
  float wide=0., mid=0.;                            // several taps, or the coarse levels show their grid
  for(int i=0;i<8;i++){ vec2 e=vec2(cos(float(i)*.7854),sin(float(i)*.7854));
    wide+=.125*textureLod(uForm,AT(p+52.*e),5.).r; mid+=.125*textureLod(uForm,AT(p+19.*e),3.5).r; }
  float ao=clamp(1.-max(wide-h,0.)/210.-max(mid-h,0.)/130.,0.,1.);
  o=vec4(1.-smoothstep(0.,1.,occ),ao,0.,1.); }`;

const SOFTEN_F = `${HEAD}uniform sampler2D uIn; out vec4 o;
void main(){ vec2 d=1.4/vec2(textureSize(uIn,0)), c=gl_FragCoord.xy/vec2(textureSize(uIn,0)); vec4 s=texture(uIn,c)*.2;
  for(int i=0;i<4;i++){ vec2 e=vec2(i<2?1.:-1.,i%2==0?1.:-1.); s+=.12*texture(uIn,c+e*d)+.08*texture(uIn,c+1.9*d*(i<2?vec2(e.y,0.):vec2(0.,e.y))); }
  o=s; }`;

const LIGHT_F = `${HEAD}uniform sampler2D uForm,uStrand,uShade,uNext,uRamp; uniform vec2 uSize,uL,uPool,uPoolR;
uniform vec2 uGlow; uniform float uBurnish,uKey,uFill,uGain,uMix,uTan,uPx,uGroove,uRot,uViewH; out vec4 o;
float grain(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  vec2 px=vec2(gl_FragCoord.x,uViewH-gl_FragCoord.y), p=px*uPx, uv=p/uSize;
  vec3 f=texture(uForm,AT(p)).xyz; vec4 s=texture(uStrand,uv); vec2 sh=mix(texture(uShade,uv).rg,texture(uNext,uv).rg,uMix);
  vec2 g=clamp(f.yz,-2.5,2.5)-uGroove*(s.rg*2.-1.);
  vec3 n=normalize(vec3(-g,1.));
  float key=max(dot(n,normalize(vec3(uL,uTan))),0.);
  float fill=max(dot(n,normalize(vec3(uGlow,.9))),0.);
  float c=cos(uRot),d=sin(uRot); vec2 q=p-uPool; q=vec2(c*q.x+d*q.y,-d*q.x+c*q.y)/uPoolR;
  float pool=exp(-pow(dot(q,q),1.25));
  float tone=mix(.9+.22*s.b,1.,uBurnish), cut=mix(.73+.27*s.a,1.,uBurnish), deep=1.-smoothstep(-430.,-840.,f.x);
  float satin=pow(max(dot(n,normalize(normalize(vec3(uL,uTan))+vec3(0.,0.,1.))),0.),14.);
  // Burnished metal: darker where it turns away, brighter where it faces the light.
  float face=.8*pow(key,1.5+.9*uBurnish)+(.5+.75*uBurnish)*satin*key;
  float i=(.13*(1.-.45*uBurnish)*uFill*fill*sh.g*(.35+.65*pool)+uKey*.95*face*sh.r*(.3+.7*sh.g)*pool)*tone*cut*deep*uGain;
  i=.03+.9*(1.-exp(-1.5*i));
  o=vec4(texture(uRamp,vec2(i+(grain(px)-.5)/190.,.5)).rgb,1.); }`;

// ---- Colour: the metal's four stops, blended in OKLCH -------------------------------------------

function rampPixels(hexes, n = 512) {
  const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const gam = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055);
  const stops = [...hexes].reverse().map(h => {
    const [r, g, b] = [1, 3, 5].map(k => lin(parseInt(h.slice(k, k + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
  });
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 3, k = Math.min(2, Math.floor(x)), f = x - k, a = stops[k], b = stops[k + 1];
    let dh = b[2] - a[2]; dh -= Math.round(dh / (2 * Math.PI)) * 2 * Math.PI;
    const L = a[0] + (b[0] - a[0]) * f, C = a[1] + (b[1] - a[1]) * f, H = a[2] + dh * f;
    const A = C * Math.cos(H), B = C * Math.sin(H);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    rgb.forEach((v, j) => (out[i * 4 + j] = Math.round(255 * Math.min(1, Math.max(0, gam(v))))));
    out[i * 4 + 3] = 255;
  }
  return out;
}

function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- Strands --------------------------------------------------------------------------------

/** Hair's strands, standing still: seeds spread evenly, each traced along the grooves, thin at both ends. */
function traceStrands(piece, flow, fw, fh, cell, w, h) {
  const rand = rng(piece.seed), STEP = 5, verts = [], index = [];
  const at = (x, y) => {
    const c = Math.min(fw - 1, Math.max(0, Math.floor(x / cell))), r = Math.min(fh - 1, Math.max(0, Math.floor(y / cell)));
    return (r * fw + c) * 4;
  };
  const GAP = 13, seeds = [];
  for (let y = -GAP; y < h + GAP; y += GAP) for (let x = -GAP; x < w + GAP; x += GAP) seeds.push([x + rand() * GAP, y + rand() * GAP]);
  for (let i = seeds.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; }
  for (const [sx, sy] of seeds) {
    const id = flow[at(sx, sy) + 2], len = piece.length[0] + rand() ** 1.2 * (piece.length[1] - piece.length[0]);
    const half = (piece.strand[0] + rand() * (piece.strand[1] - piece.strand[0]));
    const tone = rand() < 0.04 ? 0.95 : 0.15 + 0.6 * rand();
    const arm = dir => {
      const pts = []; let x = sx, y = sy;
      for (let s = 0; s < len / 2; s += STEP) {
        const a = at(x, y); if (Math.abs(flow[a + 2] - id) > 0.5) break;
        const b = at(x + flow[a] * dir * STEP / 2, y + flow[a + 1] * dir * STEP / 2);
        x += flow[b] * dir * STEP; y += flow[b + 1] * dir * STEP;
        if (Math.abs(flow[at(x, y) + 2] - id) > 0.5) break;
        pts.push([x, y]);
      }
      return pts;
    };
    const line = [...arm(-1).reverse(), [sx, sy], ...arm(1)], n = line.length;
    if (n < 4) continue;
    const base = verts.length / 6;
    for (let i = 0; i < n; i++) {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m;
      const wd = half * Math.min(1, Math.sin((Math.PI * i) / (n - 1)) * 1.7), [x, y] = line[i];
      verts.push(x + nx * wd, y + ny * wd, nx, ny, 1, tone, x - nx * wd, y - ny * wd, nx, ny, -1, tone);
      if (i) { const k = base + i * 2; index.push(k - 2, k - 1, k, k, k - 1, k + 1); }
    }
  }
  return { verts: new Float32Array(verts), index: new Uint32Array(index) };
}

// ---- Mounting -------------------------------------------------------------------------------

/** Draws one piece into a canvas. Returns null where WebGL 2 with float targets is missing. */
function createRelief(canvas, name, metal) {
  const piece = PIECES[name];
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power", preserveDrawingBuffer: false });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ": " + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, v === QUAD ? "a" : "aPos"); if (v !== QUAD) gl.bindAttribLocation(p, 1, "aMix");
    gl.linkProgram(p); return { p, u: n => gl.getUniformLocation(p, n) };
  };
  const P = { form: program(QUAD, bakeForm(piece.glsl)), flow: program(QUAD, bakeFlow(piece.glsl)), strand: program(STRAND_V, STRAND_F), shadow: program(QUAD, SHADOW_F), soften: program(QUAD, SOFTEN_F), light: program(QUAD, LIGHT_F) };
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const fb = gl.createFramebuffer(), owned = [];
  const texture = (w, h, format, mips) => {
    const t = gl.createTexture(); owned.push(t); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, format, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const into = (t, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t && fb); if (t) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h); };
  const bind = (prog, unit, n, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.u(n), unit); };
  const draw = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  const ramp = gl.createTexture();
  const setMetal = m => {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ramp);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, rampPixels(METALS[m]));
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  };
  setMetal(metal);

  const [sw, sh] = SCENE;
  let W = 0, H = 0, vw = 1, vh = 1, tForm, tStrand, tRough, keys;
  const SHADE = 2, KEY = 0.25; // shadows are worked out four times a second and blended between
  /** Make the object. `scale` is device pixels per scene unit. */
  function build(scale) {
    owned.splice(0).forEach(t => gl.deleteTexture(t));
    scale = Math.min(scale, gl.getParameter(gl.MAX_TEXTURE_SIZE) / sw);
    W = Math.round(sw * scale); H = Math.round(sh * scale);
    const fw = Math.ceil(sw) + 2 * MARGIN, fh = Math.ceil(sh) + 2 * MARGIN;
    tForm = texture(fw, fh, gl.RGBA16F, true); into(tForm, fw, fh);
    gl.useProgram(P.form.p); gl.uniform1f(P.form.u("uCell"), (sw + 2 * MARGIN) / fw); draw();
    gl.bindTexture(gl.TEXTURE_2D, tForm); gl.generateMipmap(gl.TEXTURE_2D);

    const cw = Math.ceil(sw / 2), ch = Math.ceil(sh / 2), tFlow = texture(cw, ch, gl.RGBA32F, false);
    into(tFlow, cw, ch); gl.useProgram(P.flow.p); gl.uniform1f(P.flow.u("uCell"), sw / cw); draw();
    const flow = new Float32Array(cw * ch * 4); gl.readPixels(0, 0, cw, ch, gl.RGBA, gl.FLOAT, flow);
    const { verts, index } = traceStrands(piece, flow, cw, ch, sw / cw, sw, sh);

    tStrand = texture(W, H, gl.RGBA8, false);
    const ms = gl.createFramebuffer(), rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    gl.viewport(0, 0, W, H); gl.clearColor(0.5, 0.5, 0.2, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
    gl.useProgram(P.strand.p); gl.uniform2f(P.strand.u("uSize"), sw, sh);
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0);
    into(tStrand, W, H); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.deleteFramebuffer(ms); gl.deleteRenderbuffer(rb); gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib);
    tRough = texture(Math.ceil(sw / SHADE), Math.ceil(sh / SHADE), gl.RGBA8, false);
    keys = [0, 1].map(() => ({ k: NaN, t: texture(Math.ceil(sw / SHADE), Math.ceil(sh / SHADE), gl.RGBA8, false) }));
  }
  /** Size of the window onto the scene, in device pixels. */
  function view(w, h) { vw = canvas.width = w; vh = canvas.height = h; }
  function shade(key, k, lightAt) {
    if (key.k === k) return;
    key.k = k;
    const l = lightAt(k * KEY), w = Math.ceil(sw / SHADE), h = Math.ceil(sh / SHADE), p = P.shadow;
    into(tRough, w, h); gl.useProgram(p.p); bind(p, 0, "uForm", tForm);
    gl.uniform2f(p.u("uSize"), sw, sh); gl.uniform2f(p.u("uL"), Math.cos(l.az), Math.sin(l.az)); gl.uniform1f(p.u("uTan"), l.tan); gl.uniform1f(p.u("uCell"), sw / w); draw();
    into(key.t, w, h); gl.useProgram(P.soften.p); bind(P.soften, 0, "uIn", tRough); draw();
  }
  /** One frame at second t. `lightAt` gives the light; `fresh` drops shadows kept from a light that has since jumped. */
  function frame(t, lightAt, fresh) {
    const k = Math.floor(t / KEY);
    if (fresh) keys[0].k = keys[1].k = NaN;
    if (keys[1].k === k) keys.reverse();
    shade(keys[0], k, lightAt); shade(keys[1], k + 1, lightAt);
    const l = lightAt(t), lx = Math.cos(l.az), ly = Math.sin(l.az), p = P.light;
    into(null, vw, vh); gl.useProgram(p.p);
    bind(p, 0, "uForm", tForm); bind(p, 1, "uStrand", tStrand); bind(p, 2, "uShade", keys[0].t); bind(p, 4, "uNext", keys[1].t); bind(p, 3, "uRamp", ramp);
    const glow = l.glow || [-ly, lx];
    gl.uniform2f(p.u("uGlow"), glow[0], glow[1]); gl.uniform1f(p.u("uBurnish"), piece.burnish || 0); gl.uniform1f(p.u("uKey"), l.key ?? 1); gl.uniform1f(p.u("uFill"), l.fill ?? 1);
    gl.uniform1f(p.u("uGain"), piece.gain || 1); gl.uniform1f(p.u("uMix"), t / KEY - k);
    gl.uniform2f(p.u("uSize"), sw, sh); gl.uniform2f(p.u("uL"), lx, ly); gl.uniform1f(p.u("uTan"), l.tan); gl.uniform1f(p.u("uPx"), sw / W); gl.uniform1f(p.u("uViewH"), vh);
    gl.uniform2f(p.u("uPool"), l.x, l.y); gl.uniform2f(p.u("uPoolR"), l.rx, l.ry); gl.uniform1f(p.u("uRot"), l.rot); gl.uniform1f(p.u("uGroove"), piece.groove);
    draw();
  }
  return { build, view, frame, setMetal };
}

/**
 * Keeps one piece running: slow light, rest when nobody is there, a still under reduced motion.
 * `light` is "drift", or "sky" for the sun and moon of the computer's clock. In "sky", the light glides in
 * from `lastSeen` (a time in ms, by default three hours ago) each time the art appears.
 * `screen` is the size the scene covers, in CSS pixels. Returns null where it can't be drawn.
 */
function mountRelief(canvas, options) {
  const { piece, settleMs = 180000, blurMs = 30000, fps = 20, screen: cover } = options;
  let metal = options.metal || "steel", mode = options.light || "drift", clock = options.clock || (() => new Date()), lit = 0, seenAt = 0, gap = 0, from = 0, art = null, scale = 0, size = "", t = PIECES[piece].still, rate = 0, goal = 1;
  let raf = 0, last = 0, drawn = 0, dirty = true, shown = true, held = false, gone = false, idle = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  // Arriving: the light runs from where it was last seen to where it belongs now, like a short timelapse.
  const ARRIVE = 7000, HOUR = 36e5;
  const moment = () => {
    const p = gap ? Math.min(1, (performance.now() - from) / ARRIVE) : 1;
    if (p === 1) { gap = 0; return clock(); }
    return new Date(clock().getTime() - gap * (1 - p * p * p * (p * (6 * p - 15) + 10)));
  };
  const arrive = (ms = 3 * HOUR) => { if (reduced.matches || mode !== "sky") return; gap = Math.min(10 * HOUR, ms); from = performance.now(); next(); };
  const lightAt = s => (mode === "sky" ? skyLight(PIECES[piece], moment(), s) : PIECES[piece].light(s));
  const paint = () => {
    const now = mode === "sky" ? moment().getTime() : 0, fresh = Math.abs(now - lit) > (rate > 0 ? 27e5 : 2e4);
    if (rate > 0 || fresh) lit = now;
    dirty = false; art.frame(t, lightAt, fresh); seenAt = Date.now();
    if (options.onFrame) options.onFrame(t, now);
  };
  const start = () => { art = createRelief(canvas, piece, metal); scale = 0; size = ""; return art; };
  if (!start()) return null;

  function fit() {
    const dpr = Math.min(2, devicePixelRatio || 1), box = canvas.getBoundingClientRect();
    const [cw, ch] = cover ? cover() : [Math.max(screen.width, innerWidth), Math.max(screen.height, innerHeight)];
    const s = Math.max(cw / SCENE[0], ch / SCENE[1]) * dpr;
    if (Math.abs(s - scale) > 0.01) { scale = s; art.build(s); dirty = true; }
    const w = Math.max(1, Math.round(box.width * dpr)), h = Math.max(1, Math.round(box.height * dpr));
    if (size !== w + "x" + h) { size = w + "x" + h; art.view(w, h); dirty = true; }
  }
  function loop(now) {
    raf = 0;
    if (gone || !art || document.hidden || !shown) return;
    if (now - drawn < 1000 / (gap ? 30 : fps) - 4) return next();
    const real = last ? Math.min(1, (now - last) / 1000) : 0, dt = Math.min(0.1, real); last = drawn = now;
    const want = held || reduced.matches ? 0 : goal;
    // The light eases to rest over some seconds and sets off again a little faster.
    rate += Math.max(-real / 5, Math.min(real / 1.5, want - rate));
    if (held || reduced.matches) rate = 0;
    if (rate > 0) t += dt * rate;
    if (rate > 0 || gap) dirty = true;
    if (dirty) paint();
    if (rate > 0 || want > 0 || gap) next(); else last = 0;            // at rest: nothing is drawn or scheduled
  }
  const next = () => { if (!raf && !gone) raf = requestAnimationFrame(loop); };
  const redraw = () => { dirty = true; next(); };
  const rest = ms => { clearTimeout(idle); idle = setTimeout(() => { goal = 0; }, ms); };
  const wake = () => { goal = 1; rest(document.hasFocus() ? settleMs : blurMs); next(); };
  const onBlur = () => rest(blurMs), onShow = () => {
    last = 0;
    if (!document.hidden && shown && seenAt && Date.now() - seenAt > HOUR / 4) arrive(Date.now() - seenAt);
    redraw();
  };
  const onLost = e => { e.preventDefault(); art = null; }, onBack = () => { if (start()) { fit(); redraw(); } };

  const sizes = new ResizeObserver(() => { if (art) { fit(); if (!raf) paint(); else dirty = true; } });
  const seen = new IntersectionObserver(es => { shown = es[es.length - 1].isIntersecting; if (shown) onShow(); });
  sizes.observe(canvas); seen.observe(canvas);
  addEventListener("blur", onBlur); addEventListener("focus", wake); document.addEventListener("visibilitychange", onShow);
  reduced.addEventListener("change", redraw);
  canvas.addEventListener("webglcontextlost", onLost); canvas.addEventListener("webglcontextrestored", onBack);
  if (mode === "sky") arrive(options.lastSeen ? Date.now() - options.lastSeen : undefined);
  fit(); from = performance.now(); paint(); wake();
  // At rest the sun still moves: one new frame a minute, each far too close to the last to notice.
  const minute = setInterval(() => { if (mode === "sky" && !raf) redraw(); }, 60000);

  return {
    wake,
    setMetal(m) { metal = m; if (art) { art.setMetal(m); paint(); } },
    /** "drift" or "sky". */
    setLight(m) { mode = m; gap = 0; lit = -1; redraw(); },
    /** Use another clock, a function that returns a Date. */
    setClock(f) { clock = f || (() => new Date()); redraw(); },
    /** Play the arrival again, from `ms` milliseconds ago. */
    arrive,
    redraw,
    /** Stop the light, or let it go again. */
    hold(on) { held = on; if (!on) wake(); },
    /** Put the light where it stands at second s. */
    seek(s) { t = s; redraw(); },
    destroy() {
      gone = true; cancelAnimationFrame(raf); clearTimeout(idle); clearInterval(minute); sizes.disconnect(); seen.disconnect();
      removeEventListener("blur", onBlur); removeEventListener("focus", wake); document.removeEventListener("visibilitychange", onShow);
      reduced.removeEventListener("change", redraw);
      canvas.removeEventListener("webglcontextlost", onLost); canvas.removeEventListener("webglcontextrestored", onBack);
    },
  };
}
