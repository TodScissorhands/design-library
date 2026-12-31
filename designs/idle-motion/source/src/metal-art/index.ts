/**
 * Mounts one piece of metal art (arts.js) in an element, with the same behaviour as the idle
 * screen (ambient/idle): one canvas as large as the screen, so a resize only reveals more; one
 * scheduler that draws at most `maxFps` frames, eases to a stop after `settleMs` without
 * `wake()`, and draws nothing while the page is hidden. Under reduced motion it draws one frame.
 *
 *   const art = mountMetalArt(element, { art: "wind", metal: "steel" });
 *   art.setArt("dust"); art.setMetal("gold"); art.wake(); art.unmount();
 *
 * The element must be positioned. Without WebGL it shows the metal's darkest colour.
 */
import { parseHex } from "../ambient/core/palette";
import { createRng, deriveSeed } from "../ambient/core/rng";
import { createScheduler, type ReducedMotionMode } from "../ambient/core/scheduler";
import { metalTheme, type MetalId } from "../ambient/core/themes";
import { artSpeed, EASE_OUT_MS } from "../ambient/idle";
import { sceneExtent } from "../ambient/idle/frame";
import { ARTS, type Art, type ArtId, type ArtMetal } from "./arts.js";

export { ARTS, type ArtId } from "./arts.js";

export interface MetalArtOptions {
  art?: ArtId;
  metal?: MetalId;
  seed?: number;
  maxFps?: number;
  settleMs?: number;
  crossfadeMs?: number;
  reducedMotion?: ReducedMotionMode;
}

export interface MetalArt {
  setArt(art: ArtId): void;
  setMetal(metal: MetalId): void;
  /** Call on input: restarts the settle period and eases the motion back in. */
  wake(): void;
  unmount(): void;
}

const rgb = (hex: string) => parseHex(hex).map((c) => c / 255);
/** Longest step in seconds, so a pause never makes the art jump. */
const MAX_STEP_S = 1 / 20;

function artMetal(id: MetalId): ArtMetal {
  const { background, sheen, ramp, spots } = metalTheme(id);
  return { bg: rgb(background), sheen: rgb(sheen), low: rgb(ramp[0]), high: rgb(ramp[1]), glint: rgb(spots[0].color) };
}

type Piece = { made: Art; canvas: HTMLCanvasElement; gl: WebGLRenderingContext; width: number; height: number; ppc: number; shown: string };

export function mountMetalArt(host: HTMLElement, options: MetalArtOptions = {}): MetalArt {
  let art: ArtId = options.art ?? "wind";
  let metal: MetalId = options.metal ?? "steel";
  const settleMs = options.settleMs ?? 180_000;
  const crossfadeMs = options.crossfadeMs ?? 400;

  const stage = document.createElement("div");
  stage.setAttribute("aria-hidden", "true");
  stage.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict";
  host.appendChild(stage);

  let current: Piece | null = null;
  const leaving = new Map<Piece, ReturnType<typeof setTimeout>>();
  let colours = artMetal(metal);
  let clock = 0;
  let lastT: number | null = null;
  let wakeAt: number | null = null;
  let speed = 0;
  let speedFrom = 0;

  const drop = (piece: Piece) => {
    piece.canvas.remove();
    piece.gl.getExtension("WEBGL_lose_context")?.loseContext();
  };

  function create(): Piece | null {
    const { width, height } = sceneExtent(
      { width: Math.max(host.clientWidth, current?.width ?? 0), height: Math.max(host.clientHeight, current?.height ?? 0) },
      { width: window.screen?.width || 0, height: window.screen?.height || 0 },
    );
    const ppc = Math.min(3, window.devicePixelRatio || 1);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * ppc);
    canvas.height = Math.round(height * ppc);
    canvas.style.cssText = `position:absolute;left:0;top:0;width:${width}px;height:${height}px`;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
    if (!gl) return null;
    try {
      const made = ARTS[art].make(gl, width, height, ppc, createRng(deriveSeed(options.seed ?? 1, 91)));
      return { made, canvas, gl, width, height, ppc, shown: "" };
    } catch (error) {
      console.warn("metal art: this browser cannot draw it", error);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return null;
    }
  }

  const paint = (piece: Piece, dt: number) => {
    if (piece.made.still && piece.shown === metal) return; // a still is drawn once per metal
    piece.shown = metal;
    if (dt > 0) piece.made.step(dt);
    piece.made.draw(clock, { metal: colours, width: piece.width, height: piece.height, ppc: piece.ppc });
  };

  const scheduler = createScheduler({
    updateHz: options.maxFps ?? 30,
    framePaced: { maxFps: options.maxFps ?? 30 },
    settleMs: settleMs > 0 ? settleMs + EASE_OUT_MS : Infinity,
    reducedMotion: options.reducedMotion ?? "system",
    pauseOnBlur: false,
    onFrame(t) {
      if (wakeAt === null) wakeAt = t;
      speed = artSpeed(t - wakeAt, speedFrom, settleMs > 0 ? settleMs / 1000 : Infinity);
      const dt = lastT === null ? 0 : Math.min(MAX_STEP_S, Math.max(0, t - lastT)) * speed;
      lastT = t;
      clock += dt;
      for (const piece of leaving.keys()) paint(piece, dt);
      if (current) paint(current, dt);
    },
    onStill() {
      lastT = null;
      if (current) paint(current, 0);
    },
    isFinished: () => leaving.size === 0 && (!current || current.made.still === true),
  });

  const wake = () => {
    speedFrom = speed;
    wakeAt = null;
    scheduler.wake();
  };

  /** Builds the chosen art and fades it in over the one shown (`fadeMs` 0: at once). */
  function show(fadeMs: number) {
    const old = current;
    current = create();
    if (current) {
      const { canvas } = current;
      stage.appendChild(canvas);
      paint(current, 0);
      if (fadeMs > 0) {
        canvas.style.opacity = "0";
        void canvas.offsetWidth;
        canvas.style.transition = `opacity ${fadeMs}ms linear`;
        canvas.style.opacity = "1";
      }
    }
    if (old) {
      if (fadeMs > 0 && current) leaving.set(old, setTimeout(() => { leaving.delete(old); drop(old); }, fadeMs + 50));
      else drop(old);
    }
    wake();
  }
  const fadeMs = () => (scheduler.getState().reducedMotion ? 0 : crossfadeMs);

  // Only an element larger than the scene needs a new canvas.
  const observer = new ResizeObserver(() => {
    if (current && (host.clientWidth > current.width || host.clientHeight > current.height)) show(0);
  });
  observer.observe(host);

  stage.style.background = metalTheme(metal).background;
  scheduler.start();
  show(0);

  return {
    setArt(next) {
      if (next === art || !(next in ARTS)) return;
      art = next;
      show(fadeMs());
    },
    setMetal(next) {
      metal = next;
      colours = artMetal(next);
      stage.style.background = metalTheme(next).background;
      wake();
      scheduler.renderNow();
      if (current) paint(current, 0);
    },
    wake,
    unmount() {
      scheduler.dispose();
      observer.disconnect();
      for (const [piece, timer] of leaving) { clearTimeout(timer); drop(piece); }
      leaving.clear();
      if (current) drop(current);
      current = null;
      stage.remove();
    },
  };
}
