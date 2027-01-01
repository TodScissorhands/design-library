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
// The colours of the picture. Cool is the high cloud, warm is the deep.
const STORM_INK = {
  juno: { cool: ["#ECEBEF", "#A6A9B6", "#525D70", "#10161F"], warm: ["#F1E8D8", "#BBA690", "#6E5A52", "#18131A"] },
  // Places and weathers, none of them metals.
  spice: { cool: ["#F3DFC0", "#CE9A62", "#7E4A2B", "#1D100C"], warm: ["#F0B98A", "#B65A32", "#64261A", "#160A0B"] },
  neptune: { cool: ["#DDEBF2", "#7FAFC9", "#2D5F86", "#081726"], warm: ["#D5E6DD", "#6DA39B", "#255A5E", "#07181D"] },
  moss: { cool: ["#E6E9D8", "#A5AE8C", "#566248", "#12170F"], warm: ["#EFE3C2", "#B99F63", "#6A5430", "#17120B"] },
  dusk: { cool: ["#E9E0EE", "#A795BC", "#574A75", "#14101F"], warm: ["#F6DCCB", "#CF917F", "#7C4450", "#1B0E18"] },
  bone: { cool: ["#F1ECE2", "#BDB4A6", "#6B645C", "#171514"], warm: ["#EEDCC6", "#B89A80", "#6A5143", "#171010"] },
  ember: { cool: ["#D9D2CF", "#857E80", "#3E3A40", "#0D0C10"], warm: ["#FFD3A1", "#DB7A3C", "#7E2B1C", "#14080A"] },
  // For Dish alone: deep teal against a dull rose.
  lagoon: { cool: ["#B9CFC6", "#5F8C8A", "#234B55", "#0A161C"], warm: ["#D9B79C", "#9A6558", "#4C2C3A", "#140D16"] },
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
  vec3 c=cubic(q).rgb;
  c+=vec3(.006,.0042,.02)*(texture(uGoal,p/R).rgb-c);
  o=vec4(clamp(c,0.,1.),1.); }`);
  // The cloud tops at three softnesses, so the light can model small curls and great banks alike.
  const soften = G.program(`uniform sampler2D uT; uniform float uFirst; uniform vec2 uDir; out vec4 o;
void main(){ vec2 R=vec2(2048.,1024.),u=gl_FragCoord.xy/vec2(1024.,512.); vec4 s=vec4(0); float w=0.;
  for(int i=-6;i<7;i++){ float f=float(i), g=exp(-f*f/8.); w+=g; vec2 d=uDir*f/R;
    s+=g*(uFirst>.5?vec4(textureLod(uT,u+d*2.,1.).r,textureLod(uT,u+d*6.,2.5).r,textureLod(uT,u+d*17.,4.).r,textureLod(uT,u+d*3.,1.5).g)
      :vec4(texture(uT,u+d*2.).r,texture(uT,u+d*6.).g,texture(uT,u+d*17.).b,texture(uT,u+d*3.).a)); }
  o=s/w; }`);
  // Fine cloud that no simulation this small could hold: a still sheet of texture, drawn through the wind.
  // Two drifts take turns, each starting afresh while the other is the one you see.
  const detail = G.texture(1024, 1024, gl.RGBA8, { mips: true, wrap: gl.REPEAT });
  const paintDetail = G.program(`out vec4 o;
float h2(vec2 p,float n){ p=mod(p,n); return hash(p+n*.37); }
float tile(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h2(i,n),h2(i+vec2(1,0),n),f.x),mix(h2(i+vec2(0,1),n),h2(i+vec2(1,1),n),f.x),f.y)*2.-1.; }
void main(){ vec2 p=gl_FragCoord.xy/1024.; vec2 w=vec2(tile(p+.3,14.),tile(p+.7,14.))*.018+vec2(tile(p,45.),tile(p+.5,45.))*.006; vec2 q=p+w;
  float a=0.,b=0.,k=.5; float n=22.; for(int i=0;i<5;i++){ a+=k*tile(q+float(i)*.17,n); b+=k*(1.-2.*abs(tile(q+float(i)*.31+.5,n))); k*=.62; n*=2.; }
  float c=0.; k=.5; n=40.; for(int i=0;i<4;i++){ c+=k*abs(tile(q+float(i)*.11,n)); k*=.6; n*=2.; }
  o=vec4(.5+.55*a,.5+.45*b,1.-1.5*c,.5+.5*tile(p,9.)); }`);
  G.into(detail, 1024, 1024); paintDetail.use({}); G.fill(); mip(detail);
  const drift = [0, 1].map(() => world(1024, 512, gl.RGBA16F)), TURN = 36;
  const carryDrift = G.program(`uniform sampler2D uD,uWind; uniform float uDt; uniform vec2 uKeep; out vec4 o; const vec2 R=vec2(2048.,1024.);
