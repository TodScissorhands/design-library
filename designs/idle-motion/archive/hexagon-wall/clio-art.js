// Clio's living contours and metal themes, from src/ambient (core/themes, core/palette, core/rng, idle/contourField),
// with two additions for this preview: the lines lean towards the selected row, and dim behind words.
// 2D simplex noise: webgl-noise, MIT, (C) 2011 Ashima Arts, (C) 2011-2016 Stefan Gustavson. hash11: MIT, (c) 2014 David Hoskins.
// idle/contourField.ts
var CENTRES = 4;
var SCALE_CSS = 640;
var LEVEL_CREEP = 18;
var CREEP_WRAP = LEVEL_CREEP * 4;
var CELL_CSS = 6;
var KEY_SECONDS = 0.25;
var MARGIN = 2;
var noiseGlsl = `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p) {
  float s = 0.0, a = 0.7;
  for (int i = 0; i < 3; i++) { s += a * snoise(p); p = ROT * p * 2.03 + 17.1; a *= 0.2; }
  return s;
}`;
var quadVert = `attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;
var fieldFrag = (packed) => `precision highp float;
uniform float u_cell;
uniform float u_scale;
uniform vec2 u_offset;
uniform vec2 u_loopA;
uniform vec2 u_loopB;
uniform vec2 u_loopC;
uniform vec4 u_centre[${CENTRES}];
uniform float u_twist[${CENTRES}];
${noiseGlsl}
void main() {
  // Node (i, j) sits at scene (i - MARGIN, j - MARGIN) × cell; scene y runs down, noise y up.
  vec2 s = (gl_FragCoord.xy - 0.5 - ${MARGIN.toFixed(1)}) * u_cell;
  vec2 p = vec2(s.x, -s.y) / u_scale + u_offset;
  float bumps = 0.0;
  for (int i = 0; i < ${CENTRES}; i++) {
    vec4 c = u_centre[i];
    vec2 d = p - c.xy;
    float g = exp(-dot(d, d) / (c.w * c.w));
    float a = u_twist[i] * g;
    float ca = cos(a), sa = sin(a);
    p = c.xy + vec2(ca * d.x - sa * d.y, sa * d.x + ca * d.y);
    bumps += c.z * g;
  }
  vec2 q = vec2(fbm(p + u_loopA), fbm(p + vec2(5.2, 1.3) + u_loopB));
  float f = fbm(p + 0.6 * q + u_loopC) + bumps;
  ${packed ? `float x = clamp((f + 2.0) / 4.0, 0.0, 1.0) * 65535.0;
  float hi = floor(x / 256.0);
  gl_FragColor = vec4(hi / 255.0, (x - hi * 256.0) / 255.0, 0.0, 1.0);` : "gl_FragColor = vec4(f, 0.0, 0.0, 1.0);"}
}`;
var linesFrag = (packed) => `#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform sampler2D u_keyA;
uniform sampler2D u_keyB;
uniform float u_mix;
uniform vec2 u_texSize;
uniform float u_cell;
uniform float u_ppc;
uniform float u_bufH;
uniform float u_density;
uniform float u_creep;
uniform float u_width; // device px
uniform vec3 u_bg;
uniform vec3 u_shade;
uniform vec3 u_ramp[5];
uniform vec3 u_spot[2];
uniform vec2 u_spotCut;
uniform float u_glow;
// Preview additions: the selected row (x to its right end, y centre, reach, strength) and the words' box.
uniform vec4 u_row;
uniform vec4 u_words;
uniform vec2 u_dim; // strength, softness

