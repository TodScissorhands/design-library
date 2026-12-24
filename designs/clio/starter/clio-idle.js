var ClioIdle = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// src/ambient/core/palette.ts
	var CHROME_TOKENS = {
		light: {
			appBg: "#F7F7F7",
			muted: "#6f7782",
			accent: "#496A96"
		},
		dark: {
			appBg: "#000000",
			muted: "#999999",
			accent: "#86a9d2"
		}
	};
	function parseHex(hex) {
		const value = hex.replace("#", "");
		const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
		return [
			0,
			2,
			4
		].map((i) => parseInt(full.slice(i, i + 2), 16));
	}
	function toHex(rgb) {
		return "#" + rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
	}
	function channel(c) {
		const s = c / 255;
		return s <= .03928 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
	}
	function luminance(hex) {
		const [r, g, b] = parseHex(hex);
		return .2126 * channel(r) + .7152 * channel(g) + .0722 * channel(b);
	}
	function contrastRatio(a, b) {
		const la = luminance(a);
		const lb = luminance(b);
		return (Math.max(la, lb) + .05) / (Math.min(la, lb) + .05);
	}
	function mix(from, to, t) {
		return [
			0,
			1,
			2
		].map((i) => from[i] + (to[i] - from[i]) * t);
	}
	/**
	* Idle-surface ("rich") palette: dense generative art on empty screens only. Lifts the
	* ≤1.5:1 ambient cap; ink is mixed from the background toward the chrome text colour by
	* `inkStrength` (0..1). UI text must stay on its own opaque surfaces (e.g. the footer).
	*/
	var TEXT_TOKENS = {
		light: "#303640",
		dark: "#f5f5f5"
	};
	function createRichPalette(appearance, inkStrength = .85) {
		const tokens = CHROME_TOKENS[appearance];
		const strength = Math.min(1, Math.max(0, inkStrength));
		const bg = parseHex(tokens.appBg);
		const mixTo = (target, t) => toHex(mix(bg, parseHex(target), t));
		const stroke = mixTo(TEXT_TOKENS[appearance], strength);
		const accent = mixTo(tokens.accent, strength);
		return {
			appearance,
			background: tokens.appBg,
			stroke,
			accent,
			strokeContrast: contrastRatio(stroke, tokens.appBg),
			accentContrast: contrastRatio(accent, tokens.appBg)
		};
	}
	function createLayerFade(timers, reduced) {
		let current = null;
		let incoming = null;
		let incomingMs = 0;
		const outgoing = /* @__PURE__ */ new Map();
		const shownTimers = /* @__PURE__ */ new Set();
		const retire = (layer, ms) => {
			if (ms <= 0) {
				layer.dispose();
				return;
			}
			outgoing.set(layer, timers.set(() => {
				outgoing.delete(layer);
				layer.dispose();
			}, ms));
		};
		return {
			get current() {
				return current;
			},
			get incoming() {
				return incoming;
			},
			get outgoingCount() {
				return outgoing.size;
			},
			live: () => [
				...outgoing.keys(),
				...current ? [current] : [],
				...incoming ? [incoming] : []
			],
			begin(layer, ms) {
				if (incoming && incoming !== layer) incoming.dispose();
				incoming = layer;
				incomingMs = ms;
			},
			dropIncoming() {
				incoming?.dispose();
				incoming = null;
			},
			dropCurrent() {
				current?.dispose();
				current = null;
			},
			promote() {
				if (!incoming || !incoming.ready()) return null;
				const ms = reduced() ? 0 : incomingMs;
				const next = incoming;
				incoming = null;
				next.el.style.transition = ms > 0 ? `opacity ${ms}ms linear` : "";
				next.el.offsetWidth;
				next.el.style.opacity = "1";
				if (current) retire(current, ms);
				current = next;
				const timer = timers.set(() => {
					shownTimers.delete(timer);
					if (current === next) next.shown?.();
				}, ms + 250);
				shownTimers.add(timer);
				return ms;
			},
			dispose() {
				for (const [layer, timer] of outgoing) {
					timers.clear(timer);
					layer.dispose();
				}
				outgoing.clear();
				for (const timer of shownTimers) timers.clear(timer);
				shownTimers.clear();
				current?.dispose();
				incoming?.dispose();
				current = incoming = null;
			}
		};
	}
	var REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
	/** Below this delay, wait for the next animation frame directly instead of a timer. */
	var TIMER_THRESHOLD_MS = 8;
	function browserSchedulerEnv() {
		return {
			now: () => performance.now(),
			requestFrame: (cb) => window.requestAnimationFrame(() => cb()),
			cancelFrame: (id) => window.cancelAnimationFrame(id),
			setTimer: (cb, ms) => window.setTimeout(cb, ms),
			clearTimer: (id) => window.clearTimeout(id),
			document,
			window,
			matchMedia: (q) => typeof window.matchMedia === "function" ? window.matchMedia(q) : null
		};
	}
	function createScheduler(initial, env = browserSchedulerEnv()) {
		const options = { ...initial };
		const reasons = /* @__PURE__ */ new Set(["inactive"]);
		const mql = env.matchMedia(REDUCED_MOTION_QUERY);
		let generation = 0;
		let pendingFrame = null;
		let pendingTimer = null;
		let running = false;
		let resumedAt = 0;
		let lastFrameAt = 0;
		let accumulatedMs = 0;
		let settleBaseMs = 0;
		let focused = true;
		let blurSettleAt = null;
		let stillDrawn = false;
		let frames = 0;
		let scheduledCallbacks = 0;
		let firedCallbacks = 0;
		let staleCallbacks = 0;
		let preparing = false;
		let prepareCallbacks = 0;
		const interval = () => 1e3 / Math.min(30, Math.max(1, options.updateHz));
		const WARMUP_FRAMES = 12;
		const recentDeltas = [];
		let refreshMs = 0;
		let lastRafAt = 0;
		let warmup = 0;
		let skip = 0;
		const divisor = () => {
			if (!options.framePaced || refreshMs <= 0) return 1;
			return Math.max(1, Math.ceil(1e3 / options.framePaced.maxFps / refreshMs - .1));
		};
		const noteRaf = (now) => {
			if (lastRafAt > 0) {
				const d = now - lastRafAt;
				if (d > 2 && d < 50) {
					recentDeltas.push(d);
					if (recentDeltas.length > 31) recentDeltas.shift();
					const sorted = recentDeltas.slice().sort((a, b) => a - b);
					refreshMs = sorted[sorted.length >> 1];
				}
			}
			lastRafAt = now;
		};
		const activeMs = () => accumulatedMs + (running ? env.now() - resumedAt : 0);
		const blurSettles = () => options.blurSettleMs !== void 0 && Number.isFinite(options.blurSettleMs);
		/** The settle point in running time since the last wake: the sooner of the normal and the unfocused one. */
		const settleAt = () => Math.min(options.settleMs, blurSettleAt ?? Infinity);
		/** While unfocused, (re)start the unfocused countdown from now. */
		const armBlurSettle = () => {
			blurSettleAt = !focused && blurSettles() ? activeMs() - settleBaseMs + options.blurSettleMs : null;
		};
		const fieldTime = () => activeMs() / 1e3;
		const isReduced = () => options.reducedMotion === "reduce" || options.reducedMotion === "system" && Boolean(mql?.matches);
		function getState() {
			return {
				running,
				reasons: [...reasons],
				reducedMotion: isReduced(),
				fieldTime: fieldTime(),
				activeSinceWakeMs: activeMs() - settleBaseMs,
				settleAtMs: settleAt(),
				frames,
				scheduledCallbacks,
				firedCallbacks,
				staleCallbacks,
				preparing,
				prepareCallbacks,
				refreshMs: Math.round(refreshMs * 100) / 100,
				frameDivisor: options.framePaced ? divisor() : 0
			};
		}
		function cancelPending() {
			generation++;
			if (pendingFrame !== null) env.cancelFrame(pendingFrame);
			if (pendingTimer !== null) env.clearTimer(pendingTimer);
			pendingFrame = null;
			pendingTimer = null;
		}
		function schedule(delayMs, run = tick) {
			const token = generation;
			const requestFrame = () => {
				pendingTimer = null;
				scheduledCallbacks++;
				pendingFrame = env.requestFrame(() => run(token));
			};
			if (delayMs > TIMER_THRESHOLD_MS) {
				scheduledCallbacks++;
				pendingTimer = env.setTimer(() => {
					firedCallbacks++;
					if (token !== generation || !(running || preparing)) {
						staleCallbacks++;
						return;
					}
					requestFrame();
				}, delayMs);
			} else requestFrame();
		}
		function tick(token) {
			pendingFrame = null;
			firedCallbacks++;
			if (token !== generation || !running) {
				staleCallbacks++;
				return;
			}
			if (options.framePaced && warmup < WARMUP_FRAMES) {
				warmup++;
				noteRaf(env.now());
				if (++skip < divisor()) {
					schedule(0);
					return;
				}
				skip = 0;
			}
			const started = env.now();
			lastFrameAt = started;
			frames++;
			options.onFrame(fieldTime());
			if (options.isFinished?.()) {
				reasons.add("finished");
				reconcile();
				return;
			}
			if (activeMs() - settleBaseMs >= settleAt()) {
				reasons.add("settled");
				reconcile();
				return;
			}
			if (options.framePaced) {
				const d = divisor();
				schedule(warmup >= WARMUP_FRAMES && d > 1 ? Math.max(0, (d - .5) * refreshMs - (env.now() - started)) : 0);
				return;
			}
			schedule(Math.max(0, interval() - (env.now() - started)));
		}
		function prepareTick(token) {
			pendingFrame = null;
			firedCallbacks++;
			if (token !== generation || !preparing) {
				staleCallbacks++;
				return;
			}
			prepareCallbacks++;
			if (options.prepareStill.step()) {
				preparing = false;
				stillDrawn = true;
				options.onStill(fieldTime());
				options.onStateChange?.(getState());
				return;
			}
			schedule(0, prepareTick);
		}
		function stopPreparing() {
			if (!preparing) return;
			preparing = false;
			cancelPending();
		}
		function reconcile() {
			const shouldRun = reasons.size === 0;
			if (shouldRun && !running) {
				running = true;
				lastRafAt = 0;
				skip = 0;
				warmup = 0;
				resumedAt = env.now();
				stillDrawn = false;
				cancelPending();
				const sinceLast = env.now() - lastFrameAt;
				schedule(lastFrameAt === 0 || options.framePaced ? 0 : Math.max(0, interval() - sinceLast));
			} else if (!shouldRun && running) {
				accumulatedMs += env.now() - resumedAt;
				running = false;
				cancelPending();
			}
			const reducedStill = !running && reasons.has("reduced-motion") && !reasons.has("inactive") && !reasons.has("disposed");
			const canPrepare = reducedStill && [...reasons].every((r) => r === "reduced-motion" || r === "settled" || r === "finished");
			if (preparing && !(canPrepare && !stillDrawn)) stopPreparing();
			if (reducedStill && !stillDrawn) {
				const prep = options.prepareStill;
				if (!prep || prep.ready()) {
					stillDrawn = true;
					options.onStill(fieldTime());
				} else if (canPrepare && !preparing) {
					preparing = true;
					cancelPending();
					schedule(0, prepareTick);
				}
			}
			options.onStateChange?.(getState());
		}
		function setReason(reason, on) {
			if (on) reasons.add(reason);
			else reasons.delete(reason);
		}
		function syncEnvironment() {
			setReason("hidden", env.document?.visibilityState === "hidden");
			setReason("blurred", options.pauseOnBlur && env.document !== null && !env.document.hasFocus());
			setReason("reduced-motion", isReduced());
		}
		const onVisibility = () => {
			setReason("hidden", env.document?.visibilityState === "hidden");
			reconcile();
		};
		const onBlur = () => {
			const wasFocused = focused;
			focused = false;
			if (wasFocused && !reasons.has("inactive")) armBlurSettle();
			setReason("blurred", options.pauseOnBlur);
			reconcile();
		};
		const onFocus = () => {
			const wasFocused = focused;
			focused = true;
			blurSettleAt = null;
			setReason("blurred", false);
			if (!wasFocused && blurSettles() && !reasons.has("inactive") && !reasons.has("disposed")) {
				options.onRefocus?.();
				wakeNow();
			}
			reconcile();
		};
		function wakeNow() {
			reasons.delete("settled");
			reasons.delete("finished");
			settleBaseMs = activeMs();
			armBlurSettle();
		}
		const onMotionChange = () => {
			setReason("reduced-motion", isReduced());
			stillDrawn = false;
			reconcile();
		};
		env.document?.addEventListener("visibilitychange", onVisibility);
		env.window?.addEventListener("blur", onBlur);
		env.window?.addEventListener("focus", onFocus);
		mql?.addEventListener("change", onMotionChange);
		return {
			start() {
				if (reasons.has("disposed") || !reasons.has("inactive")) return;
				reasons.delete("inactive");
				reasons.delete("settled");
				settleBaseMs = activeMs();
				syncEnvironment();
				focused = env.document === null || env.document.hasFocus();
				armBlurSettle();
				stillDrawn = false;
				if (reasons.size > 0) {
					const prep = options.prepareStill;
					stillDrawn = !(reasons.has("reduced-motion") && prep && !prep.ready());
					options.onStill(fieldTime());
				}
				reconcile();
			},
			stop() {
				if (reasons.has("disposed")) return;
				reasons.add("inactive");
				reconcile();
			},
			wake() {
				if (reasons.has("disposed") || reasons.has("inactive")) return;
				wakeNow();
				reconcile();
			},
			renderNow() {
				if (reasons.has("disposed") || reasons.has("inactive")) return;
				if (running) options.onFrame(fieldTime());
				else options.onStill(fieldTime());
			},
			setOptions(patch) {
				if (reasons.has("disposed")) return;
				Object.assign(options, patch);
				if (!reasons.has("inactive")) syncEnvironment();
				if ("blurSettleMs" in patch && !reasons.has("inactive")) armBlurSettle();
				stillDrawn = false;
				reconcile();
			},
			getState,
			dispose() {
				if (reasons.has("disposed")) return;
				reasons.add("disposed");
				reconcile();
				env.document?.removeEventListener("visibilitychange", onVisibility);
				env.window?.removeEventListener("blur", onBlur);
				env.window?.removeEventListener("focus", onFocus);
				mql?.removeEventListener("change", onMotionChange);
			}
		};
	}
	// src/ambient/core/themes.ts
	/**
	* Motion v1 themes: one table that every moving style reads (living contours, streaks and the
	* flow-curve stills). Each theme is built from a metal ramp: a dark background, soft
	* low-contrast line colours (interpolated in OKLCH, so the steps keep their lightness and hue
	* evenly) and a rare light glint. Subtle and easy on the eyes, for idle screens. "mono"
	* follows the existing black-and-white light/dark palette.
	*
	* OKLab conversion after Björn Ottosson, "A perceptual color space for image processing"
	* (https://bottosson.github.io/posts/oklab/), whose matrices are public domain.
	*/
	/** Metal ramps (stops at 0, 33, 67 and 100%, light to dark), from the user's palette references; the four suggested first. */
	var METAL_RAMPS = {
		graphite: {
			label: "Graphite",
			stops: [
				"#D3D5D8",
				"#8A8E93",
				"#3A3E43",
				"#040507"
			]
		},
		steel: {
			label: "Steel",
			stops: [
				"#D6DEE6",
				"#8E9CAB",
				"#4D5A68",
				"#18202A"
			]
		},
		titanium: {
			label: "Titanium",
			stops: [
				"#E3E1DD",
				"#ABA7A1",
				"#686863",
				"#282926"
			]
		},
		bronze: {
			label: "Bronze",
			stops: [
				"#EBCFA8",
				"#BD8A55",
				"#7A4F2A",
				"#2C190B"
			]
		},
		aluminum: {
			label: "Aluminum",
			stops: [
				"#E6EDF4",
				"#AFBDCB",
				"#6E7E8F",
				"#2A3441"
			]
		},
		silver: {
			label: "Silver",
			stops: [
				"#FAFAFA",
				"#CDCDCE",
				"#8B8B8E",
				"#2F2F32"
			]
		},
		platinum: {
			label: "Platinum",
			stops: [
				"#F5F1E9",
				"#D8CDBD",
				"#A69884",
				"#5C5040"
			]
		},
		gold: {
			label: "Gold",
			stops: [
				"#F6E7B8",
				"#DDB866",
				"#A87B2C",
				"#4A3210"
			]
		},
		brass: {
			label: "Brass",
			stops: [
				"#ECE2B6",
				"#C9B26A",
				"#8C7535",
				"#3B3014"
			]
		},
		copper: {
			label: "Copper",
			stops: [
				"#F4CDB6",
				"#D98B62",
				"#9C4F2E",
				"#3E1A0D"
			]
		}
	};
	/** The palette sheet's ground (Reader.css): stop 4 at 30% over black. The footer is black. */
	function sheetGround(stops) {
		return `#${parseHex(stops[3]).map((c) => Math.round(c * .3).toString(16).padStart(2, "0")).join("")}`;
	}
	/** WCAG contrast of two opaque colours, 1 to 21. */
	function contrast(a, b) {
		const luminance = (hex) => {
			const [r, g, bl] = parseHex(hex).map((c) => toLinear(c / 255));
			return .2126 * r + .7152 * g + .0722 * bl;
		};
		const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
		return (high + .05) / (low + .05);
	}
	/**
	* The quiet text tone of a ramp (keys in the palette, asleep tabs in the
	* footer): stop 3, raised towards stop 2 only as far as it takes to read at
	* 3:1 on the sheet, so it stays well below the labels.
	*/
	function quietTone(stops) {
		const ground = sheetGround(stops);
		for (let step = 0; step < 50; step++) {
			const tone = step ? mixOklch(stops[2], stops[1], step / 50) : stops[2];
			if (contrast(tone, ground) >= 3.05) return tone;
		}
		return stops[1];
	}
	[...Object.keys(METAL_RAMPS)];
	/**
	* A calm, low-contrast theme from a metal ramp: the darkest stop is the background, lines run
	* from the 67% shade up towards (not quite to) the 33% shade, and a very few lines catch the
	* lightest shade, like a glint on brushed metal.
	*/
	function metalTheme(id) {
		const { label, stops } = METAL_RAMPS[id];
		const [s0, s33, s67, s100] = stops;
		return {
			id,
			label,
			appearance: "dark",
			background: s100,
			sheen: mixOklch(s100, s67, .22),
			ramp: [mixOklch(s100, s67, .75), mixOklch(s67, s33, .55)],
			spots: [{
				color: mixOklch(s33, s0, .5),
				weight: .02
			}],
			glow: false
		};
	}
	/** The theme for `id`; "mono" is built from the black-and-white palette of the current appearance. */
	function themeFor(id, mono) {
		if (id !== "mono") return metalTheme(id);
		return {
			id,
			label: mono.appearance === "dark" ? "Dark" : "Light",
			appearance: mono.appearance,
			background: mono.background,
			sheen: mono.background,
			ramp: [mono.stroke],
			spots: [],
			glow: false
		};
	}
	/** An AmbientPalette view of a theme (background, mid-ramp stroke, first spot as accent). */
	function themePalette(theme, mono) {
		if (theme.id === "mono") return mono;
		return {
			...mono,
			appearance: theme.appearance,
			background: theme.background,
			stroke: rampAt(theme, .5),
			accent: theme.spots[0]?.color ?? rampAt(theme, 1)
		};
	}
	var toLinear = (c) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
	var fromLinear = (c) => c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055;
	function hexToOklch(hex) {
		const [r, g, b] = parseHex(hex).map((c) => toLinear(c / 255));
		const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
		const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
		const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
		const L = .2104542553 * l + .793617785 * m - .0040720468 * s;
		const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s;
		const B = .0259040371 * l + .7827717662 * m - .808675766 * s;
		return [
			L,
			Math.hypot(A, B),
			Math.atan2(B, A)
		];
	}
	function oklchToHex([L, C, h]) {
		const A = C * Math.cos(h), B = C * Math.sin(h);
		const l = (L + .3963377774 * A + .2158037573 * B) ** 3;
		const m = (L - .1055613458 * A - .0638541728 * B) ** 3;
		const s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
		return "#" + [
			4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
			-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
			-.0041960863 * l - .7034186147 * m + 1.707614701 * s
		].map((c) => Math.round(Math.min(1, Math.max(0, fromLinear(c))) * 255).toString(16).padStart(2, "0")).join("");
	}
	/** Mix two colours in OKLCH (hue along the shorter arc; an achromatic end takes the other's hue). */
	function mixOklch(a, b, t) {
		const x = hexToOklch(a), y = hexToOklch(b);
		let ha = x[2], hb = y[2];
		if (x[1] < 1e-4) ha = hb;
		if (y[1] < 1e-4) hb = ha;
		let dh = hb - ha;
		if (dh > Math.PI) dh -= 2 * Math.PI;
		if (dh < -Math.PI) dh += 2 * Math.PI;
		return oklchToHex([
			x[0] + (y[0] - x[0]) * t,
			x[1] + (y[1] - x[1]) * t,
			ha + dh * t
		]);
	}
	/** The ink ramp at t in [0, 1]. */
	function rampAt(theme, t) {
		const stops = theme.ramp;
		if (stops.length === 1) return stops[0];
		const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
		const i = Math.min(stops.length - 2, Math.floor(x));
		return mixOklch(stops[i], stops[i + 1], x - i);
	}
	/** `n` evenly spaced ramp samples (one when the ramp is flat). */
	function rampSamples(theme, n) {
		if (theme.ramp.length === 1 || n <= 1) return [rampAt(theme, theme.ramp.length === 1 ? 0 : .5)];
		return Array.from({ length: n }, (_, i) => rampAt(theme, i / (n - 1)));
	}
	/** Up to `max` inks with weights: ramp samples share what the spot colours leave. */
	function themeInks(theme, max) {
		const spots = theme.spots.slice(0, Math.max(0, max - 1));
		const ramp = rampSamples(theme, max - spots.length);
		const rest = Math.max(0, 1 - spots.reduce((a, s) => a + s.weight, 0));
		return {
			colors: [...ramp, ...spots.map((s) => s.color)],
			weights: [...ramp.map(() => rest / ramp.length), ...spots.map((s) => s.weight)]
		};
	}
	// src/ambient/core/rng.ts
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
	/** Derive an independent stream seed so engines sharing a seed do not share sequences. */
	function deriveSeed(seed, salt) {
		return Math.imul(seed >>> 0 ^ Math.imul(salt, 2654435761), 2246822507) >>> 0;
	}
	// src/ambient/core/noise.ts
	var GRADIENTS = new Float32Array([
		1,
		1,
		0,
		-1,
		1,
		0,
		1,
		-1,
		0,
		-1,
		-1,
		0,
		1,
		0,
		1,
		-1,
		0,
		1,
		1,
		0,
		-1,
		-1,
		0,
		-1,
		0,
		1,
		1,
		0,
		-1,
		1,
		0,
		1,
		-1,
		0,
		-1,
		-1
	]);
	function fade(t) {
		return t * t * t * (t * (t * 6 - 15) + 10);
	}
	function createNoise3(seed) {
		const rng = createRng(seed);
		const base = /* @__PURE__ */ new Uint8Array(256);
		for (let i = 0; i < 256; i++) base[i] = i;
		for (let i = 255; i > 0; i--) {
			const j = Math.floor(rng() * (i + 1));
			const tmp = base[i];
			base[i] = base[j];
			base[j] = tmp;
		}
		const perm = /* @__PURE__ */ new Uint8Array(512);
		for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
		const dot = (hash, x, y, z) => {
			const g = hash % 12 * 3;
			return GRADIENTS[g] * x + GRADIENTS[g + 1] * y + GRADIENTS[g + 2] * z;
		};
		return (x, y, z) => {
			const xf = Math.floor(x);
			const yf = Math.floor(y);
			const zf = Math.floor(z);
			const X = xf & 255;
			const Y = yf & 255;
			const Z = zf & 255;
			x -= xf;
			y -= yf;
			z -= zf;
			const u = fade(x);
			const v = fade(y);
			const w = fade(z);
			const A = perm[X] + Y;
			const AA = perm[A] + Z;
			const AB = perm[A + 1] + Z;
			const B = perm[X + 1] + Y;
			const BA = perm[B] + Z;
			const BB = perm[B + 1] + Z;
			const lerp = (a, b, t) => a + (b - a) * t;
			return lerp(lerp(lerp(dot(perm[AA], x, y, z), dot(perm[BA], x - 1, y, z), u), lerp(dot(perm[AB], x, y - 1, z), dot(perm[BB], x - 1, y - 1, z), u), v), lerp(lerp(dot(perm[AA + 1], x, y, z - 1), dot(perm[BA + 1], x - 1, y, z - 1), u), lerp(dot(perm[AB + 1], x, y - 1, z - 1), dot(perm[BB + 1], x - 1, y - 1, z - 1), u), v), w);
		};
	}
	// src/ambient/engines/denseFlow.ts
	function placeFieldFeatures(seed, width, height, attractors, quietAreas) {
		const rng = createRng(deriveSeed(seed, 900));
		const short = Math.min(width, height);
		const out = {
			attractors: [],
			quiet: []
		};
		const n = Math.max(0, Math.min(3, Math.floor(attractors)));
		for (let i = 0; i < n; i++) {
			const x = width * (.15 + .7 * rng());
			const y = height * (.18 + .64 * rng());
			const sigma = short * (.12 + .1 * rng());
			const rotation = (i % 2 === 0 ? 1 : -1) * (.9 + .6 * rng());
			const kind = rng();
			const radial = kind < .35 ? .7 : kind < .6 ? -.7 : 0;
			out.attractors.push({
				x,
				y,
				sigma,
				rotation,
				radial
			});
			out.quiet.push({
				x,
				y,
				sigma: sigma * .45,
				depth: .6,
				spread: false
			});
		}
		const q = Math.max(0, Math.min(2, Math.floor(quietAreas)));
		for (let i = 0; i < q; i++) out.quiet.push({
			x: width * (.1 + .8 * rng()),
			y: height * (.1 + .8 * rng()),
			sigma: short * (.1 + .08 * rng()),
			depth: .85,
			spread: true
		});
		return out;
	}
	/** Atlas glyphs: the density ramp, then the direction glyphs. */
	var GLYPH_ATLAS = " .:-=+*#%@|/\\";
	var DIRECTION_GLYPHS = [
		3,
		12,
		10,
		11
	];
	/** Atlas index for a cell, plus FAINT for the faint ink row; 0 is blank. */
	function chooseGlyph(c) {
		const d = Math.min(1, Math.max(0, c.density));
		const sparse = () => c.hash < (.1 + .5 * d) * (1 - .8 * c.calm) ? 33 : 0;
		const direction = () => {
			let a = c.angle % Math.PI;
			if (a < 0) a += Math.PI;
			return DIRECTION_GLYPHS[Math.round(a / (Math.PI / 4)) % 4];
		};
		if (c.onContour !== null) {
			if (d < .12) return sparse();
			if (c.onContour) return direction();
			return c.strength > .3 && c.hash < .35 + .5 * d ? direction() + 32 : sparse();
		}
		if (d < .18) return sparse();
		if (c.strength > .3) return direction() + (d < .5 ? 32 : 0);
		return 1 + Math.min(8, Math.floor(d * 9)) + (d < .5 ? 32 : 0);
	}
	var FIELD_CELL_CSS = 6;
	var WIDTH_BUCKETS = 12;
	var RUN_POINTS = 8;
	var NODE_WORK = 1.5;
	/** Work per ASCII cell (several bilinear samples and the choice). */
	var GLYPH_WORK = 1;
	/** Stream-function level sets per unit potential in contour mode. */
	var CONTOUR_LEVELS = 6;
	function createDenseFlowEngine(options = {}) {
		const minSep = options.minSeparation ?? 3.5;
		const maxSep = options.maxSeparation ?? 14;
		const minClearance = options.minClearance ?? 2;
		const h = options.stepCss ?? 1.25;
		const maxSteps = options.maxSteps ?? 480;
		const minPoints = Math.ceil((options.minLengthCss ?? 36) / h);
		const featureCss = options.featureCss ?? 520;
		const densityFeatureCss = options.densityFeatureCss ?? 420;
		const minWidth = options.minWidth ?? .45;
		const maxWidth = options.maxWidth ?? 1.5;
		const maxWidthToSep = options.maxWidthToSeparation ?? .4;
		const workPerUpdate = options.workPerUpdate ?? 900;
		const strokePointsPerUpdate = options.strokePointsPerUpdate ?? 900;
		const holdSeconds = options.holdSeconds ?? 14;
		const fadeSeconds = options.fadeSeconds ?? 4;
		const evolve = options.evolve ?? .12;
		const attractorCount = options.attractors ?? 0;
		const quietCount = options.quietAreas ?? 0;
		const quietSpread = Math.max(1, options.quietSpread ?? 8);
		const render = options.render ?? "lines";
		const glyphCell = options.glyphCellCss ?? {
			width: 7,
			height: 12
		};
		const glyphsPerUpdate = options.glyphsPerUpdate ?? 700;
		let features = {
			attractors: [],
			quiet: []
		};
		let quietActive = false;
		let nodeWork = NODE_WORK;
		let cellW = 1;
		let cellH = 1;
		let gCols = 0;
		let gRows = 0;
		let atlas = null;
		const hashCell = maxSep / 2;
		const widthFloor = minWidth * .35;
		let width = 0;
		let height = 0;
		let ppc = 1;
		let seed = 0;
		let palette = null;
		let flowNoise = () => 0;
		let densityNoise = () => 0;
		let fCols = 0;
		let fRows = 0;
		let vx = /* @__PURE__ */ new Float32Array(0);
		let vy = /* @__PURE__ */ new Float32Array(0);
		let dens = /* @__PURE__ */ new Float32Array(0);
		/** 0 = normal, 1 = fully quiet (spacing widened by `quietSpread`). */
		let calm = /* @__PURE__ */ new Float32Array(0);
		/** Flow strength (curl magnitude) per field node, and its running sum for the mean. */
		let speed = /* @__PURE__ */ new Float32Array(0);
		let speedSum = 0;
		let potential = /* @__PURE__ */ new Float32Array(0);
		let hCols = 0;
		let hRows = 0;
		let build = null;
		let generation = 0;
		let phase = "build-visible";
		let phaseStart = 0;
		let fadeWeight = 0;
		let clock = 0;
		const visibleRuns = {
			data: [],
			head: 0
		};
		const incomingRuns = {
			data: [],
			head: 0
		};
		let visible = null;
		let current = null;
		let incoming = null;
		let needsFullDraw = true;
		let pendingFadeBlit = false;
		let pendingCopyToCurrent = false;
		let preparingStill = false;
		let lastWork = 0;
		let lastStroked = 0;
		const RAMP_UNIT = 120;
		let fieldUpdates = 0;
		let traceUpdates = 0;
		function budgetFor(b) {
			const n = b.fieldRow < fRows ? fieldUpdates++ : traceUpdates++;
			return Math.min(workPerUpdate, RAMP_UNIT * (n + 1));
		}
		let completionStage = 0;
		let incomingStage = 0;
		let prepStage = 0;
		function makeSurface() {
			const w = Math.max(1, Math.round(width * ppc));
			const hgt = Math.max(1, Math.round(height * ppc));
			const doc = (visible?.canvas)?.ownerDocument ?? (typeof document !== "undefined" ? document : void 0);
			if (doc) {
				const canvas = doc.createElement("canvas");
				canvas.width = w;
				canvas.height = hgt;
				const ctx = canvas.getContext("2d", { alpha: false });
				return ctx ? {
					canvas,
					ctx
				} : null;
			}
			if (typeof OffscreenCanvas !== "undefined") {
				const canvas = new OffscreenCanvas(w, hgt);
				const ctx = canvas.getContext("2d", { alpha: false });
				return ctx ? {
					canvas,
					ctx
				} : null;
			}
			return null;
		}
		function clearTo(ctx) {
			ctx.fillStyle = palette.background;
			ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
		}
		function fieldRowCompute(row, z) {
			const y = row * FIELD_CELL_CSS;
			for (let col = 0; col < fCols; col++) {
				const x = col * FIELD_CELL_CSS;
				const fx = x / featureCss;
				const fy = y / featureCss;
				let psi = flowNoise(fx, fy, z) + .45 * flowNoise(fx * 2.1 + 17, fy * 2.1 + 5, z * 1.3);
				for (const a of features.attractors) {
					const dx = x - a.x, dy = y - a.y;
					psi += a.rotation * Math.exp(-(dx * dx + dy * dy) / (2 * a.sigma * a.sigma));
				}
				potential[row * fCols + col] = psi;
				const d = .5 + .5 * (densityNoise(x / densityFeatureCss, y / densityFeatureCss, z * .7) * 1.4 + .35 * densityNoise(x / 140 + 9, y / 140 + 3, z));
				let quiet = 1;
				let open = 1;
				for (const q of features.quiet) {
					const dx = x - q.x, dy = y - q.y;
					const g = Math.exp(-(dx * dx + dy * dy) / (2 * q.sigma * q.sigma));
					quiet *= 1 - q.depth * g;
					if (q.spread) open *= 1 - g;
				}
				calm[row * fCols + col] = 1 - open;
				const s = Math.min(1, Math.max(0, d * quiet));
				dens[row * fCols + col] = s * s * (3 - 2 * s);
			}
		}
		/** Curl of the potential for one row: divergence-free unit flow. Needs potential rows row-1..row+1. */
		function curlRow(row) {
			for (let col = 0; col < fCols; col++) {
				const i = row * fCols + col;
				let ax = potential[Math.min(fRows - 1, row + 1) * fCols + col] - potential[Math.max(0, row - 1) * fCols + col];
				let ay = -(potential[row * fCols + Math.min(fCols - 1, col + 1)] - potential[row * fCols + Math.max(0, col - 1)]);
				if (features.attractors.length) {
					const flow = Math.hypot(ax, ay);
					const x = col * FIELD_CELL_CSS, y = row * FIELD_CELL_CSS;
					for (const a of features.attractors) {
						if (a.radial === 0) continue;
						const dx = a.x - x, dy = a.y - y;
						const r = Math.hypot(dx, dy);
						if (r < .001) continue;
						const w = a.radial * (r / a.sigma) * Math.exp(.5 - r * r / (2 * a.sigma * a.sigma)) * flow;
						ax += w * dx / r;
						ay += w * dy / r;
					}
				}
				const len = Math.hypot(ax, ay);
				speed[i] = len;
				speedSum += len;
				vx[i] = len > 1e-6 ? ax / len : 0;
				vy[i] = len > 1e-6 ? ay / len : 0;
			}
		}
		let sampleX = 0;
		let sampleY = 0;
		function flowAt(x, y) {
			const fx = Math.min(fCols - 1.001, Math.max(0, x / FIELD_CELL_CSS));
			const fy = Math.min(fRows - 1.001, Math.max(0, y / FIELD_CELL_CSS));
			const ix = Math.floor(fx);
			const iy = Math.floor(fy);
			const u = fx - ix;
			const v = fy - iy;
			const i = iy * fCols + ix;
			const j = i + fCols;
			const ax = (vx[i] * (1 - u) + vx[i + 1] * u) * (1 - v) + (vx[j] * (1 - u) + vx[j + 1] * u) * v;
			const ay = (vy[i] * (1 - u) + vy[i + 1] * u) * (1 - v) + (vy[j] * (1 - u) + vy[j + 1] * u) * v;
			const len = Math.hypot(ax, ay);
			if (len < .2) return false;
			sampleX = ax / len;
			sampleY = ay / len;
			return true;
		}
		function densityAt(x, y) {
			const fx = Math.min(fCols - 1.001, Math.max(0, x / FIELD_CELL_CSS));
			const fy = Math.min(fRows - 1.001, Math.max(0, y / FIELD_CELL_CSS));
			const ix = Math.floor(fx);
			const iy = Math.floor(fy);
			const u = fx - ix;
			const v = fy - iy;
			const i = iy * fCols + ix;
			const j = i + fCols;
			return (dens[i] * (1 - u) + dens[i + 1] * u) * (1 - v) + (dens[j] * (1 - u) + dens[j + 1] * u) * v;
		}
		function calmAt(x, y) {
			const fx = Math.min(fCols - 1.001, Math.max(0, x / FIELD_CELL_CSS));
			const fy = Math.min(fRows - 1.001, Math.max(0, y / FIELD_CELL_CSS));
			const ix = Math.floor(fx);
			const iy = Math.floor(fy);
			const u = fx - ix;
			const v = fy - iy;
			const i = iy * fCols + ix;
			const j = i + fCols;
			return (calm[i] * (1 - u) + calm[i + 1] * u) * (1 - v) + (calm[j] * (1 - u) + calm[j + 1] * u) * v;
		}
		/** Local spacing: density sets it between min and max; quiet areas widen it well beyond max. */
		function separationAt(x, y) {
			const base = maxSep + (minSep - maxSep) * densityAt(x, y);
			if (!quietActive) return base;
			const c = calmAt(x, y);
			return base * (1 + (quietSpread - 1) * c);
		}
		const clearanceAt = (x, y) => Math.max(minClearance, separationAt(x, y) * .5);
		function newBuild(g) {
			const capacity = Math.ceil(width * height / (minSep * h)) + 4096;
			const rng = createRng(deriveSeed(seed, 100 + g));
			const gridCols = Math.max(0, Math.ceil((width - maxSep / 2) / maxSep));
			const gridRows = Math.max(0, Math.ceil((height - maxSep / 2) / maxSep));
			const list = new Float32Array(gridCols * gridRows * 2);
			let n = 0;
			for (let row = 0; row < gridRows; row++) {
				const y = maxSep / 2 + row * maxSep;
				for (let col = 0; col < gridCols; col++) {
					const x = maxSep / 2 + col * maxSep;
					list[n++] = x + (rng() - .5) * maxSep;
					list[n++] = y + (rng() - .5) * maxSep;
				}
			}
			for (let i = n / 2 - 1; i > 0; i--) {
				const j = Math.floor(rng() * (i + 1));
				const tx = list[i * 2];
				const ty = list[i * 2 + 1];
				list[i * 2] = list[j * 2];
				list[i * 2 + 1] = list[j * 2 + 1];
				list[j * 2] = tx;
				list[j * 2 + 1] = ty;
			}
			const prev = build && build.px.length >= capacity && build.head.length === hCols * hRows ? build : null;
			const head = prev ? prev.head : new Int32Array(hCols * hRows);
			head.fill(-1);
			return {
				z: g * evolve,
				fieldRow: 0,
				glyphRow: 0,
				done: false,
				head,
				next: prev ? prev.next : new Int32Array(capacity),
				px: prev ? prev.px : new Float32Array(capacity),
				py: prev ? prev.py : new Float32Array(capacity),
				pid: prev ? prev.pid : new Int32Array(capacity),
				pidx: prev ? prev.pidx : new Int32Array(capacity),
				count: 0,
				lineId: 0,
				queue: [],
				queueHead: 0,
				candidates: list,
				candidateCursor: 0,
				lines: 0,
				points: 0,
				active: false,
				sx: 0,
				sy: 0,
				dir: -1,
				x: 0,
				y: 0,
				prevX: 0,
				prevY: 0,
				steps: 0,
				inserted: 0,
				backX: [],
				backY: [],
				foreX: [],
				foreY: []
			};
		}
		function grow(b) {
			const capacity = b.px.length * 2;
			const resize = (a, make) => {
				const n = make(capacity);
				n.set(a);
				return n;
			};
			b.next = resize(b.next, (n) => new Int32Array(n));
			b.px = resize(b.px, (n) => new Float32Array(n));
			b.py = resize(b.py, (n) => new Float32Array(n));
			b.pid = resize(b.pid, (n) => new Int32Array(n));
			b.pidx = resize(b.pidx, (n) => new Int32Array(n));
		}
		const hashOf = (x, y) => Math.min(hRows - 1, Math.max(0, Math.floor(y / hashCell))) * hCols + Math.min(hCols - 1, Math.max(0, Math.floor(x / hashCell)));
		function insert(b, x, y, id, idx) {
			if (b.count >= b.px.length) grow(b);
			const p = b.count++;
			const cell = hashOf(x, y);
			b.px[p] = x;
			b.py[p] = y;
			b.pid[p] = id;
			b.pidx[p] = idx;
			b.next[p] = b.head[cell];
			b.head[cell] = p;
		}
		/** Remove the most recent `n` points. Only one line is traced at a time, so they are the heads of their cells. */
		function removeLast(b, n) {
			for (let k = 0; k < n; k++) {
				const p = --b.count;
				b.head[hashOf(b.px[p], b.py[p])] = b.next[p];
			}
		}
		function near(b, x, y, r, id, idx, selfSkip) {
			const r2 = r * r;
			const cx = Math.floor(x / hashCell);
			const cy = Math.floor(y / hashCell);
			const reach = Math.ceil(r / hashCell);
			for (let gy = Math.max(0, cy - reach); gy <= Math.min(hRows - 1, cy + reach); gy++) for (let gx = Math.max(0, cx - reach); gx <= Math.min(hCols - 1, cx + reach); gx++) for (let p = b.head[gy * hCols + gx]; p !== -1; p = b.next[p]) {
				if (b.pid[p] === id && Math.abs(b.pidx[p] - idx) < selfSkip) continue;
				const dx = b.px[p] - x;
				const dy = b.py[p] - y;
				if (dx * dx + dy * dy < r2) return true;
			}
			return false;
		}
		/** Advance the active line by one step; returns false when this direction ends. */
		function traceStep(b) {
			if (b.steps >= maxSteps) return false;
			if (!flowAt(b.x, b.y)) return false;
			const kx = sampleX * b.dir;
			const ky = sampleY * b.dir;
			if (!flowAt(b.x + kx * h * .5, b.y + ky * h * .5)) return false;
			const dx = sampleX * b.dir;
			const dy = sampleY * b.dir;
			if (b.steps > 0 && dx * b.prevX + dy * b.prevY < .2) return false;
			const nx = b.x + dx * h;
			const ny = b.y + dy * h;
			if (nx < 0 || ny < 0 || nx >= width || ny >= height) return false;
			const sep = separationAt(nx, ny);
			const idx = b.dir * (b.steps + 1);
			if (near(b, nx, ny, clearanceAt(nx, ny), b.lineId, idx, Math.ceil(sep * 3 / h))) return false;
			insert(b, nx, ny, b.lineId, idx);
			b.inserted++;
			if (b.dir < 0) {
				b.backX.push(nx);
				b.backY.push(ny);
			} else {
				b.foreX.push(nx);
				b.foreY.push(ny);
			}
			b.x = nx;
			b.y = ny;
			b.prevX = dx;
			b.prevY = dy;
			b.steps++;
			return true;
		}
		const lineX = [];
		const lineY = [];
		function finishLine(b, out) {
			b.active = false;
			const total = b.inserted;
			if (total < minPoints) {
				removeLast(b, total);
				return;
			}
			lineX.length = lineY.length = 0;
			for (let i = b.backX.length - 1; i >= 0; i--) {
				lineX.push(b.backX[i]);
				lineY.push(b.backY[i]);
			}
			lineX.push(b.sx);
			lineY.push(b.sy);
			for (let i = 0; i < b.foreX.length; i++) {
				lineX.push(b.foreX[i]);
				lineY.push(b.foreY[i]);
			}
			b.lines++;
			b.points += total;
			const stride = Math.max(2, Math.round(separationAt(b.sx, b.sy) / h));
			for (let i = 0; i < lineX.length; i += stride) {
				const i2 = Math.min(lineX.length - 1, i + 1);
				const i1 = i2 === i ? i - 1 : i;
				const tx = lineX[i2] - lineX[i1];
				const ty = lineY[i2] - lineY[i1];
				const tl = Math.hypot(tx, ty) || 1;
				const s = separationAt(lineX[i], lineY[i]);
				b.queue.push(lineX[i] - ty / tl * s, lineY[i] + tx / tl * s, lineX[i] + ty / tl * s, lineY[i] - tx / tl * s);
			}
			queueLine(lineX, lineY, out);
		}
		/** Begin a line at (x, y) if the spot is free; returns whether a line became active. */
		function startLine(b, x, y) {
			if (x < 0 || y < 0 || x >= width || y >= height) return false;
			if (near(b, x, y, Math.max(minClearance, separationAt(x, y) * .9), -1, 0, 0)) return false;
			b.lineId++;
			b.active = true;
			b.sx = b.x = x;
			b.sy = b.y = y;
			b.dir = -1;
			b.steps = 0;
			b.prevX = b.prevY = 0;
			b.inserted = 1;
			b.backX.length = b.backY.length = b.foreX.length = b.foreY.length = 0;
			insert(b, x, y, b.lineId, 0);
			return true;
		}
		/** Advance the build by about `budget` work units; returns work spent. */
		function advance(b, budget, out) {
			let work = 0;
			if (b.fieldRow === 0) speedSum = 0;
			while (b.fieldRow < fRows && work < budget) {
				fieldRowCompute(b.fieldRow, b.z);
				if (b.fieldRow > 0) curlRow(b.fieldRow - 1);
				b.fieldRow++;
				if (b.fieldRow === fRows) curlRow(fRows - 1);
				work += fCols * nodeWork;
			}
			if (render !== "lines") {
				while (b.fieldRow === fRows && !b.done && work < budget) {
					queueGlyphRow(b.glyphRow++, out);
					work += gCols * GLYPH_WORK;
					if (b.glyphRow >= gRows) b.done = true;
				}
				return work;
			}
			while (b.fieldRow === fRows && !b.done && work < budget) {
				if (b.active) {
					work++;
					if (traceStep(b)) continue;
					if (b.dir < 0) {
						b.dir = 1;
						b.x = b.sx;
						b.y = b.sy;
						b.steps = 0;
						b.prevX = b.prevY = 0;
					} else {
						finishLine(b, out);
						work += 4;
					}
					continue;
				}
				work++;
				if (b.queueHead < b.queue.length) {
					const x = b.queue[b.queueHead++];
					const y = b.queue[b.queueHead++];
					startLine(b, x, y);
					if (b.queueHead > 65536) {
						b.queue = b.queue.slice(b.queueHead);
						b.queueHead = 0;
					}
				} else if (b.candidateCursor < b.candidates.length) {
					const x = b.candidates[b.candidateCursor++];
					const y = b.candidates[b.candidateCursor++];
					startLine(b, x, y);
				} else b.done = true;
			}
			return work;
		}
		function potentialAt(x, y) {
			const fx = Math.min(fCols - 1.001, Math.max(0, x / FIELD_CELL_CSS));
			const fy = Math.min(fRows - 1.001, Math.max(0, y / FIELD_CELL_CSS));
			const ix = Math.floor(fx);
			const iy = Math.floor(fy);
			const u = fx - ix;
			const v = fy - iy;
			const i = iy * fCols + ix;
			const j = i + fCols;
			return (potential[i] * (1 - u) + potential[i + 1] * u) * (1 - v) + (potential[j] * (1 - u) + potential[j + 1] * u) * v;
		}
		function bilinear(a, x, y) {
			const fx = Math.min(fCols - 1.001, Math.max(0, x / FIELD_CELL_CSS));
			const fy = Math.min(fRows - 1.001, Math.max(0, y / FIELD_CELL_CSS));
			const ix = Math.floor(fx);
			const iy = Math.floor(fy);
			const u = fx - ix;
			const v = fy - iy;
			const i = iy * fCols + ix;
			const j = i + fCols;
			return (a[i] * (1 - u) + a[i + 1] * u) * (1 - v) + (a[j] * (1 - u) + a[j + 1] * u) * v;
		}
		const cellHash = (col, row) => {
			let x = Math.imul(col + 1, 668265261) ^ Math.imul(row + 1, 374761393) ^ Math.imul(seed + 1, 2654435761);
			x = Math.imul(x ^ x >>> 15, 2246822507);
			x ^= x >>> 13;
			return (x >>> 0) / 4294967296;
		};
		/** One glyph row as a run: [row, count, value...] (value = atlas index, + FAINT for faint ink). */
		function queueGlyphRow(row, out) {
			out.data.push(row, gCols);
			const meanSpeed = speedSum / Math.max(1, fCols * fRows) || 1;
			const contour = render === "ascii-contour";
			const y = (row + .5) * cellH / ppc;
			const dy = cellH / ppc;
			for (let col = 0; col < gCols; col++) {
				const x = (col + .5) * cellW / ppc;
				let onContour = null;
				if (contour) {
					const level = Math.floor(potentialAt(x, y) * CONTOUR_LEVELS);
					onContour = level !== Math.floor(potentialAt(x + cellW / ppc, y) * CONTOUR_LEVELS) || level !== Math.floor(potentialAt(x, y + dy) * CONTOUR_LEVELS);
				}
				const ax = bilinear(vx, x, y);
				const ay = bilinear(vy, x, y);
				out.data.push(chooseGlyph({
					density: densityAt(x, y),
					strength: bilinear(speed, x, y) / meanSpeed,
					angle: Math.atan2(ay, ax),
					calm: quietActive ? calmAt(x, y) : 0,
					hash: cellHash(col, row),
					onContour
				}));
			}
		}
		/** Draw up to `budget` glyph cells from the queue (whole rows); returns cells drawn. */
		function drainGlyphs(q, ctx, budget) {
			let cells = 0;
			while (!queueEmpty(q) && cells < budget) {
				const row = q.data[q.head];
				const count = q.data[q.head + 1];
				if (ctx && atlas) {
					const y = row * cellH;
					for (let col = 0; col < count; col++) {
						const value = q.data[q.head + 2 + col];
						const index = value % 32;
						if (index > 0) ctx.drawImage(atlas.canvas, index * cellW, value >= 32 ? cellH : 0, cellW, cellH, col * cellW, y, cellW, cellH);
					}
				}
				q.head += 2 + count;
				cells += count;
			}
			if (q.head > 65536 && queueEmpty(q)) {
				q.data.length = 0;
				q.head = 0;
			}
			return cells;
		}
		/** Glyph atlas on transparency, one cell per glyph: full ink on the first row, faint ink on the second. */
		function buildAtlas() {
			atlas = null;
			if (render === "lines" || !palette) return;
			const doc = typeof document !== "undefined" ? document : void 0;
			let surface = null;
			const w = cellW * 13;
			const ah = cellH * 2;
			if (doc) {
				const canvas = doc.createElement("canvas");
				canvas.width = w;
				canvas.height = ah;
				const ctx = canvas.getContext("2d");
				surface = ctx ? {
					canvas,
					ctx
				} : null;
			} else if (typeof OffscreenCanvas !== "undefined") {
				const canvas = new OffscreenCanvas(w, ah);
				const ctx = canvas.getContext("2d");
				surface = ctx ? {
					canvas,
					ctx
				} : null;
			}
			if (!surface) return;
			const ctx = surface.ctx;
			ctx.clearRect(0, 0, w, ah);
			ctx.fillStyle = palette.stroke;
			ctx.font = `${Math.round(cellH * .8)}px ui-monospace, "DejaVu Sans Mono", monospace`;
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			for (let i = 1; i < 13; i++) {
				ctx.globalAlpha = 1;
				ctx.fillText(GLYPH_ATLAS[i], i * cellW + cellW / 2, cellH / 2);
				ctx.globalAlpha = .45;
				ctx.fillText(GLYPH_ATLAS[i], i * cellW + cellW / 2, cellH + cellH / 2);
			}
			ctx.globalAlpha = 1;
			atlas = surface;
		}
		/** Draw queued work with the active renderer. */
		const drainQueue = (q, ctx, budget) => render !== "lines" ? drainGlyphs(q, ctx, glyphsPerUpdate) : drain(q, ctx, budget);
		const bucketWidth = (bucket) => (widthFloor + (maxWidth - widthFloor) * bucket / 11) * ppc;
		/** Split a line into runs bucketed by width (density, capped by spacing, tapered ends). */
		function queueLine(xs, ys, out) {
			const n = xs.length;
			for (let start = 0; start < n - 1; start += RUN_POINTS) {
				const end = Math.min(n - 1, start + RUN_POINTS);
				const mid = start + end >> 1;
				const along = Math.min(mid, n - 1 - mid) / Math.max(1, n * .15);
				const taper = Math.min(1, .35 + .65 * along);
				const d = densityAt(xs[mid], ys[mid]);
				const w = Math.min(minWidth + (maxWidth - minWidth) * d, separationAt(xs[mid], ys[mid]) * maxWidthToSep) * taper;
				const bucket = Math.min(11, Math.max(0, Math.round((w - widthFloor) / (maxWidth - widthFloor) * 11)));
				out.data.push(bucket, end - start + 1);
				for (let i = start; i <= end; i++) out.data.push(xs[i], ys[i]);
			}
		}
		const queueEmpty = (q) => q.head >= q.data.length;
		const bucketScratch = Array.from({ length: WIDTH_BUCKETS }, () => []);
		/** Stroke up to `budget` points from the queue onto ctx; returns points stroked. */
		function drain(q, ctx, budget) {
			let points = 0;
			while (!queueEmpty(q) && points < budget) {
				const bucket = q.data[q.head];
				const count = q.data[q.head + 1];
				const run = bucketScratch[bucket];
				run.push(count);
				for (let k = 0; k < count * 2; k++) run.push(q.data[q.head + 2 + k]);
				q.head += 2 + count * 2;
				points += count;
			}
			if (q.head > 65536 && queueEmpty(q)) {
				q.data.length = 0;
				q.head = 0;
			} else if (q.head > 1 << 18) {
				q.data = q.data.slice(q.head);
				q.head = 0;
			}
			if (ctx && palette) {
				ctx.strokeStyle = palette.stroke;
				ctx.lineCap = "round";
				ctx.lineJoin = "round";
			}
			for (let bucket = 0; bucket < WIDTH_BUCKETS; bucket++) {
				const runs = bucketScratch[bucket];
				if (runs.length === 0) continue;
				if (ctx) {
					ctx.lineWidth = bucketWidth(bucket);
					ctx.beginPath();
					for (let i = 0; i < runs.length;) {
						const count = runs[i++];
						ctx.moveTo(runs[i] * ppc, runs[i + 1] * ppc);
						for (let k = 1; k < count; k++) ctx.lineTo(runs[i + k * 2] * ppc, runs[i + k * 2 + 1] * ppc);
						i += count * 2;
					}
					ctx.stroke();
				}
				runs.length = 0;
			}
			return points;
		}
		function startGeneration(g) {
			generation = g;
			build = newBuild(g);
		}
		function step(t) {
			clock = t;
			if (!build) return;
			lastWork = 0;
			if (phase === "build-visible") {
				if (!build.done) lastWork = advance(build, budgetFor(build), visibleRuns);
			} else if (phase === "hold") {
				if (incomingStage === 0) {
					incoming = incoming ?? makeSurface();
					incomingStage = 1;
					return;
				}
				if (t - phaseStart < holdSeconds) return;
				if (!incoming) {
					phaseStart = t;
					return;
				}
				if (incomingStage === 1) {
					clearTo(incoming.ctx);
					incomingStage = 2;
					return;
				}
				startGeneration(generation + 1);
				incomingRuns.data.length = 0;
				incomingRuns.head = 0;
				incomingStage = 0;
				phase = "build-next";
			} else if (phase === "build-next") {
				if (!build.done) lastWork = advance(build, budgetFor(build), incomingRuns);
				lastStroked = drainQueue(incomingRuns, incoming?.ctx ?? null, strokePointsPerUpdate);
				if (build.done && queueEmpty(incomingRuns)) {
					phase = "fade";
					phaseStart = t;
					fadeWeight = 0;
				}
			} else if (phase === "fade") pendingFadeBlit = true;
		}
		/** Finish generation 0 in two updates: create the offscreen surface, then copy into it. */
		function completeGeneration0(ctx) {
			if (completionStage === 0 && !current) {
				current = makeSurface();
				completionStage = 1;
				return;
			}
			if (current && current.ctx !== ctx) current.ctx.drawImage(ctx.canvas, 0, 0);
			pendingCopyToCurrent = false;
			completionStage = 0;
			phase = "hold";
			phaseStart = clock;
		}
		return {
			name: render === "lines" ? "dense-flow" : `dense-flow-${render}`,
			init(size, nextSeed, nextPalette, _style) {
				width = size.cssWidth;
				height = size.cssHeight;
				ppc = size.pixelsPerCss;
				seed = nextSeed;
				palette = nextPalette;
				flowNoise = createNoise3(deriveSeed(seed, 11));
				densityNoise = createNoise3(deriveSeed(seed, 12));
				fCols = Math.ceil(width / FIELD_CELL_CSS) + 1;
				fRows = Math.ceil(height / FIELD_CELL_CSS) + 1;
				vx = new Float32Array(fCols * fRows);
				vy = new Float32Array(fCols * fRows);
				dens = new Float32Array(fCols * fRows);
				calm = new Float32Array(fCols * fRows);
				speed = new Float32Array(fCols * fRows);
				potential = new Float32Array(fCols * fRows);
				hCols = Math.ceil(width / hashCell);
				hRows = Math.ceil(height / hashCell);
				features = placeFieldFeatures(seed, width, height, attractorCount, quietCount);
				quietActive = features.quiet.some((q) => q.spread);
				nodeWork = NODE_WORK + .15 * (features.attractors.length * 2 + features.quiet.length);
				cellW = Math.max(1, Math.round(glyphCell.width * ppc));
				cellH = Math.max(1, Math.round(glyphCell.height * ppc));
				gCols = Math.ceil(width * ppc / cellW);
				gRows = Math.ceil(height * ppc / cellH);
				buildAtlas();
				visibleRuns.data.length = 0;
				visibleRuns.head = 0;
				incomingRuns.data.length = 0;
				incomingRuns.head = 0;
				current = null;
				incoming = null;
				visible = null;
				needsFullDraw = true;
				preparingStill = false;
				completionStage = incomingStage = prepStage = 0;
				fieldUpdates = traceUpdates = 0;
				phase = "build-visible";
				phaseStart = 0;
				clock = 0;
				startGeneration(0);
			},
			update(t) {
				step(t);
			},
			draw(ctx) {
				if (!palette) return;
				if (ctx !== visible) {
					visible = ctx;
					needsFullDraw = true;
				}
				if (preparingStill && current) {
					preparingStill = false;
					needsFullDraw = true;
				}
				if (needsFullDraw) {
					clearTo(ctx);
					if (current) ctx.drawImage(current.canvas, 0, 0);
					needsFullDraw = false;
				}
				if (phase === "build-visible") {
					lastStroked = drainQueue(visibleRuns, ctx, strokePointsPerUpdate);
					if (build?.done && queueEmpty(visibleRuns)) pendingCopyToCurrent = true;
					if (pendingCopyToCurrent) completeGeneration0(ctx);
				}
				if (pendingFadeBlit && incoming) {
					pendingFadeBlit = false;
					const target = Math.min(1, (clock - phaseStart) / fadeSeconds);
					const alpha = target >= 1 ? 1 : (target - fadeWeight) / (1 - fadeWeight);
					if (alpha > 0) {
						ctx.globalAlpha = Math.min(1, alpha);
						ctx.drawImage(incoming.canvas, 0, 0);
						ctx.globalAlpha = 1;
					}
					fadeWeight = target;
					if (target >= 1) {
						[current, incoming] = [incoming, current];
						phase = "hold";
						phaseStart = clock;
					}
				}
			},
			still(ctx) {
				visible = ctx;
				if (!palette) return;
				clearTo(ctx);
				if (current && phase !== "build-visible") ctx.drawImage(current.canvas, 0, 0);
				needsFullDraw = false;
			},
			prepareStill() {
				if (!palette || !build) return true;
				if (phase !== "build-visible") {
					if (phase !== "hold") {
						phase = "hold";
						phaseStart = clock;
					}
					return true;
				}
				if (!preparingStill) {
					if (prepStage === 0) {
						current = current ?? makeSurface();
						if (!current) return true;
						prepStage = 1;
						return false;
					}
					clearTo(current.ctx);
					if (visible) current.ctx.drawImage(visible.canvas, 0, 0);
					prepStage = 0;
					preparingStill = true;
					return false;
				}
				if (!build.done) lastWork = advance(build, budgetFor(build), visibleRuns);
				lastStroked = drainQueue(visibleRuns, current.ctx, strokePointsPerUpdate);
				if (build.done && queueEmpty(visibleRuns)) {
					preparingStill = false;
					phase = "hold";
					phaseStart = clock;
					return true;
				}
				return false;
			},
			stillReady() {
				return phase !== "build-visible" && current !== null;
			},
			dispose() {
				build = null;
				current = null;
				incoming = null;
				visible = null;
				visibleRuns.data.length = 0;
				incomingRuns.data.length = 0;
				palette = null;
				atlas = null;
			},
			describe() {
				return {
					phase,
					generation,
					lines: build?.lines ?? 0,
					points: build?.points ?? 0,
					lastWork,
					lastStroked,
					queued: visibleRuns.data.length - visibleRuns.head + (incomingRuns.data.length - incomingRuns.head),
					fieldProgress: build ? build.fieldRow / fRows : 0,
					done: build?.done ?? false,
					preparingStill,
					render,
					attractors: features.attractors.length,
					quietAreas: features.quiet.length - features.attractors.length,
					glyphRows: build?.glyphRow ?? 0
				};
			}
		};
	}
	// src/ambient/idle/contourField.ts
	var CENTRES = 4;
	/** CSS px per noise unit: the size of the large swirls. */
	var SCALE_CSS = 640;
	/** Contour levels that creep outwards per loop (an integer keeps the loop seamless). */
	var LEVEL_CREEP = 18;
	/** The creep wraps after this many levels, so line identities (spot colours) survive the wrap. */
	var CREEP_WRAP = 72;
	var KEY_SECONDS = .25;
	/** Nodes beyond each edge, for the B-spline footprint. */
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
	var quadVert$1 = `attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;
	/** Keyframe pass: one fragment per field node; scene position from the node index. */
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
	/** Line pass: blend two keyframes, then isolines at full resolution. */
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
  gl_FragColor = vec4(mix(bg, ink, max(cov, halo)), 1.0);
}`;
	function compile(gl, type, source) {
		const shader = gl.createShader(type);
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader compile failed");
		return shader;
	}
	function link(gl, frag) {
		const program = gl.createProgram();
		gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, quadVert$1));
		gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, frag));
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link failed");
		return program;
	}
	/** Float keyframes where they can be rendered to and filtered linearly; packed RGBA8 otherwise. */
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
			return ok ? {
				type,
				packed: false,
				label
			} : null;
		};
		if (gl.getExtension("OES_texture_float") && gl.getExtension("OES_texture_float_linear")) {
			gl.getExtension("WEBGL_color_buffer_float");
			const f = tryType(gl.FLOAT, "float");
			if (f) return f;
		}
		const half = gl.getExtension("OES_texture_half_float");
		if (half && gl.getExtension("OES_texture_half_float_linear")) {
			gl.getExtension("EXT_color_buffer_half_float");
			const h = tryType(half.HALF_FLOAT_OES, "half-float");
			if (h) return h;
		}
		return {
			type: gl.UNSIGNED_BYTE,
			packed: true,
			label: "rgba8-packed"
		};
	}
	/**
	* Sets up the frame-paced contours on `gl` (throws if the shaders cannot run there).
	* `sceneWidth` and `sceneHeight` (CSS px) set where the vortex centres are placed.
	*/
	function createContourField(gl, rng, params, ppc, colours, sceneWidth, sceneHeight) {
		if (!gl.getExtension("OES_standard_derivatives")) throw new Error("OES_standard_derivatives unavailable");
		const format = keyFormat(gl);
		const fieldProgram = link(gl, fieldFrag(format.packed));
		const linesProgram = link(gl, linesFrag(format.packed));
		const uf = (name) => gl.getUniformLocation(fieldProgram, name);
		const ul = (name) => gl.getUniformLocation(linesProgram, name);
		const buffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
			-1,
			-1,
			1,
			-1,
			-1,
			1,
			-1,
			1,
			1,
			-1,
			1,
			1
		]), gl.STATIC_DRAW);
		const framebuffer = gl.createFramebuffer();
		const wU = sceneWidth / SCALE_CSS, hU = sceneHeight / SCALE_CSS;
		const offset = [rng() * 100, rng() * 100];
		const centres = Array.from({ length: CENTRES }, (_, i) => ({
			x: offset[0] + wU * ((i + .25 + rng() * .5) / CENTRES),
			y: offset[1] - hU * (.2 + rng() * .6),
			ax: .25 + rng() * .35,
			ay: .2 + rng() * .3,
			kx: 1 + Math.floor(rng() * 2),
			ky: 1 + Math.floor(rng() * 2),
			px: rng() * Math.PI * 2,
			py: rng() * Math.PI * 2,
			height: (rng() < .5 ? -1 : 1) * (.3 + rng() * .25),
			radius: .22 + rng() * .18,
			twist: (rng() < .5 ? -1 : 1) * (.5 + rng() * .9),
			phase: rng() * Math.PI * 2
		}));
		const centreData = /* @__PURE__ */ new Float32Array(16);
		const twistData = new Float32Array(CENTRES);
		gl.useProgram(fieldProgram);
		gl.uniform1f(uf("u_cell"), 6);
		gl.uniform1f(uf("u_scale"), SCALE_CSS);
		gl.uniform2f(uf("u_offset"), offset[0], offset[1]);
		const fl = {
			a: uf("u_loopA"),
			b: uf("u_loopB"),
			c: uf("u_loopC"),
			centre: uf("u_centre"),
			twist: uf("u_twist")
		};
		gl.useProgram(linesProgram);
		gl.uniform1i(ul("u_keyA"), 0);
		gl.uniform1i(ul("u_keyB"), 1);
		gl.uniform1f(ul("u_cell"), 6);
		gl.uniform1f(ul("u_ppc"), ppc);
		gl.uniform1f(ul("u_density"), params.density);
		gl.uniform1f(ul("u_width"), Math.max(.3, params.width * ppc));
		const ll = {
			mix: ul("u_mix"),
			texSize: ul("u_texSize"),
			bufH: ul("u_bufH"),
			creep: ul("u_creep")
		};
		const applyColours = (c) => {
			gl.useProgram(linesProgram);
			gl.uniform3fv(ul("u_bg"), c.background);
			gl.uniform3fv(ul("u_shade"), c.shade);
			gl.uniform3fv(ul("u_ramp[0]"), c.ramp.flat());
			const spots = [0, 1].map((i) => c.spots[i] ?? {
				rgb: [
					0,
					0,
					0
				],
				weight: 0
			});
			gl.uniform3fv(ul("u_spot[0]"), [...spots[0].rgb, ...spots[1].rgb]);
			gl.uniform2f(ul("u_spotCut"), spots[0].weight, spots[0].weight + spots[1].weight);
			gl.uniform1f(ul("u_glow"), c.glow ? 1 : 0);
		};
		applyColours(colours);
		let cols = 0, rows = 0;
		const keys = [];
		let keysComputed = 0;
		const allocate = () => {
			for (const k of keys) gl.deleteTexture(k.texture);
			keys.length = 0;
			cols = Math.ceil(gl.drawingBufferWidth / ppc / 6) + 4 + 1;
			rows = Math.ceil(gl.drawingBufferHeight / ppc / 6) + 4 + 1;
			const filter = format.packed ? gl.NEAREST : gl.LINEAR;
			for (let i = 0; i < 3; i++) {
				const texture = gl.createTexture();
				gl.bindTexture(gl.TEXTURE_2D, texture);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, format.type, null);
				keys.push({
					texture,
					key: -1
				});
			}
		};
		let stale = true;
		const bindQuad = (program) => {
			const aPos = gl.getAttribLocation(program, "a_pos");
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
			gl.enableVertexAttribArray(aPos);
			gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
		};
		/** Render the field at key index `k` into a free slot. */
		const computeKey = (k, keep) => {
			const slot = keys.find((s) => s.key === k) ?? keys.find((s) => !keep.includes(s.key));
			if (slot.key === k) return slot;
			const t = k * KEY_SECONDS;
			const th = Math.PI * 2 * t * params.drift / 360;
			gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, slot.texture, 0);
			gl.viewport(0, 0, cols, rows);
			gl.useProgram(fieldProgram);
			gl.uniform2f(fl.a, .5 * Math.cos(th), .5 * Math.sin(th));
			gl.uniform2f(fl.b, .4 * Math.cos(2 * th + 1), -.4 * Math.sin(2 * th + 1));
			gl.uniform2f(fl.c, .3 * Math.sin(th + 2), .3 * Math.cos(th + 2));
			centres.forEach((c, i) => {
				const breathe = .75 + .25 * Math.sin(3 * th + c.phase);
				centreData.set([
					c.x + c.ax * Math.sin(c.kx * th + c.px),
					c.y + c.ay * Math.cos(c.ky * th + c.py),
					c.height * breathe,
					c.radius * (.9 + .1 * Math.cos(2 * th + c.phase))
				], i * 4);
				twistData[i] = c.twist * (.7 + .3 * Math.sin(2 * th + c.phase + 1));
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
				if (!keys.some((s) => s.key === k + 2)) computeKey(k + 2, [
					k,
					k + 1,
					k + 2
				]);
			},
			resized() {
				stale = true;
			},
			setColours: applyColours,
			dispose() {
				for (const k of keys) gl.deleteTexture(k.texture);
				gl.deleteFramebuffer(framebuffer);
			},
			info: () => ({
				keyFormat: format.label,
				fieldNodes: `${cols}x${rows}`,
				keysComputed
			})
		};
	}
	var KEY_S = 1;
	var LOOP_RADIUS = 1.2;
	var DEFAULT_FIELD = {
		scaleCss: 1 / (1 / 520),
		detail: .4,
		angleRange: 1.4
	};
	/**
	* Drifting flow field on a coarse grid. Keyframes one second apart are computed in row slices
	* while the previous pair is interpolated, so no update recomputes the whole field.
	*/
	function createDriftField(seed, cssWidth, cssHeight, shape = DEFAULT_FIELD) {
		const freq = 1 / shape.scaleCss;
		const detail = shape.detail;
		const range = Math.PI * shape.angleRange;
		const cols = Math.ceil(cssWidth / 16) + 2;
		const rows = Math.ceil(cssHeight / 16) + 2;
		const n = cols * rows;
		const noiseA = createNoise3(deriveSeed(seed, 71));
		const noiseB = createNoise3(deriveSeed(seed, 72));
		const base = createRng(deriveSeed(seed, 73))() * Math.PI * 2;
		const keys = [
			0,
			1,
			2
		].map(() => ({
			vx: new Float32Array(n),
			vy: new Float32Array(n),
			phase: 0
		}));
		const vx = new Float32Array(n);
		const vy = new Float32Array(n);
		let building = 2;
		let buildRow = 0;
		const fill = (key, phase, r0, r1) => {
			const c = Math.cos(phase) * LOOP_RADIUS, s = Math.sin(phase) * LOOP_RADIUS;
			for (let row = r0; row < r1; row++) for (let col = 0; col < cols; col++) {
				const x = (col - 1) * 16 * freq, y = (row - 1) * 16 * freq;
				const v = .71 * (noiseA(x, y, c) + detail * noiseA(x * 2.3, y * 2.3, c + 9)) + .71 * (noiseB(x + 40, y - 17, s) + detail * noiseB(x * 2.3 + 40, y * 2.3, s + 9));
				const a = base + v * range;
				const m = .55 + .45 * Math.abs(noiseA(x * .7 + 90, y * .7, c * .5 + s * .5));
				const i = row * cols + col;
				key.vx[i] = Math.cos(a) * m;
				key.vy[i] = Math.sin(a) * m;
			}
		};
		let keyIndex = 0;
		let phaseOf = (k) => k * KEY_S;
		let driftRate = 0;
		return {
			cols,
			rows,
			vx,
			vy,
			/** (Re)start at field time t with the given drift (loops per six minutes). */
			reset(t, drift) {
				driftRate = drift * Math.PI * 2 / 360;
				phaseOf = (k) => k * KEY_S * driftRate;
				keyIndex = Math.floor(t / KEY_S);
				for (let j = 0; j < 3; j++) {
					keys[j].phase = phaseOf(keyIndex + j);
					fill(keys[j], keys[j].phase, 0, rows);
				}
				building = 2;
				buildRow = rows;
			},
			/** Bilinear sample at CSS px (x, y) into out[0..1]; false outside the grid. */
			sample(x, y, out) {
				const gx = x / 16 + 1, gy = y / 16 + 1;
				const cx = Math.floor(gx), cy = Math.floor(gy);
				if (cx < 0 || cy < 0 || cx >= cols - 1 || cy >= rows - 1) return false;
				const u = gx - cx, v = gy - cy, j = cy * cols + cx;
				const ax = vx[j] + (vx[j + 1] - vx[j]) * u, bx = vx[j + cols] + (vx[j + cols + 1] - vx[j + cols]) * u;
				const ay = vy[j] + (vy[j + 1] - vy[j]) * u, by = vy[j + cols] + (vy[j + cols + 1] - vy[j + cols]) * u;
				out[0] = ax + (bx - ax) * v;
				out[1] = ay + (by - ay) * v;
				return true;
			},
			/** Interpolate the current field for time t; build the next keyframe a slice at a time. */
			update(t) {
				let k = Math.floor(t / KEY_S);
				while (k > keyIndex) {
					if (buildRow < rows) fill(keys[building], keys[building].phase, buildRow, rows);
					keys.push(keys.shift());
					keyIndex++;
					building = 2;
					keys[2].phase = phaseOf(keyIndex + 2);
					buildRow = 0;
					if (k - keyIndex > 3) {
						this.reset(t, driftRate * 360 / (Math.PI * 2));
						k = keyIndex;
					}
				}
				const f = Math.min(1, Math.max(0, t / KEY_S - keyIndex));
				if (buildRow < rows) {
					const target = Math.min(rows, Math.ceil(f / .8 * rows) + 1);
					fill(keys[building], keys[building].phase, buildRow, target);
					buildRow = target;
				}
				const a = keys[0], b = keys[1];
				const g = 1 - f;
				for (let i = 0; i < n; i++) {
					vx[i] = a.vx[i] * g + b.vx[i] * f;
					vy[i] = a.vy[i] * g + b.vy[i] * f;
				}
			}
		};
	}
	/** Largest drawing buffer side used, in device px (well inside common WebGL limits). */
	var MAX_BUFFER_PX = 8192;
	var roundUp = (value, step) => Math.max(step, Math.ceil(Math.max(0, value) / step) * step);
	/**
	* The fixed scene area, for every style: large enough for the host and for the whole screen, so
	* resizing within the screen (maximising included) never needs more scene or a larger canvas.
	*/
	function sceneExtent(host, screen) {
		return {
			width: roundUp(Math.max(host.width, screen.width), 64),
			height: roundUp(Math.max(host.height, screen.height), 64)
		};
	}
	/** Whether the host shows area outside a scene extent (a window larger than the screen). */
	function outgrows(host, extent) {
		return host.width > extent.width || host.height > extent.height;
	}
	/** Limits a CSS size so its drawing buffer stays within `maxPx` device px per side. */
	function capToBuffer(size, pixelsPerCss, maxPx = MAX_BUFFER_PX) {
		const limit = Math.floor(maxPx / Math.max(1e-6, pixelsPerCss));
		return {
			width: Math.min(size.width, limit),
			height: Math.min(size.height, limit)
		};
	}
	var sameSize = (a, b) => !!a && !!b && a.width === b.width && a.height === b.height;
	var DB_NAME = "clio-idle-stills";
	var STORE = "stills";
	/** Larger blobs are not cached (or trusted when read). */
	var MAX_BYTES = 67108864;
	function stillKey(p) {
		return `v1:${p.style}:${p.theme}:${Math.round(p.width)}x${Math.round(p.height)}@${Math.round(p.pixelsPerCss * 1e3) / 1e3}:${p.seed >>> 0}`;
	}
	/** A stored record is valid only with the expected key and a non-empty PNG of sane size. */
	function validStoredStill(value, key) {
		if (typeof value !== "object" || value === null) return null;
		const record = value;
		const blob = record.blob;
		if (record.key !== key || typeof Blob === "undefined" || !(blob instanceof Blob)) return null;
		if (blob.type !== "image/png" || blob.size <= 0 || blob.size > MAX_BYTES) return null;
		return blob;
	}
	var memory = /* @__PURE__ */ new Map();
	function remember(key, blob) {
		memory.delete(key);
		memory.set(key, blob);
		while (memory.size > 8) memory.delete(memory.keys().next().value);
	}
	var dbPromise = null;
	function openDb() {
		dbPromise ??= new Promise((resolve) => {
			try {
				if (typeof indexedDB === "undefined") return resolve(null);
				const request = indexedDB.open(DB_NAME, 1);
				request.onupgradeneeded = () => {
					if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "key" });
				};
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => resolve(null);
				request.onblocked = () => resolve(null);
			} catch {
				resolve(null);
			}
		});
		return dbPromise;
	}
	function run(db, mode, body) {
		return new Promise((resolve) => {
			try {
				const request = body(db.transaction(STORE, mode).objectStore(STORE));
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => resolve(null);
			} catch {
				resolve(null);
			}
		});
	}
	/** The cached picture for `key`, from memory or disk; null on a miss or any storage failure. */
	async function loadStill(key) {
		const hit = memory.get(key);
		if (hit) {
			remember(key, hit);
			return {
				blob: hit,
				from: "memory"
			};
		}
		const db = await openDb();
		if (!db) return null;
		const blob = validStoredStill(await run(db, "readonly", (s) => s.get(key)), key);
		if (!blob) return null;
		remember(key, blob);
		run(db, "readwrite", (s) => s.put({
			key,
			blob,
			at: Date.now()
		}));
		return {
			blob,
			from: "disk"
		};
	}
	/** Stores a finished picture (memory at once, disk best effort), keeping the newest entries. */
	async function saveStill(key, blob) {
		if (blob.type !== "image/png" || blob.size <= 0 || blob.size > MAX_BYTES) return;
		remember(key, blob);
		const db = await openDb();
		if (!db) return;
		await run(db, "readwrite", (s) => s.put({
			key,
			blob,
			at: Date.now()
		}));
		const all = await run(db, "readonly", (s) => s.getAll());
		if (!Array.isArray(all)) return;
		const stamped = all.map((r) => typeof r === "object" && r !== null ? r : null).filter((r) => r !== null && typeof r.key === "string").sort((a, b) => (typeof b.at === "number" ? b.at : 0) - (typeof a.at === "number" ? a.at : 0));
		for (const old of stamped.slice(8)) run(db, "readwrite", (s) => s.delete(old.key));
	}
	/** Decodes a cached picture for drawing. */
	async function decodeStill(blob) {
		try {
			if (typeof createImageBitmap === "function") return await createImageBitmap(blob);
			const url = URL.createObjectURL(blob);
			try {
				const image = new Image();
				image.src = url;
				await image.decode();
				return image;
			} finally {
				URL.revokeObjectURL(url);
			}
		} catch {
			return null;
		}
	}
	// src/ambient/idle/streaks.ts
	/** Motion v1 streak defaults (the lab's moving-lines defaults). */
	var STREAK_DEFAULTS = {
		speed: 28,
		trail: 2.5,
		width: 1,
		drift: 1,
		particles: 1e4
	};
	/**
	* The Motion v1 streak look: a light trail in the theme's inks, each particle pulsing brighter
	* and dimmer along its path so the trail reads dotted, with the theme's spot colours on a few
	* particles.
	*/
	function themeLook(theme, p) {
		const { colors, weights } = themeInks(theme, 4);
		return {
			background: theme.background,
			colors,
			weights,
			widthCss: [p.width, p.width * 2.2],
			antialias: true,
			alpha: theme.glow ? .95 : .85,
			dotSpacingCss: 0,
			dropRate: .008,
			dropRateBump: .01,
			particles: p.particles,
			speed: p.speed,
			trail: p.trail,
			field: DEFAULT_FIELD,
			pulseCss: 14,
			pulseMin: theme.glow ? .1 : .25
		};
	}
	/**
	* Motion v1 Hair: long, soft strands over a smooth, large-scale field (after the lab's Hair
	* preset, itself after Tyler Hobbs' flow-field work), in the theme's inks.
	*/
	function hairLook(theme, particles) {
		const { colors, weights } = themeInks(theme, 4);
		return {
			background: theme.background,
			colors,
			weights,
			widthCss: [1, 3],
			antialias: true,
			alpha: .22,
			dotSpacingCss: 0,
			dropRate: .0012,
			dropRateBump: .002,
			particles,
			speed: 20,
			trail: 9,
			field: {
				scaleCss: 950,
				detail: .15,
				angleRange: 1.1
			}
		};
	}
	/** Particles per CSS px² for each look (the lab defaults on a 1440×900 stage). */
	var PARTICLE_DENSITY = {
		streaks: STREAK_DEFAULTS.particles / 1296e3,
		hair: 7e3 / 1296e3
	};
	// src/ambient/idle/windGl.ts
	function createShader(gl, type, source) {
		const shader = gl.createShader(type);
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader compile failed");
		return shader;
	}
	function createProgram(gl, vertexSource, fragmentSource) {
		const program = gl.createProgram();
		const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexSource);
		const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
		gl.attachShader(program, vertexShader);
		gl.attachShader(program, fragmentShader);
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "program link failed");
		const wrapper = { program };
		const numAttributes = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
		for (let i = 0; i < numAttributes; i++) {
			const attribute = gl.getActiveAttrib(program, i);
			wrapper[attribute.name] = gl.getAttribLocation(program, attribute.name);
		}
		const numUniforms = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
		for (let i = 0; i < numUniforms; i++) {
			const uniform = gl.getActiveUniform(program, i);
			wrapper[uniform.name] = gl.getUniformLocation(program, uniform.name);
		}
		return wrapper;
	}
	function createTexture(gl, filter, data, width, height) {
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
		gl.bindTexture(gl.TEXTURE_2D, null);
		return texture;
	}
	function bindTexture(gl, texture, unit) {
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, texture);
	}
	function createBuffer(gl, data) {
		const buffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
		return buffer;
	}
	function bindAttribute(gl, buffer, attribute, numComponents) {
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		gl.enableVertexAttribArray(attribute);
		gl.vertexAttribPointer(attribute, numComponents, gl.FLOAT, false, 0, 0);
	}
	function bindFramebuffer(gl, framebuffer, texture) {
		gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
		if (texture) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
	}
	var drawVert = `precision highp float;

attribute float a_index;

uniform highp sampler2D u_particles;
uniform highp sampler2D u_particles_prev;
uniform float u_particles_res;
uniform vec2 u_point_size; // min, max diameter (device px)
uniform float u_rim;       // 1: antialiased round points get a 1 px rim
uniform float u_interp;    // 1: draw between the previous and current state at u_alpha
uniform float u_alpha;
uniform float u_jump;      // a move longer than this (scene fraction) is a respawn: not drawn
uniform float u_time;      // seconds at this stamp, and at the previous stamp
uniform float u_time_prev;
uniform float u_dot_period;   // 0: every stamp; T: one dot per T seconds per particle
uniform float u_pulse_period; // 0: steady; T: brightness cycles every T seconds
uniform float u_pulse_min;    // lowest brightness of a pulse

varying vec2 v_particle_pos;
varying float v_size;
varying float v_pick;
varying float v_pulse;

// hash11, "Hash without Sine", Copyright (c) 2014 David Hoskins, MIT
float hash11(float p) {
    p = fract(p * .1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}
vec2 decodePos(vec4 c) { return vec2(c.r / 255.0 + c.b, c.g / 255.0 + c.a); }

void main() {
    vec2 uv = vec2(fract(a_index / u_particles_res), floor(a_index / u_particles_res) / u_particles_res);
    vec2 pos = decodePos(texture2D(u_particles, uv));
    float skip = 0.0;
    if (u_interp > 0.5) {
        vec2 prev = decodePos(texture2D(u_particles_prev, uv));
        skip = step(u_jump, distance(prev, pos));
        pos = mix(prev, pos, u_alpha);
    }
    v_particle_pos = pos;

    float h1 = hash11(a_index + 0.5);
    float h2 = hash11(a_index * 1.37 + 7.1);
    v_pick = h2;
    // Light-trail look: each particle brightens and dims as it travels, so its trail reads dotted.
    v_pulse = u_pulse_period > 0.0 ? mix(u_pulse_min, 1.0, 0.5 + 0.5 * cos(6.2831853 * (u_time / u_pulse_period + fract(h1 * 7.13 + h2 * 3.7)))) : 1.0;
    v_size = mix(u_point_size.x, u_point_size.y, h1 * h1); // skewed towards the thin end
    gl_PointSize = v_size + u_rim;

    if (u_dot_period > 0.0) {
        // One dot each time this particle's phase crosses a whole period (time-based: steady
        // whatever the frame timing).
        float ph = fract(h2 * 7.77 + h1);
        skip = max(skip, 1.0 - step(0.5, floor(u_time / u_dot_period + ph) - floor(u_time_prev / u_dot_period + ph)));
    }
    // Skipped particles are moved outside the clip volume (no discard in a vertex shader).
    gl_Position = mix(vec4(2.0 * pos.x - 1.0, 1.0 - 2.0 * pos.y, 0, 1), vec4(4.0, 4.0, 0.0, 1.0), skip);
}`;
	var drawFrag = `precision mediump float;

uniform sampler2D u_wind;
uniform vec2 u_wind_min;
uniform vec2 u_wind_max;
uniform vec2 u_wind_scale;
uniform vec2 u_wind_offset;
uniform float u_alpha_ink;
uniform float u_aa;
uniform vec3 u_colors[4];
uniform vec3 u_weights; // cumulative thresholds for colours 0..2 (colour 3 takes the rest)

varying vec2 v_particle_pos;
varying float v_size;
varying float v_pick;
varying float v_pulse;

void main() {
    vec2 velocity = mix(u_wind_min, u_wind_max, texture2D(u_wind, u_wind_offset + v_particle_pos * u_wind_scale).rg);
    float speed_t = length(velocity) / length(u_wind_max);
    float cover = 1.0;
    if (u_aa > 0.5) {
        float r = length(gl_PointCoord - 0.5) * (v_size + 1.0);
        cover = clamp(v_size * 0.5 + 0.5 - r, 0.0, 1.0);
    }
    vec3 c = v_pick < u_weights.x ? u_colors[0] : v_pick < u_weights.y ? u_colors[1] : v_pick < u_weights.z ? u_colors[2] : u_colors[3];
    float a = u_alpha_ink * (0.45 + 0.55 * clamp(speed_t * 1.4, 0.0, 1.0)) * cover * v_pulse;
    gl_FragColor = vec4(c * a, a); // premultiplied
}`;
	var quadVert = `precision highp float;

attribute vec2 a_pos;

varying vec2 v_tex_pos;

void main() {
    v_tex_pos = a_pos;
    gl_Position = vec4(1.0 - 2.0 * a_pos, 0, 1);
}`;
	var updateVert = `precision highp float;

attribute vec2 a_pos;

varying vec2 v_tex_pos;

void main() {
    v_tex_pos = a_pos;
    gl_Position = vec4(2.0 * a_pos - 1.0, 0, 1);
}`;
	var screenFrag = (byteTrails) => `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D u_screen;
uniform float u_opacity;

varying vec2 v_tex_pos;

void main() {
    vec4 color = texture2D(u_screen, 1.0 - v_tex_pos);
    ${byteTrails ? "// a hack to guarantee opacity fade out even with a value close to 1.0\n    gl_FragColor = vec4(floor(255.0 * color * u_opacity) / 255.0);" : "// half-float trails: an exact fade, plus a tiny floor so faint values still reach zero\n    gl_FragColor = u_opacity >= 1.0 ? color : max(color * u_opacity - 1.0 / 32768.0, 0.0);"}
}`;
	var presentFrag = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D u_screen;