void main(){ vec2 p=gl_FragCoord.xy*2., v=texture(uWind,p/R).xy; v=texture(uWind,(p-.5*uDt*v)/R).xy; vec2 m=uDt*v; o=(texture(uD,(p-m)/R)-m.xyxy)*uKeep.xxyy; }`);
  const pushDrift = k => { drift.reverse(); G.into(drift[1], 1024, 512); carryDrift.use({ uD: drift[0], uWind: wind[1], uDt: STEP_PX, uKeep: [k % TURN ? 1 : 0, (k + TURN / 2) % TURN ? 1 : 0] }); G.fill(); };

  const show = G.program(`uniform sampler2D uA,uB,uSa,uSb,uWind,uDrift,uDetail,uCool,uWarm; uniform float uMix,uPx,uStep,uPhase; uniform vec2 uRes,uSun; out vec4 o; const vec2 R=vec2(2048.,1024.);
vec2 P,V;
// Between two states the cloud is carried along the wind, not faded, so nothing ghosts.
vec3 D(vec2 d,float l){ return mix(textureLod(uA,(P+d-V*uMix)/R,l).rgb,textureLod(uB,(P+d+V*(1.-uMix))/R,l).rgb,uMix); }
vec4 S(vec2 d){ return mix(texture(uSa,(P+d-V*uMix)/R),texture(uSb,(P+d+V*(1.-uMix))/R),uMix); }
vec4 dA,dB; float wA;
// The texture sheet through both drifts. Blending two sheets dulls them, so the spread is put back.
vec4 T(vec2 d,float scale){ vec4 a=texture(uDetail,(P+d+dA.xy)*scale/1024.),b=texture(uDetail,(P+d+dA.zw)*scale/1024.+.37); return .5+(mix(b,a,wA)-.5)/sqrt(wA*wA+(1.-wA)*(1.-wA)); }
// One deck of cloud: where its edge lies, and how high it stands.
float deck(float c,float at,float soft){ return smoothstep(at-soft,at+soft,c); }
float decks(float c,float soft){ return .34*deck(c,.27,soft*1.3)+.36*deck(c,.52,soft)+.30*deck(c,.77,soft*.9); }
void main(){ P=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)*uPx; V=texture(uWind,P/R).xy*uStep;
  vec2 q0=P-V*uMix; dA=texture(uDrift,q0/R)-(V*uMix).xyxy; wA=1.-abs(2.*fract(uPhase)-1.);
  vec4 t=T(vec2(0),1.), t3=T(vec2(0),.43); vec4 s=S(vec2(0)); vec3 c=D(vec2(0),.6);
  // Some places are torn and busy, others lie smooth.
  float busy=smoothstep(.25,.75,t3.a+.35*(s.r-s.b)), fine=(t.r-.5)*.6+(t3.r-.5)*.8;
  float eye=smoothstep(.8,.97,s.a)*(1.-smoothstep(.12,.3,s.g)); // inside the great oval
  float rough=mix(.07,.2,busy)*(1.-.8*eye), soft=mix(.030,.10,smoothstep(.3,.8,t3.g));
  float k=c.r+rough*fine; float here=decks(k,soft);
  // Light: broad swell, the lip of each deck, and the grain of its top.
  float e=3.; const vec3 B=vec3(26.,40.,60.);
  vec2 g=vec2(dot(S(vec2(e,0)).rgb-S(vec2(-e,0)).rgb,B),dot(S(vec2(0,e)).rgb-S(vec2(0,-e)).rgb,B))/(2.*e);
  vec3 n=normalize(vec3(-g*.5,1.)); float key=max(dot(n,normalize(vec3(uSun,.75))),0.);
  float shade=0.,lip=0.; for(int i=1;i<5;i++){ float d=float(i)*3.4; float h=decks(D(uSun*d,1.).r+rough*fine*.6,soft*1.2); shade=max(shade,(h-here)*(1.15-float(i)*.16)); }
  lip=max(here-decks(D(uSun*5.,1.).r+rough*fine,soft*1.2),0.);
  vec4 tl=T(uSun*2.2,1.), tm=T(uSun*4.5,.43); float emboss=(t.r-tl.r)*1.35+(t3.r-tm.r)*1.45+(t.g-tl.g)*.4;
  float ao=clamp(1.-.55*(s.g-c.r)-.45*(s.b-c.r),.45,1.2);
  float a=mix(smoothstep(.02,1.02,k),here,.62);
  float tone=(.085+.56*a)*(.34+1.0*key)*ao*(1.-1.35*clamp(shade,0.,.62))*(1.+.55*lip);
  tone*=1.+emboss*mix(.5,1.3,busy)*(.45+.55*a)*(1.-.75*eye)+.16*(t3.b-.5)+.10*(t.b-.5);
  // Towers of fresh white cloud, few and small.
  float tower=smoothstep(.70,.86,t3.a)*smoothstep(.62,.8,here)*smoothstep(.45,.75,t.b+.5*(t3.b-.3)); tone+=.26*tower*(.6+1.6*max(emboss+.25,0.));
  tone+=eye*(.045*smoothstep(.06,.4,c.r)+.02*(t3.r-.5));
  // The planet turns away from the sun towards the lower left, and air thickens on the day side.
  vec2 q=P/vec2(1440.,900.); float day=smoothstep(-.1,1.35,.72*q.x+.95*(1.-q.y)-.05);
  tone=pow(tone*(.16+1.55*day),1.12)+.045*day*day;
  float i=.015+.965*(1.-exp(-1.75*tone)); i+=(grain(gl_FragCoord.xy)-.5)/120.+(hash(gl_FragCoord.xy*.37+3.)-.5)*.03;
  float warm=clamp(smoothstep(.32,1.02,s.a+.25*(t3.a-.5)+.18*(t3.r-.5))*(1.-.5*smoothstep(.4,.95,here))+.16*(t3.b-.45),0.,1.); warm=mix(warm,1.,eye*.8);
  vec3 col=mix(texture(uCool,vec2(i,.5)).rgb,texture(uWarm,vec2(i,.5)).rgb,warm);
  // No two banks of cloud are quite the same colour.
  float hue=clamp(t3.a+.9*(s.a-.5)+.5*(s.r-s.b),0.,1.); col*=mix(vec3(.975,.99,1.02),vec3(1.04,1.01,.90),smoothstep(.2,.8,hue));
  o=vec4(col,1); }`);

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
    dye.reverse(); soft.reverse(); G.into(dye[1], DW, DH); carry.use({ uDye: dye[0], uWind: wind[1], uGoal: goal, uDt: STEP_PX }); G.fill(); blur(); n++; pushDrift(n); ask(); return true;
  }
  return {
    setMetal, still: 0,
    build(w, h, dpr, scale) {
      W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr); sw = w / scale;
      if (n < 0) { G.into(dye[1], DW, DH); copy.use({ uT: start }); G.fill(); blur(); first.step(DT, vec); upload(wind[1], NX, NY, gl.RG, gl.FLOAT, vec);
        for (n = -TURN; n < 0; n++) pushDrift(n); pushDrift(n); ask(); }
    },
    /** Draws second t. The weather can only go forward, so an earlier t holds it where it is. */
    frame(t) {
      if (seen !== null && t > seen) clock += assets.sync ? t - seen : Math.min(0.45, t - seen);
      seen = t;
      while (clock >= n * KEY) if (!step()) { clock = n * KEY; break; }
      const mix = n ? Math.min(1, Math.max(0, clock / KEY - n + 1)) : 1;
      const az = -0.75 + 0.3 * Math.sin(t / 60);
      G.into(null, W, H);
      show.use({ uA: dye[0], uB: dye[1], uSa: soft[0], uSb: soft[1], uWind: wind[1], uDrift: drift[0], uDetail: detail, uPhase: (clock / KEY) / TURN + 0, uCool: ramps[0], uWarm: ramps[1], uMix: mix, uStep: n ? STEP_PX : 0, uPx: sw / W, uRes: [W, H], uSun: [Math.cos(az), Math.sin(az)] }); G.fill();
    },
  };
}