// hash11, "Hash without Sine", Copyright (c) 2014 David Hoskins, MIT
float hash11(float p) {
  p = fract(p * .1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
${packed ? `float tap(sampler2D t, vec2 node) {
  vec4 c = texture2D(t, (node + 0.5) / u_texSize);
  return (c.r * 255.0 * 256.0 + c.g * 255.0) / 65535.0 * 4.0 - 2.0;
}
// Bilinear by hand (packed values cannot be filtered by the hardware).
float field(sampler2D t, vec2 c) {
  vec2 st = c - 0.5;
  vec2 i = floor(st);
  vec2 f = st - i;
  return mix(mix(tap(t, i), tap(t, i + vec2(1.0, 0.0)), f.x), mix(tap(t, i + vec2(0.0, 1.0)), tap(t, i + 1.0), f.x), f.y);
}` : `// Cubic B-spline from four bilinear fetches.
float field(sampler2D t, vec2 c) {
  vec2 st = c - 0.5;
  vec2 i = floor(st);
  vec2 f = st - i;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 h0 = (i - 1.0 + w1 / g0 + 0.5) / u_texSize;
  vec2 h1 = (i + 1.0 + w3 / g1 + 0.5) / u_texSize;
  return g0.y * (g0.x * texture2D(t, h0).r + g1.x * texture2D(t, vec2(h1.x, h0.y)).r)
       + g1.y * (g0.x * texture2D(t, vec2(h0.x, h1.y)).r + g1.x * texture2D(t, h1).r);
}`}

void main() {
  vec2 s = vec2(gl_FragCoord.x, u_bufH - gl_FragCoord.y) / u_ppc; // scene CSS px, y down
  vec2 c = s / u_cell + ${MARGIN.toFixed(1)} + 0.5;                 // node coordinates
  float f = mix(field(u_keyA, c), field(u_keyB, c), u_mix);
  vec2 rd = vec2(max(s.x - u_row.x, 0.0) / u_row.z, (s.y - u_row.y) / 46.0);
  float near = u_row.w * exp(-dot(rd, rd));
  f += 0.07 * near; // the lines lean towards the row
  float v = f * u_density + u_creep;
  float dv = max(fwidth(v), 1e-5);
  float px = abs(fract(v + 0.5) - 0.5) / dv; // device px from the nearest line's centre
  float hw = 0.5 * u_width;
  float cov = clamp(hw + 0.5 - px, 0.0, 1.0) * min(1.0, u_width);
  // Where lines would crowd closer than ~4 px, keep every 2nd, 4th, ... line (index contours).
  float lod = log2(max(dv * 4.0, 1.0));
  float l0 = floor(lod);
  float keep = exp2(l0);
  float n = floor(v + 0.5);
  float keepA = 1.0 - step(0.5, mod(n, keep));
  float keepB = 1.0 - step(0.5, mod(n, keep * 2.0));
  float kept = mix(keepA, keepB, smoothstep(0.0, 1.0, lod - l0));
  cov *= kept;
  float rt = clamp(0.5 + 0.45 * f, 0.0, 1.0) * 4.0;
  vec3 ink = mix(u_ramp[0], u_ramp[1], clamp(rt, 0.0, 1.0));
  ink = mix(ink, u_ramp[2], clamp(rt - 1.0, 0.0, 1.0));
  ink = mix(ink, u_ramp[3], clamp(rt - 2.0, 0.0, 1.0));
  ink = mix(ink, u_ramp[4], clamp(rt - 3.0, 0.0, 1.0));
  float pick = hash11(mod(n, ${CREEP_WRAP}.0) + 0.5);
  ink = pick < u_spotCut.x ? u_spot[0] : pick < u_spotCut.y ? u_spot[1] : ink;
  vec3 bg = mix(u_bg, u_shade, smoothstep(-0.7, 0.9, f));
  float halo = u_glow * 0.14 * exp(-px * px / (6.0 * hw * hw + 3.0)) * kept;
  ink = mix(ink, u_spot[0], 0.7 * near);
  vec3 pix = mix(bg, ink, max(cov, halo));
  vec2 wd = max(max(u_words.xy - s, s - u_words.zw), 0.0) / u_dim.y;
  pix = mix(pix, mix(u_bg * 0.72, pix, 0.22), u_dim.x * exp(-dot(wd, wd)));
  gl_FragColor = vec4(pix, 1.0);
}`;
function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(shader) ?? "shader compile failed");
  return shader;
}
function link(gl, frag) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, quadVert));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? "link failed");
  return program;
}
function keyFormat(gl) {
  const tryType = (type, label) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4, 4, 0, gl.RGBA, type, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(t);
    return ok ? { type, packed: false, label } : null;
  };
  if (gl.getExtension("OES_texture_float") && gl.getExtension("OES_texture_float_linear")) {
    gl.getExtension("WEBGL_color_buffer_float");
    const f = tryType(gl.FLOAT, "float");
    if (f)
      return f;
  }
  const half = gl.getExtension("OES_texture_half_float");
  if (half && gl.getExtension("OES_texture_half_float_linear")) {
    gl.getExtension("EXT_color_buffer_half_float");
    const h = tryType(half.HALF_FLOAT_OES, "half-float");
    if (h)
      return h;
  }
  return { type: gl.UNSIGNED_BYTE, packed: true, label: "rgba8-packed" };
}
function createContourField(gl, rng, params, ppc, colours, sceneWidth, sceneHeight) {
  if (!gl.getExtension("OES_standard_derivatives"))
    throw new Error("OES_standard_derivatives unavailable");
  const format = keyFormat(gl);
  const fieldProgram = link(gl, fieldFrag(format.packed));
  const linesProgram = link(gl, linesFrag(format.packed));
  const uf = (name) => gl.getUniformLocation(fieldProgram, name);
  const ul = (name) => gl.getUniformLocation(linesProgram, name);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const framebuffer = gl.createFramebuffer();
  const wU = sceneWidth / SCALE_CSS, hU = sceneHeight / SCALE_CSS;
  const offset = [rng() * 100, rng() * 100];
  const centres = Array.from({ length: CENTRES }, (_, i) => ({
    x: offset[0] + wU * ((i + 0.25 + rng() * 0.5) / CENTRES),
    y: offset[1] - hU * (0.2 + rng() * 0.6),
    ax: 0.25 + rng() * 0.35,
    ay: 0.2 + rng() * 0.3,
    kx: 1 + Math.floor(rng() * 2),
    ky: 1 + Math.floor(rng() * 2),
    px: rng() * Math.PI * 2,
    py: rng() * Math.PI * 2,
    height: (rng() < 0.5 ? -1 : 1) * (0.3 + rng() * 0.25),
    radius: 0.22 + rng() * 0.18,
    twist: (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.9),
    phase: rng() * Math.PI * 2
  }));
  const centreData = new Float32Array(CENTRES * 4);
  const twistData = new Float32Array(CENTRES);
  gl.useProgram(fieldProgram);
  gl.uniform1f(uf("u_cell"), CELL_CSS);
  gl.uniform1f(uf("u_scale"), SCALE_CSS);
  gl.uniform2f(uf("u_offset"), offset[0], offset[1]);
  const fl = { a: uf("u_loopA"), b: uf("u_loopB"), c: uf("u_loopC"), centre: uf("u_centre"), twist: uf("u_twist") };
  gl.useProgram(linesProgram);
  gl.uniform1i(ul("u_keyA"), 0);
  gl.uniform1i(ul("u_keyB"), 1);
  gl.uniform1f(ul("u_cell"), CELL_CSS);
  gl.uniform1f(ul("u_ppc"), ppc);
  gl.uniform1f(ul("u_density"), params.density);
  gl.uniform1f(ul("u_width"), Math.max(0.3, params.width * ppc));
  const ll = { mix: ul("u_mix"), texSize: ul("u_texSize"), bufH: ul("u_bufH"), creep: ul("u_creep") };
  const applyColours = (c) => {
    gl.useProgram(linesProgram);
    gl.uniform3fv(ul("u_bg"), c.background);
    gl.uniform3fv(ul("u_shade"), c.shade);
    gl.uniform3fv(ul("u_ramp[0]"), c.ramp.flat());
    const spots = [0, 1].map((i) => c.spots[i] ?? { rgb: [0, 0, 0], weight: 0 });
    gl.uniform3fv(ul("u_spot[0]"), [...spots[0].rgb, ...spots[1].rgb]);
    gl.uniform2f(ul("u_spotCut"), spots[0].weight, spots[0].weight + spots[1].weight);
    gl.uniform1f(ul("u_glow"), c.glow ? 1 : 0);
  };
  applyColours(colours);
  let cols = 0, rows = 0;
  const keys = [];
  let keysComputed = 0;
  const allocate = () => {
    for (const k of keys)
      gl.deleteTexture(k.texture);
    keys.length = 0;
    cols = Math.ceil(gl.drawingBufferWidth / ppc / CELL_CSS) + 2 * MARGIN + 1;
    rows = Math.ceil(gl.drawingBufferHeight / ppc / CELL_CSS) + 2 * MARGIN + 1;
    const filter = format.packed ? gl.NEAREST : gl.LINEAR;
    for (let i = 0;i < 3; i++) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, format.type, null);
      keys.push({ texture, key: -1 });
    }
  };
  let stale = true;
  const bindQuad = (program) => {
    const aPos = gl.getAttribLocation(program, "a_pos");
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  };
  const computeKey = (k, keep) => {
    const slot = keys.find((s) => s.key === k) ?? keys.find((s) => !keep.includes(s.key));
    if (slot.key === k)
      return slot;
    const t = k * KEY_SECONDS;
    const th = Math.PI * 2 * t * params.drift / 360;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, slot.texture, 0);
    gl.viewport(0, 0, cols, rows);
    gl.useProgram(fieldProgram);
    gl.uniform2f(fl.a, 0.5 * Math.cos(th), 0.5 * Math.sin(th));
    gl.uniform2f(fl.b, 0.4 * Math.cos(2 * th + 1), -0.4 * Math.sin(2 * th + 1));
    gl.uniform2f(fl.c, 0.3 * Math.sin(th + 2), 0.3 * Math.cos(th + 2));
    centres.forEach((c, i) => {
      const breathe = 0.75 + 0.25 * Math.sin(3 * th + c.phase);
      centreData.set([c.x + c.ax * Math.sin(c.kx * th + c.px), c.y + c.ay * Math.cos(c.ky * th + c.py), c.height * breathe, c.radius * (0.9 + 0.1 * Math.cos(2 * th + c.phase))], i * 4);
      twistData[i] = c.twist * (0.7 + 0.3 * Math.sin(2 * th + c.phase + 1));
    });
    gl.uniform4fv(fl.centre, centreData);
    gl.uniform1fv(fl.twist, twistData);
    bindQuad(fieldProgram);
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    slot.key = k;
    keysComputed++;
    return slot;
  };
  return {
    draw(t) {
      if (stale) {
        allocate();
        stale = false;
      }
      const k = Math.floor(t / KEY_SECONDS);
      const a = computeKey(k, [k, k + 1]);
      const b = computeKey(k + 1, [k, k + 1]);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.useProgram(linesProgram);
      gl.uniform1f(ll.mix, t / KEY_SECONDS - k);
      gl.uniform2f(ll.texSize, cols, rows);
      gl.uniform1f(ll.bufH, gl.drawingBufferHeight);
      const th = Math.PI * 2 * t * params.drift / 360;
      gl.uniform1f(ll.creep, LEVEL_CREEP * th / (Math.PI * 2) % CREEP_WRAP);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, a.texture);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, b.texture);
      bindQuad(linesProgram);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (!keys.some((s) => s.key === k + 2))
        computeKey(k + 2, [k, k + 1, k + 2]);
    },
    resized() {
      stale = true;
    },
    setColours: applyColours,
    setRoom(row, words, dim) {
      gl.useProgram(linesProgram);
      gl.uniform4fv(ul("u_row"), row);
      gl.uniform4fv(ul("u_words"), words);
      gl.uniform2fv(ul("u_dim"), dim);
    },
    dispose() {
      for (const k of keys)
        gl.deleteTexture(k.texture);
      gl.deleteFramebuffer(framebuffer);
    },
    info: () => ({ keyFormat: format.label, fieldNodes: `${cols}x${rows}`, keysComputed })
  };
}
// core/palette.ts
function parseHex(hex) {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

// core/themes.ts
var METAL_RAMPS = {
  graphite: { label: "Graphite", stops: ["#D3D5D8", "#8A8E93", "#3A3E43", "#040507"] },
  steel: { label: "Steel", stops: ["#D6DEE6", "#8E9CAB", "#4D5A68", "#18202A"] },
  titanium: { label: "Titanium", stops: ["#E3E1DD", "#ABA7A1", "#686863", "#282926"] },
  bronze: { label: "Bronze", stops: ["#EBCFA8", "#BD8A55", "#7A4F2A", "#2C190B"] },
  aluminum: { label: "Aluminum", stops: ["#E6EDF4", "#AFBDCB", "#6E7E8F", "#2A3441"] },
  silver: { label: "Silver", stops: ["#FAFAFA", "#CDCDCE", "#8B8B8E", "#2F2F32"] },
  platinum: { label: "Platinum", stops: ["#F5F1E9", "#D8CDBD", "#A69884", "#5C5040"] },
  gold: { label: "Gold", stops: ["#F6E7B8", "#DDB866", "#A87B2C", "#4A3210"] },
  brass: { label: "Brass", stops: ["#ECE2B6", "#C9B26A", "#8C7535", "#3B3014"] },
  copper: { label: "Copper", stops: ["#F4CDB6", "#D98B62", "#9C4F2E", "#3E1A0D"] }
};
function sheetGround(stops) {
  return over(stops[3], "#000000", 0.6);
}
function over(color, ground, share) {
  const under = parseHex(ground);
  return `#${parseHex(color).map((c, i) => Math.round(c * share + under[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}
function contrast(a, b) {
  const luminance = (hex) => {
    const [r, g, bl] = parseHex(hex).map((c) => toLinear(c / 255));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
function quietTone(stops) {
  return raised(stops[2], stops[1], sheetGround(stops), 3.05);
}
function keyTone(stops) {
  return raised(stops[1], stops[0], over(stops[2], sheetGround(stops), 0.45), 4.55);
}
function raised(from, to, ground, limit) {
  for (let step = 0;step < 50; step++) {
    const tone = step ? mixOklch(from, to, step / 50) : from;
    if (contrast(tone, ground) >= limit)
      return tone;
  }
  return to;
}
var THEME_IDS = ["mono", ...Object.keys(METAL_RAMPS)];
function metalTheme(id) {
  const { label, stops } = METAL_RAMPS[id];
  const [s0, s33, s67, s100] = stops;
  return {
    id,
    label,
    appearance: "dark",
    background: s100,
    sheen: mixOklch(s100, s67, 0.22),
    ramp: [mixOklch(s100, s67, 0.75), mixOklch(s67, s33, 0.55)],
    spots: [{ color: mixOklch(s33, s0, 0.5), weight: 0.02 }],
    glow: false
  };
}
var toLinear = (c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
var fromLinear = (c) => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
function hexToOklch(hex) {
  const [r, g, b] = parseHex(hex).map((c) => toLinear(c / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
function oklchToHex([L, C, h]) {
  const A = C * Math.cos(h), B = C * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ];
  return "#" + rgb.map((c) => Math.round(Math.min(1, Math.max(0, fromLinear(c))) * 255).toString(16).padStart(2, "0")).join("");
}
function mixOklch(a, b, t) {
  const x = hexToOklch(a), y = hexToOklch(b);
  let ha = x[2], hb = y[2];
  if (x[1] < 0.0001)
    ha = hb;
  if (y[1] < 0.0001)
    hb = ha;
  let dh = hb - ha;
  if (dh > Math.PI)
    dh -= 2 * Math.PI;
  if (dh < -Math.PI)
    dh += 2 * Math.PI;
  return oklchToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, ha + dh * t]);
}
function rampAt(theme, t) {
  const stops = theme.ramp;
  if (stops.length === 1)
    return stops[0];
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return mixOklch(stops[i], stops[i + 1], x - i);
}
function rampSamples(theme, n) {
  if (theme.ramp.length === 1 || n <= 1)
    return [rampAt(theme, theme.ramp.length === 1 ? 0 : 0.5)];
  return Array.from({ length: n }, (_, i) => rampAt(theme, i / (n - 1)));
}
function rampVariables(theme) {
  return stopVariables(METAL_RAMPS[theme in METAL_RAMPS ? theme : "graphite"].stops);
}
function stopVariables(stops) {
  return {
    "--tab-s1": stops[0],
    "--tab-s2": stops[1],
    "--tab-s3": stops[2],
    "--tab-s4": stops[3],
    "--tab-quiet": quietTone(stops),
    "--tab-key": keyTone(stops),
    "--tab-ground": sheetGround(stops)
  };
}
// core/rng.ts
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = state + 1831565813 >>> 0;
    let t = state;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function deriveSeed(seed, salt) {
  return Math.imul(seed >>> 0 ^ Math.imul(salt, 2654435761), 2246822507) >>> 0;
}
export {
  METAL_RAMPS,
  createContourField,
  createRng,
  deriveSeed,
  metalTheme,
  parseHex,
  rampSamples,
  rampVariables
};
