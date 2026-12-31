/*
 * The hexagon wall as a Clio idle style: Conway-like Game of Life on hexagon tiles, in one metal.
 * After the wall in The Ball Game (design-library, source/BallScene.ts), MIT License,
 * Copyright (c) 2026 TodScissorhands. Same rules and tile shape; without the ball, the mirrored
 * halves, the five colours and the pointer light, and about a third of the speed.
 *
 * The hash in the shaders is hash12/hash13 from "Hash without Sine", https://www.shadertoy.com/view/4djSRW,
 * MIT License, Copyright (c) 2014 David Hoskins (full text in THIRD-PARTY-NOTICES.md).
 */
const RADIUS = 15;                       // tile radius, CSS px (as in the game at 900 px tall)
const STEP_X = RADIUS * 1.5, STEP_Y = RADIUS * Math.sqrt(3);
const MARGIN = 12;                       // tiles kept alive beyond each edge (even, for the column parity)
const RATE = 1.8;                        // generations a second
const RISE = 1.5, FALL = 0.55;           // how fast a tile lights and fades, per second
const TIRED = 9;                         // generations a tile may repeat itself before it fades
const FULL = 0.14;                       // new colonies start while fewer tiles than this are alive

const VERTEX = `attribute vec2 q; void main(){ gl_Position = vec4(q, 0., 1.); }`;
const FRAGMENT = `precision highp float;
uniform sampler2D life; uniform vec2 grid; uniform float ppc, tall, t;
uniform vec3 bg, sheen, low, high;
uniform vec4 row, words; uniform vec2 dim;
float chance(vec2 i){ vec3 h=fract(vec3(i.xyx)*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z); }
void main(){
  vec2 s = vec2(gl_FragCoord.x, tall - gl_FragCoord.y) / ppc; // scene CSS px, y down
  // The nearest flat-topped hexagon: its column and row, its centre, and where this pixel is in it.
  vec2 q = s / ${RADIUS.toFixed(1)}; vec3 h = vec3(q.x*.6666667, 0., -q.x*.3333333 + q.y*.5773503); h.y = -h.x-h.z;
  vec3 n = floor(h+.5), d = abs(n-h);
  if (d.x>d.y && d.x>d.z) n.x = -n.y-n.z; else if (d.y<=d.z) n.z = -n.x-n.y;
  vec2 at = vec2(1.5*n.x, 1.7320508*(n.z+n.x*.5)), e = q-at, a = abs(e);
  vec2 id = vec2(n.x, n.z + (n.x-mod(n.x,2.))*.5); at *= ${RADIUS.toFixed(1)};
  float edge = max(a.y, a.x*.8660254+a.y*.5);
  float soft = max(.03, .7/(ppc*${RADIUS.toFixed(1)}));
  float tile = 1.-smoothstep(.79-soft, .79+soft, edge);
  vec4 L = texture2D(life, (id+${MARGIN.toFixed(1)}+.5)/grid);
  float on = smoothstep(0.,1.,L.r), own = chance(id+7.);
  // Unlit tiles: the metal's dark ground, each a touch different, with a slow roll of light.
  float roll = .5+.5*sin(at.x*.0037+at.y*.0053+t*.10+1.3*sin(at.y*.004-t*.07));
  vec3 stone = mix(bg, sheen, .10+.42*own+.34*roll);
  // Light leaks a little into the tiles around a colony.
  float spill = L.b*L.b; stone = mix(stone, low, .26*spill);
  // Lit tiles stay inside the metal; the tone drifts slowly across the wall. A very few catch the light.
  float drift = .5+.34*sin(at.x*.0036+t*.03+1.6*sin(at.y*.0024-t*.021))+.16*sin(at.y*.0044-at.x*.002-t*.025);
  vec3 lit = mix(mix(sheen, low, .62), mix(low, high, .16), drift);
  lit = mix(lit, high, .42*step(.975, own));
  vec3 c = mix(stone, lit, on*(.80+.12*L.g));
  // The selected row: whole tiles beside it brighten, nearest first.
  vec2 rd = vec2(max(at.x-row.x,0.)/row.z, (at.y-row.y)/34.);
  float near = row.w*exp(-dot(rd,rd));
  c = mix(c, mix(low, high, .30+.5*on), near*(.60+.15*on));
  c = mix(bg*.80, c, tile);
  // The wall quietens behind words.
  vec2 wd = max(max(words.xy-s, s-words.zw), 0.)/dim.y;
  c = mix(c, mix(bg*.72, c, .22), dim.x*exp(-dot(wd,wd)));
  c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  gl_FragColor = vec4(c, 1.);
}`;

