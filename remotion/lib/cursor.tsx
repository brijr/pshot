import type React from "react";
import { SPRING, type SpringConfig, springProgress, type Track, value, velocity } from "./spring";

/**
 * Cursor driver: a pointer that glides between targets on springs, presses and releases for real
 * clicks, and stays pressed through drags. Pure function of the frame.
 *
 * `y` runs on a slightly slower spring than `x`, which bends straight moves into the gentle arc a hand
 * makes. Clicks squash the pointer (press ~7 frames, then release).
 */
export type Point = { x: number; y: number };
export type CursorScript = {
  home: Point;
  moves: Array<{ at: number; spring?: SpringConfig } & Point>;
  /** Frames where a click starts (press), released `hold` frames later. */
  clicks?: number[];
  /** Pressed from `down` to `up`; the moves in between are the drag path. */
  drags?: Array<{ down: number; up: number }>;
  hold?: number;
  loop?: number;
};

const PRESS: SpringConfig = { duration: 6, bounce: 0 };
const RELEASE: SpringConfig = { duration: 14, bounce: 0.1 };

function tracks(s: CursorScript) {
  const moves = [...s.moves].sort((a, b) => a.at - b.at);
  const x: Track = { from: s.home.x, loop: s.loop, keys: moves.map((m) => ({ at: m.at, to: m.x, spring: m.spring ?? SPRING })) };
  const y: Track = {
    from: s.home.y,
    loop: s.loop,
    keys: moves.map((m) => {
      const cfg = m.spring ?? SPRING;
      return { at: m.at, to: m.y, spring: { ...cfg, duration: cfg.duration * 1.15 } };
    }),
  };
  const hold = s.hold ?? 7;
  const presses = [
    ...(s.clicks ?? []).map((at) => ({ down: at, up: at + hold })),
    ...(s.drags ?? []),
  ].sort((a, b) => a.down - b.down);
  const pressed: Track = {
    from: 0,
    loop: s.loop,
    keys: presses.flatMap((p) => [
      { at: p.down, to: 1, spring: PRESS },
      { at: p.up, to: 0, spring: RELEASE },
    ]),
  };
  return { x, y, pressed };
}

export function cursorAt(frame: number, s: CursorScript) {
  const t = tracks(s);
  const pressed = value(t.pressed, frame);
  return {
    x: value(t.x, frame),
    y: value(t.y, frame),
    vx: velocity(t.x, frame),
    vy: velocity(t.y, frame),
    pressed,
    scale: 1 - 0.14 * pressed,
  };
}

/**
 * Direct manipulation: while the pointer is held, the value follows the pointer (`map` turns pointer
 * travel since `down` into value change). On release it springs from wherever it was let go to
 * `settle(value)` (a snap point, a clamp), or stays put.
 */
export function dragValue(
  frame: number,
  o: {
    pointer: (frame: number) => number;
    down: number;
    up: number;
    from: number;
    map: (travel: number) => number;
    settle?: (released: number) => number;
    spring?: SpringConfig;
  },
): number {
  if (frame < o.down) return o.from;
  const held = (f: number) => o.from + o.map(o.pointer(f) - o.pointer(o.down));
  if (frame < o.up) return held(frame);
  const released = held(o.up);
  const target = o.settle ? o.settle(released) : released;
  return released + (target - released) * springProgress(frame - o.up, o.spring ?? SPRING);
}

/** The macOS arrow, drawn at `size` screen px tall. Position is the hotspot (the arrow's tip). */
export const Cursor: React.FC<{ x: number; y: number; scale?: number; size?: number; opacity?: number }> = ({
  x,
  y,
  scale = 1,
  size = 32,
  opacity = 1,
}) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    style={{
      position: "absolute",
      left: 0,
      top: 0,
      transform: `translate(${x - size * 0.21}px, ${y - size * 0.1}px) scale(${scale})`,
      transformOrigin: `${size * 0.21}px ${size * 0.1}px`,
      overflow: "visible",
      opacity,
      filter: "drop-shadow(0 1px 1.5px rgba(0,0,0,.35)) drop-shadow(0 3px 8px rgba(0,0,0,.18))",
    }}
  >
    <path d="M5 2.5v16.2l4.2-4.1 2.7 6.3 2.9-1.2-2.7-6.2h5.9z" fill="#111" stroke="#fff" strokeWidth={1.4} strokeLinejoin="round" />
  </svg>
);
