import { SNAP, type SpringConfig, value, velocity, type Track } from "./spring";

/**
 * Dual-spring edges for tab indicators, toggle knobs and selection outlines: on each move the leading
 * edge (the one in the direction of travel) runs on a fast spring and the trailing edge on a slower
 * one, so the shape stretches toward its target and contracts as it lands. Works on one axis; use two
 * for a rectangle.
 */
export type Span = { start: number; end: number };
export type StretchMove = { at: number } & Span;

export function stretch(
  frame: number,
  from: Span,
  moves: StretchMove[],
  opts: { lead?: SpringConfig; trail?: SpringConfig; loop?: number } = {},
): Span & { velocity: number } {
  const lead = opts.lead ?? SNAP;
  const trail = opts.trail ?? { duration: 22, bounce: 0.06 };
  const start: Track = { from: from.start, keys: [], loop: opts.loop };
  const end: Track = { from: from.end, keys: [], loop: opts.loop };
  let prev = from;
  for (const m of [...moves].sort((a, b) => a.at - b.at)) {
    const forward = m.start + m.end > prev.start + prev.end;
    start.keys.push({ at: m.at, to: m.start, spring: forward ? trail : lead });
    end.keys.push({ at: m.at, to: m.end, spring: forward ? lead : trail });
    prev = m;
  }
  return {
    start: value(start, frame),
    end: value(end, frame),
    velocity: (velocity(start, frame) + velocity(end, frame)) / 2,
  };
}

export type Rect = { x: number; y: number; w: number; h: number };

/** A rectangle moving between targets with stretchy edges on both axes. */
export function stretchRect(
  frame: number,
  from: Rect,
  moves: Array<{ at: number } & Rect>,
  opts: { lead?: SpringConfig; trail?: SpringConfig; loop?: number } = {},
): Rect {
  const h = stretch(frame, { start: from.x, end: from.x + from.w }, moves.map((m) => ({ at: m.at, start: m.x, end: m.x + m.w })), opts);
  const v = stretch(frame, { start: from.y, end: from.y + from.h }, moves.map((m) => ({ at: m.at, start: m.y, end: m.y + m.h })), opts);
  return { x: h.start, y: v.start, w: h.end - h.start, h: v.end - v.start };
}