export function createWall(gl, width, height, ppc, random) {
  const cols = Math.ceil((width / STEP_X + 2 * MARGIN) / 2) * 2, rows = Math.ceil(height / STEP_Y) + 2 * MARGIN;
  const size = cols * rows;
  let cells = new Uint8Array(size), next = new Uint8Array(size), alive = 0;
  let older = new Uint8Array(size);          // two generations ago
  const stuck = new Uint8Array(size);        // how long a tile has only repeated itself
  const age = new Uint8Array(size), glow = new Float32Array(size), pixels = new Uint8Array(size * 4);
  let spill = new Float32Array(size), spillNext = new Float32Array(size);
  let beat = 0, leak = 0;

  // The six neighbours of every tile, worked out once (the edges wrap round).
  const near = new Int32Array(size * 6);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const up = ((y + rows - 1) % rows) * cols, o = y * cols, down = ((y + 1) % rows) * cols;
    const l = (x + cols - 1) % cols, r = (x + 1) % cols, a = x & 1 ? o : up, b = x & 1 ? down : o;
    near.set([up + x, down + x, a + l, b + l, a + r, b + r], (o + x) * 6);
  }
  const around = (from, i) => { const k = i * 6; return from[near[k]] + from[near[k+1]] + from[near[k+2]] + from[near[k+3]] + from[near[k+4]] + from[near[k+5]]; };

  function colony() {
    const x = Math.floor(random() * cols), y = Math.floor(random() * rows);
    for (let k = 0; k < 5; k++) cells[((y + Math.floor(random() * 3)) % rows) * cols + (x + Math.floor(random() * 3)) % cols] = 1;
  }
  function generation() {
    alive = 0;
    for (let i = 0; i < size; i++) {
      // Born on 2 neighbours, lives on with 3 or 4.
      const n = around(cells, i), on = cells[i] ? n === 3 || n === 4 : n === 2;
      next[i] = on ? 1 : 0;
      // Most colonies end up repeating two shapes for ever, which looks frozen: let those fade out.
      if (next[i] === older[i] && (on || cells[i])) { if (++stuck[i] > TIRED + (i * 7) % 8) { next[i] = 0; stuck[i] = 0; } }
      else stuck[i] = 0;
      if (next[i]) { alive++; age[i] = cells[i] ? Math.min(255, age[i] + 1) : 0; }
    }
    [older, cells, next] = [cells, next, older];
    const tries = Math.max(1, Math.round(size / 600));
    for (let k = 0; k < tries; k++) if (alive < size * FULL && random() < .45) colony();
  }
  function step(dt) {
    beat += dt * RATE;
    if (beat >= 1) { beat -= 1; generation(); }
    leak = Math.min(.2, leak + dt);
    while (leak >= 1 / 20) {
      leak -= 1 / 20;
      for (let i = 0; i < size; i++) spillNext[i] = .15 * around(spill, i) + .10 * glow[i];
      [spill, spillNext] = [spillNext, spill];
    }
    const up = 1 - Math.exp(-dt * RISE), down = 1 - Math.exp(-dt * FALL);
    for (let i = 0; i < size; i++) {
      const goal = cells[i] ? 1 - Math.min(.45, age[i] * .02) : 0;
      glow[i] += (goal - glow[i]) * (goal > glow[i] ? up : down);
    }
  }
  function upload() {
    for (let i = 0; i < size; i++) {
      pixels[i * 4] = glow[i] * 255;
      pixels[i * 4 + 1] = 255 * Math.exp(-age[i] * .07);
      pixels[i * 4 + 2] = Math.min(255, Math.sqrt(spill[i]) * 300);
      pixels[i * 4 + 3] = 255;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  }
  // Start with a wall that has been alive for a while.
  for (let k = 0; k < size / 260; k++) colony();
  for (let k = 0; k < 900; k++) step(.12);

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || "shader");
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "link");
  gl.useProgram(program);
  const u = (name) => gl.getUniformLocation(program, name);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const q = gl.getAttribLocation(program, "q");
  gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.uniform2f(u("grid"), cols, rows); gl.uniform1f(u("ppc"), ppc);
  const at = { t: u("t"), tall: u("tall"), row: u("row"), words: u("words"), dim: u("dim") };

  return {
    step,
    draw(t) {
      upload();
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform1f(at.t, t); gl.uniform1f(at.tall, gl.drawingBufferHeight);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    setColours({ background, sheen, low, high }) {
      gl.uniform3fv(u("bg"), background); gl.uniform3fv(u("sheen"), sheen);
      gl.uniform3fv(u("low"), low); gl.uniform3fv(u("high"), high);
    },
    setRoom(row, words, dim) { gl.uniform4fv(at.row, row); gl.uniform4fv(at.words, words); gl.uniform2fv(at.dim, dim); },
    tiles: size, get alive() { return alive / size; }, glow, get cells() { return cells; },
  };
}
