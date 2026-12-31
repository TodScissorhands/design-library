/*
 * Clio idle motion, bundled from ../source (bun run build:starter). AGPL-3.0-only, see ../LICENSE.
 * Contains code adapted from webgl-wind (ISC), webgl-noise (MIT) and Hash without Sine (MIT):
 *
 * ISC License
 *
 * Copyright (c) 2016, Mapbox
 *
 * Permission to use, copy, modify, and/or distribute this software for any purpose
 * with or without fee is hereby granted, provided that the above copyright notice
 * and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
 * REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
 * FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
 * INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
 * OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
 * TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
 * THIS SOFTWARE.
 *
 * webgl-noise: Copyright (C) 2011 Ashima Arts, Copyright (C) 2011-2016 Stefan Gustavson
 * Hash without Sine: Copyright (c) 2014 David Hoskins
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
(() => {

  // src/ambient/core/palette.ts
  var CHROME_TOKENS = {
    light: { appBg: "#F7F7F7", muted: "#6f7782", accent: "#496A96" },
    dark: { appBg: "#000000", muted: "#999999", accent: "#86a9d2" }
  };
  function parseHex(hex) {
    const value = hex.replace("#", "");
    const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  }
  function toHex(rgb) {
    return "#" + rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
  }
  function channel(c) {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }
  function luminance(hex) {
    const [r, g, b] = parseHex(hex);
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }
  function contrastRatio(a, b) {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  function mix(from, to, t) {
    return [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * t);
  }
  var TEXT_TOKENS = { light: "#303640", dark: "#f5f5f5" };
  function createRichPalette(appearance, inkStrength = 0.85) {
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

  // src/ambient/core/themes.ts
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
  function themeFor(id, mono) {
    if (id !== "mono")
      return metalTheme(id);
    return { id, label: mono.appearance === "dark" ? "Dark" : "Light", appearance: mono.appearance, background: mono.background, sheen: mono.background, ramp: [mono.stroke], spots: [], glow: false };
  }
  function themePalette(theme, mono) {
    if (theme.id === "mono")
      return mono;
    return { ...mono, appearance: theme.appearance, background: theme.background, stroke: rampAt(theme, 0.5), accent: theme.spots[0]?.color ?? rampAt(theme, 1) };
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
  function themeInks(theme, max) {
    const spots = theme.spots.slice(0, Math.max(0, max - 1));
    const ramp = rampSamples(theme, max - spots.length);
    const rest = Math.max(0, 1 - spots.reduce((a, s) => a + s.weight, 0));
    return { colors: [...ramp, ...spots.map((s) => s.color)], weights: [...ramp.map(() => rest / ramp.length), ...spots.map((s) => s.weight)] };
  }

  // src/ambient/idle/crossfade.ts
  var SHOWN_MARGIN_MS = 250;
  function createLayerFade(timers, reduced) {
    let current = null;
    let incoming = null;
    let incomingMs = 0;
    const outgoing = new Map;
    const shownTimers = new Set;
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
      live: () => [...outgoing.keys(), ...current ? [current] : [], ...incoming ? [incoming] : []],
      begin(layer, ms) {
        if (incoming && incoming !== layer)
          incoming.dispose();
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
        if (!incoming || !incoming.ready())
          return null;
        const ms = reduced() ? 0 : incomingMs;
        const next = incoming;
        incoming = null;
        next.el.style.transition = ms > 0 ? `opacity ${ms}ms linear` : "";
        next.el.offsetWidth;
        next.el.style.opacity = "1";
        if (current)
          retire(current, ms);
        current = next;
        const timer = timers.set(() => {
          shownTimers.delete(timer);
          if (current === next)
            next.shown?.();
        }, ms + SHOWN_MARGIN_MS);
        shownTimers.add(timer);
        return ms;
      },
      dispose() {
        for (const [layer, timer] of outgoing) {
          timers.clear(timer);
          layer.dispose();
        }
        outgoing.clear();
        for (const timer of shownTimers)
          timers.clear(timer);
        shownTimers.clear();
        current?.dispose();
        incoming?.dispose();
        current = incoming = null;
      }
    };
  }

  // src/ambient/core/scheduler.ts
  var MAX_UPDATE_HZ = 30;
  var REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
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
    const reasons = new Set(["inactive"]);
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
    const interval = () => 1000 / Math.min(MAX_UPDATE_HZ, Math.max(1, options.updateHz));
    const WARMUP_FRAMES = 12;
    const recentDeltas = [];
    let refreshMs = 0;
    let lastRafAt = 0;
    let warmup = 0;
    let skip = 0;
    const divisor = () => {
      if (!options.framePaced || refreshMs <= 0)
        return 1;
      return Math.max(1, Math.ceil(1000 / options.framePaced.maxFps / refreshMs - 0.1));
    };
    const noteRaf = (now) => {
      if (lastRafAt > 0) {
        const d = now - lastRafAt;
        if (d > 2 && d < 50) {
          recentDeltas.push(d);
          if (recentDeltas.length > 31)
            recentDeltas.shift();
          const sorted = recentDeltas.slice().sort((a, b) => a - b);
          refreshMs = sorted[sorted.length >> 1];
        }
      }
      lastRafAt = now;
    };
    const activeMs = () => accumulatedMs + (running ? env.now() - resumedAt : 0);
    const blurSettles = () => options.blurSettleMs !== undefined && Number.isFinite(options.blurSettleMs);
    const settleAt = () => Math.min(options.settleMs, blurSettleAt ?? Infinity);
    const armBlurSettle = () => {
      blurSettleAt = !focused && blurSettles() ? activeMs() - settleBaseMs + options.blurSettleMs : null;
    };
    const fieldTime = () => activeMs() / 1000;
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
      if (pendingFrame !== null)
        env.cancelFrame(pendingFrame);
      if (pendingTimer !== null)
        env.clearTimer(pendingTimer);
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
      } else {
        requestFrame();
      }
    }
    function tick(token) {
      pendingFrame = null;
      firedCallbacks++;
      if (token !== generation || !running) {
        staleCallbacks++;
        return;
      }
      const warming = options.framePaced && warmup < WARMUP_FRAMES;
      if (warming) {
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
        const warm = warmup >= WARMUP_FRAMES;
        schedule(warm && d > 1 ? Math.max(0, (d - 0.5) * refreshMs - (env.now() - started)) : 0);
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
      if (!preparing)
        return;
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
      if (preparing && !(canPrepare && !stillDrawn))
        stopPreparing();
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
      if (on)
        reasons.add(reason);
      else
        reasons.delete(reason);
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
      if (wasFocused && !reasons.has("inactive"))
        armBlurSettle();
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
        if (reasons.has("disposed") || !reasons.has("inactive"))
          return;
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
        if (reasons.has("disposed"))
          return;
        reasons.add("inactive");
        reconcile();
      },
      wake() {
        if (reasons.has("disposed") || reasons.has("inactive"))
          return;
        wakeNow();
        reconcile();
      },
      renderNow() {
        if (reasons.has("disposed") || reasons.has("inactive"))
          return;
        if (running)
          options.onFrame(fieldTime());
        else
          options.onStill(fieldTime());
      },
      setOptions(patch) {
        if (reasons.has("disposed"))
          return;
        Object.assign(options, patch);
        if (!reasons.has("inactive"))
          syncEnvironment();
        if ("blurSettleMs" in patch && !reasons.has("inactive"))
          armBlurSettle();
        stillDrawn = false;
        reconcile();
      },
      getState,
      dispose() {
        if (reasons.has("disposed"))
          return;
        reasons.add("disposed");
        reconcile();
        env.document?.removeEventListener("visibilitychange", onVisibility);
        env.window?.removeEventListener("blur", onBlur);
        env.window?.removeEventListener("focus", onFocus);
        mql?.removeEventListener("change", onMotionChange);
      }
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
    const base = new Uint8Array(256);
    for (let i = 0;i < 256; i++)
      base[i] = i;
    for (let i = 255;i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = base[i];
      base[i] = base[j];
      base[j] = tmp;
    }
    const perm = new Uint8Array(512);
    for (let i = 0;i < 512; i++)
      perm[i] = base[i & 255];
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
  var GLYPH_RAMP = " .:-=+*#%@";
  function placeFieldFeatures(seed, width, height, attractors, quietAreas) {
    const rng = createRng(deriveSeed(seed, 900));
    const short = Math.min(width, height);
    const out = { attractors: [], quiet: [] };
    const n = Math.max(0, Math.min(3, Math.floor(attractors)));
    for (let i = 0;i < n; i++) {
      const x = width * (0.15 + 0.7 * rng());
      const y = height * (0.18 + 0.64 * rng());
      const sigma = short * (0.12 + 0.1 * rng());
      const rotation = (i % 2 === 0 ? 1 : -1) * (0.9 + 0.6 * rng());
      const kind = rng();
      const radial = kind < 0.35 ? 0.7 : kind < 0.6 ? -0.7 : 0;
      out.attractors.push({ x, y, sigma, rotation, radial });
      out.quiet.push({ x, y, sigma: sigma * 0.45, depth: 0.6, spread: false });
    }
    const q = Math.max(0, Math.min(2, Math.floor(quietAreas)));
    for (let i = 0;i < q; i++) {
      out.quiet.push({ x: width * (0.1 + 0.8 * rng()), y: height * (0.1 + 0.8 * rng()), sigma: short * (0.1 + 0.08 * rng()), depth: 0.85, spread: true });
    }
    return out;
  }
  var GLYPH_ATLAS = GLYPH_RAMP + "|/\\";
  var DIRECTION_GLYPHS = [3, 12, 10, 11];
  var FAINT = 32;
  function chooseGlyph(c) {
    const d = Math.min(1, Math.max(0, c.density));
    const sparse = () => c.hash < (0.1 + 0.5 * d) * (1 - 0.8 * c.calm) ? 1 + FAINT : 0;
    const direction = () => {
      let a = c.angle % Math.PI;
      if (a < 0)
        a += Math.PI;
      return DIRECTION_GLYPHS[Math.round(a / (Math.PI / 4)) % 4];
    };
    if (c.onContour !== null) {
      if (d < 0.12)
        return sparse();
      if (c.onContour)
        return direction();
      return c.strength > 0.3 && c.hash < 0.35 + 0.5 * d ? direction() + FAINT : sparse();
    }
    if (d < 0.18)
      return sparse();
    if (c.strength > 0.3)
      return direction() + (d < 0.5 ? FAINT : 0);
    const ramp = 1 + Math.min(GLYPH_RAMP.length - 2, Math.floor(d * (GLYPH_RAMP.length - 1)));
    return ramp + (d < 0.5 ? FAINT : 0);
  }
  var FIELD_CELL_CSS = 6;
  var WIDTH_BUCKETS = 12;
  var RUN_POINTS = 8;
  var NODE_WORK = 1.5;
  var GLYPH_WORK = 1;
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
    const minWidth = options.minWidth ?? 0.45;
    const maxWidth = options.maxWidth ?? 1.5;
    const maxWidthToSep = options.maxWidthToSeparation ?? 0.4;
    const workPerUpdate = options.workPerUpdate ?? 900;
    const strokePointsPerUpdate = options.strokePointsPerUpdate ?? 900;
    const holdSeconds = options.holdSeconds ?? 14;
    const fadeSeconds = options.fadeSeconds ?? 4;
    const evolve = options.evolve ?? 0.12;
    const attractorCount = options.attractors ?? 0;
    const quietCount = options.quietAreas ?? 0;
    const quietSpread = Math.max(1, options.quietSpread ?? 8);
    const render = options.render ?? "lines";
    const glyphCell = options.glyphCellCss ?? { width: 7, height: 12 };
    const glyphsPerUpdate = options.glyphsPerUpdate ?? 700;
    let features = { attractors: [], quiet: [] };
    let quietActive = false;
    let nodeWork = NODE_WORK;
    let cellW = 1;
    let cellH = 1;
    let gCols = 0;
    let gRows = 0;
    let atlas = null;
    const hashCell = maxSep / 2;
    const widthFloor = minWidth * 0.35;
    let width = 0;
    let height = 0;
    let ppc = 1;
    let seed = 0;
    let palette = null;
    let flowNoise = () => 0;
    let densityNoise = () => 0;
    let fCols = 0;
    let fRows = 0;
    let vx = new Float32Array(0);
    let vy = new Float32Array(0);
    let dens = new Float32Array(0);
    let calm = new Float32Array(0);
    let speed = new Float32Array(0);
    let speedSum = 0;
    let potential = new Float32Array(0);
    let hCols = 0;
    let hRows = 0;
    let build = null;
    let generation = 0;
    let phase = "build-visible";
    let phaseStart = 0;
    let fadeWeight = 0;
    let clock = 0;
    const visibleRuns = { data: [], head: 0 };
    const incomingRuns = { data: [], head: 0 };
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
      const doc = visible?.canvas?.ownerDocument ?? (typeof document !== "undefined" ? document : undefined);
      if (doc) {
        const canvas = doc.createElement("canvas");
        canvas.width = w;
        canvas.height = hgt;
        const ctx = canvas.getContext("2d", { alpha: false });
        return ctx ? { canvas, ctx } : null;
      }
      if (typeof OffscreenCanvas !== "undefined") {
        const canvas = new OffscreenCanvas(w, hgt);
        const ctx = canvas.getContext("2d", { alpha: false });
        return ctx ? { canvas, ctx } : null;
      }
      return null;
    }
    function clearTo(ctx) {
      ctx.fillStyle = palette.background;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
    function fieldRowCompute(row, z) {
      const y = row * FIELD_CELL_CSS;
      for (let col = 0;col < fCols; col++) {
        const x = col * FIELD_CELL_CSS;
        const fx = x / featureCss;
        const fy = y / featureCss;
        let psi = flowNoise(fx, fy, z) + 0.45 * flowNoise(fx * 2.1 + 17, fy * 2.1 + 5, z * 1.3);
        for (const a of features.attractors) {
          const dx = x - a.x, dy = y - a.y;
          psi += a.rotation * Math.exp(-(dx * dx + dy * dy) / (2 * a.sigma * a.sigma));
        }
        potential[row * fCols + col] = psi;
        const d = 0.5 + 0.5 * (densityNoise(x / densityFeatureCss, y / densityFeatureCss, z * 0.7) * 1.4 + 0.35 * densityNoise(x / 140 + 9, y / 140 + 3, z));
        let quiet = 1;
        let open = 1;
        for (const q of features.quiet) {
          const dx = x - q.x, dy = y - q.y;
          const g = Math.exp(-(dx * dx + dy * dy) / (2 * q.sigma * q.sigma));
          quiet *= 1 - q.depth * g;
          if (q.spread)
            open *= 1 - g;
        }
        calm[row * fCols + col] = 1 - open;
        const s = Math.min(1, Math.max(0, d * quiet));
        dens[row * fCols + col] = s * s * (3 - 2 * s);
      }
    }
    function curlRow(row) {
      for (let col = 0;col < fCols; col++) {
        const i = row * fCols + col;
        let ax = potential[Math.min(fRows - 1, row + 1) * fCols + col] - potential[Math.max(0, row - 1) * fCols + col];
        let ay = -(potential[row * fCols + Math.min(fCols - 1, col + 1)] - potential[row * fCols + Math.max(0, col - 1)]);
        if (features.attractors.length) {
          const flow = Math.hypot(ax, ay);
          const x = col * FIELD_CELL_CSS, y = row * FIELD_CELL_CSS;
          for (const a of features.attractors) {
            if (a.radial === 0)
              continue;
            const dx = a.x - x, dy = a.y - y;
            const r = Math.hypot(dx, dy);
            if (r < 0.001)
              continue;
            const w = a.radial * (r / a.sigma) * Math.exp(0.5 - r * r / (2 * a.sigma * a.sigma)) * flow;
            ax += w * dx / r;
            ay += w * dy / r;
          }
        }
        const len = Math.hypot(ax, ay);
        speed[i] = len;
        speedSum += len;
        vx[i] = len > 0.000001 ? ax / len : 0;
        vy[i] = len > 0.000001 ? ay / len : 0;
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
      if (len < 0.2)
        return false;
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
    function separationAt(x, y) {
      const base = maxSep + (minSep - maxSep) * densityAt(x, y);
      if (!quietActive)
        return base;
      const c = calmAt(x, y);
      return base * (1 + (quietSpread - 1) * c);
    }
    const clearanceAt = (x, y) => Math.max(minClearance, separationAt(x, y) * 0.5);
    function newBuild(g) {
      const capacity = Math.ceil(width * height / (minSep * h)) + 4096;
      const rng = createRng(deriveSeed(seed, 100 + g));
      const gridCols = Math.max(0, Math.ceil((width - maxSep / 2) / maxSep));
      const gridRows = Math.max(0, Math.ceil((height - maxSep / 2) / maxSep));
      const list = new Float32Array(gridCols * gridRows * 2);
      let n = 0;
      for (let row = 0;row < gridRows; row++) {
        const y = maxSep / 2 + row * maxSep;
        for (let col = 0;col < gridCols; col++) {
          const x = maxSep / 2 + col * maxSep;
          list[n++] = x + (rng() - 0.5) * maxSep;
          list[n++] = y + (rng() - 0.5) * maxSep;
        }
      }
      for (let i = n / 2 - 1;i > 0; i--) {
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
      if (b.count >= b.px.length)
        grow(b);
      const p = b.count++;
      const cell = hashOf(x, y);
      b.px[p] = x;
      b.py[p] = y;
      b.pid[p] = id;
      b.pidx[p] = idx;
      b.next[p] = b.head[cell];
      b.head[cell] = p;
    }
    function removeLast(b, n) {
      for (let k = 0;k < n; k++) {
        const p = --b.count;
        b.head[hashOf(b.px[p], b.py[p])] = b.next[p];
      }
    }
    function near(b, x, y, r, id, idx, selfSkip) {
      const r2 = r * r;
      const cx = Math.floor(x / hashCell);
      const cy = Math.floor(y / hashCell);
      const reach = Math.ceil(r / hashCell);
      for (let gy = Math.max(0, cy - reach);gy <= Math.min(hRows - 1, cy + reach); gy++) {
        for (let gx = Math.max(0, cx - reach);gx <= Math.min(hCols - 1, cx + reach); gx++) {
          for (let p = b.head[gy * hCols + gx];p !== -1; p = b.next[p]) {
            if (b.pid[p] === id && Math.abs(b.pidx[p] - idx) < selfSkip)
              continue;
            const dx = b.px[p] - x;
            const dy = b.py[p] - y;
            if (dx * dx + dy * dy < r2)
              return true;
          }
        }
      }
      return false;
    }
    function traceStep(b) {
      if (b.steps >= maxSteps)
        return false;
      if (!flowAt(b.x, b.y))
        return false;
      const kx = sampleX * b.dir;
      const ky = sampleY * b.dir;
      if (!flowAt(b.x + kx * h * 0.5, b.y + ky * h * 0.5))
        return false;
      const dx = sampleX * b.dir;
      const dy = sampleY * b.dir;
      if (b.steps > 0 && dx * b.prevX + dy * b.prevY < 0.2)
        return false;
      const nx = b.x + dx * h;
      const ny = b.y + dy * h;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height)
        return false;
      const sep = separationAt(nx, ny);
      const idx = b.dir * (b.steps + 1);
      if (near(b, nx, ny, clearanceAt(nx, ny), b.lineId, idx, Math.ceil(sep * 3 / h)))
        return false;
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
      for (let i = b.backX.length - 1;i >= 0; i--) {
        lineX.push(b.backX[i]);
        lineY.push(b.backY[i]);
      }
      lineX.push(b.sx);
      lineY.push(b.sy);
      for (let i = 0;i < b.foreX.length; i++) {
        lineX.push(b.foreX[i]);
        lineY.push(b.foreY[i]);
      }
      b.lines++;
      b.points += total;
      const stride = Math.max(2, Math.round(separationAt(b.sx, b.sy) / h));
      for (let i = 0;i < lineX.length; i += stride) {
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
    function startLine(b, x, y) {
      if (x < 0 || y < 0 || x >= width || y >= height)
        return false;
      if (near(b, x, y, Math.max(minClearance, separationAt(x, y) * 0.9), -1, 0, 0))
        return false;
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
    function advance(b, budget, out) {
      let work = 0;
      if (b.fieldRow === 0)
        speedSum = 0;
      while (b.fieldRow < fRows && work < budget) {
        fieldRowCompute(b.fieldRow, b.z);
        if (b.fieldRow > 0)
          curlRow(b.fieldRow - 1);
        b.fieldRow++;
        if (b.fieldRow === fRows)
          curlRow(fRows - 1);
        work += fCols * nodeWork;
      }
      if (render !== "lines") {
        while (b.fieldRow === fRows && !b.done && work < budget) {
          queueGlyphRow(b.glyphRow++, out);
          work += gCols * GLYPH_WORK;
          if (b.glyphRow >= gRows)
            b.done = true;
        }
        return work;
      }
      while (b.fieldRow === fRows && !b.done && work < budget) {
        if (b.active) {
          work++;
          if (traceStep(b))
            continue;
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
        } else {
          b.done = true;
        }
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
    function queueGlyphRow(row, out) {
      out.data.push(row, gCols);
      const meanSpeed = speedSum / Math.max(1, fCols * fRows) || 1;
      const contour = render === "ascii-contour";
      const y = (row + 0.5) * cellH / ppc;
      const dy = cellH / ppc;
      for (let col = 0;col < gCols; col++) {
        const x = (col + 0.5) * cellW / ppc;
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
    function drainGlyphs(q, ctx, budget) {
      let cells = 0;
      while (!queueEmpty(q) && cells < budget) {
        const row = q.data[q.head];
        const count = q.data[q.head + 1];
        if (ctx && atlas) {
          const y = row * cellH;
          for (let col = 0;col < count; col++) {
            const value = q.data[q.head + 2 + col];
            const index = value % FAINT;
            if (index > 0)
              ctx.drawImage(atlas.canvas, index * cellW, value >= FAINT ? cellH : 0, cellW, cellH, col * cellW, y, cellW, cellH);
          }
        }
        q.head += 2 + count;
        cells += count;
      }
      if (q.head > 1 << 16 && queueEmpty(q)) {
        q.data.length = 0;
        q.head = 0;
      }
      return cells;
    }
    function buildAtlas() {
      atlas = null;
      if (render === "lines" || !palette)
        return;
      const doc = typeof document !== "undefined" ? document : undefined;
      let surface = null;
      const w = cellW * GLYPH_ATLAS.length;
      const ah = cellH * 2;
      if (doc) {
        const canvas = doc.createElement("canvas");
        canvas.width = w;
        canvas.height = ah;
        const ctx = canvas.getContext("2d");
        surface = ctx ? { canvas, ctx } : null;
      } else if (typeof OffscreenCanvas !== "undefined") {
        const canvas = new OffscreenCanvas(w, ah);
        const ctx = canvas.getContext("2d");
        surface = ctx ? { canvas, ctx } : null;
      }
      if (!surface)
        return;
      const ctx = surface.ctx;
      ctx.clearRect(0, 0, w, ah);
      ctx.fillStyle = palette.stroke;
      ctx.font = `${Math.round(cellH * 0.8)}px ui-monospace, "DejaVu Sans Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 1;i < GLYPH_ATLAS.length; i++) {
        ctx.globalAlpha = 1;
        ctx.fillText(GLYPH_ATLAS[i], i * cellW + cellW / 2, cellH / 2);
        ctx.globalAlpha = 0.45;
        ctx.fillText(GLYPH_ATLAS[i], i * cellW + cellW / 2, cellH + cellH / 2);
      }
      ctx.globalAlpha = 1;
      atlas = surface;
    }
    const drainQueue = (q, ctx, budget) => render !== "lines" ? drainGlyphs(q, ctx, glyphsPerUpdate) : drain(q, ctx, budget);
    const bucketWidth = (bucket) => (widthFloor + (maxWidth - widthFloor) * bucket / (WIDTH_BUCKETS - 1)) * ppc;
    function queueLine(xs, ys, out) {
      const n = xs.length;
      for (let start = 0;start < n - 1; start += RUN_POINTS) {
        const end = Math.min(n - 1, start + RUN_POINTS);
        const mid = start + end >> 1;
        const along = Math.min(mid, n - 1 - mid) / Math.max(1, n * 0.15);
        const taper = Math.min(1, 0.35 + 0.65 * along);
        const d = densityAt(xs[mid], ys[mid]);
        const w = Math.min(minWidth + (maxWidth - minWidth) * d, separationAt(xs[mid], ys[mid]) * maxWidthToSep) * taper;
        const bucket = Math.min(WIDTH_BUCKETS - 1, Math.max(0, Math.round((w - widthFloor) / (maxWidth - widthFloor) * (WIDTH_BUCKETS - 1))));
        out.data.push(bucket, end - start + 1);
        for (let i = start;i <= end; i++)
          out.data.push(xs[i], ys[i]);
      }
    }
    const queueEmpty = (q) => q.head >= q.data.length;
    const bucketScratch = Array.from({ length: WIDTH_BUCKETS }, () => []);
    function drain(q, ctx, budget) {
      let points = 0;
      while (!queueEmpty(q) && points < budget) {
        const bucket = q.data[q.head];
        const count = q.data[q.head + 1];
        const run = bucketScratch[bucket];
        run.push(count);
        for (let k = 0;k < count * 2; k++)
          run.push(q.data[q.head + 2 + k]);
        q.head += 2 + count * 2;
        points += count;
      }
      if (q.head > 1 << 16 && queueEmpty(q)) {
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
      for (let bucket = 0;bucket < WIDTH_BUCKETS; bucket++) {
        const runs = bucketScratch[bucket];
        if (runs.length === 0)
          continue;
        if (ctx) {
          ctx.lineWidth = bucketWidth(bucket);
          ctx.beginPath();
          for (let i = 0;i < runs.length; ) {
            const count = runs[i++];
            ctx.moveTo(runs[i] * ppc, runs[i + 1] * ppc);
            for (let k = 1;k < count; k++)
              ctx.lineTo(runs[i + k * 2] * ppc, runs[i + k * 2 + 1] * ppc);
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
      if (!build)
        return;
      lastWork = 0;
      if (phase === "build-visible") {
        if (!build.done)
          lastWork = advance(build, budgetFor(build), visibleRuns);
      } else if (phase === "hold") {
        if (incomingStage === 0) {
          incoming = incoming ?? makeSurface();
          incomingStage = 1;
          return;
        }
        if (t - phaseStart < holdSeconds)
          return;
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
        if (!build.done)
          lastWork = advance(build, budgetFor(build), incomingRuns);
        lastStroked = drainQueue(incomingRuns, incoming?.ctx ?? null, strokePointsPerUpdate);
        if (build.done && queueEmpty(incomingRuns)) {
          phase = "fade";
          phaseStart = t;
          fadeWeight = 0;
        }
      } else if (phase === "fade") {
        pendingFadeBlit = true;
      }
    }
    function completeGeneration0(ctx) {
      if (completionStage === 0 && !current) {
        current = makeSurface();
        completionStage = 1;
        return;
      }
      if (current && current.ctx !== ctx)
        current.ctx.drawImage(ctx.canvas, 0, 0);
      pendingCopyToCurrent = false;
      completionStage = 0;
      phase = "hold";
      phaseStart = clock;
    }
    const engine = {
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
        nodeWork = NODE_WORK + 0.15 * (features.attractors.length * 2 + features.quiet.length);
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
        if (!palette)
          return;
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
          if (current)
            ctx.drawImage(current.canvas, 0, 0);
          needsFullDraw = false;
        }
        if (phase === "build-visible") {
          lastStroked = drainQueue(visibleRuns, ctx, strokePointsPerUpdate);
          if (build?.done && queueEmpty(visibleRuns))
            pendingCopyToCurrent = true;
          if (pendingCopyToCurrent)
            completeGeneration0(ctx);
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
        if (!palette)
          return;
        clearTo(ctx);
        if (current && phase !== "build-visible")
          ctx.drawImage(current.canvas, 0, 0);
        needsFullDraw = false;
      },
      prepareStill() {
        if (!palette || !build)
          return true;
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
            if (!current)
              return true;
            prepStage = 1;
            return false;
          }
          clearTo(current.ctx);
          if (visible)
            current.ctx.drawImage(visible.canvas, 0, 0);
          prepStage = 0;
          preparingStill = true;
          return false;
        }
        if (!build.done)
          lastWork = advance(build, budgetFor(build), visibleRuns);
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
    return engine;
  }

  // src/ambient/idle/contourField.ts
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
      dispose() {
        for (const k of keys)
          gl.deleteTexture(k.texture);
        gl.deleteFramebuffer(framebuffer);
      },
      info: () => ({ keyFormat: format.label, fieldNodes: `${cols}x${rows}`, keysComputed })
    };
  }

  // src/ambient/idle/field.ts
  var LOOP_S = 360;
  var CELL_CSS2 = 16;
  var KEY_S = 1;
  var LOOP_RADIUS = 1.2;
  var FREQ = 1 / 520;
  var DEFAULT_FIELD = { scaleCss: 1 / FREQ, detail: 0.4, angleRange: 1.4 };
  function createDriftField(seed, cssWidth, cssHeight, shape = DEFAULT_FIELD) {
    const freq = 1 / shape.scaleCss;
    const detail = shape.detail;
    const range = Math.PI * shape.angleRange;
    const cols = Math.ceil(cssWidth / CELL_CSS2) + 2;
    const rows = Math.ceil(cssHeight / CELL_CSS2) + 2;
    const n = cols * rows;
    const noiseA = createNoise3(deriveSeed(seed, 71));
    const noiseB = createNoise3(deriveSeed(seed, 72));
    const base = createRng(deriveSeed(seed, 73))() * Math.PI * 2;
    const keys = [0, 1, 2].map(() => ({ vx: new Float32Array(n), vy: new Float32Array(n), phase: 0 }));
    const vx = new Float32Array(n);
    const vy = new Float32Array(n);
    let building = 2;
    let buildRow = 0;
    const fill = (key, phase, r0, r1) => {
      const c = Math.cos(phase) * LOOP_RADIUS, s = Math.sin(phase) * LOOP_RADIUS;
      for (let row = r0;row < r1; row++) {
        for (let col = 0;col < cols; col++) {
          const x = (col - 1) * CELL_CSS2 * freq, y = (row - 1) * CELL_CSS2 * freq;
          const v = 0.71 * (noiseA(x, y, c) + detail * noiseA(x * 2.3, y * 2.3, c + 9)) + 0.71 * (noiseB(x + 40, y - 17, s) + detail * noiseB(x * 2.3 + 40, y * 2.3, s + 9));
          const a = base + v * range;
          const m = 0.55 + 0.45 * Math.abs(noiseA(x * 0.7 + 90, y * 0.7, c * 0.5 + s * 0.5));
          const i = row * cols + col;
          key.vx[i] = Math.cos(a) * m;
          key.vy[i] = Math.sin(a) * m;
        }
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
      reset(t, drift) {
        driftRate = drift * Math.PI * 2 / LOOP_S;
        phaseOf = (k) => k * KEY_S * driftRate;
        keyIndex = Math.floor(t / KEY_S);
        for (let j = 0;j < 3; j++) {
          keys[j].phase = phaseOf(keyIndex + j);
          fill(keys[j], keys[j].phase, 0, rows);
        }
        building = 2;
        buildRow = rows;
      },
      sample(x, y, out) {
        const gx = x / CELL_CSS2 + 1, gy = y / CELL_CSS2 + 1;
        const cx = Math.floor(gx), cy = Math.floor(gy);
        if (cx < 0 || cy < 0 || cx >= cols - 1 || cy >= rows - 1)
          return false;
        const u = gx - cx, v = gy - cy, j = cy * cols + cx;
        const ax = vx[j] + (vx[j + 1] - vx[j]) * u, bx = vx[j + cols] + (vx[j + cols + 1] - vx[j + cols]) * u;
        const ay = vy[j] + (vy[j + 1] - vy[j]) * u, by = vy[j + cols] + (vy[j + cols + 1] - vy[j + cols]) * u;
        out[0] = ax + (bx - ax) * v;
        out[1] = ay + (by - ay) * v;
        return true;
      },
      update(t) {
        let k = Math.floor(t / KEY_S);
        while (k > keyIndex) {
          if (buildRow < rows)
            fill(keys[building], keys[building].phase, buildRow, rows);
          keys.push(keys.shift());
          keyIndex++;
          building = 2;
          keys[2].phase = phaseOf(keyIndex + 2);
          buildRow = 0;
          if (k - keyIndex > 3) {
            this.reset(t, driftRate * LOOP_S / (Math.PI * 2));
            k = keyIndex;
          }
        }
        const f = Math.min(1, Math.max(0, t / KEY_S - keyIndex));
        if (buildRow < rows) {
          const target = Math.min(rows, Math.ceil(f / 0.8 * rows) + 1);
          fill(keys[building], keys[building].phase, buildRow, target);
          buildRow = target;
        }
        const a = keys[0], b = keys[1];
        const g = 1 - f;
        for (let i = 0;i < n; i++) {
          vx[i] = a.vx[i] * g + b.vx[i] * f;
          vy[i] = a.vy[i] * g + b.vy[i] * f;
        }
      }
    };
  }

  // src/ambient/idle/frame.ts
  var SCENE_STEP_CSS = 64;
  var MAX_BUFFER_PX = 8192;
  var roundUp = (value, step) => Math.max(step, Math.ceil(Math.max(0, value) / step) * step);
  function sceneExtent(host, screen) {
    return {
      width: roundUp(Math.max(host.width, screen.width), SCENE_STEP_CSS),
      height: roundUp(Math.max(host.height, screen.height), SCENE_STEP_CSS)
    };
  }
  function outgrows(host, extent) {
    return host.width > extent.width || host.height > extent.height;
  }
  function capToBuffer(size, pixelsPerCss, maxPx = MAX_BUFFER_PX) {
    const limit = Math.floor(maxPx / Math.max(0.000001, pixelsPerCss));
    return { width: Math.min(size.width, limit), height: Math.min(size.height, limit) };
  }
  var sameSize = (a, b) => !!a && !!b && a.width === b.width && a.height === b.height;

  // src/ambient/idle/hair.ts
  var HAIR_FIELD = { scaleCss: 1073, stream: [0.97, 0.51], origin: [6.93, -3.93] };
  function hairLook(theme, particles) {
    const { colors, weights } = themeInks(theme, 4);
    return {
      background: theme.background,
      colors,
      weights,
      widthCss: [1, 3],
      antialias: true,
      alpha: 0.22,
      life: [14, 26],
      fadeIn: 6,
      fadeOut: 4,
      particles,
      speed: 20,
      trail: 9,
      drift: 1,
      field: HAIR_FIELD
    };
  }
  var HAIR_MARGIN = 208;
  var HAIR_DENSITY = 7000 / (1440 * 900);

  // src/ambient/idle/hairField.ts
  var LOOP_S2 = 360;
  var CELL_CSS3 = 16;
  var KEY_S2 = 1;
  var LOOP_RADIUS2 = 0.6;
  var DIFF = 0.02;
  function createHairField(seed, cssWidth, cssHeight, shape, marginCss = 0) {
    const freq = 1 / shape.scaleCss;
    const [ox, oy] = shape.origin;
    const [streamX, streamY] = shape.stream;
    const margin = marginCss / CELL_CSS3;
    const cols = Math.ceil(cssWidth / CELL_CSS3 + 2 * margin) + 2;
    const rows = Math.ceil(cssHeight / CELL_CSS3 + 2 * margin) + 2;
    const n = cols * rows;
    const noiseA = createNoise3(deriveSeed(seed, 71));
    const noiseB = createNoise3(deriveSeed(seed, 72));
    const keys = [0, 1, 2].map(() => ({ vx: new Float32Array(n), vy: new Float32Array(n), phase: 0 }));
    const vx = new Float32Array(n);
    const vy = new Float32Array(n);
    let building = 2;
    let buildRow = 0;
    const fill = (key, phase, r0, r1) => {
      const c = Math.cos(phase) * LOOP_RADIUS2, s = Math.sin(phase) * LOOP_RADIUS2;
      const potential = (x, y) => 0.71 * (noiseA(x + ox, y + oy, c) + noiseB(x + oy + 40, y - ox - 17, s));
      for (let row = r0;row < r1; row++) {
        for (let col = 0;col < cols; col++) {
          const x = (col - 1 - margin) * CELL_CSS3 * freq, y = (row - 1 - margin) * CELL_CSS3 * freq;
          const p = potential(x, y);
          const u = streamX + (potential(x, y + DIFF) - p) / DIFF;
          const v = streamY - (potential(x + DIFF, y) - p) / DIFF;
          const speed = Math.hypot(u, v) || 1;
          const m = (0.5 + 0.4 * Math.min(1, speed)) / speed;
          const i = row * cols + col;
          key.vx[i] = u * m;
          key.vy[i] = v * m;
        }
      }
    };
    let keyIndex = 0;
    let phaseOf = (k) => k * KEY_S2;
    let driftRate = 0;
    return {
      cols,
      rows,
      vx,
      vy,
      reset(t, drift) {
        driftRate = drift * Math.PI * 2 / LOOP_S2;
        phaseOf = (k) => k * KEY_S2 * driftRate;
        keyIndex = Math.floor(t / KEY_S2);
        for (let j = 0;j < 3; j++) {
          keys[j].phase = phaseOf(keyIndex + j);
          fill(keys[j], keys[j].phase, 0, rows);
        }
        building = 2;
        buildRow = rows;
      },
      sample(x, y, out) {
        const gx = x / CELL_CSS3 + 1 + margin, gy = y / CELL_CSS3 + 1 + margin;
        const cx = Math.floor(gx), cy = Math.floor(gy);
        if (cx < 0 || cy < 0 || cx >= cols - 1 || cy >= rows - 1)
          return false;
        const u = gx - cx, v = gy - cy, j = cy * cols + cx;
        const ax = vx[j] + (vx[j + 1] - vx[j]) * u, bx = vx[j + cols] + (vx[j + cols + 1] - vx[j + cols]) * u;
        const ay = vy[j] + (vy[j + 1] - vy[j]) * u, by = vy[j + cols] + (vy[j + cols + 1] - vy[j + cols]) * u;
        out[0] = ax + (bx - ax) * v;
        out[1] = ay + (by - ay) * v;
        return true;
      },
      update(t) {
        let k = Math.floor(t / KEY_S2);
        while (k > keyIndex) {
          if (buildRow < rows)
            fill(keys[building], keys[building].phase, buildRow, rows);
          keys.push(keys.shift());
          keyIndex++;
          building = 2;
          keys[2].phase = phaseOf(keyIndex + 2);
          buildRow = 0;
          if (k - keyIndex > 3) {
            this.reset(t, driftRate * LOOP_S2 / (Math.PI * 2));
            k = keyIndex;
          }
        }
        const f = Math.min(1, Math.max(0, t / KEY_S2 - keyIndex));
        if (buildRow < rows) {
          const target = Math.min(rows, Math.ceil(f / 0.8 * rows) + 1);
          fill(keys[building], keys[building].phase, buildRow, target);
          buildRow = target;
        }
        const a = keys[0], b = keys[1];
        const g = 1 - f;
        for (let i = 0;i < n; i++) {
          vx[i] = a.vx[i] * g + b.vx[i] * f;
          vy[i] = a.vy[i] * g + b.vy[i] * f;
        }
      }
    };
  }

  // src/ambient/idle/hairGl.ts
  function createShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "shader compile failed");
    }
    return shader;
  }
  function createProgram(gl, vertexSource, fragmentSource) {
    const program = gl.createProgram();
    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? "program link failed");
    }
    const wrapper = { program };
    const numAttributes = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0;i < numAttributes; i++) {
      const attribute = gl.getActiveAttrib(program, i);
      wrapper[attribute.name] = gl.getAttribLocation(program, attribute.name);
    }
    const numUniforms = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0;i < numUniforms; i++) {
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
    if (texture) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    }
  }
  var decode = `vec2 decodePos(vec4 c) { return vec2(c.r / 255.0 + c.b, c.g / 255.0 + c.a); }`;
  var hash11 = `// hash11, "Hash without Sine", Copyright (c) 2014 David Hoskins, MIT
float hash11(float p) {
    p = fract(p * .1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}`;
  var life = `${hash11}
uniform vec2 u_life; // shortest, longest life in seconds
float life_length(float slot) { return mix(u_life.x, u_life.y, hash11(slot * 1.91 + 3.7)); }
// Lives lived up to a time, with the fraction of the current one.
float life_at(float slot, float time) { return time / life_length(slot) + hash11(slot * 0.73 + 11.3); }
// Parked: left the scene and its margin; waits there, undrawn, for its next life.
float parked(vec2 pos) { return float(pos.x <= 0.0 || pos.y <= 0.0 || pos.x >= 0.9998 || pos.y >= 0.9998); }`;
  var drawVert = `precision highp float;

attribute float a_index;

uniform highp sampler2D u_particles;
uniform highp sampler2D u_particles_prev;
uniform float u_particles_res;
uniform vec2 u_point_size; // min, max diameter (device px)
uniform float u_rim;       // 1: antialiased round points get a 1 px rim
uniform float u_alpha;     // draw at this point between the previous and current state
uniform float u_jump;      // a move longer than this (scene fraction) is a respawn: not drawn
uniform float u_time;      // seconds at this stamp
uniform vec2 u_life_fade;  // seconds a particle takes to appear, and to go
uniform float u_appear;    // 0 to 1: all particles, on an empty canvas
uniform vec2 u_margin;     // the part of the particle domain outside the canvas, per side

varying vec2 v_particle_pos;
varying float v_size;
varying float v_pick;
varying float v_strength; // fades the particle in and out

${decode}
${life}

void main() {
    // The texel's centre: at its edge (as upstream) rounding can read the neighbour's position.
    float row = floor((a_index + 0.5) / u_particles_res);
    vec2 uv = (vec2(a_index - row * u_particles_res, row) + 0.5) / u_particles_res;
    vec2 pos = decodePos(texture2D(u_particles, uv));
    vec2 prev = decodePos(texture2D(u_particles_prev, uv));
    float skip = max(step(u_jump, distance(prev, pos)), parked(pos));
    pos = mix(prev, pos, u_alpha);
    v_particle_pos = pos;

    float h1 = hash11(a_index + 0.5);
    float h2 = hash11(a_index * 1.37 + 7.1);
    v_pick = h2;
    // In at the start of a life and out before its end, so no particle pops up as a dot. Squared:
    // stamps overlap into a solid head, so the first seconds must be fainter still.
    float span = life_length(a_index);
    float age = fract(life_at(a_index, u_time)) * span;
    float rise = smoothstep(0.0, u_life_fade.x, age);
    v_strength = u_appear * rise * rise * (1.0 - smoothstep(span - u_life_fade.y, span, age));
    v_size = mix(u_point_size.x, u_point_size.y, h1 * h1); // skewed towards the thin end
    gl_PointSize = v_size + u_rim;

    pos = (pos - u_margin) / (1.0 - 2.0 * u_margin);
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
varying float v_strength; // fades the particle in and out

void main() {
    vec2 velocity = mix(u_wind_min, u_wind_max, texture2D(u_wind, u_wind_offset + v_particle_pos * u_wind_scale).rg);
    float speed_t = length(velocity) / length(u_wind_max);
    float cover = 1.0;
    if (u_aa > 0.5) {
        float r = length(gl_PointCoord - 0.5) * (v_size + 1.0);
        cover = clamp(v_size * 0.5 + 0.5 - r, 0.0, 1.0);
    }
    vec3 c = v_pick < u_weights.x ? u_colors[0] : v_pick < u_weights.y ? u_colors[1] : v_pick < u_weights.z ? u_colors[2] : u_colors[3];
    float a = u_alpha_ink * (0.45 + 0.55 * clamp(speed_t * 1.4, 0.0, 1.0)) * cover * v_strength;
    gl_FragColor = vec4(c * a, a); // premultiplied
}`;
  var quadVert2 = `precision highp float;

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
    ${byteTrails ? `// a hack to guarantee opacity fade out even with a value close to 1.0
    gl_FragColor = vec4(floor(255.0 * color * u_opacity) / 255.0);` : `// half-float trails: an exact fade, plus a tiny floor so faint values still reach zero
    gl_FragColor = u_opacity >= 1.0 ? color : max(color * u_opacity - 1.0 / 32768.0, 0.0);`}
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
uniform float u_particles_res;
uniform float u_time;
uniform float u_time_prev;

varying vec2 v_tex_pos;

${life}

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

    // screen space (y down), no projection: move by speed × frame time
    pos = pos + velocity * u_speed * (1.0 - parked(pos));

    // a random seed to use for the particle drop
    vec2 seed = v_tex_pos * 4096.0 + pos * 113.0 + u_rand_seed * 1000.0;

    // Only the end of a life moves a particle, while it is invisible: to a random place.
    vec2 cell = floor(v_tex_pos * u_particles_res);
    float slot = cell.x + cell.y * u_particles_res;
    float drop = step(0.5, floor(life_at(slot, u_time)) - floor(life_at(slot, u_time_prev)));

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

${life}

void main() {
    vec4 color = texture2D(u_particles, v_tex_pos);
    vec2 pos = vec2(color.r / 255.0 + color.b, color.g / 255.0 + color.a);
    // A parked particle stays parked: at the old edge it would now be inside.
    pos = parked(pos) > 0.5 ? vec2(0.9999) : pos * u_ratio;
    pos = clamp(pos, 0.0, 0.9999);
    gl_FragColor = vec4(fract(pos * 255.0), floor(pos * 255.0) / 255.0);
}`;
  var recolorFrag = `precision highp float;

uniform sampler2D u_screen;
uniform vec3 u_from[4];
uniform vec3 u_to[4];

varying vec2 v_tex_pos;

void main() {
    vec4 c = texture2D(u_screen, 1.0 - v_tex_pos); // premultiplied
    vec3 ink = c.rgb / max(c.a, 1e-4);
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int i = 0; i < 4; i++) {
        vec3 d = ink - u_from[i];
        float w = 1.0 / (dot(d, d) + 1e-4);
        sum += u_to[i] * w;
        total += w;
    }
    gl_FragColor = vec4(sum / total * c.a, c.a);
}`;
  function trailFormat(gl, want) {
    const byte = { type: gl.UNSIGNED_BYTE, byte: true };
    if (want !== "half")
      return byte;
    const half = gl.getExtension("OES_texture_half_float");
    if (!half || !gl.getExtension("EXT_color_buffer_half_float"))
      return byte;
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
    return ok ? { type: half.HALF_FLOAT_OES, byte: false } : byte;
  }
  function createTrailTexture(gl, format, width, height) {
    if (format.byte)
      return createTexture(gl, gl.NEAREST, new Uint8Array(width * height * 4), width, height);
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

  class HairGL {
    rng;
    gl;
    speed = [0, 0];
    life = [14, 26];
    lifeFade = [6, 4];
    appear = 1;
    margin = [0, 0];
    pointSize = [1, 1];
    antialias = false;
    particleAlpha = 0.85;
    background = [1, 1, 1];
    colors = [[0, 0, 0]];
    weights = [1];
    jump = 0.02;
    byteTrails;
    drawProgram;
    screenProgram;
    presentProgram;
    updateProgram;
    rescaleProgram = null;
    recolorProgram = null;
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
    windBytes = new Uint8Array(0);
    windData = null;
    simTime = 0;
    simTimePrev = 0;
    constructor(gl, rng, options = {}) {
      this.rng = rng;
      this.gl = gl;
      this.format = trailFormat(gl, options.trails ?? "byte");
      this.byteTrails = this.format.byte;
      this.drawProgram = createProgram(gl, drawVert, drawFrag);
      this.screenProgram = createProgram(gl, quadVert2, screenFrag(this.format.byte));
      this.presentProgram = createProgram(gl, quadVert2, presentFrag);
      this.updateProgram = createProgram(gl, updateVert, updateFrag);
      this.quadBuffer = createBuffer(gl, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]));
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
      for (let i = 0;i < particleState.length; i++) {
        particleState[i] = Math.floor(this.rng() * 256);
      }
      this.particleStateTexture0 = createTexture(gl, gl.NEAREST, particleState, particleRes, particleRes);
      this.particleStateTexture1 = createTexture(gl, gl.NEAREST, particleState, particleRes, particleRes);
      this.particleStatePrev = createTexture(gl, gl.NEAREST, particleState, particleRes, particleRes);
      const particleIndices = new Float32Array(this._numParticles);
      for (let i = 0;i < this._numParticles; i++)
        particleIndices[i] = i;
      this.particleIndexBuffer = createBuffer(gl, particleIndices);
    }
    get numParticles() {
      return this._numParticles;
    }
    grow(oldWidth, oldHeight, ratio = [oldWidth / this.gl.canvas.width, oldHeight / this.gl.canvas.height]) {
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
      gl.uniform2f(program.u_life, ...this.life);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      bindFramebuffer(gl, null);
    }
    presentLatest() {
      const gl = this.gl;
      bindFramebuffer(gl, null);
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      gl.disable(gl.BLEND);
      this.present(this.backgroundTexture);
    }
    recolor(colors) {
      const gl = this.gl;
      this.recolorProgram ??= createProgram(gl, quadVert2, recolorFrag);
      const program = this.recolorProgram;
      const four = (list) => [0, 1, 2, 3].flatMap((i) => list[Math.min(i, list.length - 1)]);
      bindFramebuffer(gl, this.framebuffer, this.screenTexture);
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      gl.disable(gl.BLEND);
      gl.useProgram(program.program);
      bindAttribute(gl, this.quadBuffer, program.a_pos, 2);
      bindTexture(gl, this.backgroundTexture, 2);
      gl.uniform1i(program.u_screen, 2);
      gl.uniform3fv(program["u_from[0]"], four(this.colors));
      gl.uniform3fv(program["u_to[0]"], four(colors));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      bindFramebuffer(gl, null);
      [this.backgroundTexture, this.screenTexture] = [this.screenTexture, this.backgroundTexture];
      this.colors = colors;
    }
    dispose() {
      const gl = this.gl;
      for (const t of [this.backgroundTexture, this.screenTexture, this.particleStateTexture0, this.particleStateTexture1, this.particleStatePrev, this.windTexture])
        if (t)
          gl.deleteTexture(t);
      gl.deleteFramebuffer(this.framebuffer);
    }
    setWind(windData) {
      const gl = this.gl;
      this.windData = windData;
      const n = windData.cols * windData.rows;
      if (this.windBytes.length !== n * 4) {
        if (this.windTexture)
          gl.deleteTexture(this.windTexture);
        this.windBytes = new Uint8Array(n * 4);
        this.windTexture = createTexture(gl, gl.NEAREST, this.windBytes, windData.cols, windData.rows);
      }
      const b = this.windBytes;
      for (let i = 0, k = 0;i < n; i++, k += 4) {
        b[k] = Math.round((windData.vx[i] + 1) * 127.5);
        b[k + 1] = Math.round((windData.vy[i] + 1) * 127.5);
        b[k + 3] = 255;
      }
      gl.bindTexture(gl.TEXTURE_2D, this.windTexture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, windData.cols, windData.rows, gl.RGBA, gl.UNSIGNED_BYTE, b);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    simulate(time) {
      const gl = this.gl;
      if (!this.windTexture || !this.windData || !this.particleStatePrev)
        return;
      this.simTimePrev = this.simTime;
      this.simTime = time;
      bindTexture(gl, this.windTexture, 0);
      bindTexture(gl, this.particleStateTexture0, 1);
      this.updateParticles();
      [this.particleStatePrev, this.particleStateTexture1] = [this.particleStateTexture1, this.particleStatePrev];
    }
    frame(fade, stamps, alphaFrom, alphaTo, timeFrom, timeTo) {
      const gl = this.gl;
      if (!this.windTexture || !this.windData || !this.particleStatePrev)
        return;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.STENCIL_TEST);
      bindTexture(gl, this.windTexture, 0);
      bindTexture(gl, this.particleStateTexture0, 1);
      bindTexture(gl, this.particleStatePrev, 3);
      bindFramebuffer(gl, this.framebuffer, this.screenTexture);
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      this.drawTexture(this.backgroundTexture, fade);
      const n = Math.max(0, Math.floor(stamps));
      for (let k = 1;k <= n; k++) {
        const f = k / n;
        this.drawParticles(alphaFrom + f * (alphaTo - alphaFrom), timeFrom + f * (timeTo - timeFrom));
      }
      this.finishFrame();
    }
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
    drawParticles(alpha, time) {
      const gl = this.gl;
      const program = this.drawProgram;
      const wind = this.windData;
      gl.useProgram(program.program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      bindAttribute(gl, this.particleIndexBuffer, program.a_index, 1);
      gl.uniform1i(program.u_wind, 0);
      gl.uniform1i(program.u_particles, 1);
      gl.uniform1i(program.u_particles_prev, 3);
      gl.uniform1f(program.u_alpha, alpha);
      gl.uniform1f(program.u_jump, this.jump);
      gl.uniform1f(program.u_particles_res, this.particleStateResolution);
      gl.uniform2f(program.u_point_size, ...this.pointSize);
      gl.uniform1f(program.u_rim, this.antialias ? 1 : 0);
      gl.uniform1f(program.u_aa, this.antialias ? 1 : 0);
      gl.uniform1f(program.u_time, time);
      gl.uniform2f(program.u_life, ...this.life);
      gl.uniform2f(program.u_life_fade, ...this.lifeFade);
      gl.uniform1f(program.u_appear, this.appear);
      gl.uniform2f(program.u_margin, ...this.margin);
      gl.uniform1f(program.u_alpha_ink, this.particleAlpha);
      const cols = [0, 1, 2, 3].map((i) => this.colors[Math.min(i, this.colors.length - 1)]);
      gl.uniform3fv(program["u_colors[0]"], cols.flat());
      const total = this.weights.reduce((a, b) => a + b, 0) || 1;
      const cum = [];
      let acc = 0;
      for (let i = 0;i < 3; i++) {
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
      gl.uniform1f(program.u_particles_res, this.particleStateResolution);
      gl.uniform2f(program.u_life, ...this.life);
      gl.uniform1f(program.u_time, this.simTime);
      gl.uniform1f(program.u_time_prev, this.simTimePrev);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      bindFramebuffer(gl, null);
      const temp = this.particleStateTexture0;
      this.particleStateTexture0 = this.particleStateTexture1;
      this.particleStateTexture1 = temp;
    }
  }

  // src/ambient/idle/stillCache.ts
  var STILL_VERSION = 1;
  var DB_NAME = "clio-idle-stills";
  var STORE = "stills";
  var STILL_CACHE_ENTRIES = 8;
  var MAX_BYTES = 64 * 1024 * 1024;
  function stillKey(p) {
    return `v${STILL_VERSION}:${p.style}:${p.theme}:${Math.round(p.width)}x${Math.round(p.height)}@${Math.round(p.pixelsPerCss * 1000) / 1000}:${p.seed >>> 0}`;
  }
  function validStoredStill(value, key) {
    if (typeof value !== "object" || value === null)
      return null;
    const record = value;
    const blob = record.blob;
    if (record.key !== key || typeof Blob === "undefined" || !(blob instanceof Blob))
      return null;
    if (blob.type !== "image/png" || blob.size <= 0 || blob.size > MAX_BYTES)
      return null;
    return blob;
  }
  var memory = new Map;
  function remember(key, blob) {
    memory.delete(key);
    memory.set(key, blob);
    while (memory.size > STILL_CACHE_ENTRIES)
      memory.delete(memory.keys().next().value);
  }
  var dbPromise = null;
  function openDb() {
    dbPromise ??= new Promise((resolve) => {
      try {
        if (typeof indexedDB === "undefined")
          return resolve(null);
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(STORE))
            request.result.createObjectStore(STORE, { keyPath: "key" });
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
  async function loadStill(key) {
    const hit = memory.get(key);
    if (hit) {
      remember(key, hit);
      return { blob: hit, from: "memory" };
    }
    const db = await openDb();
    if (!db)
      return null;
    const blob = validStoredStill(await run(db, "readonly", (s) => s.get(key)), key);
    if (!blob)
      return null;
    remember(key, blob);
    run(db, "readwrite", (s) => s.put({ key, blob, at: Date.now() }));
    return { blob, from: "disk" };
  }
  async function saveStill(key, blob) {
    if (blob.type !== "image/png" || blob.size <= 0 || blob.size > MAX_BYTES)
      return;
    remember(key, blob);
    const db = await openDb();
    if (!db)
      return;
    await run(db, "readwrite", (s) => s.put({ key, blob, at: Date.now() }));
    const all = await run(db, "readonly", (s) => s.getAll());
    if (!Array.isArray(all))
      return;
    const stamped = all.map((r) => typeof r === "object" && r !== null ? r : null).filter((r) => r !== null && typeof r.key === "string").sort((a, b) => (typeof b.at === "number" ? b.at : 0) - (typeof a.at === "number" ? a.at : 0));
    for (const old of stamped.slice(STILL_CACHE_ENTRIES))
      run(db, "readwrite", (s) => s.delete(old.key));
  }
  async function decodeStill(blob) {
    try {
      if (typeof createImageBitmap === "function")
        return await createImageBitmap(blob);
      const url = URL.createObjectURL(blob);
      try {
        const image = new Image;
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
  var STREAK_DEFAULTS = { speed: 28, trail: 2.5, width: 1, drift: 1, particles: 1e4 };
  function themeLook(theme, p) {
    const { colors, weights } = themeInks(theme, 4);
    return {
      background: theme.background,
      colors,
      weights,
      widthCss: [p.width, p.width * 2.2],
      antialias: true,
      alpha: theme.glow ? 0.95 : 0.85,
      dotSpacingCss: 0,
      dropRate: 0.008,
      dropRateBump: 0.01,
      particles: p.particles,
      speed: p.speed,
      trail: p.trail,
      field: DEFAULT_FIELD,
      pulseCss: 14,
      pulseMin: theme.glow ? 0.1 : 0.25
    };
  }
  var STREAK_DENSITY = STREAK_DEFAULTS.particles / (1440 * 900);

  // src/ambient/idle/windGl.ts
  function createShader2(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "shader compile failed");
    }
    return shader;
  }
  function createProgram2(gl, vertexSource, fragmentSource) {
    const program = gl.createProgram();
    const vertexShader = createShader2(gl, gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = createShader2(gl, gl.FRAGMENT_SHADER, fragmentSource);
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? "program link failed");
    }
    const wrapper = { program };
    const numAttributes = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0;i < numAttributes; i++) {
      const attribute = gl.getActiveAttrib(program, i);
      wrapper[attribute.name] = gl.getAttribLocation(program, attribute.name);
    }
    const numUniforms = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0;i < numUniforms; i++) {
      const uniform = gl.getActiveUniform(program, i);
      wrapper[uniform.name] = gl.getUniformLocation(program, uniform.name);
    }
    return wrapper;
  }
  function createTexture2(gl, filter, data, width, height) {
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
  function bindTexture2(gl, texture, unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }
  function createBuffer2(gl, data) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return buffer;
  }
  function bindAttribute2(gl, buffer, attribute, numComponents) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, numComponents, gl.FLOAT, false, 0, 0);
  }
  function bindFramebuffer2(gl, framebuffer, texture) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    if (texture) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    }
  }
  var decode2 = `vec2 decodePos(vec4 c) { return vec2(c.r / 255.0 + c.b, c.g / 255.0 + c.a); }`;
  var drawVert2 = `precision highp float;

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
${decode2}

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
  var drawFrag2 = `precision mediump float;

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
  var quadVert3 = `precision highp float;

attribute vec2 a_pos;

varying vec2 v_tex_pos;

void main() {
    v_tex_pos = a_pos;
    gl_Position = vec4(1.0 - 2.0 * a_pos, 0, 1);
}`;
  var updateVert2 = `precision highp float;

attribute vec2 a_pos;

varying vec2 v_tex_pos;

void main() {
    v_tex_pos = a_pos;
    gl_Position = vec4(2.0 * a_pos - 1.0, 0, 1);
}`;
  var screenFrag2 = (byteTrails) => `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D u_screen;
uniform float u_opacity;

varying vec2 v_tex_pos;

void main() {
    vec4 color = texture2D(u_screen, 1.0 - v_tex_pos);
    ${byteTrails ? `// a hack to guarantee opacity fade out even with a value close to 1.0
    gl_FragColor = vec4(floor(255.0 * color * u_opacity) / 255.0);` : `// half-float trails: an exact fade, plus a tiny floor so faint values still reach zero
    gl_FragColor = u_opacity >= 1.0 ? color : max(color * u_opacity - 1.0 / 32768.0, 0.0);`}
}`;
  var presentFrag2 = `#ifdef GL_FRAGMENT_PRECISION_HIGH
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
  var updateFrag2 = `precision highp float;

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
  var rescaleFrag2 = `precision highp float;

uniform highp sampler2D u_particles;
uniform vec2 u_ratio;

varying vec2 v_tex_pos;

void main() {
    vec4 color = texture2D(u_particles, v_tex_pos);
    vec2 pos = vec2(color.r / 255.0 + color.b, color.g / 255.0 + color.a) * u_ratio;
    pos = clamp(pos, 0.0, 0.9999);
    gl_FragColor = vec4(fract(pos * 255.0), floor(pos * 255.0) / 255.0);
}`;
  function trailFormat2(gl, want) {
    const byte = { type: gl.UNSIGNED_BYTE, byte: true };
    if (want !== "half")
      return byte;
    const half = gl.getExtension("OES_texture_half_float");
    if (!half || !gl.getExtension("EXT_color_buffer_half_float"))
      return byte;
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
    return ok ? { type: half.HALF_FLOAT_OES, byte: false } : byte;
  }
  function createTrailTexture2(gl, format, width, height) {
    if (format.byte)
      return createTexture2(gl, gl.NEAREST, new Uint8Array(width * height * 4), width, height);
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

  class WindGL {
    rng;
    gl;
    fadeOpacity = 0.996;
    speed = [0, 0];
    dropRate = 0.008;
    dropRateBump = 0.01;
    substeps = 1;
    pointSize = [1, 1];
    antialias = false;
    dotPeriod = 0;
    pulsePeriod = 0;
    pulseMin = 1;
    time = 0;
    frameDt = 0;
    particleAlpha = 0.85;
    background = [1, 1, 1];
    colors = [[0, 0, 0]];
    weights = [1];
    jump = 0.02;
    interpolate;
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
    windBytes = new Uint8Array(0);
    windData = null;
    constructor(gl, rng, options = {}) {
      this.rng = rng;
      this.gl = gl;
      this.interpolate = options.interpolate ?? false;
      this.format = trailFormat2(gl, options.trails ?? "byte");
      this.byteTrails = this.format.byte;
      this.drawProgram = createProgram2(gl, drawVert2, drawFrag2);
      this.screenProgram = createProgram2(gl, quadVert3, screenFrag2(this.format.byte));
      this.presentProgram = createProgram2(gl, quadVert3, presentFrag2);
      this.updateProgram = createProgram2(gl, updateVert2, updateFrag2);
      this.quadBuffer = createBuffer2(gl, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]));
      this.framebuffer = gl.createFramebuffer();
      this.resize();
    }
    resize() {
      const gl = this.gl;
      this.backgroundTexture = createTrailTexture2(gl, this.format, gl.canvas.width, gl.canvas.height);
      this.screenTexture = createTrailTexture2(gl, this.format, gl.canvas.width, gl.canvas.height);
    }
    set numParticles(numParticles) {
      const gl = this.gl;
      const particleRes = this.particleStateResolution = Math.ceil(Math.sqrt(numParticles));
      this._numParticles = particleRes * particleRes;
      const particleState = new Uint8Array(this._numParticles * 4);
      for (let i = 0;i < particleState.length; i++) {
        particleState[i] = Math.floor(this.rng() * 256);
      }
      this.particleStateTexture0 = createTexture2(gl, gl.NEAREST, particleState, particleRes, particleRes);
      this.particleStateTexture1 = createTexture2(gl, gl.NEAREST, particleState, particleRes, particleRes);
      if (this.interpolate)
        this.particleStatePrev = createTexture2(gl, gl.NEAREST, particleState, particleRes, particleRes);
      const particleIndices = new Float32Array(this._numParticles);
      for (let i = 0;i < this._numParticles; i++)
        particleIndices[i] = i;
      this.particleIndexBuffer = createBuffer2(gl, particleIndices);
    }
    get numParticles() {
      return this._numParticles;
    }
    grow(oldWidth, oldHeight) {
      const gl = this.gl;
      const W = gl.canvas.width, H = gl.canvas.height;
      const old = this.backgroundTexture;
      const spare = this.screenTexture;
      this.backgroundTexture = createTrailTexture2(gl, this.format, W, H);
      this.screenTexture = createTrailTexture2(gl, this.format, W, H);
      bindFramebuffer2(gl, this.framebuffer, this.backgroundTexture);
      gl.viewport(0, H - oldHeight, oldWidth, oldHeight);
      gl.disable(gl.BLEND);
      this.drawTexture(old, 1);
      bindFramebuffer2(gl, null);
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
      this.rescaleProgram ??= createProgram2(gl, updateVert2, rescaleFrag2);
      const program = this.rescaleProgram;
      bindFramebuffer2(gl, this.framebuffer, to);
      gl.viewport(0, 0, this.particleStateResolution, this.particleStateResolution);
      gl.useProgram(program.program);
      bindAttribute2(gl, this.quadBuffer, program.a_pos, 2);
      bindTexture2(gl, from, 1);
      gl.uniform1i(program.u_particles, 1);
      gl.uniform2f(program.u_ratio, ...ratio);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      bindFramebuffer2(gl, null);
    }
    presentLatest() {
      const gl = this.gl;
      bindFramebuffer2(gl, null);
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      gl.disable(gl.BLEND);
      this.present(this.backgroundTexture);
    }
    dispose() {
      const gl = this.gl;
      for (const t of [this.backgroundTexture, this.screenTexture, this.particleStateTexture0, this.particleStateTexture1, this.particleStatePrev, this.windTexture])
        if (t)
          gl.deleteTexture(t);
      gl.deleteFramebuffer(this.framebuffer);
    }
    setWind(windData) {
      const gl = this.gl;
      this.windData = windData;
      const n = windData.cols * windData.rows;
      if (this.windBytes.length !== n * 4) {
        if (this.windTexture)
          gl.deleteTexture(this.windTexture);
        this.windBytes = new Uint8Array(n * 4);
        this.windTexture = createTexture2(gl, gl.NEAREST, this.windBytes, windData.cols, windData.rows);
      }
      const b = this.windBytes;
      for (let i = 0, k = 0;i < n; i++, k += 4) {
        b[k] = Math.round((windData.vx[i] + 1) * 127.5);
        b[k + 1] = Math.round((windData.vy[i] + 1) * 127.5);
        b[k + 3] = 255;
      }
      gl.bindTexture(gl.TEXTURE_2D, this.windTexture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, windData.cols, windData.rows, gl.RGBA, gl.UNSIGNED_BYTE, b);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    draw() {
      const gl = this.gl;
      if (!this.windTexture || !this.windData)
        return;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.STENCIL_TEST);
      bindTexture2(gl, this.windTexture, 0);
      bindTexture2(gl, this.particleStateTexture0, 1);
      bindFramebuffer2(gl, this.framebuffer, this.screenTexture);
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      this.drawTexture(this.backgroundTexture, this.fadeOpacity);
      const stepDt = this.frameDt / this.substeps;
      for (let k = 0;k < this.substeps; k++) {
        if (k > 0) {
          bindFramebuffer2(gl, this.framebuffer, this.screenTexture);
          gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
        }
        const t = this.time - this.frameDt + (k + 1) * stepDt;
        this.drawParticles(0, 1, t - stepDt, t);
        if (k < this.substeps - 1) {
          this.updateParticles();
          bindTexture2(gl, this.particleStateTexture0, 1);
        }
      }
      this.finishFrame();
      this.updateParticles();
    }
    simulate() {
      const gl = this.gl;
      if (!this.windTexture || !this.windData || !this.particleStatePrev)
        return;
      bindTexture2(gl, this.windTexture, 0);
      bindTexture2(gl, this.particleStateTexture0, 1);
      this.updateParticles();
      [this.particleStatePrev, this.particleStateTexture1] = [this.particleStateTexture1, this.particleStatePrev];
    }
    frame(fade, stamps, alphaFrom, alphaTo, timeFrom, timeTo) {
      const gl = this.gl;
      if (!this.windTexture || !this.windData || !this.particleStatePrev)
        return;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.STENCIL_TEST);
      bindTexture2(gl, this.windTexture, 0);
      bindTexture2(gl, this.particleStateTexture0, 1);
      bindTexture2(gl, this.particleStatePrev, 3);
      bindFramebuffer2(gl, this.framebuffer, this.screenTexture);
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      this.drawTexture(this.backgroundTexture, fade);
      const n = Math.max(0, Math.floor(stamps));
      for (let k = 1;k <= n; k++) {
        const f = k / n;
        const tPrev = timeFrom + (k - 1) / n * (timeTo - timeFrom);
        this.drawParticles(1, alphaFrom + f * (alphaTo - alphaFrom), tPrev, timeFrom + f * (timeTo - timeFrom));
      }
      this.finishFrame();
    }
    clear() {
      const gl = this.gl;
      for (const t of [this.backgroundTexture, this.screenTexture]) {
        bindFramebuffer2(gl, this.framebuffer, t);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      bindFramebuffer2(gl, null);
    }
    finishFrame() {
      const gl = this.gl;
      bindFramebuffer2(gl, null);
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
      bindAttribute2(gl, this.quadBuffer, program.a_pos, 2);
      bindTexture2(gl, texture, 2);
      gl.uniform1i(program.u_screen, 2);
      gl.uniform1f(program.u_opacity, opacity);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    present(texture) {
      const gl = this.gl;
      const program = this.presentProgram;
      gl.useProgram(program.program);
      bindAttribute2(gl, this.quadBuffer, program.a_pos, 2);
      bindTexture2(gl, texture, 2);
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
      bindAttribute2(gl, this.particleIndexBuffer, program.a_index, 1);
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
      const cols = [0, 1, 2, 3].map((i) => this.colors[Math.min(i, this.colors.length - 1)]);
      gl.uniform3fv(program["u_colors[0]"], cols.flat());
      const total = this.weights.reduce((a, b) => a + b, 0) || 1;
      const cum = [];
      let acc = 0;
      for (let i = 0;i < 3; i++) {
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
      bindFramebuffer2(gl, this.framebuffer, this.particleStateTexture1);
      gl.viewport(0, 0, this.particleStateResolution, this.particleStateResolution);
      const program = this.updateProgram;
      gl.useProgram(program.program);
      bindAttribute2(gl, this.quadBuffer, program.a_pos, 2);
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
      bindFramebuffer2(gl, null);
      const temp = this.particleStateTexture0;
      this.particleStateTexture0 = this.particleStateTexture1;
      this.particleStateTexture1 = temp;
    }
  }

  // src/ambient/idle/layers.ts
  var smoothstep = (x) => {
    const c = Math.min(1, Math.max(0, x));
    return c * c * (3 - 2 * c);
  };
  var rgb01 = (hex) => {
    const [r, g, b] = parseHex(hex);
    return [r / 255, g / 255, b / 255];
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
  var GL_ATTRIBUTES = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false };
  function loseContext(gl) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  var CONTOUR_DEFAULTS = { density: 50, width: 0.9, drift: 1 };
  function contourColours(theme) {
    const ramp = rampSamples(theme, 5);
    return {
      background: rgb01(theme.background),
      shade: rgb01(theme.sheen),
      ramp: [0, 1, 2, 3, 4].map((i) => rgb01(ramp[Math.min(i, ramp.length - 1)])),
      spots: theme.spots.map((s) => ({ rgb: rgb01(s.color), weight: s.weight })),
      glow: theme.glow
    };
  }
  function createContoursLayer(ctx) {
    const ppc = ctx.devicePixelRatio;
    const scene = sceneExtent(ctx.host, ctx.screen);
    let css = capToBuffer(scene, ppc);
    const canvas = sizedCanvas(css, ppc);
    const gl = canvas.getContext("webgl", GL_ATTRIBUTES);
    if (!gl)
      return null;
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
      if (!disposed)
        ctx.onLost();
    });
    const draw = (t) => {
      if (lost)
        return;
      contours.draw(t);
      drawnAt = t;
    };
    const grow = (next) => {
      const started = performance.now();
      css = next;
      setCanvasSize(canvas, css, ppc);
      contours.resized();
      if (drawnAt !== null)
        draw(drawnAt);
      ctx.stats.grows++;
      ctx.stats.resizeMaxMs = Math.max(ctx.stats.resizeMaxMs, performance.now() - started);
    };
    return {
      style: "contours",
      el,
      frame: (t) => {
        if (t !== drawnAt)
          draw(t);
      },
      still: (t) => {
        if (drawnAt === null)
          draw(t);
      },
      ready: () => drawnAt !== null,
      finished: () => false,
      resize(host) {
        if (!outgrows(host, css))
          return;
        const grown = capToBuffer(sceneExtent(host, css), ppc);
        if (!sameSize(grown, css))
          grow(grown);
      },
      setTheme(theme) {
        if (lost)
          return false;
        contours.setColours(contourColours(theme));
        if (drawnAt !== null)
          draw(drawnAt);
        return true;
      },
      dispose() {
        disposed = true;
        contours.dispose();
        loseContext(gl);
        el.remove();
      },
      info: () => ({ style: "contours", renderer: "webgl", lost, canvasCss: `${css.width}x${css.height}`, buffer: `${canvas.width}x${canvas.height}`, ...contours.info() })
    };
  }
  var PARTICLE_RES = 0.5;
  var SIM_HZ = 15;
  var STAMP_SECONDS = 1 / 60;
  var EXTEND_DEBOUNCE_MS = 300;
  var particleCount = (extent, perPx) => Math.round(Math.min(40000, Math.max(1500, extent.width * extent.height * perPx)));
  function createStreaksLayer(ctx) {
    const ppc = ctx.devicePixelRatio * PARTICLE_RES;
    let extent = capToBuffer(sceneExtent(ctx.host, ctx.screen), ppc);
    const count = particleCount(extent, STREAK_DENSITY);
    const lookOf = (theme) => themeLook(theme, { ...STREAK_DEFAULTS, particles: count });
    let look = lookOf(ctx.theme);
    const drift = STREAK_DEFAULTS.drift;
    let field = createDriftField(ctx.seed, extent.width, extent.height, look.field);
    field.reset(0, drift);
    const canvas = sizedCanvas(extent, ppc);
    const gl = canvas.getContext("webgl", GL_ATTRIBUTES);
    if (!gl)
      return null;
    let wind;
    try {
      wind = new WindGL(gl, createRng(deriveSeed(ctx.seed, 75)), { interpolate: true, trails: "half" });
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
      wind.pulsePeriod = l.pulseCss ? l.pulseCss / (l.speed * 0.8) : 0;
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
      if (!disposed)
        ctx.onLost();
    });
    const upload = () => wind.setWind({
      cols: field.cols,
      rows: field.rows,
      vx: field.vx,
      vy: field.vy,
      scale: [extent.width / CELL_CSS2 / field.cols, extent.height / CELL_CSS2 / field.rows],
      offset: [1 / field.cols, 1 / field.rows]
    });
    const simDt = 1 / SIM_HZ;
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
      if (lost || !outgrows(host, extent))
        return;
      const started = performance.now();
      const old = { width: canvas.width, height: canvas.height };
      const next = capToBuffer(sceneExtent(host, extent), ppc);
      if (sameSize(next, extent))
        return;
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
      style: "streaks",
      el,
      frame(t) {
        if (lost)
          return;
        const dt = lastT === null ? 0 : Math.min(0.25, Math.max(0, t - lastT));
        lastT = t;
        if (dt <= 0 && drawn)
          return;
        simAcc += dt;
        let stepped = false;
        for (let i = 0;i < 4 && simAcc >= simDt; i++) {
          simAcc -= simDt;
          simT += simDt;
          field.update(simT);
          upload();
          wind.speed = [look.speed * simDt / extent.width, look.speed * simDt / extent.height];
          wind.simulate();
          stepped = true;
        }
        if (simAcc >= simDt)
          simAcc = 0;
        let fade = 1;
        if (wind.byteTrails) {
          fadeAcc += dt;
          if (stepped) {
            fade = Math.pow(0.02, fadeAcc / Math.max(0.1, look.trail));
            fadeAcc = 0;
          }
        } else {
          fade = Math.pow(0.02, dt / Math.max(0.1, look.trail));
        }
        stampAcc += dt;
        const stamps = Math.min(8, Math.floor(stampAcc / STAMP_SECONDS));
        stampAcc -= stamps * STAMP_SECONDS;
        if (stamps === 0 && fade === 1 && drawn)
          return;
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
        if (extendTimer !== null)
          clearTimeout(extendTimer);
        extendTimer = outgrows(host, extent) ? setTimeout(extend, EXTEND_DEBOUNCE_MS) : null;
      },
      setTheme(theme) {
        if (lost)
          return false;
        look = lookOf(theme);
        applyLook(look);
        wind.clear();
        wind.presentLatest();
        return true;
      },
      dispose() {
        disposed = true;
        if (extendTimer !== null)
          clearTimeout(extendTimer);
        wind.dispose();
        loseContext(gl);
        el.remove();
      },
      info: () => ({ style: "streaks", renderer: "webgl", lost, extent: `${extent.width}x${extent.height}`, buffer: `${canvas.width}x${canvas.height}`, particles: wind.numParticles, trails: wind.byteTrails ? "8-bit" : "half-float" })
    };
  }
  var domainOf = (extent) => ({ width: extent.width + 2 * HAIR_MARGIN, height: extent.height + 2 * HAIR_MARGIN });
  var APPEAR_S = 3;
  function createHairLayer(ctx) {
    const ppc = ctx.devicePixelRatio * PARTICLE_RES;
    let extent = capToBuffer(sceneExtent(ctx.host, ctx.screen), ppc);
    const count = particleCount(domainOf(extent), HAIR_DENSITY);
    let look = hairLook(ctx.theme, count);
    let field = createHairField(ctx.seed, extent.width, extent.height, look.field, HAIR_MARGIN);
    field.reset(0, look.drift);
    const canvas = sizedCanvas(extent, ppc);
    const gl = canvas.getContext("webgl", GL_ATTRIBUTES);
    if (!gl)
      return null;
    let wind;
    try {
      wind = new HairGL(gl, createRng(deriveSeed(ctx.seed, 75)), { trails: "half" });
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
      wind.life = l.life;
      wind.lifeFade = [l.fadeIn, l.fadeOut];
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
      if (!disposed)
        ctx.onLost();
    });
    const upload = () => {
      const domain = domainOf(extent);
      wind.margin = [HAIR_MARGIN / domain.width, HAIR_MARGIN / domain.height];
      wind.setWind({
        cols: field.cols,
        rows: field.rows,
        vx: field.vx,
        vy: field.vy,
        scale: [domain.width / CELL_CSS2 / field.cols, domain.height / CELL_CSS2 / field.rows],
        offset: [1 / field.cols, 1 / field.rows]
      });
    };
    const simDt = 1 / SIM_HZ;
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
      if (lost || !outgrows(host, extent))
        return;
      const started = performance.now();
      const old = { width: canvas.width, height: canvas.height };
      const next = capToBuffer(sceneExtent(host, extent), ppc);
      if (sameSize(next, extent))
        return;
      const oldDomain = domainOf(extent);
      const nextField = createHairField(ctx.seed, next.width, next.height, look.field, HAIR_MARGIN);
      nextField.reset(simT, look.drift);
      nextField.update(simT);
      setCanvasSize(canvas, next, ppc);
      extent = next;
      field = nextField;
      upload();
      wind.grow(old.width, old.height, [oldDomain.width / domainOf(next).width, oldDomain.height / domainOf(next).height]);
      ctx.stats.extends++;
      ctx.stats.resizeMaxMs = Math.max(ctx.stats.resizeMaxMs, performance.now() - started);
    };
    return {
      style: "hair",
      el,
      frame(t) {
        if (lost)
          return;
        const dt = lastT === null ? 0 : Math.min(0.25, Math.max(0, t - lastT));
        lastT = t;
        if (dt <= 0 && drawn)
          return;
        simAcc += dt;
        let stepped = false;
        for (let i = 0;i < 4 && simAcc >= simDt; i++) {
          simAcc -= simDt;
          simT += simDt;
          field.update(simT);
          upload();
          const domain = domainOf(extent);
          wind.speed = [look.speed * simDt / domain.width, look.speed * simDt / domain.height];
          wind.simulate(simT);
          stepped = true;
        }
        if (simAcc >= simDt)
          simAcc = 0;
        let fade = 1;
        if (wind.byteTrails) {
          fadeAcc += dt;
          if (stepped) {
            fade = Math.pow(0.02, fadeAcc / Math.max(0.1, look.trail));
            fadeAcc = 0;
          }
        } else {
          fade = Math.pow(0.02, dt / Math.max(0.1, look.trail));
        }
        stampAcc += dt;
        const stamps = Math.min(8, Math.floor(stampAcc / STAMP_SECONDS));
        stampAcc -= stamps * STAMP_SECONDS;
        if (stamps === 0 && fade === 1 && drawn)
          return;
        if (!drawn && stamps === 0) {
          wind.presentLatest();
          drawn = true;
          return;
        }
        const alphaTo = simAcc / simDt;
        const alphaFrom = stepped ? 0 : Math.max(0, alphaTo - dt / simDt);
        wind.appear = smoothstep(simT / APPEAR_S);
        wind.frame(fade, stamps, alphaFrom, alphaTo, simT - simDt * (1 - alphaFrom), simT - simDt * (1 - alphaTo));
        drawn = true;
      },
      still() {
        lastT = null;
      },
      ready: () => drawn,
      finished: () => false,
      resize(next) {
        host = next;
        if (extendTimer !== null)
          clearTimeout(extendTimer);
        extendTimer = outgrows(host, extent) ? setTimeout(extend, EXTEND_DEBOUNCE_MS) : null;
      },
      setTheme(theme) {
        if (lost)
          return false;
        look = hairLook(theme, count);
        wind.recolor(look.colors.map(rgb01));
        applyLook(look);
        wind.presentLatest();
        return true;
      },
      dispose() {
        disposed = true;
        if (extendTimer !== null)
          clearTimeout(extendTimer);
        wind.dispose();
        loseContext(gl);
        el.remove();
      },
      info: () => ({ style: "hair", renderer: "webgl", lost, extent: `${extent.width}x${extent.height}`, buffer: `${canvas.width}x${canvas.height}`, particles: wind.numParticles, trails: wind.byteTrails ? "8-bit" : "half-float" })
    };
  }
  var STILL_REPLACE_DEBOUNCE_MS = 500;
  var BUILD_SLICE_MS = 8;
  var DENSE_OPTIONS = { attractors: 0, quietAreas: 0, render: "lines" };
  var DENSE_INK = 0.85;
  function createDenseLayer(ctx) {
    const created = performance.now();
    const ppc = ctx.devicePixelRatio;
    const extent = capToBuffer(sceneExtent(ctx.host, ctx.screen), ppc);
    const el = layerElement();
    const canvas = sizedCanvas(extent, ppc);
    const g = canvas.getContext("2d", { alpha: false });
    if (!g)
      return null;
    el.appendChild(canvas);
    const theme = ctx.theme;
    g.fillStyle = theme.background;
    g.fillRect(0, 0, canvas.width, canvas.height);
    const key = stillKey({ style: "dense", theme: theme.id, width: extent.width, height: extent.height, pixelsPerCss: ppc, seed: ctx.seed });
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
      if (disposed || state !== "lookup")
        return;
      const image = hit ? await decodeStill(hit.blob) : null;
      if (disposed || state !== "lookup")
        return;
      if (!hit || !image) {
        state = "build";
        return;
      }
      g.drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close?.();
      finish(hit.from);
      ctx.onReady();
    });
    const slice = (budgetMs) => {
      if (state === "ready")
        return true;
      if (state === "lookup")
        return false;
      if (!engine) {
        engine = createDenseFlowEngine(DENSE_OPTIONS);
        engine.init({ cssWidth: extent.width, cssHeight: extent.height, pixelsPerCss: ppc }, ctx.seed, themePalette(theme, createRichPalette("dark", DENSE_INK)), { strokeWidth: 1, useAccent: false });
      }
      const started = performance.now();
      let done = false;
      while (!done && performance.now() - started < budgetMs)
        done = engine.prepareStill();
      ctx.stats.stillSliceMaxMs = Math.max(ctx.stats.stillSliceMaxMs, performance.now() - started);
      if (!done)
        return false;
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
        if (replaceTimer !== null)
          clearTimeout(replaceTimer);
        replaceTimer = outgrows(host, extent) ? setTimeout(() => {
          replaceTimer = null;
          ctx.requestReplace();
        }, STILL_REPLACE_DEBOUNCE_MS) : null;
      },
      setTheme: () => false,
      shown() {
        if (saved || state !== "ready" || disposed)
          return;
        saved = true;
        const started = performance.now();
        canvas.toBlob((blob) => {
          ctx.stats.stillEncodeMs = Math.round(performance.now() - started);
          if (blob && !disposed)
            saveStill(key, blob);
        }, "image/png");
      },
      dispose() {
        disposed = true;
        if (replaceTimer !== null)
          clearTimeout(replaceTimer);
        engine?.dispose();
        el.remove();
      },
      info: () => ({ style: "dense", renderer: "canvas", extent: `${extent.width}x${extent.height}`, buffer: `${canvas.width}x${canvas.height}`, state, key })
    };
  }

  // src/ambient/idle/options.ts
  var IDLE_STYLES = ["contours", "streaks", "hair", "dense"];
  var IDLE_LIBRARY = [
    { id: "contours", group: "Moving", name: "Living contours", description: "Contour lines of a slowly drifting terrain; rings are born at the peaks and widen outwards." },
    { id: "streaks", group: "Moving", name: "Streaks", description: "Short light trails carried along a slow, looping current." },
    { id: "hair", group: "Moving", name: "Hair", description: "Long, soft strands combed by a broad, smooth current." },
    { id: "dense", group: "Still", name: "Dense flow", description: "One still of many fine streamlines, with light and shadow from their spacing." }
  ];
  var IDLE_THEMES = Object.keys(METAL_RAMPS);
  var IDLE_DEFAULTS = {
    style: "contours",
    theme: "steel",
    seed: 1,
    settleMs: 180000,
    pauseOnBattery: true,
    crossfadeMs: 3000,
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
      settleMs: finiteIn(o.settleMs, 0, 86400000, base.settleMs),
      pauseOnBattery: typeof o.pauseOnBattery === "boolean" ? o.pauseOnBattery : base.pauseOnBattery,
      crossfadeMs: finiteIn(o.crossfadeMs, 0, 1e4, base.crossfadeMs),
      settingsCrossfadeMs: finiteIn(o.settingsCrossfadeMs, 0, 1e4, base.settingsCrossfadeMs),
      reducedMotion: isReducedSetting(o.reducedMotion) ? o.reducedMotion : base.reducedMotion,
      maxFps: finiteIn(o.maxFps, 10, 60, base.maxFps)
    };
  }

  // src/ambient/idle/index.ts
  var EASE_OUT_MS = 4000;
  var EASE_IN_MS = 1500;
  var UNFOCUSED_SETTLE_MS = 30000;
  var smoothstep2 = (x) => {
    const c = Math.min(1, Math.max(0, x));
    return c * c * (3 - 2 * c);
  };
  function artSpeed(sinceWake, from, settle) {
    const easeIn = from + (1 - from) * smoothstep2(sinceWake / (EASE_IN_MS / 1000));
    if (!Number.isFinite(settle))
      return easeIn;
    const easeOut = 1 - smoothstep2((sinceWake - settle) / (EASE_OUT_MS / 1000));
    return Math.min(easeIn, easeOut);
  }
  function intervalStats(values) {
    const s = values.slice().sort((a, b) => a - b);
    const at = (q) => s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(q * s.length))] * 10) / 10 : 0;
    return { intervalP50Ms: at(0.5), intervalP95Ms: at(0.95), intervalMaxMs: s.length ? Math.round(s[s.length - 1] * 10) / 10 : 0 };
  }
  function idleSchedulerOptions() {
    return { pauseOnBlur: false, blurSettleMs: UNFOCUSED_SETTLE_MS + EASE_OUT_MS };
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
    const stats = { grows: 0, shrinks: 0, extends: 0, resizeMaxMs: 0, stillSource: "", stillReadyMs: 0, stillSliceMaxMs: 0, stillEncodeMs: 0 };
    const costs = [];
    const intervals = [];
    let lastFrameAt = 0;
    let frameCount = 0;
    let layersBuilt = 0;
    let webglFailed = false;
    let fallback = "";
    let disposed = false;
    const layers = createLayerFade({ set: (callback, ms) => setTimeout(callback, ms), clear: (timer) => clearTimeout(timer) }, () => reduced);
    let hostSize = { width: host.clientWidth, height: host.clientHeight };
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
      screen: { width: window.screen?.width || hostSize.width, height: window.screen?.height || hostSize.height },
      devicePixelRatio: window.devicePixelRatio || 1,
      seed: settings.seed,
      theme: themeOf(),
      onLost: () => queueMicrotask(() => {
        if (disposed)
          return;
        webglFailed = true;
        fallback = "webgl context lost: dense-flow still";
        rebuild(true);
      }),
      requestReplace: () => {
        if (!disposed)
          rebuild(false);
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
      if (style === "contours")
        layer = createContoursLayer(ctx);
      else if (style === "streaks")
        layer = createStreaksLayer(ctx);
      else if (style === "hair")
        layer = createHairLayer(ctx);
      if (!layer && style !== "dense") {
        webglFailed = true;
        fallback = "webgl unavailable: dense-flow still";
      }
      layer ??= createDenseLayer(ctx);
      if (!layer)
        throw new Error("idle screen: no 2D canvas available");
      layersBuilt++;
      stage.insertBefore(layer.el, fade?.overlay ?? null);
      return layer;
    };
    const promote = () => {
      layers.promote();
    };
    function rebuild(now, fadeMs = settings.crossfadeMs) {
      layers.dropIncoming();
      if (now)
        layers.dropCurrent();
      layers.begin(build(), fadeMs);
      scheduler.wake();
      scheduler.renderNow();
      promote();
    }
    const recordFrame = (cost) => {
      const now = performance.now();
      if (lastFrameAt && now - lastFrameAt < 250) {
        intervals.push(now - lastFrameAt);
        if (intervals.length > 600)
          intervals.shift();
      }
      lastFrameAt = now;
      frameCount++;
      costs.push(cost);
      if (costs.length > 600)
        costs.shift();
    };
    const settleSeconds = () => {
      const at = scheduler.getState().settleAtMs;
      return Number.isFinite(at) ? Math.max(0, at - EASE_OUT_MS) / 1000 : Infinity;
    };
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
        if (!disposed && !fade)
          restartArtClock();
      },
      onFrame(t) {
        const started = performance.now();
        if (wakeAt === null)
          wakeAt = t;
        speed = artSpeed(t - wakeAt, speedFrom, settleSeconds());
        if (lastFieldT !== null)
          artTime += Math.max(0, t - lastFieldT) * speed;
        lastFieldT = t;
        for (const layer of live())
          layer.frame(artTime);
        recordFrame(performance.now() - started);
        promote();
      },
      onStill() {
        lastFieldT = null;
        for (const layer of live())
          layer.still(artTime);
        promote();
      },
      isFinished: () => layers.incoming === null && layers.outgoingCount === 0 && live().every((l) => l.finished()),
      prepareStill: {
        ready: () => live().every((l) => l.stillReady?.() ?? true),
        step: () => {
          let done = true;
          for (const layer of live())
            if (layer.prepareStill && !(layer.stillReady?.() ?? true))
              done = layer.prepareStill() && done;
          return done;
        }
      },
      onStateChange(state) {
        if (!state.running)
          lastFieldT = null;
        if (state.reducedMotion !== reduced && !disposed) {
          reduced = state.reducedMotion;
          if (layers.current || layers.incoming)
            queueMicrotask(() => {
              if (!disposed && (layers.incoming ?? layers.current)?.style !== effectiveStyle())
                rebuild(false);
            });
        }
      }
    });
    reduced = scheduler.getState().reducedMotion;
    const resizeObserver = new ResizeObserver((entries) => {
      const box = entries[entries.length - 1]?.contentRect;
      if (!box || disposed)
        return;
      hostSize = { width: Math.round(box.width), height: Math.round(box.height) };
      for (const layer of live())
        layer.resize(hostSize);
    });
    resizeObserver.observe(host);
    const syncRunning = () => {
      if (disposed || fade)
        return;
      const onBattery = settings.pauseOnBattery && battery?.charging === false && effectiveStyle() !== "dense";
      if (offscreen || onBattery)
        scheduler.stop();
      else
        scheduler.start();
    };
    const intersection = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry)
        return;
      offscreen = !entry.isIntersecting;
      syncRunning();
    }) : null;
    intersection?.observe(host);
    const onCharging = () => syncRunning();
    const nav = navigator;
    if (typeof nav.getBattery === "function") {
      nav.getBattery().then((b) => {
        if (disposed)
          return;
        battery = b;
        b.addEventListener("chargingchange", onCharging);
        syncRunning();
      }, () => {});
    }
    layers.begin(build(), settings.crossfadeMs);
    syncRunning();
    promote();
    return {
      setStyle(style) {
        if (disposed || fade || !isIdleStyle(style) || style === settings.style)
          return;
        settings = { ...settings, style };
        if ((layers.incoming ?? layers.current)?.style !== effectiveStyle())
          rebuild(false, settings.settingsCrossfadeMs);
        syncRunning();
      },
      setTheme(theme) {
        if (disposed || fade || !isIdleTheme(theme) || theme === settings.theme)
          return;
        settings = { ...settings, theme };
        stage.style.background = themeOf().background;
        const layer = layers.incoming ?? layers.current;
        if (!layer || !layer.setTheme(themeOf()))
          rebuild(false, settings.settingsCrossfadeMs);
        else {
          restartArtClock();
          scheduler.wake();
        }
      },
      wake() {
        if (disposed || fade)
          return;
        restartArtClock();
        scheduler.wake();
      },
      fadeOut(toColor, ms) {
        if (disposed)
          return Promise.resolve();
        if (fade)
          return fade.promise;
        const color = typeof toColor === "string" && (typeof CSS === "undefined" || CSS.supports("color", toColor)) ? toColor : themeOf().background;
        const duration = reduced ? 0 : Math.min(1e4, Math.max(0, Number.isFinite(ms) ? ms : 0));
        const overlay = document.createElement("div");
        overlay.style.cssText = `position:absolute;inset:0;pointer-events:none;opacity:0;background:${color}`;
        stage.appendChild(overlay);
        let resolve;
        const promise = new Promise((r) => {
          resolve = r;
        });
        fade = { overlay, promise, timer: null };
        const done = () => {
          if (fade)
            fade.timer = null;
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
        if (disposed)
          return;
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
          artTime: Math.round(artTime * 1000) / 1000,
          artSpeed: Math.round(speed * 1000) / 1000,
          scheduler: scheduler.getState(),
          stats: {
            ...stats,
            layersBuilt,
            frames: frameCount,
            frameMaxMs: sorted.length ? Math.round(sorted[sorted.length - 1] * 10) / 10 : 0,
            frameP95Ms: sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(0.95 * sorted.length))] * 10) / 10 : 0,
            ...intervalStats(intervals)
          },
          layers: live().map((l) => l.info())
        };
      }
    };
  }

  // src/metal-art/arts.js
  var HEAD = `#extension GL_OES_standard_derivatives : enable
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
  var QUAD = "attribute vec2 q; void main(){ gl_Position=vec4(q,0.,1.); }";
  function program(gl, fragment, vertex = QUAD) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s) || "shader");
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, "q");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(p) || "link");
    const at = {}, u = (name) => (name in at) ? at[name] : at[name] = gl.getUniformLocation(p, name);
    return { p, u };
  }
  function common(gl, u, env, t) {
    gl.uniform1f(u("ppc"), env.ppc);
    gl.uniform1f(u("tall"), gl.drawingBufferHeight);
    gl.uniform1f(u("t"), t);
    for (const k of ["bg", "sheen", "low", "high", "glint"])
      gl.uniform3fv(u(k), env.metal[k]);
    gl.uniform2f(u("scene"), env.width, env.height);
  }
  function screen(gl, fragment) {
    gl.getExtension("OES_standard_derivatives");
    const prog = program(gl, HEAD + fragment), quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    return (t, env, more) => {
      gl.useProgram(prog.p);
      common(gl, prog.u, env, t);
      more?.(prog.u);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
  function texture(gl, filter, wrap = gl.CLAMP_TO_EDGE) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return tex;
  }
  var PLATE = 9;
  function plates(gl, helpers, scene, face = METAL_PLATE) {
    const cols = Math.ceil(gl.drawingBufferWidth / PLATE), rows = Math.ceil(gl.drawingBufferHeight / PLATE);
    gl.getExtension("OES_standard_derivatives");
    const small = program(gl, `${HEAD}const float P=${PLATE}.; ${helpers}
void main(){ vec2 a=here(); float v=.1, w2=0.; ${scene}
  v=clamp(v,0.,1.)*255.; w2=clamp(w2,0.,1.)*255.; gl_FragColor=vec4(floor(v)/255.,fract(v),floor(w2)/255.,fract(w2)); }`);
    const tex = texture(gl, gl.NEAREST), fb = gl.createFramebuffer(), quad = gl.createBuffer();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const big = screen(gl, `uniform sampler2D each; uniform vec2 grid;
void main(){
  const float P=${PLATE}.; vec2 s=here(), id=floor(s/P), e=fract(s/P)-.5; float own=hash(id);
  vec4 A=texture2D(each,vec2(id.x+.5,grid.y-id.y-.5)/grid)*vec4(255.,1.,255.,1.); float v=(A.x+A.y)/255., w2=(A.z+A.w)/255.;
  ${face}
}`);
    return (t, env, more) => {
      gl.useProgram(small.p);
      common(gl, small.u, { ...env, ppc: 1 / PLATE }, t);
      gl.uniform1f(small.u("tall"), rows);
      more?.(small.u);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, cols, rows);
      gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      big(t, env, (u) => {
        gl.activeTexture(gl.TEXTURE4);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(u("each"), 4);
        gl.uniform2f(u("grid"), cols, rows);
      });
    };
  }
  var METAL_PLATE = `v+=(own-.5)*.05;
  float tilt=smoothstep(.1,.8,v); v*=.92+.20*(e.y+.5)*(.35+tilt); // brighter towards the free lower edge
  float gap=smoothstep(.5,.5-.9/(P*ppc)-.05,max(abs(e.x),abs(e.y)));
  show(mix(bg*.62,metal(v),gap));`;
  function sheet(gl, cols, rows, unit, filter) {
    const tex = texture(gl, filter), data = new Uint8Array(cols * rows * 4);
    return { data, send() {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.activeTexture(gl.TEXTURE0);
    } };
  }
  var AIR = 18;
  function air(w, h, random, { base, gusts, push, swirl, size, drag = 0 }) {
    const nx = Math.ceil(w / AIR) + 6, ny = Math.ceil(h / AIR) + 6, n = nx * ny, W = nx * AIR, H = ny * AIR;
    let u = new Float32Array(n).fill(base), v = new Float32Array(n), u2 = new Float32Array(n), v2 = new Float32Array(n);
    const p = new Float32Array(n), div = new Float32Array(n), curl = new Float32Array(n);
    const E = Int32Array.from({ length: n }, (_, i) => i % nx === nx - 1 ? i - nx + 1 : i + 1), L = Int32Array.from({ length: n }, (_, i) => i % nx === 0 ? i + nx - 1 : i - 1);
    const S = Int32Array.from({ length: n }, (_, i) => (i + nx) % n), N = Int32Array.from({ length: n }, (_, i) => (i - nx + n) % n);
    let clock = random() * 100, next = 0, nextSwirl = 0;
    const live = [], spins = [];
    const patch = (x, y, r, each) => {
      const c = Math.ceil(r * 2 / AIR), cx = Math.round(x / AIR), cy = Math.round(y / AIR);
      for (let j = -c;j <= c; j++)
        for (let i = -c;i <= c; i++) {
          const dx = i * AIR, dy = j * AIR, k = Math.exp(-(dx * dx + dy * dy) / (r * r));
          if (k > 0.02)
            each(((cy + j) % ny + ny) % ny * nx + ((cx + i) % nx + nx) % nx, k, dx, dy);
        }
    };
    const at = (f, x, y) => {
      x /= AIR;
      y /= AIR;
      const fx = Math.floor(x), fy = Math.floor(y), a = x - fx, b = y - fy, o = (fy % ny + ny) % ny * nx + (fx % nx + nx) % nx, e = E[o], d = S[o];
      return (f[o] * (1 - a) + f[e] * a) * (1 - b) + (f[d] * (1 - a) + f[E[d]] * a) * b;
    };
    function step(dt) {
      clock += dt;
      const way = 0.22 * Math.sin(clock * 0.043) + 0.2 * Math.sin(clock * 0.027 + 2), bu = base * Math.cos(way), bv = base * Math.sin(way);
      if ((next -= dt) < 0 && live.length < gusts + 2) {
        next = (1.2 + 3.2 * random()) * 3 / gusts;
        const life = 3 + 4.5 * random();
        live.push({ x: random() * W, y: random() * H, r: size * (0.55 + 0.9 * random()), age: 0, life, a: way + (random() - 0.5) * 1.5, turn: (random() - 0.5) * 0.8, k: push * (0.45 + 0.75 * random()) });
      }
      if ((nextSwirl -= dt) < 0) {
        nextSwirl = (0.5 + 1.6 * random()) * 3 / gusts;
        spins.push({ x: random() * W, y: random() * H, r: size * (0.28 + 0.42 * random()), age: 0, life: 1.2 + 1.4 * random(), k: swirl * (random() < 0.5 ? -1 : 1) * (0.5 + 0.7 * random()) });
      }
      for (let g = live.length - 1;g >= 0; g--) {
        const o = live[g];
        o.age += dt;
        if (o.age > o.life) {
          live.splice(g, 1);
          continue;
        }
        o.a += o.turn * dt;
        const f = Math.sin(Math.PI * o.age / o.life) ** 2 * o.k * dt, c = Math.cos(o.a) * f, d = Math.sin(o.a) * f;
        patch(o.x, o.y, o.r, (i, k) => {
          u[i] += c * k;
          v[i] += d * k;
        });
        o.x += at(u, o.x, o.y) * dt * 0.8;
        o.y += at(v, o.x, o.y) * dt * 0.8;
      }
      for (let g = spins.length - 1;g >= 0; g--) {
        const o = spins[g];
        o.age += dt;
        if (o.age > o.life) {
          spins.splice(g, 1);
          continue;
        }
        const f = Math.sin(Math.PI * o.age / o.life) ** 2 * o.k * dt / o.r;
        patch(o.x, o.y, o.r, (i, k, dx, dy) => {
          u[i] -= dy * k * f;
          v[i] += dx * k * f;
        });
        o.x += at(u, o.x, o.y) * dt;
        o.y += at(v, o.x, o.y) * dt;
      }
      for (let i = 0;i < n; i++) {
        const over = Math.abs(u[i] - bu) + Math.abs(v[i] - bv), calm = Math.min(0.5, (0.3 + over * drag) * dt);
        u[i] += (bu - u[i]) * calm;
        v[i] += (bv - v[i]) * calm;
        curl[i] = (v[E[i]] - v[L[i]] - u[S[i]] + u[N[i]]) * 0.5;
      }
      for (let i = 0;i < n; i++) {
        const gx = Math.abs(curl[E[i]]) - Math.abs(curl[L[i]]), gy = Math.abs(curl[S[i]]) - Math.abs(curl[N[i]]), l = Math.sqrt(gx * gx + gy * gy) + 1, k = 1.7 * dt * curl[i] / l;
        u[i] += gy * k;
        v[i] -= gx * k;
      }
      for (let j = 0, i = 0;j < ny; j++)
        for (let k = 0;k < nx; k++, i++) {
          const x = k * AIR - u[i] * dt, y = j * AIR - v[i] * dt;
          u2[i] = at(u, x, y);
          v2[i] = at(v, x, y);
        }
      [u, u2, v, v2] = [u2, u, v2, v];
      for (let i = 0;i < n; i++)
        div[i] = (u[E[i]] - u[L[i]] + v[S[i]] - v[N[i]]) * 0.5;
      for (let q = 0;q < 14; q++)
        for (let i = 0;i < n; i++)
          p[i] += 1.5 * ((p[E[i]] + p[L[i]] + p[S[i]] + p[N[i]] - div[i]) * 0.25 - p[i]);
      for (let i = 0;i < n; i++) {
        u[i] -= (p[E[i]] - p[L[i]]) * 0.5;
        v[i] -= (p[S[i]] - p[N[i]]) * 0.5;
      }
    }
    return { step, W, H, nx, ny, at, x: (x, y) => at(u, x, y), y: (x, y) => at(v, x, y) };
  }
  function wind(gl, w, h, ppc, random) {
    const blow = air(w, h, random, { base: 58, gusts: 7, push: 270, swirl: 480, drag: 0.005, size: 160 * Math.max(0.62, Math.min(1.2, Math.min(w, h) / 800)) }), { nx, ny, at } = blow, n = nx * ny, TURN = 5.6;
    const far = [0, 1].map(() => ({ x: new Float32Array(n), y: new Float32Array(n), x2: new Float32Array(n), y2: new Float32Array(n), age: 0 }));
    far[1].age = TURN / 2;
    const carried = sheet(gl, nx, ny, 1, gl.LINEAR), moving = sheet(gl, nx, ny, 2, gl.LINEAR), swing = new Float32Array(n), byte = (v) => Math.max(0, Math.min(255, v));
    function step(real) {
      const dt = real * 0.8;
      blow.step(dt);
      for (const f of far)
        if ((f.age += dt) > TURN) {
          f.age -= TURN;
          f.x.fill(0);
          f.y.fill(0);
        }
      for (let j = 0, i = 0;j < ny; j++)
        for (let k = 0;k < nx; k++, i++) {
          const X = k * AIR, Y = j * AIR, a = blow.x(X, Y), b = blow.y(X, Y), speed = Math.sqrt(a * a + b * b), o = i * 4;
          for (let q = 0;q < 2; q++) {
            const f = far[q];
            f.x2[i] = at(f.x, X - a * dt, Y - b * dt) - a * dt;
            f.y2[i] = at(f.y, X - a * dt, Y - b * dt) - b * dt;
            carried.data[o + q * 2] = byte(127.5 + f.x2[i] / 5);
            carried.data[o + q * 2 + 1] = byte(127.5 + f.y2[i] / 5);
          }
          const want = Math.max(0, Math.min(1, (speed - 54) / 165)), d = want - swing[i];
          swing[i] += d * dt * (d > 0 ? 6 : 2.2);
          moving.data[o] = 255 * swing[i];
          moving.data[o + 1] = byte(127.5 + a / 3);
          moving.data[o + 2] = byte(127.5 + b / 3);
        }
      for (const f of far) {
        [f.x, f.x2] = [f.x2, f.x];
        [f.y, f.y2] = [f.y2, f.y];
      }
    }
    for (let i = 0;i < 200; i++)
      blow.step(1 / 30);
    for (let i = 0;i < 150; i++)
      step(1 / 30);
    const draw = plates(gl, `uniform sampler2D m, m2; uniform vec2 cells; uniform float mixed;
float ripple(vec2 p, float salt){ vec2 w=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34); float bend=noise(w*.0042+salt), g=noise(vec2(w.x*.009,w.y*.014+bend*2.6+salt)), fine=noise(vec2(w.x*.030,w.y*.012+salt));
  float q=w.x*.058+bend*15.+g*5., x=mix(sin(q),0.,smoothstep(.9,2.2,fwidth(q)))*.5+.5; return x*.72+fine*.38; }`, `
  vec2 uv=(a/${AIR}.+.5)/cells; vec4 A=(texture2D(m,uv)-.5)*1275., M=texture2D(m2,uv);
  float rip=mix(ripple(a+A.xy,3.),ripple(a+A.zw,40.),mixed), lift=smoothstep(.02,.80,M.r); vec2 go=M.gb*2.-1.; float lean=dot(go,vec2(.80,-.60))/(length(go)+.05);
  float up=lift*(.30+.80*rip);
  v=.13+.05*noise(a*.004+vec2(-t*.03,0.))+.10*rip*(1.-lift)*(.35+lift)+.62*pow(up,1.5)*(.88+.22*lean)+.12*pow(max(0.,1.-abs(up-.80)*6.),2.);`);
    return { step, draw(t, env) {
      carried.send();
      moving.send();
      const k = far[1].age / TURN, seen = 0.5 - 0.5 * Math.cos(2 * Math.PI * k);
      draw(t, env, (u) => {
        gl.uniform1i(u("m"), 1);
        gl.uniform1i(u("m2"), 2);
        gl.uniform2f(u("cells"), nx, ny);
        gl.uniform1f(u("mixed"), seen);
      });
    } };
  }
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
  var SEA = `
// One train of waves: x is the height (sharp crests, wide troughs), yz the slope. Long waves run faster, as real ones do.
vec3 train(vec2 p, float ang, float len, float late){ float f=6.2832/len; vec2 d=vec2(cos(ang),sin(ang)); float x=dot(d,p)*f-t*2.9*sqrt(f)+late, w=exp(1.4*(sin(x)-1.)); return vec3(w,d*w*cos(x)*1.4); }
vec2 bend(vec2 p, float far, float size){ return far*(vec2(noise(p/size+vec2(t*.020,3.)),noise(p/size+vec2(9.,-t*.017)))-.5); }`;
  function ruffled(gl) {
    return { step() {}, draw: plates(gl, SEA, `
  vec2 p=a+bend(a,46.,170.); float paw=smoothstep(.28,.72,noise(a*.0034+vec2(-t*.045,-t*.02))*.65+noise(a*.0085+vec2(-t*.09,-t*.03)+5.)*.35);
  vec3 W=vec3(0.); float amp=1., len=128.;
  for(int i=0;i<7;i++){ float fi=float(i); W+=train(p,.35+sin(fi*2.4+1.)*(.45+.10*fi),len,fi*2.3)*amp*mix(1.,.35+1.1*paw,min(1.,fi*.4)); len*=.76; amp*=.80; }
  W/=2.4; float face=dot(W.yz,vec2(-.80,-.60)), lie=dot(W.yz,vec2(.60,-.80));
  float glint=smoothstep(.17,.66,face)*exp(-lie*lie*10.);
  v=.10+.13*W.x+.07*paw+.30*smoothstep(-.08,.45,face)+(.12+.40*paw)*glint;`) };
  }
  function beach(gl, w, h, ppc, random) {
    const cols = Math.ceil(w / PLATE), rows = Math.ceil(h / PLATE), n = cols * rows, field = sheet(gl, cols, rows, 1, gl.NEAREST), size = Math.max(0.72, Math.min(1.35, Math.min(w, h) / 800));
    const tilt = 0.2, nx = Math.sin(tilt), ny = Math.cos(tilt), mid = w * 0.5 * nx + h * 0.43 * ny;
    const Q0 = -h * nx - 40, STEP = 8, M = Math.ceil((w * ny + h * nx + 120) / STEP) + 2, edge = new Float32Array(M), flow = new Float32Array(M), coast = new Float32Array(M);
    let wet = new Float32Array(n), foam = new Float32Array(n), foam2 = new Float32Array(n), clock = 0, next = 0;
    const waves = [];
    const line = (len, k) => {
      const a = Array.from({ length: Math.ceil(M * STEP / len) + 3 }, random);
      return (q) => {
        const x = q / len + 1, i = Math.min(a.length - 2, Math.max(0, Math.floor(x))), f = x - i, s = f * f * (3 - 2 * f);
        return (a[i] * (1 - s) + a[i + 1] * s - 0.5) * 2 * k;
      };
    };
    const c1 = line(420 * size, 34 * size), c2 = line(130 * size, 9 * size);
    for (let i = 0;i < M; i++)
      coast[i] = c1(i * STEP) + c2(i * STEP);
    const G = 13 * size, FAR = 460 * size, C = 50 * size;
    function launch(ahead) {
      const late = line(520 * size, 1.5), late2 = line(150 * size, 0.38), force = line(330 * size, 0.26), force2 = line(95 * size, 0.09), big = 0.7 + 0.55 * random(), T0 = new Float32Array(M), U = new Float32Array(M);
      const lean = (random() - 0.5) * 2.4;
      for (let i = 0;i < M; i++) {
        const q = i * STEP;
        T0[i] = clock - ahead + late(q) + late2(q) + lean * (i / M - 0.5);
        U[i] = 60 * size * Math.max(0.35, big * (1 + force(q) + force2(q)));
      }
      waves.push({ T0, U, big, born: clock - ahead, len: (46 + 34 * random()) * size });
    }
    const arrive = FAR / C;
    let t0 = 34;
    while (t0 > 0) {
      launch(t0);
      t0 -= 3.6 + 4.2 * random();
    }
    next = 2.5;
    function step(dt) {
      clock += dt;
      if ((next -= dt) < 0) {
        launch(0);
        next = 3.2 + 4.6 * random();
      }
      for (let k = waves.length - 1;k >= 0; k--)
        if (clock - waves[k].born > arrive + 16)
          waves.splice(k, 1);
      for (let i = 0;i < M; i++) {
        let top = -30 * size, go = 0, sum = Math.exp(top / (9 * size)), vsum = 0;
        for (const o of waves) {
          const a = clock - o.T0[i] - arrive;
          if (a < 0)
            continue;
          const back = 2 * o.U[i] / G * 1.25;
          if (a > back + 3)
            continue;
          const up = o.U[i] / G, s = a < up ? o.U[i] * a - G * a * a / 2 : o.U[i] * o.U[i] / 2 / G - G * 0.58 * (a - up) * (a - up) / 2, v = a < up ? o.U[i] - G * a : -G * 0.58 * (a - up);
          if (s < -60 * size)
            continue;
          const e = Math.exp(s / (9 * size));
          sum += e;
          vsum += e * v;
        }
        top = Math.log(sum) * 9 * size;
        go = vsum / sum;
        edge[i] = top;
        flow[i] = go;
      }
      const drain = Math.exp(-dt * 0.16), fade = Math.exp(-dt * 0.34), sandFade = Math.exp(-dt * 0.62), d = field.data;
      for (let y = 0, o = 0;y < rows; y++)
        for (let x = 0;x < cols; x++, o++) {
          const ax = (x + 0.5) * PLATE, ay = (y + 0.5) * PLATE, q = (ax * ny - ay * nx - Q0) / STEP, i = Math.max(0, Math.min(M - 2, q | 0)), f = Math.max(0, Math.min(1, q - i)), mix = (a) => a[i] * (1 - f) + a[i + 1] * f;
          const s = ax * nx + ay * ny - mid - mix(coast), e = mix(edge), v = mix(flow), deep = e - s;
          let F, high = 0, crest = 0;
          if (deep > 0) {
            wet[o] = Math.min(1, wet[o] + dt * 6 * Math.min(1, deep / 14));
            const ride = Math.exp(-Math.max(0, deep - 60 * size) / (120 * size)) * v * dt / PLATE;
            const px = x - nx * ride, py = y - ny * ride, X = Math.max(0, Math.min(cols - 2, px | 0)), Y = Math.max(0, Math.min(rows - 2, py | 0)), a = Math.max(0, Math.min(1, px - X)), b = Math.max(0, Math.min(1, py - Y)), g = Y * cols + X;
            F = ((foam[g] * (1 - a) + foam[g + 1] * a) * (1 - b) + (foam[g + cols] * (1 - a) + foam[g + cols + 1] * a) * b) * fade;
            const lip = Math.exp(-deep / (11 * size)) * Math.max(0, Math.min(1, 0.3 + v / (46 * size)));
            F = Math.max(F, lip);
            for (const w0 of waves) {
              const age = clock - mix(w0.T0), at = age * C - FAR, off = at - s;
              if (off < -40 * size || off > w0.len * 4)
                continue;
              const in_ = Math.min(1, age / 2.5), hgt = (off < 0 ? Math.exp(-(off * off) / (110 * size * size)) : Math.exp(-off / w0.len)) * w0.big * in_;
              high = Math.max(high, hgt);
              const near = Math.max(0, Math.min(1, (s + 150 * size) / (95 * size)));
              if (near > 0)
                crest = Math.max(crest, near * Math.exp(-(off - 5 * size) * (off - 5 * size) / (170 * size * size)) * Math.min(1, w0.big));
            }
            F = Math.max(F, crest * 0.95);
          } else {
            wet[o] *= drain;
            F = foam[o] * sandFade;
          }
          foam2[o] = F;
          const g = o * 4;
          d[g] = Math.max(0, Math.min(255, 128 + deep / size * 0.5));
          d[g + 1] = 255 * wet[o];
          d[g + 2] = 255 * F;
          d[g + 3] = 255 * Math.min(1, high);
        }
      [foam, foam2] = [foam2, foam];
    }
    for (let i = 0;i < 300; i++)
      step(1 / 30);
    const draw = plates(gl, `${SEA}uniform sampler2D m; uniform vec2 cells;
float lace(vec2 p){ p+=9.*(vec2(noise(p*.05),noise(p*.05+5.))-.5); return 1.-abs(2.*noise(p*.052)-1.)*.60-abs(2.*noise(vec2(p.x*.6-p.y*.8,p.x*.8+p.y*.6)*.10+7.)-1.)*.40; }`, `
  vec4 A=texture2D(m,(floor(a/P)+.5)/cells); float deep=(A.r*255.-128.)*2., water=smoothstep(-6.,10.,deep), open_=smoothstep(20.,230.,deep), web=lace(a+vec2(t*2.,t*1.3));
  vec3 W=train(a+bend(a,40.,160.),1.05,74.,1.)*.5+train(a+bend(a,30.,120.),1.55,47.,3.)*.4; float chop=dot(W.yz,vec2(-.6,-.8));
  float sand=.40+.08*noise(a*.010)+.05*(noise(a*.045+3.)-.5), damp=mix(sand,.20+.10*noise(a*.02+vec2(t*.05,0.)),smoothstep(.10,.85,A.g));
  damp+=.10*smoothstep(.55,1.,A.g)*(1.-water);                               // a thin sheen while the film drains
  float sea=mix(.25,.09,open_)+.07*A.a*(1.-open_)+.40*A.a*A.a*(.55+.45*open_)+.16*smoothstep(0.,.6,chop)*(.4+.6*open_);
  float f=A.b, thick=smoothstep(.62,.98,f), net=smoothstep(1.02-.95*f,1.30-.80*f,web+.12);
  v=mix(damp,sea,water)+(.62*thick+.36*net*(1.-thick)*smoothstep(.03,.35,f));`);
    return { step, draw(t, env) {
      field.send();
      draw(t, env, (u) => {
        gl.uniform1i(u("m"), 1);
        gl.uniform2f(u("cells"), cols, rows);
      });
    } };
  }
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
  function starlings(gl, w, h, ppc, random, close) {
    const cols = Math.ceil(w / PLATE), rows = Math.ceil(h / PLATE), sum = new Float32Array(cols * rows), soft = new Float32Array(cols * rows), pixels = new Uint8Array(cols * rows);
    const tex = texture(gl, gl.NEAREST), N = close ? 2600 : 3200, K = 7, DT = 1 / 30, span = Math.max(w, h * 1.3);
    const zoom = close ? Math.max(1.25, span / 760) : Math.max(0.55, span / 1250), V = close ? 58 : 80, NEAR = close ? 34 : 46, C = close ? 34 : 44, BOX = 900;
    const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), VX = new Float32Array(N), VY = new Float32Array(N), VZ = new Float32Array(N);
    const bank = new Float32Array(N), roll = new Float32Array(N).fill(9), delay = new Float32Array(N), nb = new Int16Array(N * K).fill(-1);
    const gx = Math.ceil(2 * BOX / C), gy = gx, gz = gx, head = new Int16Array(gx * gy * gz), next = new Int16Array(N), found = new Float32Array(K);
    const cell = (v) => Math.max(0, Math.min(gx - 1, (v + BOX) / C | 0));
    for (let i = 0;i < N; i++) {
      const a = random() * 6.2832, b = Math.acos(2 * random() - 1), r = Math.cbrt(random()) * (close ? 190 : 270);
      X[i] = 1.5 * r * Math.sin(b) * Math.cos(a);
      Y[i] = 0.6 * r * Math.cos(b);
      Z[i] = r * Math.sin(b) * Math.sin(a);
      VX[i] = V * 0.9;
      VY[i] = V * 0.1 * (random() - 0.5);
      VZ[i] = V * 0.3;
    }
    let clock = random() * 100, tick = 0, alarm = 5, lookX = 0, lookY = 0, goX = 0, goY = 0;
    function neighbours(i) {
      const cx = cell(X[i]), cy = cell(Y[i]), cz = cell(Z[i]), at = i * K;
      let n = 0, seen = 0;
      found.fill(Infinity);
      for (let k = 0;k < K; k++)
        nb[at + k] = -1;
      for (let c = 0;c < 27 && seen < 150; c++) {
        const o = ORDER[c], x = cx + o[0], y = cy + o[1], z = cz + o[2];
        if (x < 0 || y < 0 || z < 0 || x >= gx || y >= gy || z >= gz)
          continue;
        for (let j = head[(z * gy + y) * gx + x];j >= 0; j = next[j]) {
          if (j === i)
            continue;
          seen++;
          const dx = X[j] - X[i], dy = Y[j] - Y[i], dz = Z[j] - Z[i], d = dx * dx + dy * dy + dz * dz;
          if (d >= found[K - 1])
            continue;
          let k = K - 1;
          while (k > 0 && found[k - 1] > d) {
            found[k] = found[k - 1];
            nb[at + k] = nb[at + k - 1];
            k--;
          }
          found[k] = d;
          nb[at + k] = j;
          n++;
        }
      }
    }
    function move() {
      clock += DT;
      tick++;
      head.fill(-1);
      for (let i = 0;i < N; i++) {
        const c = (cell(Z[i]) * gy + cell(Y[i])) * gx + cell(X[i]);
        next[i] = head[c];
        head[c] = i;
      }
      for (let i = tick % 4;i < N; i += 4)
        neighbours(i);
      const home = close ? 260 : 420, mx = Math.sin(clock * 0.11), my = Math.cos(clock * 0.083), mz = Math.sin(clock * 0.067 + 2);
      let gxs = 0, gys = 0;
      if ((alarm -= DT) < 0) {
        alarm = 7 + 12 * random();
        let edge = 0, best = -Infinity;
        const a = random() * 6.2832, c = Math.cos(a), s = Math.sin(a);
        for (let i = 0;i < N; i++) {
          const q = X[i] * c + Y[i] * s;
          if (q > best) {
            best = q;
            edge = i;
          }
        }
        if (roll[edge] > 3) {
          roll[edge] = 0;
          delay[edge] = 0.12;
        }
      }
      for (let i = 0;i < N; i++) {
        let cx = 0, cy = 0, cz = 0, ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0, n = 0, wake = false;
        for (let k = i * K;k < i * K + K; k++) {
          const j = nb[k];
          if (j < 0)
            break;
          n++;
          const dx = X[j] - X[i], dy = Y[j] - Y[i], dz = Z[j] - Z[i], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.01;
          cx += dx;
          cy += dy;
          cz += dz;
          ax += VX[j];
          ay += VY[j];
          az += VZ[j];
          if (d < NEAR) {
            const p = (NEAR - d) / (NEAR * d);
            sx -= dx * p;
            sy -= dy * p;
            sz -= dz * p;
          }
          if (roll[j] > delay[j] && roll[j] < 0.5)
            wake = true;
        }
        if (n) {
          ax = ax / n - VX[i];
          ay = ay / n - VY[i];
          az = az / n - VZ[i];
          cx /= n;
          cy /= n;
          cz /= n;
        }
        const ox = X[i], oy = Y[i], oz = Z[i], out = Math.sqrt(ox * ox + oy * oy * 3 + oz * oz), lean = 30 * out / (home + out) + Math.max(0, out - home) * 0.1, len = out + 1;
        const wx = 15 * Math.sin(oy * 0.011 + clock * 0.23 + mx * 2) + 9 * Math.sin(oz * 0.017 - clock * 0.19), wy = 11 * Math.sin(ox * 0.01 - clock * 0.21 + my * 2) + 6 * Math.sin(oz * 0.014 + clock * 0.27), wz = 15 * Math.sin(ox * 0.012 + clock * 0.17 + mz * 2) + 8 * Math.sin(oy * 0.02 - clock * 0.25);
        gxs += ox;
        gys += oy;
        let fx = ax * 1.9 + cx * 0.7 + sx * 95 - lean * ox / len + wx, fy = ay * 1.9 + cy * 0.7 + sy * 95 - 1.7 * lean * oy / len + wy - VY[i] * 0.16, fz = az * 1.9 + cz * 0.7 + sz * 95 - lean * oz / len + wz;
        if (n < 3) {
          fx -= ox * 0.5;
          fy -= oy * 0.5;
          fz -= oz * 0.5;
        }
        const v = Math.sqrt(VX[i] * VX[i] + VY[i] * VY[i] + VZ[i] * VZ[i]) + 0.01, along = (fx * VX[i] + fy * VY[i] + fz * VZ[i]) / (v * v);
        fx -= along * VX[i];
        fy -= along * VY[i];
        fz -= along * VZ[i];
        const f = Math.sqrt(fx * fx + fy * fy + fz * fz), most = 130, q = f > most ? most / f : 1;
        bank[i] += (Math.min(1, f / 95) - bank[i]) * 0.1;
        fy += bank[i] * 5;
        VX[i] += fx * q * DT + (random() - 0.5) * 2.4;
        VY[i] += fy * q * DT + (random() - 0.5) * 1.6;
        VZ[i] += fz * q * DT + (random() - 0.5) * 2.4;
        const u = (V + (v - V) * 0.9) / (Math.sqrt(VX[i] * VX[i] + VY[i] * VY[i] + VZ[i] * VZ[i]) + 0.01);
        VX[i] *= u;
        VY[i] *= u;
        VZ[i] *= u;
        X[i] += VX[i] * DT;
        Y[i] += VY[i] * DT;
        Z[i] += VZ[i] * DT;
        roll[i] += DT;
        if (wake && roll[i] > 4) {
          roll[i] = 0;
          delay[i] = 0.11 + 0.09 * random();
        }
      }
      const tx = gxs / N, ty = gys / N, k = close ? 1.1 : 0.1;
      goX += ((tx - lookX) * k - goX) * DT * 1.6;
      goY += ((ty - lookY) * k - goY) * DT * 1.6;
      lookX += goX * DT;
      lookY += goY * DT;
    }
    const spread = (x, y, v) => {
      x = x / PLATE - 0.5;
      y = y / PLATE - 0.5;
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      if (ix < 0 || iy < 0 || ix >= cols - 1 || iy >= rows - 1)
        return;
      const o = iy * cols + ix;
      sum[o] += (1 - fx) * (1 - fy) * v;
      sum[o + 1] += fx * (1 - fy) * v;
      sum[o + cols] += (1 - fx) * fy * v;
      sum[o + cols + 1] += fx * fy * v;
    };
    for (let i = 0;i < 240; i++)
      move();
    let owed = 0;
    const MORE = close ? 7 : 4, own = Float32Array.from({ length: N }, random);
    const draw = plates(gl, "uniform sampler2D m; uniform vec2 flock, look;", `
  float n=texture2D(m,(floor(a/P)+.5)/flock).r;
  v=.11+.10*noise((a+look)*.0028+vec2(t*.02,-t*.015))+.05*smoothstep(0.,1.,a.y/scene.y)+.84*n;`);
    return {
      step(dt) {
        owed = Math.min(owed + dt, 0.1);
        while (owed >= DT - 0.0001) {
          move();
          owed -= DT;
        }
      },
      draw(t, env) {
        sum.fill(0);
        for (let i = 0;i < N; i++) {
          const r = roll[i], turned = r < 0.75 ? Math.sin(Math.PI * r / 0.75) ** 2 : 0, far = zoom * (1 + Z[i] / 1500), v = (0.34 + 0.55 * bank[i] + 1.15 * turned) * (1 + Z[i] / 1500);
          const x = w / 2 + (X[i] - lookX) * far, y = h * 0.5 + (Y[i] - lookY) * far;
          spread(x, y, v);
          if (x > -60 && y > -60 && x < w + 60 && y < h + 60)
            for (let k = 0;k < MORE; k++) {
              const j = nb[i * K + k % K];
              if (j >= 0) {
                const q = 0.22 + 0.56 * ((k * 0.618 + own[i]) % 1), side = ((k * 0.383 + own[i] * 3) % 1 - 0.5) * 16 * zoom;
                spread(x + (X[j] - X[i]) * far * q + side, y + (Y[j] - Y[i]) * far * q - side * 0.6, v * 0.8);
              }
            }
        }
        const k = close ? 1.35 : 1.25;
        for (let i = 0;i < sum.length; i++) {
          soft[i] += (sum[i] * k - soft[i]) * 0.42;
          pixels[i] = 255 * (1 - Math.exp(-soft[i] * 0.23));
        }
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, cols, rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, pixels);
        draw(t, env, (u) => {
          gl.uniform1i(u("m"), 0);
          gl.uniform2f(u("flock"), cols, rows);
          gl.uniform2f(u("look"), lookX * zoom * 0.5, lookY * zoom * 0.5);
        });
      },
      birds: { X, Y, Z, N, roll }
    };
  }
  var ORDER = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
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
  function ashes(gl, w, h) {
    const K = 6, W = Math.ceil(w / K), H = Math.ceil(h / K), small = program(gl, `${HEAD}
mat2 turn(float a){ float c=cos(a), q=sin(a); return mat2(c,-q,q,c); }
float cloud(vec2 p){ return .42*noise(turn(.7)*p)+.28*noise(turn(1.9)*p*1.6+7.)+.18*noise(turn(2.7)*p*3.1+3.)+.12*noise(turn(.3)*p*6.+11.); }
void main(){ vec2 p=here()*.0042, bend=vec2(cloud(p*.8+vec2(t*.03,0.)),cloud(p*.8+vec2(5.,t*.035)))-.5;
  gl_FragColor=vec4(clamp((cloud(p*vec2(.8,1.)+bend*1.7+vec2(-t*.045,t*.05))-.2)/.6+(hash(gl_FragCoord.xy+fract(t)*60.)-.5)/255.,0.,1.),noise(p*.5+t*.01),0.,1.); }`);
    const tex = texture(gl, gl.LINEAR), fb = gl.createFramebuffer(), quad = gl.createBuffer();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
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
      gl.useProgram(small.p);
      common(gl, small.u, { ...env, ppc: 1 / K }, t);
      gl.uniform1f(small.u("tall"), H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, W, H);
      gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      draw(t, env, (u) => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(u("m"), 0);
        gl.uniform2f(u("room"), W * K, H * K);
      });
    } };
  }
  function dust(gl, w, h, ppc, random) {
    const blow = air(w, h, random, { base: 5, gusts: 3, push: 34, swirl: 95, size: 130 }), N = Math.round(Math.min(9000, Math.max(1100, w * h / 210))), F = 5, data = new Float32Array(N * F);
    const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), VX = new Float32Array(N), VY = new Float32Array(N), own = new Float32Array(N), A = 40, W = w + 2 * A, H = h + 2 * A;
    for (let i = 0;i < N; i++) {
      X[i] = random() * W;
      Y[i] = random() * H;
      Z[i] = random() ** 3.2;
      own[i] = random();
    }
    let clock = 0;
    function step(dt) {
      blow.step(dt);
      clock += dt;
      for (let i = 0;i < N; i++) {
        const k = 0.65 + 1.5 * Z[i], q = own[i] * 40, x = X[i], y = Y[i], keep = 1 - dt * (3.2 - 1.6 * own[i]);
        const wx = blow.x(x, y) * k + 5 * Math.sin(clock * (0.5 + own[i]) + q), wy = blow.y(x, y) * k + 5 * Math.cos(clock * (0.4 + own[i] * 0.8) + q * 1.7) + 1.4;
        VX[i] = wx + (VX[i] - wx) * keep;
        VY[i] = wy + (VY[i] - wy) * keep;
        X[i] = (x + VX[i] * dt + W) % W;
        Y[i] = (y + VY[i] * dt + H) % H;
      }
    }
    for (let i = 0;i < 200; i++)
      blow.step(1 / 30);
    const LIGHT = `float light(vec2 s, vec2 room, float t){ float q=(s.x*.80-s.y*.60)/max(room.x,room.y); return .34+.62*exp(-pow((q-.20-.03*sin(t*.05))*4.2,2.))+.24*exp(-pow((q+.24)*6.,2.)); }`;
    const back = screen(gl, `${LIGHT} void main(){ vec2 s=here(); show(metal(.05+.24*light(s,scene,t)*(.8+.4*noise(s*.003+vec2(t*.02,-t*.015))))); }`);
    const motes = program(gl, `${HEAD}varying vec3 a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(metal(a.x),a.y*smoothstep(1.,1.-a.z,d)); }`, `
precision highp float; attribute vec2 q; attribute vec3 own; varying vec3 a; uniform vec2 scene; uniform float ppc, t; ${LIGHT}
void main(){ float z=own.x, l=light(q,scene,t), tumble=.5+.5*sin(t*(.5+1.7*own.y)+own.z*40.), near=smoothstep(.45,1.,z);
  a=vec3(.52+.55*l*(.55+.45*tumble),min(1.,(.40+.80*tumble*tumble)*l*1.5)*mix(1.,.24,near),mix(.55,.95,near));
  gl_Position=vec4(q.x/scene.x*2.-1.,1.-q.y/scene.y*2.,0.,1.); gl_PointSize=(1.9+2.4*z+12.*near*near+1.1*own.y)*ppc; }`);
    gl.useProgram(motes.p);
    const buffer = gl.createBuffer(), at = gl.getAttribLocation(motes.p, "own");
    return { step, draw(t, env) {
      back(t, env);
      for (let i = 0;i < N; i++) {
        const o = i * F;
        data[o] = X[i] - A;
        data[o + 1] = Y[i] - A;
        data[o + 2] = Z[i];
        data[o + 3] = own[i];
        data[o + 4] = own[i] * 7.31 % 1;
      }
      gl.useProgram(motes.p);
      common(gl, motes.u, env, t);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, F * 4, 0);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 3, gl.FLOAT, false, F * 4, 8);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, N);
      gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(at);
    } };
  }
  function rock(gl, w, h, ppc) {
    const k = Math.min(ppc, Math.sqrt(2600000 / (w * h))), W = Math.round(w * k), H = Math.round(h * k);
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
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(carve.p);
    gl.uniform1f(carve.u("ppc"), k);
    gl.uniform1f(carve.u("tall"), H);
    gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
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
    return { still: true, step() {}, draw: (t, env) => draw(t, env, (u) => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(u("m"), 0);
    }) };
  }
  var ARTS = {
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
    hall: { set: "Still", name: "Hall", say: "A huge quiet hall. Drawn once.", make: hall }
  };

  // src/metal-art/index.ts
  var rgb = (hex) => parseHex(hex).map((c) => c / 255);
  var MAX_STEP_S = 1 / 20;
  function artMetal(id) {
    const { background, sheen, ramp, spots } = metalTheme(id);
    return { bg: rgb(background), sheen: rgb(sheen), low: rgb(ramp[0]), high: rgb(ramp[1]), glint: rgb(spots[0].color) };
  }
  function mountMetalArt(host, options = {}) {
    let art = options.art ?? "wind";
    let metal = options.metal ?? "steel";
    const settleMs = options.settleMs ?? 180000;
    const crossfadeMs = options.crossfadeMs ?? 400;
    const stage = document.createElement("div");
    stage.setAttribute("aria-hidden", "true");
    stage.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict";
    host.appendChild(stage);
    let current = null;
    const leaving = new Map;
    let colours = artMetal(metal);
    let clock = 0;
    let lastT = null;
    let wakeAt = null;
    let speed = 0;
    let speedFrom = 0;
    const drop = (piece) => {
      piece.canvas.remove();
      piece.gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    function create() {
      const { width, height } = sceneExtent({ width: Math.max(host.clientWidth, current?.width ?? 0), height: Math.max(host.clientHeight, current?.height ?? 0) }, { width: window.screen?.width || 0, height: window.screen?.height || 0 });
      const ppc = Math.min(3, window.devicePixelRatio || 1);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * ppc);
      canvas.height = Math.round(height * ppc);
      canvas.style.cssText = `position:absolute;left:0;top:0;width:${width}px;height:${height}px`;
      const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
      if (!gl)
        return null;
      try {
        const made = ARTS[art].make(gl, width, height, ppc, createRng(deriveSeed(options.seed ?? 1, 91)));
        return { made, canvas, gl, width, height, ppc, shown: "" };
      } catch (error) {
        console.warn("metal art: this browser cannot draw it", error);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return null;
      }
    }
    const paint = (piece, dt) => {
      if (piece.made.still && piece.shown === metal)
        return;
      piece.shown = metal;
      if (dt > 0)
        piece.made.step(dt);
      piece.made.draw(clock, { metal: colours, width: piece.width, height: piece.height, ppc: piece.ppc });
    };
    const scheduler = createScheduler({
      updateHz: options.maxFps ?? 30,
      framePaced: { maxFps: options.maxFps ?? 30 },
      settleMs: settleMs > 0 ? settleMs + EASE_OUT_MS : Infinity,
      reducedMotion: options.reducedMotion ?? "system",
      pauseOnBlur: false,
      onFrame(t) {
        if (wakeAt === null)
          wakeAt = t;
        speed = artSpeed(t - wakeAt, speedFrom, settleMs > 0 ? settleMs / 1000 : Infinity);
        const dt = lastT === null ? 0 : Math.min(MAX_STEP_S, Math.max(0, t - lastT)) * speed;
        lastT = t;
        clock += dt;
        for (const piece of leaving.keys())
          paint(piece, dt);
        if (current)
          paint(current, dt);
      },
      onStill() {
        lastT = null;
        if (current)
          paint(current, 0);
      },
      isFinished: () => leaving.size === 0 && (!current || current.made.still === true)
    });
    const wake = () => {
      speedFrom = speed;
      wakeAt = null;
      scheduler.wake();
    };
    function show(fadeMs) {
      const old = current;
      current = create();
      if (current) {
        const { canvas } = current;
        stage.appendChild(canvas);
        paint(current, 0);
        if (fadeMs > 0) {
          canvas.style.opacity = "0";
          canvas.offsetWidth;
          canvas.style.transition = `opacity ${fadeMs}ms linear`;
          canvas.style.opacity = "1";
        }
      }
      if (old) {
        if (fadeMs > 0 && current)
          leaving.set(old, setTimeout(() => {
            leaving.delete(old);
            drop(old);
          }, fadeMs + 50));
        else
          drop(old);
      }
      wake();
    }
    const fadeMs = () => scheduler.getState().reducedMotion ? 0 : crossfadeMs;
    const observer = new ResizeObserver(() => {
      if (current && (host.clientWidth > current.width || host.clientHeight > current.height))
        show(0);
    });
    observer.observe(host);
    stage.style.background = metalTheme(metal).background;
    scheduler.start();
    show(0);
    return {
      setArt(next) {
        if (next === art || !(next in ARTS))
          return;
        art = next;
        show(fadeMs());
      },
      setMetal(next) {
        metal = next;
        colours = artMetal(next);
        stage.style.background = metalTheme(next).background;
        wake();
        scheduler.renderNow();
        if (current)
          paint(current, 0);
      },
      wake,
      unmount() {
        scheduler.dispose();
        observer.disconnect();
        for (const [piece, timer] of leaving) {
          clearTimeout(timer);
          drop(piece);
        }
        leaving.clear();
        if (current)
          drop(current);
        current = null;
        stage.remove();
      }
    };
  }

  // src/starter.ts
  globalThis.IdleMotion = { ARTS, IDLE_LIBRARY, METAL_RAMPS, mountIdleScreen, mountMetalArt };
})();
