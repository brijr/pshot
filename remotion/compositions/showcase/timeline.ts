import type { CameraScript, Framing } from "../../lib/camera";
import type { CursorScript } from "../../lib/cursor";
import { durationInFrames, framesPerBeat } from "../../lib/beats";
import { GLIDE, SPRING, track, value } from "../../lib/spring";
import { grid } from "./beats";

export const L = durationInFrames(grid);
export const FPB = framesPerBeat(grid);
const b = (n: number) => n * FPB;

export const CARD = { x: 160, y: 120, w: 1280, h: 800, r: 16 };
export const WIDE: Framing = { x: CARD.x, y: CARD.y, w: CARD.w, h: CARD.h, pad: 0.085 };

export type FocusNorm = [number, number, number, number]; // [x, y, w, h] in 0..1 of CARD

const DEFAULT_FOCUSES: [FocusNorm, FocusNorm, FocusNorm] = [
  [0.02, 0.22, 0.68, 0.56],
  [0.02, 0.22, 0.72, 0.56],
  [0.02, 0.22, 0.68, 0.56],
];

export function focusFraming(norm: FocusNorm): Framing {
  const [nx, ny, nw, nh] = norm;
  return {
    x: CARD.x + CARD.w * nx,
    y: CARD.y + CARD.h * ny,
    w: CARD.w * Math.max(0.25, nw),
    h: CARD.h * Math.max(0.25, nh),
    pad: 0.05,
  };
}

export function buildCameraScript(focuses?: (FocusNorm | undefined)[]): CameraScript {
  const f0 = focusFraming(focuses?.[0] ?? DEFAULT_FOCUSES[0]);
  const f1 = focusFraming(focuses?.[1] ?? DEFAULT_FOCUSES[1]);
  const f2 = focusFraming(focuses?.[2] ?? DEFAULT_FOCUSES[2]);
  return {
    from: WIDE,
    loop: L,
    keys: [
      { at: b(1.0), to: f0, spring: GLIDE },
      { at: b(3.0), to: WIDE, spring: GLIDE },
      { at: b(4.0), to: f1, spring: GLIDE },
      { at: b(6.0), to: WIDE, spring: GLIDE },
      { at: b(7.0), to: f2, spring: GLIDE },
      { at: b(9.0), to: WIDE, spring: GLIDE },
    ],
  };
}

export function buildCursorScript(focuses?: (FocusNorm | undefined)[]): CursorScript {
  const pt = (norm: FocusNorm) => ({
    x: CARD.x + CARD.w * (norm[0] + norm[2] * 0.58),
    y: CARD.y + CARD.h * (norm[1] + norm[3] * 0.56),
  });
  const home = { x: CARD.x + CARD.w - 110, y: CARD.y + CARD.h - 90 };
  const p0 = pt(focuses?.[0] ?? DEFAULT_FOCUSES[0]);
  const p1 = pt(focuses?.[1] ?? DEFAULT_FOCUSES[1]);
  const p2 = pt(focuses?.[2] ?? DEFAULT_FOCUSES[2]);
  return {
    home,
    loop: L,
    moves: [
      { at: b(1.15), ...p0, spring: SPRING },
      { at: b(4.15), ...p1, spring: SPRING },
      { at: b(7.15), ...p2, spring: SPRING },
      { at: b(10.0), ...home, spring: GLIDE },
    ],
  };
}

/** Continuous slide index track (0 → 1 → 2 → 0) with crisp spring transitions on beats 3, 6, 9. */
export const slideTrack = track(
  0,
  [
    [b(3.15), 1, { duration: 28, bounce: 0.04 }],
    [b(6.15), 2, { duration: 28, bounce: 0.04 }],
    [b(9.15), 0, { duration: 30, bounce: 0.04 }],
  ],
  { loop: L },
);

export const defaultCameraScript = buildCameraScript();
export const defaultCursorScript = buildCursorScript();
export const slideProgress = (frame: number) => value(slideTrack, frame);