uniform vec3 u_bg;

varying vec2 v_tex_pos;

void main() {
    vec4 c = texture2D(u_screen, 1.0 - v_tex_pos); // premultiplied
    gl_FragColor = vec4(u_bg * (1.0 - c.a) + min(c.rgb, vec3(1.0)), 1.0);
}`;
	var updateFrag = `precision highp float;

uniform highp sampler2D u_particles;
uniform sampler2D u_wind;
uniform vec2 u_wind_res;
uniform vec2 u_wind_min;
uniform vec2 u_wind_max;
uniform vec2 u_wind_scale;
uniform vec2 u_wind_offset;
uniform float u_rand_seed;
uniform vec2 u_speed;
uniform float u_drop_rate;
uniform float u_drop_rate_bump;

varying vec2 v_tex_pos;

// pseudo-random generator: hash12, "Hash without Sine", Copyright (c) 2014 David Hoskins, MIT
float rand(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// wind speed lookup; use manual bilinear filtering based on 4 adjacent pixels for smooth interpolation
vec2 lookup_wind(const vec2 uv) {
    vec2 px = 1.0 / u_wind_res;
    vec2 vc = (floor(uv * u_wind_res) + 0.5) * px;
    vec2 f = fract(uv * u_wind_res);
    vec2 tl = texture2D(u_wind, vc).rg;
    vec2 tr = texture2D(u_wind, vc + vec2(px.x, 0)).rg;
    vec2 bl = texture2D(u_wind, vc + vec2(0, px.y)).rg;
    vec2 br = texture2D(u_wind, vc + px).rg;
    return mix(mix(tl, tr, f.x), mix(bl, br, f.x), f.y);
}

void main() {
    vec4 color = texture2D(u_particles, v_tex_pos);
    vec2 pos = vec2(
        color.r / 255.0 + color.b,
        color.g / 255.0 + color.a); // decode particle position from pixel RGBA

    vec2 velocity = mix(u_wind_min, u_wind_max, lookup_wind(u_wind_offset + pos * u_wind_scale));
    float speed_t = length(velocity) / length(u_wind_max);

    // screen space (y down), no projection: move by speed × frame time
    pos = pos + velocity * u_speed;

    // a random seed to use for the particle drop
    vec2 seed = v_tex_pos * 4096.0 + pos * 113.0 + u_rand_seed * 1000.0;

    // drop rate is a chance a particle will restart at random position, to avoid degeneration;
    // particles that leave the screen always restart
    float drop_rate = u_drop_rate + speed_t * u_drop_rate_bump;
    float outside = float(pos.x < 0.0 || pos.y < 0.0 || pos.x >= 1.0 || pos.y >= 1.0);
    float drop = max(step(1.0 - drop_rate, rand(seed)), outside);

    vec2 random_pos = vec2(
        rand(seed + 17.3),
        rand(seed + 41.9));
    pos = clamp(mix(pos, random_pos, drop), 0.0, 0.9999);

    // encode the new particle position back into RGBA
    gl_FragColor = vec4(
        fract(pos * 255.0),
        floor(pos * 255.0) / 255.0);
}`;
	var rescaleFrag = `precision highp float;

uniform highp sampler2D u_particles;
uniform vec2 u_ratio;

varying vec2 v_tex_pos;

void main() {
    vec4 color = texture2D(u_particles, v_tex_pos);
    vec2 pos = vec2(color.r / 255.0 + color.b, color.g / 255.0 + color.a) * u_ratio;
    pos = clamp(pos, 0.0, 0.9999);
    gl_FragColor = vec4(fract(pos * 255.0), floor(pos * 255.0) / 255.0);
}`;
	/** Half-float trails when the context can render and blend into them; 8-bit otherwise. */
	function trailFormat(gl, want) {
		const byte = {
			type: gl.UNSIGNED_BYTE,
			byte: true
		};
		if (want !== "half") return byte;
		const half = gl.getExtension("OES_texture_half_float");
		if (!half || !gl.getExtension("EXT_color_buffer_half_float")) return byte;
		gl.getExtension("OES_texture_half_float_linear");
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4, 4, 0, gl.RGBA, half.HALF_FLOAT_OES, null);
		const fb = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
		const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.deleteFramebuffer(fb);
		gl.deleteTexture(texture);
		gl.bindTexture(gl.TEXTURE_2D, null);
		return ok ? {
			type: half.HALF_FLOAT_OES,
			byte: false
		} : byte;
	}
	function createTrailTexture(gl, format, width, height) {
		if (format.byte) return createTexture(gl, gl.NEAREST, new Uint8Array(width * height * 4), width, height);
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, format.type, null);
		gl.bindTexture(gl.TEXTURE_2D, null);
		return texture;
	}
	var WindGL = class {
		rng;
		gl;
		fadeOpacity = .996;
		speed = [0, 0];
		dropRate = .008;
		dropRateBump = .01;
		substeps = 1;
		pointSize = [1, 1];
		antialias = false;
		/** Seconds of travel between dots per particle (0: continuous strokes). */
		dotPeriod = 0;
		/** Seconds per brightness pulse (0: steady). */
		pulsePeriod = 0;
		pulseMin = 1;
		/** Lab mode: time (s) at the end of this frame, and the frame's length (dots and pulse run on it). */
		time = 0;
		frameDt = 0;
		particleAlpha = .85;
		background = [
			1,
			1,
			1
		];
		/** Up to four colours (0–1 RGB) with weights; unused slots repeat the last colour. */
		colors = [[
			0,
			0,
			0
		]];
		weights = [1];
		/** Interpolated mode: a move longer than this (scene fraction) in one step is a respawn. */
		jump = .02;
		interpolate;
		/** Whether the trails are 8-bit (the caller should then fade at the simulation rate). */
		byteTrails;
		drawProgram;
		screenProgram;
		presentProgram;
		updateProgram;
		rescaleProgram = null;
		quadBuffer;
		framebuffer;
		format;
		backgroundTexture;
		screenTexture;
		particleStateTexture0;
		particleStateTexture1;
		particleStatePrev = null;
		particleIndexBuffer;
		particleStateResolution = 0;
		_numParticles = 0;
		windTexture = null;
		windBytes = /* @__PURE__ */ new Uint8Array(0);
		windData = null;
		constructor(gl, rng, options = {}) {
			this.rng = rng;
			this.gl = gl;
			this.interpolate = options.interpolate ?? false;
			this.format = trailFormat(gl, options.trails ?? "byte");
			this.byteTrails = this.format.byte;
			this.drawProgram = createProgram(gl, drawVert, drawFrag);
			this.screenProgram = createProgram(gl, quadVert, screenFrag(this.format.byte));
			this.presentProgram = createProgram(gl, quadVert, presentFrag);
			this.updateProgram = createProgram(gl, updateVert, updateFrag);
			this.quadBuffer = createBuffer(gl, new Float32Array([
				0,
				0,
				1,
				0,
				0,
				1,
				0,
				1,
				1,
				0,
				1,
				1
			]));
			this.framebuffer = gl.createFramebuffer();
			this.resize();
		}
		resize() {
			const gl = this.gl;
			this.backgroundTexture = createTrailTexture(gl, this.format, gl.canvas.width, gl.canvas.height);
			this.screenTexture = createTrailTexture(gl, this.format, gl.canvas.width, gl.canvas.height);
		}
		set numParticles(numParticles) {
			const gl = this.gl;
			const particleRes = this.particleStateResolution = Math.ceil(Math.sqrt(numParticles));
			this._numParticles = particleRes * particleRes;
			const particleState = new Uint8Array(this._numParticles * 4);
			for (let i = 0; i < particleState.length; i++) particleState[i] = Math.floor(this.rng() * 256);
			this.particleStateTexture0 = createTexture(gl, gl.NEAREST, particleState, particleRes, particleRes);
			this.particleStateTexture1 = createTexture(gl, gl.NEAREST, particleState, particleRes, particleRes);
			if (this.interpolate) this.particleStatePrev = createTexture(gl, gl.NEAREST, particleState, particleRes, particleRes);
			const particleIndices = new Float32Array(this._numParticles);
			for (let i = 0; i < this._numParticles; i++) particleIndices[i] = i;
			this.particleIndexBuffer = createBuffer(gl, particleIndices);
		}
		get numParticles() {
			return this._numParticles;
		}
		/**
		* The canvas has grown from (oldWidth, oldHeight) to its current size, keeping its top-left
		* corner. The trails are copied into the top-left of new, larger textures and the particle
		* positions are rescaled, so nothing on screen moves. Presents at once, so the resized canvas
		* never shows an empty frame.
		*/
		grow(oldWidth, oldHeight) {
			const gl = this.gl;
			const W = gl.canvas.width, H = gl.canvas.height;
			const old = this.backgroundTexture;
			const spare = this.screenTexture;
			this.backgroundTexture = createTrailTexture(gl, this.format, W, H);
			this.screenTexture = createTrailTexture(gl, this.format, W, H);
			bindFramebuffer(gl, this.framebuffer, this.backgroundTexture);
			gl.viewport(0, H - oldHeight, oldWidth, oldHeight);
			gl.disable(gl.BLEND);
			this.drawTexture(old, 1);
			bindFramebuffer(gl, null);
			gl.deleteTexture(old);
			gl.deleteTexture(spare);
			if (this._numParticles > 0) {
				const ratio = [oldWidth / W, oldHeight / H];
				this.rescaleState(this.particleStateTexture0, this.particleStateTexture1, ratio);
				[this.particleStateTexture0, this.particleStateTexture1] = [this.particleStateTexture1, this.particleStateTexture0];
				if (this.particleStatePrev) {
					this.rescaleState(this.particleStatePrev, this.particleStateTexture1, ratio);
					[this.particleStatePrev, this.particleStateTexture1] = [this.particleStateTexture1, this.particleStatePrev];
				}
			}
			this.presentLatest();
		}
		rescaleState(from, to, ratio) {
			const gl = this.gl;
			this.rescaleProgram ??= createProgram(gl, updateVert, rescaleFrag);
			const program = this.rescaleProgram;
			bindFramebuffer(gl, this.framebuffer, to);
			gl.viewport(0, 0, this.particleStateResolution, this.particleStateResolution);
			gl.useProgram(program.program);
			bindAttribute(gl, this.quadBuffer, program.a_pos, 2);
			bindTexture(gl, from, 1);
			gl.uniform1i(program.u_particles, 1);
			gl.uniform2f(program.u_ratio, ...ratio);
			gl.drawArrays(gl.TRIANGLES, 0, 6);
			bindFramebuffer(gl, null);
		}
		/** Present the latest trails again without advancing (after a canvas resize or a colour change). */
		presentLatest() {
			const gl = this.gl;
			bindFramebuffer(gl, null);
			gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
			gl.disable(gl.BLEND);
			this.present(this.backgroundTexture);
		}
		/** Release the GPU objects. */
		dispose() {
			const gl = this.gl;
			for (const t of [
				this.backgroundTexture,
				this.screenTexture,
				this.particleStateTexture0,
				this.particleStateTexture1,
				this.particleStatePrev,
				this.windTexture
			]) if (t) gl.deleteTexture(t);
			gl.deleteFramebuffer(this.framebuffer);
		}
		/** Upload the current field (replaces setWind's image). */
		setWind(windData) {
			const gl = this.gl;
			this.windData = windData;
			const n = windData.cols * windData.rows;
			if (this.windBytes.length !== n * 4) {
				if (this.windTexture) gl.deleteTexture(this.windTexture);
				this.windBytes = new Uint8Array(n * 4);
				this.windTexture = createTexture(gl, gl.NEAREST, this.windBytes, windData.cols, windData.rows);
			}
			const b = this.windBytes;
			for (let i = 0, k = 0; i < n; i++, k += 4) {
				b[k] = Math.round((windData.vx[i] + 1) * 127.5);
				b[k + 1] = Math.round((windData.vy[i] + 1) * 127.5);
				b[k + 3] = 255;
			}
			gl.bindTexture(gl.TEXTURE_2D, this.windTexture);
			gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, windData.cols, windData.rows, gl.RGBA, gl.UNSIGNED_BYTE, b);
			gl.bindTexture(gl.TEXTURE_2D, null);
		}
		/** Lab mode: one fade, `substeps` × (stamp, advance), present. */
		draw() {
			const gl = this.gl;
			if (!this.windTexture || !this.windData) return;
			gl.disable(gl.DEPTH_TEST);
			gl.disable(gl.STENCIL_TEST);
			bindTexture(gl, this.windTexture, 0);
			bindTexture(gl, this.particleStateTexture0, 1);
			bindFramebuffer(gl, this.framebuffer, this.screenTexture);
			gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
			this.drawTexture(this.backgroundTexture, this.fadeOpacity);
			const stepDt = this.frameDt / this.substeps;
			for (let k = 0; k < this.substeps; k++) {
				if (k > 0) {
					bindFramebuffer(gl, this.framebuffer, this.screenTexture);
					gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
				}
				const t = this.time - this.frameDt + (k + 1) * stepDt;
				this.drawParticles(0, 1, t - stepDt, t);
				if (k < this.substeps - 1) {
					this.updateParticles();
					bindTexture(gl, this.particleStateTexture0, 1);
				}
			}
			this.finishFrame();
			this.updateParticles();
		}
		/** Interpolated mode: advance the particles by one simulation step. */
		simulate() {
			const gl = this.gl;
			if (!this.windTexture || !this.windData || !this.particleStatePrev) return;
			bindTexture(gl, this.windTexture, 0);
			bindTexture(gl, this.particleStateTexture0, 1);
			this.updateParticles();
			[this.particleStatePrev, this.particleStateTexture1] = [this.particleStateTexture1, this.particleStatePrev];
		}
		/**
		* Interpolated mode: one display frame. Fades the trails by `fade` (1: no fade this frame),
		* then stamps the particles `stamps` times (0: fade only) at interpolation factors spread over
		* (alphaFrom, alphaTo] between the previous and current state, at times over (timeFrom, timeTo].
		*/
		frame(fade, stamps, alphaFrom, alphaTo, timeFrom, timeTo) {
			const gl = this.gl;
			if (!this.windTexture || !this.windData || !this.particleStatePrev) return;
			gl.disable(gl.DEPTH_TEST);
			gl.disable(gl.STENCIL_TEST);
			bindTexture(gl, this.windTexture, 0);
			bindTexture(gl, this.particleStateTexture0, 1);
			bindTexture(gl, this.particleStatePrev, 3);
			bindFramebuffer(gl, this.framebuffer, this.screenTexture);
			gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
			this.drawTexture(this.backgroundTexture, fade);
			const n = Math.max(0, Math.floor(stamps));
			for (let k = 1; k <= n; k++) {
				const f = k / n;
				const tPrev = timeFrom + (k - 1) / n * (timeTo - timeFrom);
				this.drawParticles(1, alphaFrom + f * (alphaTo - alphaFrom), tPrev, timeFrom + f * (timeTo - timeFrom));
			}
			this.finishFrame();
		}
		/** Empty both screen textures (trails). */
		clear() {
			const gl = this.gl;
			for (const t of [this.backgroundTexture, this.screenTexture]) {
				bindFramebuffer(gl, this.framebuffer, t);
				gl.clearColor(0, 0, 0, 0);
				gl.clear(gl.COLOR_BUFFER_BIT);
			}
			bindFramebuffer(gl, null);
		}
		finishFrame() {
			const gl = this.gl;
			bindFramebuffer(gl, null);
			gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
			gl.disable(gl.BLEND);
			this.present(this.screenTexture);
			const temp = this.backgroundTexture;
			this.backgroundTexture = this.screenTexture;
			this.screenTexture = temp;
		}
		drawTexture(texture, opacity) {
			const gl = this.gl;
			const program = this.screenProgram;
			gl.useProgram(program.program);
			gl.disable(gl.BLEND);
			bindAttribute(gl, this.quadBuffer, program.a_pos, 2);
			bindTexture(gl, texture, 2);
			gl.uniform1i(program.u_screen, 2);
			gl.uniform1f(program.u_opacity, opacity);
			gl.drawArrays(gl.TRIANGLES, 0, 6);
		}
		present(texture) {
			const gl = this.gl;
			const program = this.presentProgram;
			gl.useProgram(program.program);
			bindAttribute(gl, this.quadBuffer, program.a_pos, 2);
			bindTexture(gl, texture, 2);
			gl.uniform1i(program.u_screen, 2);
			gl.uniform3f(program.u_bg, ...this.background);
			gl.drawArrays(gl.TRIANGLES, 0, 6);
		}
		drawParticles(interp, alpha, timePrev, time) {
			const gl = this.gl;
			const program = this.drawProgram;
			const wind = this.windData;
			gl.useProgram(program.program);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			bindAttribute(gl, this.particleIndexBuffer, program.a_index, 1);
			gl.uniform1i(program.u_wind, 0);
			gl.uniform1i(program.u_particles, 1);
			gl.uniform1i(program.u_particles_prev, interp ? 3 : 1);
			gl.uniform1f(program.u_interp, interp);
			gl.uniform1f(program.u_alpha, alpha);
			gl.uniform1f(program.u_jump, this.jump);
			gl.uniform1f(program.u_particles_res, this.particleStateResolution);
			gl.uniform2f(program.u_point_size, ...this.pointSize);
			gl.uniform1f(program.u_rim, this.antialias ? 1 : 0);
			gl.uniform1f(program.u_aa, this.antialias ? 1 : 0);
			gl.uniform1f(program.u_time, time);
			gl.uniform1f(program.u_time_prev, timePrev);
			gl.uniform1f(program.u_dot_period, this.dotPeriod);
			gl.uniform1f(program.u_pulse_period, this.pulsePeriod);
			gl.uniform1f(program.u_pulse_min, this.pulseMin);
			gl.uniform1f(program.u_alpha_ink, this.particleAlpha);
			const cols = [
				0,
				1,
				2,
				3
			].map((i) => this.colors[Math.min(i, this.colors.length - 1)]);
			gl.uniform3fv(program["u_colors[0]"], cols.flat());
			const total = this.weights.reduce((a, b) => a + b, 0) || 1;
			const cum = [];
			let acc = 0;
			for (let i = 0; i < 3; i++) {
				acc += (this.weights[i] ?? 0) / total;
				cum.push(this.weights.length > i + 1 ? acc : 2);
			}
			gl.uniform3f(program.u_weights, cum[0], cum[1], cum[2]);
			gl.uniform2f(program.u_wind_min, -1, -1);
			gl.uniform2f(program.u_wind_max, 1, 1);
			gl.uniform2f(program.u_wind_scale, ...wind.scale);
			gl.uniform2f(program.u_wind_offset, ...wind.offset);
			gl.drawArrays(gl.POINTS, 0, this._numParticles);
			gl.disable(gl.BLEND);
		}
		updateParticles() {
			const gl = this.gl;
			const wind = this.windData;
			bindFramebuffer(gl, this.framebuffer, this.particleStateTexture1);
			gl.viewport(0, 0, this.particleStateResolution, this.particleStateResolution);
			const program = this.updateProgram;
			gl.useProgram(program.program);
			bindAttribute(gl, this.quadBuffer, program.a_pos, 2);
			gl.uniform1i(program.u_wind, 0);
			gl.uniform1i(program.u_particles, 1);
			gl.uniform1f(program.u_rand_seed, this.rng());
			gl.uniform2f(program.u_wind_res, wind.cols, wind.rows);
			gl.uniform2f(program.u_wind_min, -1, -1);
			gl.uniform2f(program.u_wind_max, 1, 1);
			gl.uniform2f(program.u_wind_scale, ...wind.scale);
			gl.uniform2f(program.u_wind_offset, ...wind.offset);
			gl.uniform2f(program.u_speed, ...this.speed);
			gl.uniform1f(program.u_drop_rate, this.dropRate);
			gl.uniform1f(program.u_drop_rate_bump, this.dropRateBump);
			gl.drawArrays(gl.TRIANGLES, 0, 6);
			bindFramebuffer(gl, null);
			const temp = this.particleStateTexture0;
			this.particleStateTexture0 = this.particleStateTexture1;
			this.particleStateTexture1 = temp;
		}
	};
	// src/ambient/idle/layers.ts
	/**
	* Motion v1 idle screen layers: one per style. Each layer owns its canvas and renderer, draws
	* only when the stage asks (on display frames, at art time `t`), and handles host resizes
	* without restarting:
	* - every style draws over a fixed scene the size of the whole screen (or the window, if larger),
	*   anchored top-left and clipped by the stage, so growing the window only reveals art that is
	*   already drawn: no canvas growth and no redraw. Only a host larger than the scene needs more
	*   (see `outgrows`): contours grow at once (redrawn in the same task), the others shortly after.
	* Moving layers are WebGL only; the stage shows the dense still when WebGL is unavailable.
	*/
	var rgb01 = (hex) => {
		const [r, g, b] = parseHex(hex);
		return [
			r / 255,
			g / 255,
			b / 255
		];
	};
	function layerElement() {
		const el = document.createElement("div");
		el.style.cssText = "position:absolute;left:0;top:0;opacity:0;pointer-events:none";
		return el;
	}
	function sizedCanvas(css, ppc) {
		const canvas = document.createElement("canvas");
		setCanvasSize(canvas, css, ppc);
		canvas.style.display = "block";
		return canvas;
	}
	function setCanvasSize(canvas, css, ppc) {
		canvas.width = Math.max(1, Math.round(css.width * ppc));
		canvas.height = Math.max(1, Math.round(css.height * ppc));
		canvas.style.width = `${css.width}px`;
		canvas.style.height = `${css.height}px`;
	}
	var GL_ATTRIBUTES = {
		alpha: false,
		antialias: false,
		depth: false,
		stencil: false,
		premultipliedAlpha: true,
		preserveDrawingBuffer: false
	};
	function loseContext(gl) {
		gl.getExtension("WEBGL_lose_context")?.loseContext();
	}
	var CONTOUR_DEFAULTS = {
		density: 50,
		width: .9,
		drift: 1
	};
	function contourColours(theme) {
		const ramp = rampSamples(theme, 5);
		return {
			background: rgb01(theme.background),
			shade: rgb01(theme.sheen),
			ramp: [
				0,
				1,
				2,
				3,
				4
			].map((i) => rgb01(ramp[Math.min(i, ramp.length - 1)])),
			spots: theme.spots.map((s) => ({
				rgb: rgb01(s.color),
				weight: s.weight
			})),
			glow: theme.glow
		};
	}
	/** Living contours (WebGL only); null when WebGL or the shaders are unavailable. */
	function createContoursLayer(ctx) {
		const ppc = ctx.devicePixelRatio;
		const scene = sceneExtent(ctx.host, ctx.screen);
		let css = capToBuffer(scene, ppc);
		const canvas = sizedCanvas(css, ppc);
		const gl = canvas.getContext("webgl", GL_ATTRIBUTES);
		if (!gl) return null;
		let contours;
		try {
			contours = createContourField(gl, createRng(deriveSeed(ctx.seed, 75)), CONTOUR_DEFAULTS, ppc, contourColours(ctx.theme), scene.width, scene.height);
		} catch {
			loseContext(gl);
			return null;
		}
		const el = layerElement();
		el.appendChild(canvas);
		let lost = false;
		let disposed = false;
		let drawnAt = null;
		canvas.addEventListener("webglcontextlost", (e) => {
			e.preventDefault();
			lost = true;
			if (!disposed) ctx.onLost();
		});
		const draw = (t) => {
			if (lost) return;
			contours.draw(t);
			drawnAt = t;
		};
		/** Only for a host larger than the scene (a window beyond the screen): grow at once. */
		const grow = (next) => {
			const started = performance.now();
			css = next;
			setCanvasSize(canvas, css, ppc);
			contours.resized();
			if (drawnAt !== null) draw(drawnAt);
			ctx.stats.grows++;
			ctx.stats.resizeMaxMs = Math.max(ctx.stats.resizeMaxMs, performance.now() - started);
		};
		return {
			style: "contours",
			el,
			frame: (t) => {
				if (t !== drawnAt) draw(t);
			},
			still: (t) => {
				if (drawnAt === null) draw(t);
			},
			ready: () => drawnAt !== null,
			finished: () => false,
			resize(host) {
				if (!outgrows(host, css)) return;
				const grown = capToBuffer(sceneExtent(host, css), ppc);
				if (!sameSize(grown, css)) grow(grown);
			},
			setTheme(theme) {
				if (lost) return false;
				contours.setColours(contourColours(theme));
				if (drawnAt !== null) draw(drawnAt);
				return true;
			},
			dispose() {
				disposed = true;
				contours.dispose();
				loseContext(gl);
				el.remove();
			},
			info: () => ({
				style: "contours",
				renderer: "webgl",
				lost,
				canvasCss: `${css.width}x${css.height}`,
				buffer: `${canvas.width}x${canvas.height}`,
				...contours.info()
			})
		};
	}
	/** Particle buffers at half the device resolution (the lab default), scaled by CSS. */
	var PARTICLE_RES = .5;
	/** One stamp per this much art time: a constant trail density whatever the frame rate or speed. */
	var STAMP_SECONDS = 1 / 60;
	/** A host larger than the scene extent extends it once resizing has paused this long. */
	var EXTEND_DEBOUNCE_MS = 300;
	var particleCount = (extent, perPx) => Math.round(Math.min(4e4, Math.max(1500, extent.width * extent.height * perPx)));
	/** Streaks or Hair (WebGL only); null when WebGL is unavailable. */
	function createParticleLayer(ctx, style) {
		const ppc = ctx.devicePixelRatio * PARTICLE_RES;
		let extent = capToBuffer(sceneExtent(ctx.host, ctx.screen), ppc);
		const count = particleCount(extent, PARTICLE_DENSITY[style]);
		const lookOf = (theme) => style === "hair" ? hairLook(theme, count) : themeLook(theme, {
			...STREAK_DEFAULTS,
			particles: count
		});
		let look = lookOf(ctx.theme);
		const drift = STREAK_DEFAULTS.drift;
		let field = createDriftField(ctx.seed, extent.width, extent.height, look.field);
		field.reset(0, drift);
		const canvas = sizedCanvas(extent, ppc);
		const gl = canvas.getContext("webgl", GL_ATTRIBUTES);
		if (!gl) return null;
		let wind;
		try {
			wind = new WindGL(gl, createRng(deriveSeed(ctx.seed, 75)), {
				interpolate: true,
				trails: "half"
			});
		} catch {
			loseContext(gl);
			return null;
		}
		const applyLook = (l) => {
			wind.background = rgb01(l.background);
			wind.colors = l.colors.map(rgb01);
			wind.weights = l.weights;
			wind.pointSize = [Math.max(1, l.widthCss[0] * ppc), Math.max(1, l.widthCss[1] * ppc)];
			wind.antialias = l.antialias;
			wind.particleAlpha = l.alpha;
			wind.dropRate = l.dropRate;
			wind.dropRateBump = l.dropRateBump;
			wind.pulsePeriod = l.pulseCss ? l.pulseCss / (l.speed * .8) : 0;
			wind.pulseMin = l.pulseMin ?? 1;
			wind.dotPeriod = 0;
		};
		wind.numParticles = look.particles;
		wind.clear();
		applyLook(look);
		const el = layerElement();
		el.appendChild(canvas);
		let lost = false;
		let disposed = false;
		canvas.addEventListener("webglcontextlost", (e) => {
			e.preventDefault();
			lost = true;
			if (!disposed) ctx.onLost();
		});
		const upload = () => wind.setWind({
			cols: field.cols,
			rows: field.rows,
			vx: field.vx,
			vy: field.vy,
			scale: [extent.width / 16 / field.cols, extent.height / 16 / field.rows],
			offset: [1 / field.cols, 1 / field.rows]
		});
		const simDt = 1 / 15;
		let lastT = null;
		let simT = 0;
		let simAcc = 0;
		let stampAcc = 0;
		let fadeAcc = 0;
		let drawn = false;
		let host = ctx.host;
		let extendTimer = null;
		field.update(0);
		upload();
		const extend = () => {
			extendTimer = null;
			if (lost || !outgrows(host, extent)) return;
			const started = performance.now();
			const old = {
				width: canvas.width,
				height: canvas.height
			};
			const next = capToBuffer(sceneExtent(host, extent), ppc);
			if (sameSize(next, extent)) return;
			const nextField = createDriftField(ctx.seed, next.width, next.height, look.field);
			nextField.reset(simT, drift);
			nextField.update(simT);
			setCanvasSize(canvas, next, ppc);
			extent = next;
			field = nextField;
			upload();
			wind.grow(old.width, old.height);
			ctx.stats.extends++;
			ctx.stats.resizeMaxMs = Math.max(ctx.stats.resizeMaxMs, performance.now() - started);
		};
		return {
			style,
			el,
			frame(t) {
				if (lost) return;
				const dt = lastT === null ? 0 : Math.min(.25, Math.max(0, t - lastT));
				lastT = t;
				if (dt <= 0 && drawn) return;
				simAcc += dt;
				let stepped = false;
				for (let i = 0; i < 4 && simAcc >= simDt; i++) {
					simAcc -= simDt;
					simT += simDt;
					field.update(simT);
					upload();
					wind.speed = [look.speed * simDt / extent.width, look.speed * simDt / extent.height];
					wind.simulate();
					stepped = true;
				}
				if (simAcc >= simDt) simAcc = 0;
				let fade = 1;
				if (wind.byteTrails) {
					fadeAcc += dt;
					if (stepped) {
						fade = Math.pow(.02, fadeAcc / Math.max(.1, look.trail));
						fadeAcc = 0;
					}
				} else fade = Math.pow(.02, dt / Math.max(.1, look.trail));
				stampAcc += dt;
				const stamps = Math.min(8, Math.floor(stampAcc / STAMP_SECONDS));
				stampAcc -= stamps * STAMP_SECONDS;
				if (stamps === 0 && fade === 1 && drawn) return;
				if (!drawn && stamps === 0) {
					wind.presentLatest();
					drawn = true;
					return;
				}
				const alphaTo = simAcc / simDt;
				const alphaFrom = stepped ? 0 : Math.max(0, alphaTo - dt / simDt);
				wind.frame(fade, stamps, alphaFrom, alphaTo, t - dt, t);
				drawn = true;
			},
			still() {
				lastT = null;
			},
			ready: () => drawn,
			finished: () => false,
			resize(next) {
				host = next;
				if (extendTimer !== null) clearTimeout(extendTimer);
				extendTimer = outgrows(host, extent) ? setTimeout(extend, EXTEND_DEBOUNCE_MS) : null;
			},
			setTheme(theme) {
				if (lost) return false;
				look = lookOf(theme);
				applyLook(look);
				wind.clear();
				wind.presentLatest();
				return true;
			},
			dispose() {
				disposed = true;
				if (extendTimer !== null) clearTimeout(extendTimer);
				wind.dispose();
				loseContext(gl);
				el.remove();
			},
			info: () => ({
				style,
				renderer: "webgl",
				lost,
				extent: `${extent.width}x${extent.height}`,
				buffer: `${canvas.width}x${canvas.height}`,
				particles: wind.numParticles,
				trails: wind.byteTrails ? "8-bit" : "half-float"
			})
		};
	}
	/** A host larger than the still's scene asks for a larger still once resizing has paused this long. */
	var STILL_REPLACE_DEBOUNCE_MS = 500;
	/** Build time per frame while nothing else needs the frame (the still is not on screen yet). */
	var BUILD_SLICE_MS = 8;
	/** The M0 dense-flow (idle) picture: the lab's defaults. */
	var DENSE_OPTIONS = {
		attractors: 0,
		quietAreas: 0,
		render: "lines"
	};
	var DENSE_INK = .85;
	/**
	* The dense-flow still at full device resolution: from the cache when there, otherwise built
	* off-screen in slices. Never drawn in: the stage fades the finished picture in once.
	*/
	function createDenseLayer(ctx) {
		const created = performance.now();
		const ppc = ctx.devicePixelRatio;
		const extent = capToBuffer(sceneExtent(ctx.host, ctx.screen), ppc);
		const el = layerElement();
		const canvas = sizedCanvas(extent, ppc);
		const g = canvas.getContext("2d", { alpha: false });
		if (!g) return null;
		el.appendChild(canvas);
		const theme = ctx.theme;
		g.fillStyle = theme.background;
		g.fillRect(0, 0, canvas.width, canvas.height);
		const key = stillKey({
			style: "dense",
			theme: theme.id,
			width: extent.width,
			height: extent.height,
			pixelsPerCss: ppc,
			seed: ctx.seed
		});
		let state = "lookup";
		let disposed = false;
		let saved = false;
		let engine = null;
		let replaceTimer = null;
		const finish = (source) => {
			state = "ready";
			ctx.stats.stillSource = source;
			ctx.stats.stillReadyMs = Math.round(performance.now() - created);
			saved = source !== "built";
		};
		loadStill(key).then(async (hit) => {
			if (disposed || state !== "lookup") return;
			const image = hit ? await decodeStill(hit.blob) : null;
			if (disposed || state !== "lookup") return;
			if (!hit || !image) {
				state = "build";
				return;
			}
			g.drawImage(image, 0, 0, canvas.width, canvas.height);
			image.close?.();
			finish(hit.from);
			ctx.onReady();
		});
		/** One bounded slice of building; true once the picture is on the (hidden) canvas. */
		const slice = (budgetMs) => {
			if (state === "ready") return true;
			if (state === "lookup") return false;
			if (!engine) {
				engine = createDenseFlowEngine(DENSE_OPTIONS);
				engine.init({
					cssWidth: extent.width,
					cssHeight: extent.height,
					pixelsPerCss: ppc
				}, ctx.seed, themePalette(theme, createRichPalette("dark", DENSE_INK)), {
					strokeWidth: 1,
					useAccent: false
				});
			}
			const started = performance.now();
			let done = false;
			while (!done && performance.now() - started < budgetMs) done = engine.prepareStill();
			ctx.stats.stillSliceMaxMs = Math.max(ctx.stats.stillSliceMaxMs, performance.now() - started);
			if (!done) return false;
			engine.still(g, 0);
			engine.dispose();
			engine = null;
			finish("built");
			return true;
		};
		return {
			style: "dense",
			el,
			frame: () => {
				slice(BUILD_SLICE_MS);
			},
			still: () => {},
			ready: () => state === "ready",
			finished: () => state === "ready",
			prepareStill: () => slice(BUILD_SLICE_MS),
			stillReady: () => state === "ready",
			resize(host) {
				if (replaceTimer !== null) clearTimeout(replaceTimer);
				replaceTimer = outgrows(host, extent) ? setTimeout(() => {
					replaceTimer = null;
					ctx.requestReplace();
				}, STILL_REPLACE_DEBOUNCE_MS) : null;
			},
			setTheme: () => false,
			shown() {
				if (saved || state !== "ready" || disposed) return;
				saved = true;
				const started = performance.now();
				canvas.toBlob((blob) => {
					ctx.stats.stillEncodeMs = Math.round(performance.now() - started);
					if (blob && !disposed) saveStill(key, blob);
				}, "image/png");
			},
			dispose() {
				disposed = true;
				if (replaceTimer !== null) clearTimeout(replaceTimer);
				engine?.dispose();
				el.remove();
			},
			info: () => ({
				style: "dense",
				renderer: "canvas",
				extent: `${extent.width}x${extent.height}`,
				buffer: `${canvas.width}x${canvas.height}`,
				state,
				key
			})
		};
	}
	// src/ambient/idle/options.ts
	/**
	* Motion v1 idle screen options and library. Input is read as unknown (it may come from stored
	* settings); anything missing or invalid takes the default.
	*/
	var IDLE_STYLES = [
		"contours",
		"streaks",
		"hair",
		"dense"
	];
	/** The ten metal themes, for every style. */
	var IDLE_THEMES = Object.keys(METAL_RAMPS);
	var IDLE_DEFAULTS = {
		style: "contours",
		theme: "steel",
		seed: 1,
		settleMs: 18e4,
		pauseOnBattery: true,
		crossfadeMs: 3e3,
		settingsCrossfadeMs: 400,
		reducedMotion: "system",
		maxFps: 30
	};
	var isIdleStyle = (value) => typeof value === "string" && IDLE_STYLES.includes(value);
	var isIdleTheme = (value) => typeof value === "string" && IDLE_THEMES.includes(value);
	var isReducedSetting = (value) => value === "system" || value === "reduce" || value === "no-preference";
	var finiteIn = (value, min, max, fallback) => typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
	function parseIdleOptions(input, base = IDLE_DEFAULTS) {
		const o = typeof input === "object" && input !== null ? input : {};
		return {
			style: isIdleStyle(o.style) ? o.style : base.style,
			theme: isIdleTheme(o.theme) ? o.theme : base.theme,
			seed: Math.trunc(finiteIn(o.seed, 0, 4294967295, base.seed)) >>> 0,
			settleMs: finiteIn(o.settleMs, 0, 864e5, base.settleMs),
			pauseOnBattery: typeof o.pauseOnBattery === "boolean" ? o.pauseOnBattery : base.pauseOnBattery,
			crossfadeMs: finiteIn(o.crossfadeMs, 0, 1e4, base.crossfadeMs),
			settingsCrossfadeMs: finiteIn(o.settingsCrossfadeMs, 0, 1e4, base.settingsCrossfadeMs),
			reducedMotion: isReducedSetting(o.reducedMotion) ? o.reducedMotion : base.reducedMotion,
			maxFps: finiteIn(o.maxFps, 10, 60, base.maxFps)
		};
	}
	// src/ambient/idle/index.ts
	/**
	* Motion v1 idle screen: one self-contained module for Core to mount behind a setting.
	*
	*   const idle = mountIdleScreen(element, { style: "contours", theme: "steel" });
	*   idle.setStyle("hair"); idle.setTheme("gold");
	*   idle.wake();                         // host input: resume (smoothly) after settling
	*   await idle.fadeOut("#f7f7f7", 400);  // a book opens: fade to the page colour, then stop
	*   idle.unmount();                      // stops every frame, timer and observer
	*
	* Library: Moving — living contours (default), streaks, hair (WebGL); Still — dense flow.
	* Without WebGL, or when the system prefers reduced motion, the dense-flow still is shown in
	* the chosen theme. The still is built off-screen and faded in once, and cached (memory and
	* IndexedDB) so later starts show it within moments.
	*
	* Smoothness: drawing runs on display frames (frame-paced scheduler, `maxFps`, 30 by default, an integer
	* divisor of the refresh rate); heavy work (contour keyframes, particle steps) runs on its own
	* clock inside those frames. The art has its own clock: after `settleMs` without `wake()` it
	* eases to a stop and holds (zero frames), and `wake()` eases it back. While the window is
	* unfocused it settles sooner, UNFOCUSED_SETTLE_MS after the blur, and focus wakes it.
	*
	* The window is a frame onto one fixed scene anchored at the host's top-left corner: resizing
	* shows more or less of the same scene and never restarts it (see frame.ts and layers.ts).
	*
	* Pausing has one owner, the core scheduler: zero frames while the document is hidden, the
	* art settled or finished, the host off screen, or on battery (animated styles, where
	* reported). Losing focus does not pause it (idleSchedulerOptions): the idle screen is the
	* window's whole content, meant to be seen beside other windows. But some compositors (niri)
	* never report a window hidden when it is on another workspace, scrolled off or covered, so
	* an unfocused idle screen settles after UNFOCUSED_SETTLE_MS instead of `settleMs` (whichever
	* comes sooner), and focus wakes it like any other wake. The stage is aria-hidden, takes no
	* pointer events and registers no input listeners; the host element must be positioned (the
	* stage fills it absolutely).
	*/
	/** Settling: the motion eases to a stop over this long, and back to full speed on wake. */
	var EASE_OUT_MS = 4e3;
	var EASE_IN_MS = 1500;
	var smoothstep = (x) => {
		const c = Math.min(1, Math.max(0, x));
		return c * c * (3 - 2 * c);
	};
	/**
	* Art speed (0–1) `sinceWake` seconds after the last wake: eases in from `from` over
	* EASE_IN_MS, holds, then eases out to 0 over EASE_OUT_MS starting at `settle` seconds.
	*/
	function artSpeed(sinceWake, from, settle) {
		const easeIn = from + (1 - from) * smoothstep(sinceWake / (EASE_IN_MS / 1e3));
		if (!Number.isFinite(settle)) return easeIn;
		const easeOut = 1 - smoothstep((sinceWake - settle) / (EASE_OUT_MS / 1e3));
		return Math.min(easeIn, easeOut);
	}
	/** Spacing of drawn frames: median, p95 and max in ms. */
	function intervalStats(values) {
		const s = values.slice().sort((a, b) => a - b);
		const at = (q) => s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(q * s.length))] * 10) / 10 : 0;
		return {
			intervalP50Ms: at(.5),
			intervalP95Ms: at(.95),
			intervalMaxMs: s.length ? Math.round(s[s.length - 1] * 10) / 10 : 0
		};
	}
	/**
	* The idle screen's pause policy for the scheduler: it keeps drawing when the window loses
	* focus (another window beside it), but settles UNFOCUSED_SETTLE_MS after the blur (plus the
	* ease-out) unless the normal settle comes sooner; it stops at once only when the document is
	* hidden, as well as on settle, reduced motion and the other scheduler reasons.
	*/
	function idleSchedulerOptions() {
		return {
			pauseOnBlur: false,
			blurSettleMs: 34e3
		};
	}
	function mountIdleScreen(host, options) {
		let settings = parseIdleOptions(options);
		const mono = createRichPalette("dark");
		const themeOf = () => themeFor(settings.theme, mono);
		const stage = document.createElement("div");
		stage.className = "clio-idle-stage";
		stage.setAttribute("aria-hidden", "true");
		stage.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict";
		stage.style.background = themeOf().background;
		host.appendChild(stage);
		const stats = {
			grows: 0,
			shrinks: 0,
			extends: 0,
			resizeMaxMs: 0,
			stillSource: "",
			stillReadyMs: 0,
			stillSliceMaxMs: 0,
			stillEncodeMs: 0
		};
		const costs = [];
		const intervals = [];
		let lastFrameAt = 0;
		let frameCount = 0;
		let layersBuilt = 0;
		let webglFailed = false;
		let fallback = "";
		let disposed = false;
		const layers = createLayerFade({
			set: (callback, ms) => setTimeout(callback, ms),
			clear: (timer) => clearTimeout(timer)
		}, () => reduced);
		let hostSize = {
			width: host.clientWidth,
			height: host.clientHeight
		};
		let offscreen = false;
		let battery = null;
		let reduced = false;
		let fade = null;
		let artTime = 0;
		let speed = 0;
		let lastFieldT = null;
		let wakeAt = null;
		let speedFrom = 0;
		const live = () => layers.live();
		const effectiveStyle = () => reduced || webglFailed ? "dense" : settings.style;
		const context = () => ({
			host: hostSize,
			screen: {
				width: window.screen?.width || hostSize.width,
				height: window.screen?.height || hostSize.height
			},
			devicePixelRatio: window.devicePixelRatio || 1,
			seed: settings.seed,
			theme: themeOf(),
			onLost: () => queueMicrotask(() => {
				if (disposed) return;
				webglFailed = true;
				fallback = "webgl context lost: dense-flow still";
				rebuild(true);
			}),
			requestReplace: () => {
				if (!disposed) rebuild(false);
			},
			onReady: () => {
				if (!disposed) {
					promote();
					scheduler.renderNow();
				}
			},
			stats
		});
		const build = () => {
			const ctx = context();
			const style = effectiveStyle();
			let layer = null;
			if (style === "contours") layer = createContoursLayer(ctx);
			else if (style === "streaks" || style === "hair") layer = createParticleLayer(ctx, style);
			if (!layer && style !== "dense") {
				webglFailed = true;
				fallback = "webgl unavailable: dense-flow still";
			}
			layer ??= createDenseLayer(ctx);
			if (!layer) throw new Error("idle screen: no 2D canvas available");
			layersBuilt++;
			stage.insertBefore(layer.el, fade?.overlay ?? null);
			return layer;
		};
		/** Fade the incoming layer in once it has something to show (crossfade.ts). */
		const promote = () => {
			layers.promote();
		};
		/**
		* Build a new layer for the current settings and crossfade to it over `fadeMs` (`now`:
		* replace at once).
		*/
		function rebuild(now, fadeMs = settings.crossfadeMs) {
			layers.dropIncoming();
			if (now) layers.dropCurrent();
			layers.begin(build(), fadeMs);
			scheduler.wake();
			scheduler.renderNow();
			promote();
		}
		const recordFrame = (cost) => {
			const now = performance.now();
			if (lastFrameAt && now - lastFrameAt < 250) {
				intervals.push(now - lastFrameAt);
				if (intervals.length > 600) intervals.shift();
			}
			lastFrameAt = now;
			frameCount++;
			costs.push(cost);
			if (costs.length > 600) costs.shift();
		};
		const settleSeconds = () => {
			const at = scheduler.getState().settleAtMs;
			return Number.isFinite(at) ? Math.max(0, at - EASE_OUT_MS) / 1e3 : Infinity;
		};
		/** Restart the art clock for a wake: ease in from the current speed on the next frame. */
		const restartArtClock = () => {
			speedFrom = speed;
			wakeAt = null;
		};
		const scheduler = createScheduler({
			updateHz: settings.maxFps,
			framePaced: { maxFps: settings.maxFps },
			settleMs: settings.settleMs > 0 ? settings.settleMs + EASE_OUT_MS : Infinity,
			reducedMotion: settings.reducedMotion,
			...idleSchedulerOptions(),
			onRefocus() {
				if (!disposed && !fade) restartArtClock();
			},
			onFrame(t) {
				const started = performance.now();
				if (wakeAt === null) wakeAt = t;
				speed = artSpeed(t - wakeAt, speedFrom, settleSeconds());
				if (lastFieldT !== null) artTime += Math.max(0, t - lastFieldT) * speed;
				lastFieldT = t;
				for (const layer of live()) layer.frame(artTime);
				recordFrame(performance.now() - started);
				promote();
			},
			onStill() {
				lastFieldT = null;
				for (const layer of live()) layer.still(artTime);
				promote();
			},
			isFinished: () => layers.incoming === null && layers.outgoingCount === 0 && live().every((l) => l.finished()),
			prepareStill: {
				ready: () => live().every((l) => l.stillReady?.() ?? true),
				step: () => {
					let done = true;
					for (const layer of live()) if (layer.prepareStill && !(layer.stillReady?.() ?? true)) done = layer.prepareStill() && done;
					return done;
				}
			},
			onStateChange(state) {
				if (!state.running) lastFieldT = null;
				if (state.reducedMotion !== reduced && !disposed) {
					reduced = state.reducedMotion;
					if (layers.current || layers.incoming) queueMicrotask(() => {
						if (!disposed && (layers.incoming ?? layers.current)?.style !== effectiveStyle()) rebuild(false);
					});
				}
			}
		});
		reduced = scheduler.getState().reducedMotion;
		const resizeObserver = new ResizeObserver((entries) => {
			const box = entries[entries.length - 1]?.contentRect;
			if (!box || disposed) return;
			hostSize = {
				width: Math.round(box.width),
				height: Math.round(box.height)
			};
			for (const layer of live()) layer.resize(hostSize);
		});
		resizeObserver.observe(host);
		const syncRunning = () => {
			if (disposed || fade) return;
			const onBattery = settings.pauseOnBattery && battery?.charging === false && effectiveStyle() !== "dense";
			if (offscreen || onBattery) scheduler.stop();
			else scheduler.start();
		};
		const intersection = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
			const entry = entries[entries.length - 1];
			if (!entry) return;
			offscreen = !entry.isIntersecting;
			syncRunning();
		}) : null;
		intersection?.observe(host);
		const onCharging = () => syncRunning();
		const nav = navigator;
		if (typeof nav.getBattery === "function") nav.getBattery().then((b) => {
			if (disposed) return;
			battery = b;
			b.addEventListener("chargingchange", onCharging);
			syncRunning();
		}, () => {});
		layers.begin(build(), settings.crossfadeMs);
		syncRunning();
		promote();
		return {
			setStyle(style) {
				if (disposed || fade || !isIdleStyle(style) || style === settings.style) return;
				settings = {
					...settings,
					style
				};
				if ((layers.incoming ?? layers.current)?.style !== effectiveStyle()) rebuild(false, settings.settingsCrossfadeMs);
				syncRunning();
			},
			setTheme(theme) {
				if (disposed || fade || !isIdleTheme(theme) || theme === settings.theme) return;
				settings = {
					...settings,
					theme
				};
				stage.style.background = themeOf().background;
				const layer = layers.incoming ?? layers.current;
				if (!layer || !layer.setTheme(themeOf())) rebuild(false, settings.settingsCrossfadeMs);
				else {
					restartArtClock();
					scheduler.wake();
				}
			},
			wake() {
				if (disposed || fade) return;
				restartArtClock();
				scheduler.wake();
			},
			fadeOut(toColor, ms) {
				if (disposed) return Promise.resolve();
				if (fade) return fade.promise;
				const color = typeof toColor === "string" && (typeof CSS === "undefined" || CSS.supports("color", toColor)) ? toColor : themeOf().background;
				const duration = reduced ? 0 : Math.min(1e4, Math.max(0, Number.isFinite(ms) ? ms : 0));
				const overlay = document.createElement("div");
				overlay.style.cssText = `position:absolute;inset:0;pointer-events:none;opacity:0;background:${color}`;
				stage.appendChild(overlay);
				let resolve;
				const promise = new Promise((r) => {
					resolve = r;
				});
				fade = {
					overlay,
					promise,
					timer: null
				};
				const done = () => {
					if (fade) fade.timer = null;
					scheduler.stop();
					resolve();
				};
				if (duration === 0) {
					overlay.style.opacity = "1";
					done();
				} else {
					overlay.style.transition = `opacity ${duration}ms ease-in-out`;
					overlay.offsetWidth;
					overlay.style.opacity = "1";
					fade.timer = setTimeout(done, duration);
				}
				return promise;
			},
			unmount() {
				if (disposed) return;
				disposed = true;
				scheduler.dispose();
				resizeObserver.disconnect();
				intersection?.disconnect();
				battery?.removeEventListener("chargingchange", onCharging);
				if (fade?.timer) {
					clearTimeout(fade.timer);
					fade.timer = null;
				}
				layers.dispose();
				stage.remove();
			},
			getState() {
				const sorted = costs.slice().sort((a, b) => a - b);
				const shown = layers.current ?? layers.incoming;
				return {
					requested: settings.style,
					effective: shown?.style ?? null,
					fallback,
					theme: settings.theme,
					reducedMotion: reduced,
					offscreen,
					onBattery: battery?.charging === false,
					fadedOut: fade !== null && fade.timer === null,
					artTime: Math.round(artTime * 1e3) / 1e3,
					artSpeed: Math.round(speed * 1e3) / 1e3,
					scheduler: scheduler.getState(),
					stats: {
						...stats,
						layersBuilt,
						frames: frameCount,
						frameMaxMs: sorted.length ? Math.round(sorted[sorted.length - 1] * 10) / 10 : 0,
						frameP95Ms: sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(.95 * sorted.length))] * 10) / 10 : 0,
						...intervalStats(intervals)
					},
					layers: live().map((l) => l.info())
				};
			}
		};
	}
	exports.METAL_RAMPS = METAL_RAMPS;
	exports.mountIdleScreen = mountIdleScreen;
	exports.quietTone = quietTone;
	exports.sheetGround = sheetGround;
	return exports;
})({});
