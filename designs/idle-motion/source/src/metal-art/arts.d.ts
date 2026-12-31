/** Metal colours as RGB 0 to 1, dark to light. */
export interface ArtMetal { bg: number[]; sheen: number[]; low: number[]; high: number[]; glint: number[] }
export interface ArtEnv { metal: ArtMetal; width: number; height: number; ppc: number }
export interface Art {
  /** Drawn once per size and metal; `step` does nothing. */
  still?: boolean;
  step(dt: number): void;
  draw(t: number, env: ArtEnv): void;
}
export type ArtId = "wind" | "clouds" | "near" | "wide" | "beach" | "ruffled" | "night" | "dust" | "ashes" | "rock" | "hall";
export const ARTS: Record<ArtId, {
  set: string; name: string; say: string;
  make(gl: WebGLRenderingContext, width: number, height: number, ppc: number, random: () => number): Art;
}>;
