var BallGame = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	//#region src/scene/BallScene.ts
	var V = {
		add: (a, b) => [
			a[0] + b[0],
			a[1] + b[1],
			a[2] + b[2]
		],
		mul: (a, s) => [
			a[0] * s,
			a[1] * s,
			a[2] * s
		],
		dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
		cross: (a, b) => [
			a[1] * b[2] - a[2] * b[1],
			a[2] * b[0] - a[0] * b[2],
			a[0] * b[1] - a[1] * b[0]
		],
		norm: (a) => {
			const l = Math.hypot(a[0], a[1], a[2]) || 1;
			return [
				a[0] / l,
				a[1] / l,
				a[2] / l
			];
		},
		mix: (a, b, t) => [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t
		]
	};
	var Q = {
		axis: (a, t) => {
			const s = Math.sin(t / 2);
			return [
				a[0] * s,
				a[1] * s,
				a[2] * s,
				Math.cos(t / 2)
			];
		},
		mul: (a, b) => [
			a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
			a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
			a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
			a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
		],
		rot: (q, v) => {
			const u = [
				q[0],
				q[1],
				q[2]
			];
			const t = V.mul(V.cross(u, v), 2);
			return V.add(V.add(v, V.mul(t, q[3])), V.cross(u, t));
		},
		between: (a, b) => {
			const c = V.cross(a, b);
			const w = 1 + V.dot(a, b);
			if (w < 1e-4) return [
				0,
				1,
				0,
				0
			];
			const l = Math.hypot(c[0], c[1], c[2], w);
			return [
				c[0] / l,
				c[1] / l,
				c[2] / l,
				w / l
			];
		},
		slerp: (a, b, t) => {
			const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
			const r = a.map((v, i) => v + (b[i] * s - v) * t);
			const l = Math.hypot(r[0], r[1], r[2], r[3]);
			return [
				r[0] / l,
				r[1] / l,
				r[2] / l,
				r[3] / l
			];
		}
	};
	var BALL_COLOURS = {
		cyan: {
			name: "Cyan",
			css: "#78dcee",
			seam: [
				.42,
				.8,
				.88
			]
		},
		orange: {
			name: "Orange",
			css: "#f0781e",
			seam: [
				.9,
				.41,
				.1
			]
		},
		green: {
			name: "Green",
			css: "#52e05a",
			seam: [
				.29,
				.84,
				.32
			]
		},
		yellow: {
			name: "Yellow",
			css: "#f0cc34",
			seam: [
				.91,
				.76,
				.17
			]
		}
	};
	var C = {
		six: [
			.03,
			.034,
			.042
		],
		five: [
			.058,
			.066,
			.08
		],
		orange: [
			.62,
			.25,
			.05
		],
		blue: [
			.17,
			.36,
			.6
		],
		orangeLine: [
			1,
			.46,
			.13
		],
		blueLine: [
			.36,
			.66,
			1
		],
		calm: [
			.03,
			.034,
			.042
		],
		back: .5,
		key: [
			1,
			1.02,
			1.05
		],
		rim: [
			.36,
			.43,
			.5
		],
		shine: [
			.62,
			.7,
			.78
		],
		gloss: 1,
		lo: [
			.034,
			.039,
			.047
		],
		mid: [
			.04,
			.047,
			.057
		],
		dust: [
			.62,
			.72,
			.8
		],
		wall0: [
			.026,
			.03,
			.037
		],
		wall1: [
			.048,
			.055,
			.066
		],
		low: [
			.07,
			.08,
			.1
		],
		mouse: [
			.03,
			.036,
			.044
		],
		hush: "0.36",
		neon: [
			[
				.95,
				.4,
				.08
			],
			[
				.92,
				.76,
				.16
			],
			[
				.74,
				.88,
				.96
			],
			[
				.12,
				.72,
				.88
			],
			[
				.22,
				.82,
				.3
			]
		],
		rate: 6
	};
	var glv = (a) => `vec3(${a.map((v) => v.toFixed(3)).join(",")})`;
	var HALF_HEIGHT = 4.5;
	/** Where the camera sits, with the ball's centre at 0. */
	var EYE = [
		0,
		.5,
		6.2
	];
	/** On the main menu the chosen panel turns to its item: two on the left, two on the right. */
	var TOWARDS_ITEM = [
		V.norm([
			-.75,
			.38,
			.75
		]),
		V.norm([
			.75,
			.38,
			.75
		]),
		V.norm([
			-.75,
			-.3,
			.75
		]),
		V.norm([
			.75,
			-.3,
			.75
		])
	];
	/** In match history it turns to the list on the right. */
	var TOWARDS_LIST = V.norm([
		.45,
		.05,
		1
	]);
	/** How many areas of words the wall can dim behind. The shader has the same number. */
	var MAX_WORDS = 8;
	/** How briskly the ball moves to its place on a new page. At 6.5 it takes about a second. */
	var STIFFNESS = 6.5;
	var IDLE_AFTER_MS = 6e4;
	var COLS = 128;
	var ROWS = 64;
	/** The ball's 12 pentagons and 20 hexagons, on a sphere of radius 1. */
	function panelShapes() {
		const p = (1 + Math.sqrt(5)) / 2;
		const v = [];
		for (const a of [-1, 1]) for (const b of [-p, p]) v.push([
			0,
			a,
			b
		], [
			a,
			b,
			0
		], [
			b,
			0,
			a
		]);
		const adj = (i, j) => {
			const d = V.add(v[i], V.mul(v[j], -1));
			return Math.abs(V.dot(d, d) - 4) < .01;
		};
		const third = (i, j) => V.norm(V.add(V.mul(v[i], 2 / 3), V.mul(v[j], 1 / 3)));
		const ring = (centre, pts, five) => {
			const n = V.norm(centre);
			const u = V.norm(V.add(pts[0], V.mul(n, -V.dot(pts[0], n))));
			const w = V.cross(n, u);
			const angle = (q) => Math.atan2(V.dot(q, w), V.dot(q, u));
			return {
				c: n,
				pts: [...pts].sort((a, b) => angle(a) - angle(b)),
				five
			};
		};
		const out = [];
		const all = [...Array(12).keys()];
		for (const i of all) out.push(ring(v[i], all.filter((j) => adj(i, j)).map((j) => third(i, j)), true));
		for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
			if (!adj(i, j) || !adj(j, k) || !adj(i, k)) continue;
			const corners = [
				third(i, j),
				third(j, i),
				third(j, k),
				third(k, j),
				third(k, i),
				third(i, k)
			];
			out.push(ring(V.add(V.add(v[i], v[j]), v[k]), corners, false));
		}
		return out;
	}
	/** Adds one padded leather panel to `data`: a domed face with a soft edge, its sides and its back. */
	function addPanelMesh(p, data) {
		const N = 9;
		const K = 6;
		const first = data.length / 7;
		const n = p.pts.length;
		const at = (e, a, r) => V.norm(V.mix(p.c, V.mix(p.pts[e], p.pts[(e + 1) % n], a), r * .965));
		const top = (e, a, r) => V.mul(at(e, a, r), 1 + .035 * (1 - Math.pow(r, 6)) - .02 * Math.pow(r, 14));
		const normal = (e, a, r) => {
			const q = at(e, a, r);
			const o = V.add(q, V.mul(p.c, -V.dot(q, p.c)));
			return V.norm(V.add(q, V.mul(V.norm(o), 1.1 * Math.pow(r, 9))));
		};
		const put = (P, M, r) => data.push(...P, ...M, r);
		for (let e = 0; e < n; e++) for (let i = 0; i < K; i++) {
			const a0 = i / K;
			const a1 = (i + 1) / K;
			for (let j = 0; j < N; j++) {
				const r0 = Math.pow(j / N, .7);
				const r1 = Math.pow((j + 1) / N, .7);
				const corners = [
					[a0, r0],
					[a0, r1],
					[a1, r1],
					[a0, r0],
					[a1, r1],
					[a1, r0]
				];
				for (const [a, r] of corners) put(top(e, a, r), normal(e, a, r), r);
			}
			const side = V.norm(V.add(V.mix(p.pts[e], p.pts[(e + 1) % n], .5), V.mul(p.c, -1)));
			const T0 = top(e, a0, 1);
			const T1 = top(e, a1, 1);
			const B0 = V.mul(at(e, a0, 1), .87);
			const B1 = V.mul(at(e, a1, 1), .87);
			for (const q of [
				T0,
				B0,
				B1,
				T0,
				B1,
				T1
			]) put(q, side, 2);
			for (const q of [
				B0,
				V.mul(p.c, .87),
				B1
			]) put(q, V.mul(p.c, -1), 0);
		}
		return {
			first,
			n: data.length / 7 - first
		};
	}
	var HAZE = `
vec3 haze(vec2 uv){ vec3 lo=${glv(C.lo)}, mid=${glv(C.mid)}; float h=exp(-pow((uv.y-.10)*2.1,2.)); float s=exp(-dot((uv-vec2(.36,.14))*vec2(.75,1.2),(uv-vec2(.36,.14))*vec2(.75,1.2))); return lo+mid*h*(.42+.58*s); }
float grain(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)/255.; }`;
	var WALL = `
// The Game of Life on lit tiles, mirrored about the ball.
uniform sampler2D life;
float chance(vec2 i){ vec3 h=fract(vec3(i.xyx)*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z); }
// The film's five lights, in an order where every step between neighbours is a clean one.
vec3 light(float k){ k=clamp(k,0.,1.)*4.; vec3 a=${glv(C.neon[0])}, b=${glv(C.neon[1])}, c=${glv(C.neon[2])}, d=${glv(C.neon[3])}, e=${glv(C.neon[4])};
  return k<1.?mix(a,b,k):k<2.?mix(b,c,k-1.):k<3.?mix(c,d,k-2.):mix(d,e,k-3.); }
vec3 back(vec2 p,vec2 home){
  vec2 g=(p-home)*vec2(1.,-1.), id, at, e; float tile, core, facet=0.;
  // Flat-topped hexagons, like the ball's own panels.
  vec2 q=g/.150; vec3 h=vec3(q.x*.66667,0.,-q.x*.33333+q.y*.57735); h.y=-h.x-h.z; vec3 n=floor(h+.5), d=abs(n-h);
  if(d.x>d.y&&d.x>d.z) n.x=-n.y-n.z; else if(d.y<=d.z) n.z=-n.x-n.y;
  at=vec2(1.5*n.x,1.73205*(n.z+n.x*.5)); e=q-at; id=vec2(n.x,n.z+(n.x-mod(n.x,2.))*.5); vec2 a=abs(e);
  float edge=max(a.y,a.x*.86603+a.y*.5); tile=1.-smoothstep(.745,.800,edge); core=1.-edge; at*=.150;
  facet=chance(id*7.+floor(atan(e.y,e.x)/1.0472)+3.)-.5; vec2 cell=id;
  vec2 key=vec2(abs(at.x)*50.,id.y); float own=chance(floor(key+.5));
  vec4 L=texture2D(life,(cell+vec2(64.,32.)+.5)/vec2(128.,64.)); float on=L.r;
  vec3 stone=mix(${glv(C.wall0)},${glv(C.wall1)},smoothstep(-6.,5.,p.y));
  // Every tile has its own tone, and a slow light rolls over them like cloth.
  float roll=sin(at.x*.55+at.y*.8+t*.16+sin(at.y*.6-t*.11)*1.3);
  vec3 c=stone*(.89+.23*own+.055*roll+facet*.05); c=mix(c,c*.6+${glv(C.low)}*.4,.16*step(.72,own));
  // A lit tile glows from behind: brighter in the middle, with a little light in the gap around it.
  // Its colour comes from a wide, slow drift across the wall, so neighbours are close and nothing jumps.
  vec2 far=vec2(abs(at.x),at.y); float k=.5+.34*sin(far.x*.36+t*.045+1.6*sin(far.y*.24-t*.031))+.26*sin(far.y*.44-far.x*.20-t*.037+2.1)+(own-.5)*.06;
  vec3 warm=light(k)*(.62+.38*L.g);
  c=mix(stone*.78,c,tile);
  // Between the lit tiles the wall keeps a faint tint, stronger the closer it is to a light.
  float spill=L.b*.773; spill*=spill; c+=light(k)*(.060+.80*spill)*mix(.60,1.,tile)*(.82+.36*own)*(1.-.6*on);
  return c+(warm-c)*on*.92*mix(.12,.30+.16*core,tile); }`;
	var ROOM_VERTEX = `attribute vec2 q; varying vec2 uv; void main(){ uv=q; gl_Position=vec4(q,0.,1.); }`;
	var ROOM_FRAGMENT = `${HAZE}
varying vec2 uv; uniform vec2 home; uniform float half_w; uniform vec4 words[${MAX_WORDS}]; uniform vec3 mouse; uniform float t;
${WALL}
void main(){
  vec2 p=uv*vec2(half_w,${HALF_HEIGHT.toFixed(1)}); vec3 c=back(p,home);
  // A little light under the pointer.
  c+=${glv(C.mouse)}*.55*exp(-dot(p-mouse.xy,p-mouse.xy)*.35)*mouse.z;
  // The wall quietens behind words, wherever the page has put them.
  float q=0.; for(int i=0;i<${MAX_WORDS};i++){ vec2 d=max(abs(p-words[i].xy)-words[i].zw,0.); q=max(q,exp(-dot(d,d)*1.1)*step(.01,words[i].z)); }
  c=mix(c,mix(mix(${glv(C.wall0)},${glv(C.wall1)},.5),c,${C.hush}),q*.95);
  gl_FragColor=vec4(c+grain(gl_FragCoord.xy+fract(t)),1.); }`;
	var SKIN_VERTEX = `attribute float edge; varying float ed; attribute vec3 pos; attribute vec3 nor; uniform mat4 vp; uniform vec4 turn; uniform vec3 c; uniform vec3 at; varying vec3 n; varying vec3 w;
vec3 rot(vec4 q,vec3 v){ vec3 t=2.*cross(q.xyz,v); return v+q.w*t+cross(q.xyz,t); }
void main(){ ed=edge; w=rot(turn,pos-c)+at; n=rot(turn,nor); gl_Position=vp*vec4(w,1.); }`;
	var SKIN_FRAGMENT = `${HAZE}
varying float ed; uniform vec3 line; uniform float gloss; varying vec3 n; varying vec3 w; uniform vec3 eye; uniform vec3 tint; uniform float lit; uniform vec3 lamp; uniform vec2 res;
void main(){ vec3 N=normalize(n), E=normalize(eye-w); vec3 L=normalize(vec3(-.55,.8,.55));
  float k=max(0.,dot(N,L)*.62+.38); k*=k; float sky=.5+.5*N.y; float f=pow(1.-max(0.,dot(N,E)),3.);
  vec3 toL=lamp-w; float p=max(0.,dot(N,normalize(toL))*.7+.3)/(1.+dot(toL,toL)*.55);
  float sp=pow(max(0.,dot(N,normalize(L+E))),26.);
  vec3 c=tint*(${glv(C.key)}*k*1.05+sky*.20+p*.42)+${glv(C.rim)}*f*.34*(.35+sky)+${glv(C.shine)}*sp*.10; c+=tint*lit*.20;
  // Black glass: one soft window of light, and a thin lit line just inside each edge.
  vec3 R=reflect(-E,N); c+=gloss*(vec3(.10,.115,.14)*smoothstep(.25,.95,R.y)+vec3(.20,.22,.25)*pow(max(0.,dot(R,L)),40.));
  float bar=ed>1.5?.16:smoothstep(.785,.805,ed)*(1.-smoothstep(.835,.855,ed)), halo=ed>1.5?0.:.13*smoothstep(.45,.80,ed)*(1.-smoothstep(.84,1.,ed)); c=mix(c,line,bar)+line*halo;
  vec2 uv=gl_FragCoord.xy/res*2.-1.; float far=1.-exp(-max(0.,eye.z-w.z-5.6)*.26);
  c=mix(c,haze(uv),clamp(far,0.,.86));
  gl_FragColor=vec4(c+grain(gl_FragCoord.xy),1.); }`;
	var DUST_VERTEX = `attribute vec3 pos; uniform mat4 vp; uniform float size; varying float a; void main(){ gl_Position=vp*vec4(pos,1.); gl_PointSize=size/gl_Position.w; a=.30/(1.+abs(gl_Position.w-6.)*.4); }`;
	var DUST_FRAGMENT = `varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(${glv(C.dust)},a*smoothstep(1.,.0,d)); }`;
	function compile(gl, vertex, fragment) {
		const p = gl.createProgram();
		const parts = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]];
		for (const [type, source] of parts) {
			const shader = gl.createShader(type);
			if (!shader) throw new Error("Could not create a shader");
			gl.shaderSource(shader, `precision highp float;\n${source}`);
			gl.compileShader(shader);
			if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || "Could not compile a shader");
			gl.attachShader(p, shader);
			gl.deleteShader(shader);
		}
		gl.linkProgram(p);
		if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "Could not link the shaders");
		const u = {};
		const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
		for (let i = 0; i < count; i++) {
			const info = gl.getActiveUniform(p, i);
			if (info) u[info.name] = gl.getUniformLocation(p, info.name);
		}
		return {
			p,
			u,
			a: (name) => gl.getAttribLocation(p, name)
		};
	}
	/** Fills up the list of words, so there are always the same number to ease between. */
	function padWords(words, x, y) {
		return Array.from({ length: MAX_WORDS }, (_, i) => words[i] ?? [
			x,
			y,
			0,
			0
		]);
	}
	/** Repeatable random numbers from 0 to 1, so the ball and wall look the same on every visit. */
	function randomFrom(seed) {
		return () => (seed = seed * 16807 % 2147483647) / 2147483647;
	}
	var BallScene = class {
		/** False without WebGL. The page must still work without the scene. */
		ok = false;
		canvas;
		onAvailable;
		onMove;
		motion = window.matchMedia("(prefers-reduced-motion: reduce)");
		screen = {
			view: "closed",
			typed: 0,
			busy: false,
			choice: 0,
			match: 0,
			team: 0,
			teamSize: 2,
			seats: []
		};
		seam;
		graphics = null;
		goal = {
			width: 1280,
			height: 720,
			x: 640,
			y: 360,
			r: 150,
			words: padWords([], 640, 360)
		};
		place = { ...this.goal };
		/** How fast the ball is moving and growing, in pixels a second. */
		speed = {
			x: 0,
			y: 0,
			r: 0
		};
		pixelRatio = 1;
		/** Lowered when the graphics card can't keep up. */
		quality = 1;
		slowFor = 0;
		panels = [];
		byOrder = [];
		/** The panels in order round the ball, for the running light. */
		track = [];
		faces = [];
		motes = [];
		q = Q.axis(V.norm([
			.4,
			1,
			.1
		]), .6);
		at = [
			0,
			0,
			0
		];
		settle = 0;
		spin = [0, 0];
		want = [0, 0];
		ptr = [0, 0];
		near = false;
		mouse = 0;
		drag = null;
		dragged = -1e9;
		t = 0;
		pace = 1;
		prev = 0;
		touched = 0;
		raf = 0;
		paused = false;
		dead = false;
		random = randomFrom(7);
		cells = new Uint8Array(COLS * ROWS);
		age = new Uint8Array(COLS * ROWS);
		glow = new Float32Array(COLS * ROWS);
		spill = new Float32Array(COLS * ROWS);
		pixels = new Uint8Array(COLS * ROWS * 4);
		beat = 0;
		leak = 0;
		bornAt = [9, 9];
		bornT = -9;
		constructor(canvas, options = {}) {
			this.canvas = canvas;
			this.onAvailable = options.onAvailable;
			this.onMove = options.onMove;
			this.seam = BALL_COLOURS[options.colour ?? "cyan"].seam;
			const data = this.buildBall();
			if (!this.connect(data)) return;
			for (let i = 0; i < 60; i++) this.colonyAnywhere();
			for (let i = 0; i < 70; i++) {
				this.generation();
				this.fade(.16);
			}
			this.fitCanvas();
			for (let i = 0; i < 260; i++) this.step(1 / 40);
			this.motion.addEventListener("change", this.onMotionChange);
			canvas.addEventListener("webglcontextlost", this.onContextLost);
			canvas.addEventListener("webglcontextrestored", this.onContextRestored);
			this.paint();
			this.wake();
		}
		show(next) {
			if (next.view === "home" && this.screen.view !== "home") this.settle = 0;
			Object.assign(this.screen, next);
			this.wake();
		}
		setColour(colour) {
			this.seam = BALL_COLOURS[colour].seam;
			this.wake();
		}
		/** Moves the ball to where the page wants it: at once with `snap`, otherwise gently. */
		layout(next, pixelRatio, snap = false) {
			if (next.width < 1 || next.height < 1) return;
			this.goal = {
				...next,
				words: padWords(next.words, next.x, next.y)
			};
			this.pixelRatio = Math.min(1.5, Math.max(1, pixelRatio));
			const resized = this.fitCanvas();
			if (snap) {
				this.place = { ...this.goal };
				this.speed = {
					x: 0,
					y: 0,
					r: 0
				};
			} else this.place = {
				...this.place,
				width: next.width,
				height: next.height
			};
			if ((resized || snap) && !this.paused) this.paint();
			this.wake();
		}
		pointer(x, y) {
			if (this.motion.matches) return;
			this.want = [x, y];
			this.near = true;
			this.wake();
		}
		pointerOut() {
			if (!this.near) return;
			this.want = [0, 0];
			this.near = false;
			this.wake();
		}
		grab(x, y) {
			if (this.motion.matches) return;
			if (this.drag) {
				const dx = x - this.drag[0];
				const dy = y - this.drag[1];
				this.spin = [dy * .16 + this.spin[0] * .5, dx * .16 + this.spin[1] * .5];
			}
			this.drag = [x, y];
			this.dragged = performance.now();
			this.wake();
		}
		release() {
			this.drag = null;
		}
		pause() {
			this.paused = true;
			this.stop();
		}
		resume() {
			if (!this.paused) return;
			this.paused = false;
			this.paint();
			this.wake();
		}
		destroy() {
			this.pause();
			this.dead = true;
			this.motion.removeEventListener("change", this.onMotionChange);
			this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
			this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
			this.graphics?.gl.getExtension("WEBGL_lose_context")?.loseContext();
			this.graphics = null;
			this.ok = false;
		}
		/** True when the picture is drawn once and doesn't move: without WebGL, or with reduced motion. */
		get still() {
			return !this.ok || this.motion.matches;
		}
		/** Counts as activity: draws again if the scene had gone quiet. */
		wake() {
			this.touched = performance.now();
			if (this.raf || this.dead || this.paused || !this.graphics) return;
			this.prev = this.touched;
			this.raf = requestAnimationFrame(this.frame);
		}
		frame = (now) => {
			this.raf = requestAnimationFrame(this.frame);
			const real = Math.max(0, (now - this.prev) / 1e3);
			this.prev = now;
			if (this.motion.matches) {
				for (let i = 0; i < 200; i++) this.step(1 / 40, true);
				this.paint();
				this.stop();
				return;
			}
			const left = now - this.touched > IDLE_AFTER_MS;
			this.pace += ((left ? 0 : 1) - this.pace) * (1 - Math.exp(-Math.min(.5, real) * 1.8));
			if (left && this.pace < .01) {
				this.stop();
				return;
			}
			this.watchSpeed(real);
			this.step(Math.min(.05, real) * this.pace);
			this.paint();
		};
		stop() {
			cancelAnimationFrame(this.raf);
			this.raf = 0;
		}
		/** Draws fewer pixels if frames have been slow for a second and a half. */
		watchSpeed(real) {
			if (real > .25) return;
			this.slowFor = real > .026 ? this.slowFor + real : Math.max(0, this.slowFor - real * 2);
			if (this.slowFor > 1.5 && this.quality > .4) {
				this.quality *= .75;
				this.slowFor = 0;
				this.fitCanvas();
			}
		}
		onMotionChange = () => {
			this.want = [0, 0];
			this.near = false;
			this.drag = null;
			this.spin = [0, 0];
			this.wake();
		};
		onContextLost = (event) => {
			event.preventDefault();
			this.stop();
			this.graphics = null;
			this.ok = false;
			this.onAvailable?.(false);
		};
		onContextRestored = () => {
			if (this.dead || !this.connect(this.buildBall())) return;
			this.fade(0);
			for (let i = 0; i < 260; i++) this.step(1 / 40, true);
			this.onAvailable?.(true);
			if (!this.paused) {
				this.paint();
				this.wake();
			}
		};
		/** Makes the panels and returns their triangles. */
		buildBall() {
			const random = randomFrom(11);
			const data = [];
			this.panels = panelShapes().map((shape) => {
				const { first, n } = addPanelMesh(shape, data);
				for (let k = 0; k < 4; k++) random();
				const colour = shape.five ? C.five : C.six;
				return {
					c: shape.c,
					five: shape.five,
					first,
					n,
					ax: V.norm([
						random() - .5,
						random() - .5,
						random() - .5
					]),
					ph: (random(), random() * 6.28),
					order: random(),
					far: 0,
					lift: 0,
					push: [
						0,
						0,
						0
					],
					pv: [
						0,
						0,
						0
					],
					lit: 0,
					rest: colour,
					tint: colour,
					line: this.seam
				};
			});
			this.byOrder = [...this.panels].sort((a, b) => a.order - b.order);
			const angle = (p) => Math.atan2(p.c[1], p.c[0]);
			this.track = [...this.panels].sort((a, b) => angle(a) - angle(b));
			this.motes = Array.from({ length: 46 }, () => [
				(random() - .5) * 8,
				random() * 3.4 - 1.35,
				(random() - .5) * 5,
				random() * 6.28
			]);
			const hexagons = this.panels.filter((p) => !p.five);
			this.faces = [hexagons[2]];
			const closest = (p) => Math.max(...this.faces.map((k) => V.dot(k.c, p.c)));
			while (this.faces.length < 4) {
				const rest = hexagons.filter((h) => !this.faces.includes(h));
				this.faces.push(rest.sort((a, b) => closest(a) - closest(b))[0]);
			}
			return data;
		}
		/** Sets up WebGL. Any failure leaves `ok` false instead of breaking the page. */
		connect(data) {
			let gl = null;
			try {
				gl = this.canvas.getContext("webgl", {
					antialias: true,
					alpha: false
				});
				if (!gl) return false;
				const context = gl;
				const buffer = (values) => {
					const b = context.createBuffer();
					context.bindBuffer(context.ARRAY_BUFFER, b);
					context.bufferData(context.ARRAY_BUFFER, new Float32Array(values), context.DYNAMIC_DRAW);
					return b;
				};
				const life = gl.createTexture();
				gl.bindTexture(gl.TEXTURE_2D, life);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
				this.graphics = {
					gl,
					room: compile(gl, ROOM_VERTEX, ROOM_FRAGMENT),
					skin: compile(gl, SKIN_VERTEX, SKIN_FRAGMENT),
					dust: compile(gl, DUST_VERTEX, DUST_FRAGMENT),
					panels: buffer(data),
					quad: buffer([
						-1,
						-1,
						3,
						-1,
						-1,
						3
					]),
					motes: buffer(new Array(this.motes.length * 3).fill(0)),
					life
				};
				this.ok = true;
			} catch (error) {
				console.warn("The background could not start, so the page is showing without it.", error);
				gl?.getExtension("WEBGL_lose_context")?.loseContext();
				this.graphics = null;
				this.ok = false;
			}
			return this.ok;
		}
		/** Gives the canvas the right number of pixels. True if that changed. */
		fitCanvas() {
			const scale = this.pixelRatio * this.quality;
			const width = Math.max(1, Math.round(this.goal.width * scale));
			const height = Math.max(1, Math.round(this.goal.height * scale));
			if (this.canvas.width === width && this.canvas.height === height) return false;
			this.canvas.width = width;
			this.canvas.height = height;
			return true;
		}
		/** Moves the ball and the dimmed areas towards where the page wants them. */
		follow(dt) {
			const { place, goal, speed } = this;
			const fade = Math.exp(-dt * STIFFNESS);
			for (const k of [
				"x",
				"y",
				"r"
			]) {
				const from = place[k] - goal[k];
				const pull = (speed[k] + STIFFNESS * from) * dt;
				place[k] = goal[k] + (from + pull) * fade;
				speed[k] = (speed[k] - STIFFNESS * pull) * fade;
			}
			if (this.away() < .05) {
				Object.assign(place, {
					x: goal.x,
					y: goal.y,
					r: goal.r
				});
				this.speed = {
					x: 0,
					y: 0,
					r: 0
				};
			}
			const amount = 1 - Math.exp(-dt * 3.6);
			const move = (from, to) => from + (to - from) * amount;
			place.words = place.words.map((w, i) => w.map((v, k) => move(v, goal.words[i][k])));
		}
		/** How far the ball still has to go, in pixels. */
		away() {
			const { place, goal } = this;
			return Math.hypot(place.x - goal.x, place.y - goal.y, place.r - goal.r);
		}
		/** Half the page's width in wall units. */
		halfWidth() {
			return this.place.width / this.place.height * HALF_HEIGHT;
		}
		/** The ball's centre in wall units, from the middle of the page. */
		middle() {
			const { x, y, width, height } = this.place;
			return [(x / width * 2 - 1) * this.halfWidth(), (1 - y / height * 2) * HALF_HEIGHT];
		}
		colonyAnywhere() {
			this.colony(Math.floor(this.random() * COLS), Math.floor(this.random() * ROWS));
		}
		colony(x, y) {
			const shape = [
				0,
				1,
				2,
				3,
				4
			].map(() => [Math.floor(this.random() * 3), Math.floor(this.random() * 3)]);
			for (const [a, b] of shape) {
				const o = ((y + b) % ROWS + ROWS) % ROWS * COLS;
				const c = ((x + a) % COLS + COLS) % COLS;
				this.cells[o + c] = 1;
				this.cells[o + (COLS - c) % COLS] = 1;
			}
		}
		/** Adds up a tile's six neighbours. */
		around(from, x, y) {
			const up = (y + ROWS - 1) % ROWS * COLS;
			const down = (y + 1) % ROWS * COLS;
			const o = y * COLS;
			const l = (x + COLS - 1) % COLS;
			const r = (x + 1) % COLS;
			const a = x & 1 ? o : up;
			const b = x & 1 ? down : o;
			return from[up + x] + from[down + x] + from[a + l] + from[b + l] + from[a + r] + from[b + r];
		}
		generation() {
			const now = this.cells;
			const next = new Uint8Array(now.length);
			let alive = 0;
			for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
				const i = y * COLS + x;
				const n = this.around(now, x, y);
				if (!(now[i] ? n === 3 || n === 4 : n === 2)) continue;
				next[i] = 1;
				alive++;
				this.age[i] = now[i] ? Math.min(255, this.age[i] + 1) : 0;
			}
			this.cells = next;
			for (let k = 0; k < 3; k++) if (alive < 1150 && this.random() < .45) this.colonyAnywhere();
		}
		spread() {
			const next = new Float32Array(this.spill.length);
			for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
				const i = y * COLS + x;
				next[i] = .945 * this.around(this.spill, x, y) / 6 + .055 * this.glow[i];
			}
			this.spill = next;
		}
		fade(dt) {
			this.leak = Math.min(.2, this.leak + dt);
			while (this.leak >= 1 / 40) {
				this.leak -= 1 / 40;
				this.spread();
			}
			const up = 1 - Math.exp(-dt * 5);
			const down = 1 - Math.exp(-dt * 1.2);
			for (let i = 0; i < this.glow.length; i++) {
				const goal = this.cells[i] ? 1 - Math.min(.55, this.age[i] * .02) : 0;
				const g = this.glow[i] + (goal - this.glow[i]) * (goal > this.glow[i] ? up : down);
				this.glow[i] = g;
				this.pixels[i * 4] = g * 255;
				this.pixels[i * 4 + 1] = 255 * Math.exp(-this.age[i] * .07);
				this.pixels[i * 4 + 2] = Math.min(255, Math.sqrt(this.spill[i]) * 330);
				this.pixels[i * 4 + 3] = 255;
			}
			if (!this.graphics) return;
			const { gl, life } = this.graphics;
			gl.bindTexture(gl.TEXTURE_2D, life);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, COLS, ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.pixels);
		}
		liveWall(dt) {
			const at = [this.want[0] * this.halfWidth(), this.want[1] * HALF_HEIGHT];
			const moved = Math.hypot(at[0] - this.bornAt[0], at[1] - this.bornAt[1]);
			if (this.near && moved > .7 && this.t - this.bornT > .7) {
				this.bornT = this.t;
				this.bornAt = at;
				const home = this.middle();
				const col = Math.round((at[0] - home[0]) / .225);
				const row = Math.round((home[1] - at[1]) / .2598 - (col & 1 ? .5 : 0));
				this.colony(col + COLS / 2 - 1, row + ROWS / 2 - 1);
			}
			this.beat += dt * C.rate;
			if (this.beat >= 1) {
				this.beat -= 1;
				this.generation();
			}
			this.fade(dt);
		}
		/** What the ball should be doing for the screen that is showing. */
		plan() {
			const { view, choice, match, team, teamSize, seats, typed, busy } = this.screen;
			const front = V.norm([
				0,
				.1,
				1
			]);
			const near = (c) => [...this.panels].sort((a, b) => V.dot(b.c, c) - V.dot(a.c, c));
			const up = /* @__PURE__ */ new Map();
			const far = /* @__PURE__ */ new Map();
			if (view === "loose") {
				const shut = busy ? this.panels.length : typed * 1.5;
				this.byOrder.forEach((p, i) => {
					if (i >= shut) far.set(p, .16 + .19 * p.order);
				});
				if (busy) this.track.forEach((p, i) => {
					if (((i / this.track.length - this.t * .3) % 1 + 1) % 1 > .8) up.set(p, [
						.06,
						0,
						.9
					]);
				});
				return {
					q: null,
					up,
					far
				};
			}
			if (view === "closed") return {
				q: null,
				up,
				far
			};
			if (view === "home") {
				const p = this.faces[choice];
				up.set(p, [
					.17,
					0,
					1
				]);
				return {
					q: Q.between(p.c, TOWARDS_ITEM[choice]),
					up,
					far
				};
			}
			if (view === "history") {
				const p = near(this.faces[2].c)[match % 32];
				up.set(p, [
					.17,
					team,
					1
				]);
				return {
					q: Q.between(p.c, TOWARDS_LIST),
					up,
					far
				};
			}
			if (view === "join") {
				const c = this.faces[1].c;
				for (const p of near(c).slice(0, Math.min(19, typed))) up.set(p, [
					.1,
					0,
					1
				]);
				return {
					q: Q.between(c, front),
					up,
					far
				};
			}
			const c = this.faces[0].c;
			const q = Q.between(c, front);
			if (view === "lobby") {
				const places = near(c).slice(0, 22).map((p) => ({
					p,
					v: Q.rot(q, p.c)
				})).filter((o) => !o.p.five);
				for (const team of [1, 2]) {
					const sign = team === 1 ? -1 : 1;
					const taken = seats.filter((seat) => seat.team === team);
					places.filter((o) => o.v[0] * sign > .18).sort((a, b) => b.v[2] - a.v[2]).slice(0, taken.length).sort((a, b) => b.v[1] - a.v[1]).forEach((o, i) => {
						const { state } = taken[i];
						up.set(o.p, [
							[
								.03,
								.1,
								.19
							][state],
							team,
							[
								.16,
								.55,
								1.15
							][state]
						]);
					});
				}
				return {
					q,
					up,
					far
				};
			}
			if (view === "score") {
				const places = this.panels.map((p) => ({
					p,
					v: Q.rot(q, p.c)
				})).filter((o) => o.v[2] > .05 && o.p !== this.faces[0]);
				for (const team of [1, 2]) {
					const sign = team === 1 ? -1 : 1;
					const goals = seats.filter((seat) => seat.team === team);
					const bright = goals[0]?.state === 2;
					places.filter((o) => o.v[0] * sign > .06).sort((a, b) => b.v[2] - a.v[2]).slice(0, Math.min(8, goals.length)).forEach((o) => up.set(o.p, bright ? [
						.15,
						team,
						1.1
					] : [
						.08,
						team,
						.5
					]));
				}
				return {
					q,
					up,
					far
				};
			}
			const seen = near(c).slice(0, 19).map((p) => ({
				p,
				v: Q.rot(q, p.c)
			})).filter((o) => !o.p.five);
			for (const sign of [-1, 1]) seen.filter((o) => o.v[0] * sign > .18).sort((a, b) => b.v[2] - a.v[2]).slice(0, teamSize).forEach((o) => up.set(o.p, [
				.15,
				sign < 0 ? 1 : 2,
				1
			]));
			return {
				q,
				up,
				far
			};
		}
		step(dt, still = false) {
			if (!still) this.t += dt;
			const t = this.t;
			const ease = (k) => 1 - Math.exp(-dt * k);
			const plan = this.plan();
			const view = this.screen.view;
			this.follow(dt);
			const near = ease(3.2);
			this.ptr = [this.ptr[0] + (this.want[0] - this.ptr[0]) * near, this.ptr[1] + (this.want[1] - this.ptr[1]) * near];
			this.mouse += ((this.near ? 1 : 0) - this.mouse) * ease(2.5);
			this.turn(dt, still, plan.q);
			const inverse = [
				-this.q[0],
				-this.q[1],
				-this.q[2],
				this.q[3]
			];
			const shades = view === "lobby" || view === "score";
			const teams = shades || view === "create" || view === "history";
			const e = ease(3.4);
			for (const p of this.panels) {
				p.far += ((plan.far.get(p) ?? 0) - p.far) * ease(2.6);
				const up = plan.up.get(p);
				p.lift += ((up ? up[0] : 0) - p.lift) * e;
				p.lit += ((up ? Math.min(1, up[2]) : 0) - p.lit) * e;
				let tint = teams ? V.mix(p.rest, C.calm, C.back) : p.rest;
				let line = V.mul(this.seam, teams ? .26 : 1);
				if (up && up[1] !== 0) {
					tint = up[1] === 1 ? C.orange : C.blue;
					line = V.mul(tint, 1.5);
					if (shades) {
						tint = V.mul(tint, up[2]);
						line = V.mul(up[1] === 1 ? C.orangeLine : C.blueLine, .35 + up[2] * .6);
					}
				} else if (up) {
					tint = V.mul(this.seam, view === "loose" ? .5 : .66);
					line = V.mix(this.seam, [
						.95,
						.98,
						1
					], .62);
				}
				p.tint = V.mix(p.tint, tint, e);
				p.line = V.mix(p.line, line, e);
				this.makeWay(p, inverse, dt);
			}
			this.at[1] = Math.sin(t * .5) * .03;
			if (!still) this.liveWall(dt);
		}
		/** Turning: your drag first, then an unhurried return to the chosen panel. */
		turn(dt, still, goal) {
			const t = this.t;
			const free = performance.now() - this.dragged < 1400 && !still;
			const slow = Math.exp(-dt * (this.drag ? 9 : 1.5));
			this.spin = [this.spin[0] * slow, this.spin[1] * slow];
			if (Math.abs(this.spin[0]) + Math.abs(this.spin[1]) > .001) {
				const turned = Q.mul(Q.axis([
					0,
					1,
					0
				], this.spin[1] * dt), Q.axis([
					1,
					0,
					0
				], this.spin[0] * dt));
				this.q = Q.mul(turned, this.q);
			}
			if (!goal) this.q = Q.mul(Q.axis(V.norm([
				.12,
				1,
				0
			]), still ? 0 : dt * .11), this.q);
			else if (!free) {
				const sway = Q.mul(Q.axis([
					0,
					1,
					0
				], Math.sin(t * .35) * .1), Q.axis([
					1,
					0,
					0
				], Math.sin(t * .27) * .05));
				this.settle = Math.min(1, this.settle + dt * .7);
				const amount = 1 - Math.exp(-dt * (2.6 * this.settle + .15));
				this.q = Q.slerp(this.q, Q.mul(sway, goal), amount);
			}
		}
		/** Panels make way for the pointer, loose ones most. */
		makeWay(p, inverse, dt) {
			const { x, y, r, width, height } = this.place;
			const { at } = this.pose(p);
			const size = r / (1 - at[2] / EYE[2]);
			const dx = (x + at[0] * size - (this.ptr[0] + 1) / 2 * width) / height * 2;
			const dy = ((1 - this.ptr[1]) / 2 * height - (y - at[1] * size)) / height * 2;
			const d = Math.hypot(dx, dy);
			const f = this.near && d < .4 ? (1 - d / .4) * (.3 + p.far * 1.4) : 0;
			const force = Q.rot(inverse, [
				dx / (d || 1) * f,
				dy / (d || 1) * f,
				f * .3
			]);
			for (let k = 0; k < 3; k++) {
				p.pv[k] += (force[k] - p.push[k] * 3.2 - p.pv[k] * 2.8) * dt;
				p.push[k] += p.pv[k] * dt;
			}
		}
		/** Where a panel is and how it is turned. Loose panels also breathe and rock a little. */
		pose(p) {
			const out = 1 + p.lift + p.far * (1 + .12 * Math.sin(this.t * .7 + p.ph));
			const rock = p.far * .7 * Math.sin(this.t * .4 + p.ph);
			return {
				at: V.add(Q.rot(this.q, V.add(V.mul(p.c, out), p.push)), this.at),
				turn: Q.mul(this.q, Q.axis(p.ax, rock))
			};
		}
		paint() {
			const spot = this.place;
			this.onMove?.({
				x: spot.x,
				y: spot.y,
				r: spot.r,
				settled: this.away() < 3
			});
			if (!this.graphics) return;
			const { gl, room, skin, dust } = this.graphics;
			const { width, height } = this.canvas;
			const { width: pageWidth, height: pageHeight, x, y, r, words } = this.place;
			const halfWidth = this.halfWidth();
			const eye = V.add(EYE, [
				this.ptr[0] * .22,
				this.ptr[1] * .1,
				0
			]);
			const far = EYE[2];
			const zn = 1;
			const zf = 30;
			const a = 31 / (zn - zf);
			const b = 2 * zf * zn / (zn - zf);
			const X = r * 2 / pageWidth;
			const Y = r * 2 / pageHeight;
			const ox = X * eye[0] + x / pageWidth * 2 - 1;
			const oy = Y * eye[1] + 1 - y / pageHeight * 2;
			const view = [
				X * far,
				0,
				0,
				0,
				0,
				Y * far,
				0,
				0,
				-ox,
				-oy,
				a,
				-1,
				(ox - X * eye[0]) * far,
				(oy - Y * eye[1]) * far,
				b - a * far,
				far
			];
			const attribute = (program, name, size, stride, offset) => {
				const l = program.a(name);
				gl.enableVertexAttribArray(l);
				gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, offset);
				return l;
			};
			gl.viewport(0, 0, width, height);
			gl.clear(gl.DEPTH_BUFFER_BIT);
			gl.disable(gl.DEPTH_TEST);
			gl.disable(gl.BLEND);
			gl.useProgram(room.p);
			gl.bindBuffer(gl.ARRAY_BUFFER, this.graphics.quad);
			const corner = attribute(room, "q", 2, 0, 0);
			gl.uniform2fv(room.u.home, this.middle());
			gl.uniform1f(room.u.half_w, halfWidth);
			const units = HALF_HEIGHT * 2 / pageHeight;
			gl.uniform4fv(room.u["words[0]"], words.flatMap(([left, top, w, h]) => [
				(left - pageWidth / 2) * units,
				(pageHeight / 2 - top) * units,
				w * units,
				h * units
			]));
			gl.uniform3f(room.u.mouse, this.ptr[0] * halfWidth, this.ptr[1] * HALF_HEIGHT, this.mouse);
			gl.uniform1f(room.u.t, this.t);
			gl.bindTexture(gl.TEXTURE_2D, this.graphics.life);
			gl.uniform1i(room.u.life, 0);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.disableVertexAttribArray(corner);
			gl.useProgram(skin.p);
			gl.enable(gl.DEPTH_TEST);
			gl.bindBuffer(gl.ARRAY_BUFFER, this.graphics.panels);
			const parts = [
				attribute(skin, "pos", 3, 28, 0),
				attribute(skin, "nor", 3, 28, 12),
				attribute(skin, "edge", 1, 28, 24)
			];
			gl.uniform1f(skin.u.gloss, C.gloss);
			gl.uniformMatrix4fv(skin.u.vp, false, view);
			gl.uniform3fv(skin.u.eye, eye);
			gl.uniform2f(skin.u.res, width, height);
			gl.uniform3f(skin.u.lamp, ((this.ptr[0] + 1) / 2 * pageWidth - x) / r, (y - (1 - this.ptr[1]) / 2 * pageHeight) / r, 2.1);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
			for (const p of this.panels) {
				const { at, turn } = this.pose(p);
				gl.uniform4fv(skin.u.turn, turn);
				gl.uniform3fv(skin.u.c, p.c);
				gl.uniform3fv(skin.u.at, at);
				gl.uniform3fv(skin.u.tint, p.tint);
				gl.uniform1f(skin.u.lit, p.lit);
				gl.uniform3fv(skin.u.line, p.line);
				gl.drawArrays(gl.TRIANGLES, p.first, p.n);
			}
			for (const l of parts) gl.disableVertexAttribArray(l);
			gl.useProgram(dust.p);
			gl.depthMask(false);
			gl.bindBuffer(gl.ARRAY_BUFFER, this.graphics.motes);
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(this.motes.flatMap(([mx, my, z, h]) => [
				mx + Math.sin(this.t * .09 + h) * .5,
				my + Math.sin(this.t * .13 + h * 2) * .22,
				z
			])));
			const mote = attribute(dust, "pos", 3, 0, 0);
			gl.uniformMatrix4fv(dust.u.vp, false, view);
			gl.uniform1f(dust.u.size, 18.2 * height / 1440);
			gl.drawArrays(gl.POINTS, 0, this.motes.length);
			gl.disableVertexAttribArray(mote);
			gl.depthMask(true);
		}
	};
	//#endregion
	//#region src/scene/background.ts
	var NOT_THE_BALL = "a, button, input, select, textarea, label";
	/** Below this width pages are one column, with no room for lines. Matches style.css. */
	var NARROW = window.matchMedia("(max-width: 45rem)");
	/** The halo's size next to the ball's. Just enough to hold the ball when its panels are open. */
	var HALO = 1.5;
	/** How far a bent list's circle is outside the ball's, and where its middle row starts. In pixels. */
	var BEND_GAP = 34;
	var BEND_START = 74;
	/** How long the lines take to fade out, in milliseconds. Matches style.css. */
	var LINES_FADE_MS = 130;
	var Background = class {
		canvas = null;
		lines = null;
		halo = null;
		toFields = null;
		scene = null;
		showing = false;
		dragging = null;
		root = null;
		/** Where the halo is now. */
		ring = {
			x: 0,
			y: 0,
			r: 0
		};
		/** The fields that lines are drawn from. After a page change these stay the old ones until the lines have faded. */
		rows = [];
		linesOn = false;
		reach = null;
		changedAt = 0;
		windowSize = "";
		/** Watches the size of everything the ball's place depends on. */
		sizes = new ResizeObserver(() => this.place());
		/** Shows the scene behind a screen. `root` is where that screen's words and fields are. */
		show(view, root, more = {}) {
			this.start();
			const fresh = !this.showing;
			this.showing = true;
			this.root = root;
			this.reach = null;
			this.setLines(false);
			this.scene?.show({
				busy: false,
				...more,
				view,
				typed: countTyped(root)
			});
			this.sizes.disconnect();
			if (this.canvas) this.sizes.observe(this.canvas);
			for (const part of root.querySelectorAll("[data-ball], [data-dim]")) this.sizes.observe(part);
			this.update();
			this.place(fresh);
		}
		/** Changes what the ball is doing on the screen that is showing. */
		set(change) {
			if (!this.showing) return;
			this.scene?.show(change);
			this.measureRows();
		}
		/** Marks on the halo which part of a long list is showing. Null for none. */
		setReach(reach) {
			this.reach = reach;
			this.measureRows();
		}
		/** Stops drawing and hides the scene, for screens with their own background. */
		hide() {
			this.showing = false;
			this.root = null;
			this.sizes.disconnect();
			this.setLines(false);
			this.endDrag();
			this.update();
		}
		start() {
			if (this.canvas) return;
			const canvas = document.createElement("canvas");
			canvas.className = "tbg-scene";
			canvas.setAttribute("aria-hidden", "true");
			const lines = document.createElementNS("http://www.w3.org/2000/svg", "svg");
			lines.setAttribute("class", "tbg-lines");
			lines.setAttribute("aria-hidden", "true");
			lines.innerHTML = `<g class="tbg-lines-fields"></g><circle/>`;
			document.body.prepend(canvas, lines);
			this.canvas = canvas;
			this.lines = lines;
			this.toFields = lines.querySelector("g");
			this.halo = lines.querySelector("circle");
			const scene = new BallScene(canvas, {
				onAvailable: () => {
					this.update();
					this.place(true);
				},
				onMove: (spot) => this.moveHalo(spot)
			});
			this.scene = scene;
			window.addEventListener("resize", () => this.place());
			document.fonts.ready.then(() => this.place());
			document.addEventListener("input", (event) => {
				const form = event.target instanceof Element ? event.target.closest("form") : null;
				if (!this.showing || !form) return;
				scene.show({ typed: countTyped(form) });
				this.measureRows();
			});
			for (const type of ["focusin", "focusout"]) document.addEventListener(type, () => requestAnimationFrame(() => this.measureRows()));
			if (!scene.ok) return;
			window.addEventListener("pointermove", this.onPointerMove);
			window.addEventListener("pointerdown", this.onPointerDown);
			window.addEventListener("pointerup", this.onPointerEnd);
			window.addEventListener("pointercancel", this.onPointerEnd);
			document.documentElement.addEventListener("pointerleave", () => scene.pointerOut());
			window.addEventListener("keydown", () => scene.wake());
		}
		update() {
			this.lines?.toggleAttribute("data-on", this.showing);
			if (this.showing && this.scene?.ok === true) {
				document.documentElement.dataset.scene = "on";
				this.scene?.resume();
			} else {
				delete document.documentElement.dataset.scene;
				this.scene?.pause();
			}
		}
		/** Puts the ball where the page wants it: gently, or at once with `snap` or in a new size of window. */
		place(snap = false) {
			const { canvas, root } = this;
			if (!canvas || !root?.isConnected) return;
			const windowSize = `${window.innerWidth} ${window.innerHeight}`;
			if (windowSize !== this.windowSize) snap = true;
			this.windowSize = windowSize;
			const page = canvas.getBoundingClientRect();
			const measure = (element) => {
				const box = element.getBoundingClientRect();
				return [
					box.left - page.left + box.width / 2,
					box.top - page.top + box.height / 2,
					box.width / 2,
					box.height / 2
				];
			};
			const words = [...root.querySelectorAll("[data-dim]")].map(measure).filter(([, , , halfHeight]) => halfHeight > 4);
			const slot = root.querySelector("[data-ball]");
			if (!slot) return;
			const [x, y, half] = measure(slot);
			const ball = {
				x,
				y,
				r: (half - 1) / HALO
			};
			if (this.scene?.ok) this.scene.layout({
				width: page.width,
				height: page.height,
				...ball,
				words
			}, window.devicePixelRatio || 1, snap);
			else this.moveHalo({
				...ball,
				settled: true
			});
			this.measureRows();
		}
		/** Keeps the halo round the ball, and brings the lines in once the ball has arrived. */
		moveHalo({ x, y, r, settled }) {
			const ring = {
				x,
				y,
				r: r * HALO
			};
			const old = this.ring;
			if (ring.x !== old.x || ring.y !== old.y || ring.r !== old.r) {
				this.ring = ring;
				this.halo?.setAttribute("cx", ring.x.toFixed(2));
				this.halo?.setAttribute("cy", ring.y.toFixed(2));
				this.halo?.setAttribute("r", ring.r.toFixed(2));
				this.drawLines();
			}
			if (this.linesOn || !settled || !this.showing) return;
			if (this.scene?.still !== true && performance.now() - this.changedAt < LINES_FADE_MS) return;
			this.setLines(true);
			this.measureRows();
		}
		setLines(on) {
			if (!on) this.changedAt = performance.now();
			this.linesOn = on;
			this.toFields?.toggleAttribute("data-on", on);
		}
		/** Finds where the page's fields are, and which are in use. */
		measureRows() {
			const { canvas, root } = this;
			if (!canvas || !root) return;
			this.bendLists(root);
			if (!this.linesOn) return;
			const page = canvas.getBoundingClientRect();
			const fields = NARROW.matches ? [] : [...root.querySelectorAll("[data-line]")];
			this.rows = fields.flatMap((field) => {
				const box = field.getBoundingClientRect();
				const input = field.querySelector("input:not([type=hidden])");
				const lit = field.matches("[data-on], [data-lit]") || input instanceof HTMLInputElement && (input.value !== "" || input === document.activeElement);
				const short = field.dataset.line === "short";
				if (short && !lit) return [];
				const side = field.dataset.line === "left" ? -1 : 1;
				const row = {
					side,
					short,
					outer: (side < 0 ? box.left : box.right) - page.left,
					inner: (side < 0 ? box.right : box.left) - page.left,
					level: (short ? box.top + box.height / 2 : box.bottom) - page.top,
					lit,
					team: field.dataset.team ?? ""
				};
				const own = field.querySelector("[data-level]")?.getBoundingClientRect();
				if (field.dataset.line !== "level" || !own) return row;
				const near = row.inner - 12;
				return {
					...row,
					outer: near,
					inner: near,
					level: own.top + own.height / 2 - page.top
				};
			});
			this.drawLines();
		}
		/** Lists marked data-bend curve round the ball. */
		bendLists(root) {
			const half = (root.querySelector("[data-ball]")?.clientWidth ?? 0) / 2;
			for (const list of root.querySelectorAll("[data-bend]")) {
				const rows = [...list.children].filter((row) => row instanceof HTMLElement);
				const reach = half * .912 + BEND_GAP;
				rows.forEach((row, i) => {
					const y = (i - (rows.length - 1) / 2) * row.offsetHeight;
					const inward = reach - Math.sqrt(Math.max(0, reach * reach - y * y));
					row.style.marginLeft = NARROW.matches ? "" : `${BEND_START - inward}px`;
				});
			}
		}
		drawLines() {
			const { x, y, r } = this.ring;
			let paths = "";
			let dots = "";
			for (const { side, short, outer, inner, level, lit, team } of this.rows) {
				if (short) {
					const start = inner - 12;
					const angle = Math.atan2(level - y, start - x);
					const [endX, endY] = [x + r * Math.cos(angle), y + r * Math.sin(angle)];
					paths += `<path class="tbg-lit" d="M${px(start)} ${px(level)}L${px(endX)} ${px(endY)}"/>`;
					dots += `<circle class="tbg-lit" cx="${px(endX)}" cy="${px(endY)}" r="3.5"/>`;
					continue;
				}
				const furthest = r * .62;
				const from = level - y;
				const to = Math.max(-furthest, Math.min(furthest, from));
				const touch = x + side * Math.sqrt(r * r - to * to);
				const bend = touch + side * Math.abs(from - to);
				const turn = side < 0 ? Math.min(inner, bend) : Math.max(inner, bend);
				const end = to === from ? `H${px(touch)}` : `L${px(bend)} ${px(level)}L${px(touch)} ${px(y + to)}`;
				const look = `class="${lit ? "tbg-lit" : ""} ${team && `tbg-lines-${team}`}"`;
				paths += `<path ${look} d="M${px(outer)} ${px(level)}H${px(turn)}${end}"/>`;
				dots += `<circle ${look} cx="${px(touch)}" cy="${px(y + to)}" r="${lit ? 3.5 : 2}"/>`;
			}
			if (this.reach && !NARROW.matches) {
				const point = (part) => {
					const angle = Math.PI * .56 * (part - .5);
					return `${px(x + r * Math.cos(angle))} ${px(y + r * Math.sin(angle))}`;
				};
				const [from, to] = this.reach;
				paths += `<path class="tbg-lines-reach" d="M${point(from)}A${px(r)} ${px(r)} 0 0 1 ${point(to)}"/>`;
			}
			if (this.toFields) this.toFields.innerHTML = paths + dots;
		}
		onPointerMove = (event) => {
			if (!this.showing || !this.canvas || !this.scene) return;
			const box = this.canvas.getBoundingClientRect();
			this.scene.pointer((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2);
			if (this.dragging === event.pointerId) this.scene.grab(event.clientX, event.clientY);
		};
		onPointerDown = (event) => {
			if (!this.showing || !this.scene?.ok || event.button !== 0) return;
			if (!(event.target instanceof Element) || event.target.closest(NOT_THE_BALL)) return;
			this.dragging = event.pointerId;
			document.documentElement.dataset.sceneDrag = "";
			this.scene.grab(event.clientX, event.clientY);
		};
		onPointerEnd = (event) => {
			if (this.dragging === event.pointerId) this.endDrag();
			if (event.pointerType !== "mouse") this.scene?.pointerOut();
		};
		endDrag() {
			this.dragging = null;
			delete document.documentElement.dataset.sceneDrag;
			this.scene?.release();
		}
	};
	var px = (value) => value.toFixed(1);
	function countTyped(root) {
		let letters = 0;
		for (const field of root.querySelectorAll("input:not([type=hidden])")) letters += field.value.length;
		return letters;
	}
	var background = new Background();
	//#endregion
	//#region src/ui/page.ts
	/** The ball in the middle, with words above, below and on each side. */
	function frame(parts) {
		const { leave = "", corner = "", top = "", left = "", right = "", low = "" } = parts;
		const { lowLeft = "", lowRight = "" } = parts;
		return `
        <div class="tbg-page-leave">${leave}</div>
        <div class="tbg-page-corner">${corner}</div>
        <div class="tbg-page-top" data-dim>${top}</div>
        <div class="tbg-page-left" data-dim>${left}</div>
        <div class="tbg-page-ball" data-ball aria-hidden="true"></div>
        <div class="tbg-page-right" data-dim>${right}</div>
        ${lowLeft && `<div class="tbg-page-low-left" data-dim>${lowLeft}</div>`}
        <div class="tbg-page-low" data-dim>${low}</div>
        ${lowRight && `<div class="tbg-page-low-right" data-dim>${lowRight}</div>`}
    `;
	}
	/** The ball to the left of the words, to their right, or above them. */
	function beside(ball, words) {
		return `
        <div class="tbg-page-ball tbg-page-ball--${ball}" data-ball aria-hidden="true"></div>
        <div class="tbg-page-text tbg-page-text--${ball}" data-dim>${words}</div>
    `;
	}
	/** A label and a field, with Show at the end for passwords. */
	function pageField(field) {
		const { id, name, label, type, autocomplete, maxLength, value, line } = field;
		const toggle = `
        <button
            type="button"
            class="tbg-page-quiet"
            data-toggle-password="${id}"
            aria-label="Show ${label.toLowerCase()}"
        >Show</button>
    `;
		return `
        <div class="tbg-page-field" ${line ? `data-line="${line}"` : ""}>
            <label for="${id}">${label}</label>
            <input
                id="${id}"
                name="${name}"
                type="${type === "secret" ? "text" : type}"
                ${type === "secret" ? `class="tbg-page-secret" autocapitalize="off" spellcheck="false"` : ""}
                autocomplete="${autocomplete}"
                ${maxLength ? `maxlength="${maxLength}"` : ""}
                ${value ? `value="${value}"` : ""}
                required
            />
            ${type === "password" || type === "secret" ? toggle : ""}
        </div>
    `;
	}
	//#endregion
	//#region src/ui/form.ts
	/** Show and Hide at the end of password fields. */
	function bindPasswordToggles(root) {
		root.querySelectorAll("[data-toggle-password]").forEach((button) => {
			const input = root.querySelector(`#${button.dataset.togglePassword}`);
			const name = button.getAttribute("aria-label")?.replace("Show ", "") ?? "password";
			button.addEventListener("click", () => {
				if (!input) return;
				const show = button.textContent === "Show";
				if (input.matches(".tbg-page-secret")) input.toggleAttribute("data-shown", show);
				else input.type = show ? "text" : "password";
				button.textContent = show ? "Hide" : "Show";
				button.setAttribute("aria-label", `${show ? "Hide" : "Show"} ${name}`);
			});
		});
	}
	//#endregion
	//#region src/ui/list.ts
	/** The chosen item is brighter, and its line to the ball lights up. */
	function markChosen(items, index) {
		items.forEach((item, i) => item.toggleAttribute("data-on", i === index));
	}
	/** Pointing at an item moves the focus to it, so one item is chosen however it was picked. */
	function bindPointing(items) {
		for (const item of items) item.addEventListener("pointermove", (event) => {
			if (event.movementX === 0 && event.movementY === 0) return;
			if (document.activeElement !== item) item.focus({ preventScroll: true });
		});
	}
	/** Pages that change by themselves put the focus somewhere. Only show where for players who use the keyboard. */
	function showFocus(on) {
		document.documentElement.toggleAttribute("data-keys", on);
	}
	//#endregion
	exports.BALL_COLOURS = BALL_COLOURS;
	exports.BallScene = BallScene;
	exports.background = background;
	exports.beside = beside;
	exports.bindPasswordToggles = bindPasswordToggles;
	exports.bindPointing = bindPointing;
	exports.frame = frame;
	exports.markChosen = markChosen;
	exports.pageField = pageField;
	exports.showFocus = showFocus;
	return exports;
})({});
