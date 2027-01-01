/**
 * Shared by the three pieces in this folder. AGPL-3.0-only, like the rest of Idle motion.
 * Lengths are in scene units: one unit is one CSS pixel in a 1440 x 900 window.
 */
const METALS = {
  bronze: ["#EBCFA8", "#BD8A55", "#7A4F2A", "#2C190B"],
  copper: ["#F4CDB6", "#D98B62", "#9C4F2E", "#3E1A0D"],
  steel: ["#D6DEE6", "#8E9CAB", "#4D5A68", "#18202A"],
  graphite: ["#D3D5D8", "#8A8E93", "#3A3E43", "#040507"],
  silver: ["#FAFAFA", "#CDCDCE", "#8B8B8E", "#2F2F32"],
};

/** The metal's four stops, dark to light, blended in OKLCH. */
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

const GLSL = `#version 300 es
precision highp float; precision highp sampler2D;
// Even noise, for hiding steps between tones.
float grain(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y)*2.-1.; }
`;
const QUAD = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;

/** WebGL 2 with the few helpers the pieces need, or null where it is missing. */
function openGL(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power", preserveDrawingBuffer: true });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
  gl.getExtension("EXT_float_blend"); gl.getExtension("OES_texture_float_linear");
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const empty = gl.createVertexArray(), fb = gl.createFramebuffer();
  const G = {
    gl, empty,
    program(frag, vert = QUAD) {
      const p = gl.createProgram(), at = {};
      for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, GLSL + frag]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = n => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n)));
      return {
        /** Set uniforms by name: numbers, arrays of 2 to 4, or textures. */
        use(values) {
          gl.useProgram(p); let unit = 0;
          for (const [n, v] of Object.entries(values)) {
            if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u(n), unit++); }
            else if (typeof v === "number") gl.uniform1f(u(n), v);
            else gl[`uniform${v.length}f`](u(n), ...v);
          }
        },
      };
    },
    texture(w, h, format, { mips = false, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE } = {}) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, format, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return t;
    },
    into(t, w, h) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t && fb);
      if (t) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, w, h);
    },
    fill() { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    ramp: null,
    setMetal(m) { G.ramp = G.ramp || G.texture(512, 1, gl.RGBA8); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.ramp); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, rampPixels(METALS[m] || STORM_INK[m].cool)); },
  };
  return G;
}
