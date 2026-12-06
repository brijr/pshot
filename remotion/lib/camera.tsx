import type React from "react";
import { GLIDE, type SpringConfig, type Track, value } from "./spring";
import type { Point } from "./cursor";
import type { Rect } from "./stretch";

/**
 * Camera rig: frame a rectangle of the scene (in scene px) so it fills the viewport, and spring between
 * framings. Zoom springs in log space so pushing in and pulling out feel equally paced.
 *
 * Framings are resolved against the actual viewport, so the same script works at 16:9, 16:10 and 1:1.
 *
 * Never put `will-change: transform` on the camera container: Chrome would rasterize the scene once
 * and scale the bitmap, and text would go soft at every zoom level.
 */
export type Framing = Rect & { pad?: number };
export type CameraScript = {
  from: Framing;
  keys: Array<{ at: number; to: Framing; spring?: SpringConfig }>;
  loop?: number;
};
export type Viewport = { width: number; height: number };
export type CameraState = { cx: number; cy: number; scale: number };

export function frame(f: Framing, vp: Viewport): CameraState {
  const pad = f.pad ?? 0.06;
  const scale = Math.min(vp.width / (f.w * (1 + 2 * pad)), vp.height / (f.h * (1 + 2 * pad)));
  return { cx: f.x + f.w / 2, cy: f.y + f.h / 2, scale };
}

export function cameraAt(t: number, s: CameraScript, vp: Viewport): CameraState {
  const keys = [...s.keys].sort((a, b) => a.at - b.at).map((k) => ({ at: k.at, spring: k.spring ?? GLIDE, ...frame(k.to, vp) }));
  const start = frame(s.from, vp);
  const mk = (pick: (c: CameraState) => number): Track => ({
    from: pick(start),
    loop: s.loop,
    keys: keys.map((k) => ({ at: k.at, to: pick(k), spring: k.spring })),
  });
  return {
    cx: value(mk((c) => c.cx), t),
    cy: value(mk((c) => c.cy), t),
    scale: Math.exp(value(mk((c) => Math.log(c.scale)), t)),
  };
}

/** Scene point → viewport point. Use it to draw screen-space overlays (the cursor) over the camera. */
export function project(p: Point, cam: CameraState, vp: Viewport): Point {
  return { x: (p.x - cam.cx) * cam.scale + vp.width / 2, y: (p.y - cam.cy) * cam.scale + vp.height / 2 };
}

export const Camera: React.FC<{ cam: CameraState; vp: Viewport; children: React.ReactNode }> = ({ cam, vp, children }) => (
  <div
    style={{
      position: "absolute",
      left: 0,
      top: 0,
      transformOrigin: "0 0",
      transform: `translate(${vp.width / 2 - cam.cx * cam.scale}px, ${vp.height / 2 - cam.cy * cam.scale}px) scale(${cam.scale})`,
    }}
  >
    {children}
  </div>
);
