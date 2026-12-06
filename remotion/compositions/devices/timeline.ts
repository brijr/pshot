import type { CameraScript, Framing } from "../../lib/camera";
import { durationInFrames, framesPerBeat } from "../../lib/beats";
import { GLIDE } from "../../lib/spring";
import { grid } from "./beats";

export const L = durationInFrames(grid);
export const FPB = framesPerBeat(grid);
const b = (n: number) => n * FPB;

/** Desktop + mobile paired composition geometry in scene CSS px. */
export const DESKTOP = { x: 100, y: 120, w: 1120, h: 700, r: 16 };
export const MOBILE = { x: 1060, y: 210, w: 320, h: 660, r: 40 };

export const HERO: Framing = {
  x: DESKTOP.x,
  y: DESKTOP.y,
  w: MOBILE.x + MOBILE.w - DESKTOP.x,
  h: MOBILE.y + MOBILE.h - DESKTOP.y,
  pad: 0.08,
};

export const cameraScript: CameraScript = {
  from: HERO,
  loop: L,
  keys: [
    { at: b(1.0), to: { x: DESKTOP.x, y: DESKTOP.y, w: DESKTOP.w * 0.88, h: DESKTOP.h * 0.88, pad: 0.05 }, spring: GLIDE },
    { at: b(3.0), to: { x: MOBILE.x - 40, y: MOBILE.y - 10, w: MOBILE.w + 80, h: MOBILE.h * 0.72, pad: 0.08 }, spring: GLIDE },
    { at: b(5.0), to: { x: MOBILE.x - 40, y: MOBILE.y + MOBILE.h * 0.24, w: MOBILE.w + 80, h: MOBILE.h * 0.72, pad: 0.08 }, spring: GLIDE },
    { at: b(6.0), to: HERO, spring: GLIDE },
  ],
};
