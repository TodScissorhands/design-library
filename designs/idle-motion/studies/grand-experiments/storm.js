/**
 * Storm: a thin layer of weather, really simulated, seen from orbit.
 *
 *   1. weather  wind from two-dimensional turbulence, on a small grid, off the main thread (weather.js)
 *   2. cloud    three dyes carried by that wind, on the graphics card, twice a second
 *   3. light    the dyes read as cloud height, warmth and texture, under a low sun     (each frame)
 *
 * The world is 2048 x 1024 scene units and repeats beyond that. It opens mid-storm, from
 * storm-start.webp, storm-goal.webp and storm-wind.png, which weather-seed.c made with the same rules.
 */
const STORM = { DW: 2048, DH: 1024, NX: 512, NY: 256, KEY: 0.5, DT: 0.02 };
// The colours of the picture, and each metal on its own. Cool is the high cloud, warm is the deep.
const STORM_INK = {
  juno: { cool: ["#E9E8EE", "#A3A9BA", "#525E74", "#151C29"], warm: ["#F0E6D6", "#B7A18F", "#6C5450", "#1C171B"] },
  duo: { cool: METALS.steel, warm: METALS.bronze },
};

function createStorm(canvas, metal, assets) {
  const G = openGL(canvas); if (!G) return null;
  const { gl } = G, { DW, DH, NX, NY, KEY, DT } = STORM, STEP_PX = DT * DW / (2 * Math.PI);
  const ramps = ["cool", "warm"].map(() => G.texture(512, 1, gl.RGBA8));
  const setMetal = m => {
    const ink = STORM_INK[m] || { cool: METALS[m], warm: METALS[m] };
    ramps.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, rampPixels(i ? ink.warm : ink.cool)); });
  };
  setMetal(metal);
  const upload = (t, w, h, format, type, data) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, format, type, data); };
  const mip = t => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); };
  const world = (w, h, f, mips) => G.texture(w, h, f, { mips, wrap: gl.REPEAT });
  const wind = [0, 1].map(() => world(NX, NY, gl.RG16F)), dye = [0, 1].map(() => world(DW, DH, gl.RGBA16F, true));
  const soft = [0, 1].map(() => world(1024, 512, gl.RGBA16F)), half = world(1024, 512, gl.RGBA16F);
  const goal = world(DW, DH, gl.RGBA8), start = world(DW, DH, gl.RGBA8);
  upload(goal, DW, DH, gl.RGBA, gl.UNSIGNED_BYTE, assets.goal); upload(start, DW, DH, gl.RGBA, gl.UNSIGNED_BYTE, assets.start);

  const copy = G.program(`uniform sampler2D uT; out vec4 o; void main(){ vec2 R=vec2(2048.,1024.),u=gl_FragCoord.xy/R; vec4 s=vec4(0); // eight-bit steps smoothed away
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++) s+=texture(uT,u+vec2(x,y)/R)*float((2-abs(x))*(2-abs(y))); o=s/16.; }`);
  const carry = G.program(`uniform sampler2D uDye,uWind,uGoal; uniform float uDt; out vec4 o; const vec2 R=vec2(2048.,1024.);
// Sharp resampling, so folds are not blurred away as they are carried.
vec4 cubic(vec2 p){ vec2 c=floor(p-.5)+.5,f=p-c; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),s=w1+w2,m=c+w2/s;
  vec2 a=(c-1.)/R,b=m/R,d=(c+2.)/R;
  vec4 r=textureLod(uDye,vec2(b.x,a.y),0.)*s.x*w0.y+textureLod(uDye,vec2(a.x,b.y),0.)*w0.x*s.y+textureLod(uDye,b,0.)*s.x*s.y+textureLod(uDye,vec2(d.x,b.y),0.)*w3.x*s.y+textureLod(uDye,vec2(b.x,d.y),0.)*s.x*w3.y;
  return r/(s.x*w0.y+w0.x*s.y+s.x*s.y+w3.x*s.y+s.x*w3.y); }
void main(){ vec2 p=gl_FragCoord.xy, v=texture(uWind,p/R).xy; v=texture(uWind,(p-.5*uDt*v)/R).xy; vec2 q=p-uDt*v;
  vec3 c=cubic(q).rgb, wide=vec3(textureLod(uDye,q/R,2.6).rg,textureLod(uDye,q/R,1.6).b);
  c+=vec3(0.,0.,0.)*(c-wide); c+=vec3(.0055,.0039,.02)*(texture(uGoal,p/R).rgb-c);
  o=vec4(clamp(c,0.,1.),1.); }`);
  // The cloud tops at three softnesses, so the light can model small curls and great banks alike.
  const soften = G.program(`uniform sampler2D uT; uniform float uFirst; uniform vec2 uDir; out vec4 o;
void main(){ vec2 R=vec2(2048.,1024.),u=gl_FragCoord.xy/vec2(1024.,512.); vec4 s=vec4(0); float w=0.;
  for(int i=-6;i<7;i++){ float f=float(i), g=exp(-f*f/8.); w+=g; vec2 d=uDir*f/R;
    s+=g*(uFirst>.5?vec4(textureLod(uT,u+d*2.,1.).r,textureLod(uT,u+d*6.,2.5).r,textureLod(uT,u+d*17.,4.).r,textureLod(uT,u+d*3.,1.5).g)
      :vec4(texture(uT,u+d*2.).r,texture(uT,u+d*6.).g,texture(uT,u+d*17.).b,texture(uT,u+d*3.).a)); }
  o=s/w; }`);
  const show = G.program(`uniform sampler2D uA,uB,uSa,uSb,uWind,uCool,uWarm; uniform float uMix,uPx,uStep; uniform vec2 uRes,uSun; out vec4 o; const vec2 R=vec2(2048.,1024.);
vec2 P,V;
// Between two states the cloud is carried along the wind, not faded, so nothing ghosts.
vec3 D(vec2 d,float l){ return mix(textureLod(uA,(P+d-V*uMix)/R,l).rgb,textureLod(uB,(P+d+V*(1.-uMix))/R,l).rgb,uMix); }
vec4 S(vec2 d){ return mix(texture(uSa,(P+d-V*uMix)/R),texture(uSb,(P+d+V*(1.-uMix))/R),uMix); }
float H(vec2 d){ vec3 s=S(d).rgb; return 9.*D(d,1.).r+22.*s.r+40.*s.g+70.*s.b+6.*D(d,.7).b; }
void main(){ P=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)*uPx; V=texture(uWind,P/R).xy*uStep;
  float e=2.; vec2 g=vec2(H(vec2(e,0))-H(vec2(-e,0)),H(vec2(0,e))-H(vec2(0,-e)))/(2.*e);
  vec3 n=normalize(vec3(-g*.5,1.)), c=mix(D(vec2(0),0.),D(vec2(0),1.2),.4); vec4 s=S(vec2(0));
  float key=max(dot(n,normalize(vec3(uSun,.62))),0.);
  float sh=0.; for(int i=1;i<9;i++){ float t=float(i)*9.; vec4 q=S(uSun*t); sh=max(sh,(q.r*.5+q.g*.5-c.r)*60.-t*.34); }
  float sun=key*(1.-.68*smoothstep(0.,26.,sh));
  float ao=clamp(1.-.5*(s.g-c.r)-.55*(s.b-c.r),.35,1.2), a=smoothstep(.02,1.02,c.r);
  float tone=(.10+.60*a+.22*(c.b-.5))*(.26+1.15*sun)*ao;
  // The planet turns away from the sun towards the lower left, and air thickens on the day side.
  vec2 q=P/vec2(1440.,900.); float day=smoothstep(-.1,1.35,.72*q.x+.95*(1.-q.y)-.05);
  tone=tone*(.13+1.45*day)+.06*day*day;
  float warm=smoothstep(.3,1.05,s.a)*(1.-.4*smoothstep(.5,1.,a))*.9;
  float i=.03+.95*(1.-exp(-1.6*tone)); i+=(grain(gl_FragCoord.xy)-.5)/170.;
  o=vec4(mix(texture(uCool,vec2(i,.5)).rgb,texture(uWarm,vec2(i,.5)).rgb,warm),1); }`);

  // The next wind is worked out ahead, off the main thread where the browser allows it.
  const first = new Weather(assets.wind), vec = new Float32Array(NX * NY * 2);
  let worker = null, ready = null, asked = false;
  const ask = () => { if (worker && !ready && !asked) { asked = true; worker.postMessage({ dt: DT, wind: spare }, [spare.buffer]); } };
  let spare = new Float32Array(NX * NY * 2);
  if (!assets.sync) try {
    worker = new Worker("weather-worker.js"); worker.postMessage({ state: assets.wind });
    worker.onmessage = e => { ready = e.data; asked = false; }; worker.onerror = () => { worker = null; };
  } catch { worker = null; }
  const blur = () => { mip(dye[1]); G.into(half, 1024, 512); soften.use({ uT: dye[1], uFirst: 1, uDir: [1, 0] }); G.fill(); G.into(soft[1], 1024, 512); soften.use({ uT: half, uFirst: 0, uDir: [0, 1] }); G.fill(); };
  let W, H, sw, n = -1, clock = 0, seen = null;
  /** Moves the weather on by one step. False while the next wind is still being worked out. */
  function step() {
    let air = vec;
    if (worker) { if (!ready) { ask(); return false; } air = ready; } else first.step(DT, vec);
    wind.reverse(); upload(wind[1], NX, NY, gl.RG, gl.FLOAT, air); if (worker) { spare = ready; ready = null; }
    dye.reverse(); soft.reverse(); G.into(dye[1], DW, DH); carry.use({ uDye: dye[0], uWind: wind[1], uGoal: goal, uDt: STEP_PX }); G.fill(); blur(); n++; ask(); return true;
  }
  return {
    setMetal, still: 0,
    build(w, h, dpr, scale) {
      W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr); sw = w / scale;
      if (n < 0) { G.into(dye[1], DW, DH); copy.use({ uT: start }); G.fill(); blur(); first.step(DT, vec); upload(wind[1], NX, NY, gl.RG, gl.FLOAT, vec); n = 0; ask(); }
    },
    /** Draws second t. The weather can only go forward, so an earlier t holds it where it is. */
    frame(t) {
      if (seen !== null && t > seen) clock += assets.sync ? t - seen : Math.min(0.45, t - seen);
      seen = t;
      while (clock >= n * KEY) if (!step()) { clock = n * KEY; break; }
      const mix = n ? Math.min(1, Math.max(0, clock / KEY - n + 1)) : 1;
      const az = -0.75 + 0.3 * Math.sin(t / 60);
      G.into(null, W, H);
      show.use({ uA: dye[0], uB: dye[1], uSa: soft[0], uSb: soft[1], uWind: wind[1], uCool: ramps[0], uWarm: ramps[1], uMix: mix, uStep: n ? STEP_PX : 0, uPx: sw / W, uRes: [W, H], uSun: [Math.cos(az), Math.sin(az)] }); G.fill();
    },
  };
}
