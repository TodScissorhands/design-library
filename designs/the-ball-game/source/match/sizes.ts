/**
 * The sizes and the data that the match scene expects. Written for this library, so that
 * the scene builds without the rest of the game. Ten units are one metre.
 */

export const Pitch = {
    WIDTH: 1050,
    HEIGHT: 680,
    /** Space round the pitch. Positions are measured from its top left corner, with y down. */
    MARGIN_X: 120,
    MARGIN_Y: 80,
    GOAL_OPENING: 120,
    GOAL_DEPTH: 50,
} as const;

/** Speeds are in units a second, and slowing in units a second squared. */
export const BALL = { RADIUS: 10, SLOWING: 60 } as const;
export const PLAYER = { RADIUS: 15, SLOWING: 1200 } as const;

export type Team = "RED" | "BLUE";
export const TEAM_NAMES: Record<Team, string> = { RED: "Orange", BLUE: "Blue" };

interface Moving {
    x: number;
    y: number;
    vx: number;
    vy: number;
}

export interface MatchSnapshot {
    players: (Moving & { id: string; team: Team })[];
    ball: Moving;
    /** left is orange, right is blue. */
    score: { left: number; right: number };
    goalLimit: number;
    durationSeconds: number;
    remainingSeconds: number;
    /** Movement only carries on between snapshots while this is PLAYING. */
    phase: "PLAYING" | "GOAL_SCORED" | "RESETTING" | "FINISHED";
    /** Evens out snapshots that arrive late. */
    serverTimeMs?: number;
}
