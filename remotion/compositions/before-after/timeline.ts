import type { CameraScript } from "../../lib/camera";
import type { CursorScript } from "../../lib/cursor";
import { durationInFrames, framesPerBeat } from "../../lib/beats";
import { GLIDE, SPRING, track, value } from "../../lib/spring";
import { grid } from "./beats";

export const L = durationInFrames(grid);
export const FPB = framesPerBeat(grid);
const b = (n: number) => n * FPB;

/** Scene geometry (in scene CSS px; camera scales cleanly to 16:9, 16:10, and 1:1). */
export const CARD = { x: 160, y: 120, w: 1280, h: 800, r: 16 };
export const HANDLE_Y = CARD.y + CARD.h * 0.5;

const splitX = (ratio: number) => CARD.x + CARD.w * ratio;

export const cameraScript: CameraScript = {
  from: { x: CARD.x, y: CARD.y, w: CARD.w, h: CARD.h, pad: 0.08 },
  loop: L,
  keys: [
    { at: b(1.1), to: { x: CARD.x, y: CARD.y, w: CARD.w, h: CARD.h, pad: 0.055 }, spring: GLIDE },
    { at: b(6.4), to: { x: CARD.x, y: CARD.y, w: CARD.w, h: CARD.h, pad: 0.08 }, spring: GLIDE },
  ],
};

/**
 * Split position (0..1): 0.5 = center, 0.14 = mostly After visible, 0.86 = mostly Before visible.
 * Cursor drags the handle directly so pointer and divider move in exact lockstep.
 */
export const splitTrack = track(
  0.5,
  [
    [b(2.0), 0.06, { duration: 42, bounce: 0.04 }],
    [b(4.0), 0.94, { duration: 46, bounce: 0.04 }],
    [b(6.0), 0.5, { duration: 38, bounce: 0.05 }],
  ],
  { loop: L },
);

export const cursorScript: CursorScript = {
  home: { x: splitX(0.5) + 210, y: HANDLE_Y + 135 },
  loop: L,
  moves: [
    { at: b(1.0), x: splitX(0.5), y: HANDLE_Y, spring: SPRING },
    { at: b(2.0), x: splitX(0.06), y: HANDLE_Y, spring: { duration: 42, bounce: 0.04 } },
    { at: b(4.0), x: splitX(0.94), y: HANDLE_Y, spring: { duration: 46, bounce: 0.04 } },
    { at: b(6.0), x: splitX(0.5), y: HANDLE_Y, spring: { duration: 38, bounce: 0.05 } },
    { at: b(6.75), x: splitX(0.5) + 210, y: HANDLE_Y + 135, spring: GLIDE },
  ],
  drags: [{ down: b(1.75), up: b(6.55) }],
};

export const splitAt = (frame: number) => value(splitTrack, frame);
export const dragDownFrames = [b(1.75)];
