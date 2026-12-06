/**
 * Closed-form springs and spring sums. Everything here is a pure function of the frame: no state is
 * carried between frames, so any frame (including fractional motion-blur sub-frames) renders the same
 * every time, in any order.
 *
 * A spring is described the way Apple describes them: `duration` (frames until it has visibly
 * settled) and `bounce` (0 = critically damped, 0.1 ≈ 0.15% overshoot, 0.2 ≈ 1.5%). pshot's house
 * style is "tiny overshoot at most", so `bounce` is clamped to 0.25.
 */

export type SpringConfig = { duration: number; bounce?: number };

/** Default UI spring: ~0.4s at 60fps, overshoot well under 1%. */
export const SPRING: SpringConfig = { duration: 24, bounce: 0.12 };
/** Snappy, for presses and small things. */
export const SNAP: SpringConfig = { duration: 10, bounce: 0 };
/** Soft, for the camera and big containers. */
export const GLIDE: SpringConfig = { duration: 40, bounce: 0.04 };

const MAX_BOUNCE = 0.25;

function params({ duration, bounce = 0 }: SpringConfig) {
  const w0 = (2 * Math.PI) / Math.max(duration, 1e-3);
  const zeta = 1 - Math.min(bounce, MAX_BOUNCE);
  return { w0, zeta };
}

/** Progress 0→1 of a unit step spring, `t` frames after it was triggered. */
export function springProgress(t: number, cfg: SpringConfig = SPRING): number {
  if (t <= 0) return 0;
  const { w0, zeta } = params(cfg);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  if (zeta === 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  const s = Math.sqrt(zeta * zeta - 1);
  const r1 = -w0 * (zeta - s);
  const r2 = -w0 * (zeta + s);
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}

/** d(progress)/dt in units per frame. */
export function springVelocity(t: number, cfg: SpringConfig = SPRING): number {
  if (t <= 0) return 0;
  const { w0, zeta } = params(cfg);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return Math.exp(-zeta * w0 * t) * ((w0 * w0) / wd) * Math.sin(wd * t);
  }
  if (zeta === 1) return w0 * w0 * t * Math.exp(-w0 * t);
  const s = Math.sqrt(zeta * zeta - 1);
  const r1 = -w0 * (zeta - s);
  const r2 = -w0 * (zeta + s);
  return (-r1 * r2 * (Math.exp(r1 * t) - Math.exp(r2 * t))) / (r2 - r1);
}

export type Key = { at: number; to: number; spring?: SpringConfig };

/**
 * A value driven by a list of spring targets. Each key starts a new spring from wherever the value is
 * toward `to`; because the springs are linear they superpose, so retargeting mid-flight keeps position
 * *and* velocity continuous (the multi-target spring sum).
 *
 * `loop` (frames) makes the track periodic: springs still settling when the loop wraps carry into the
 * start of the next pass, so frame `loop` is identical to frame 0 in value and velocity. A looping
 * track must end where it started.
 */
export type Track = { from: number; keys: Key[]; spring?: SpringConfig; loop?: number };

const WRAPS = 4;

function deltas(track: Track) {
  let prev = track.from;
  const out = [...track.keys]
    .sort((a, b) => a.at - b.at)
    .map((k) => {
      const d = { at: k.at, delta: k.to - prev, cfg: k.spring ?? track.spring ?? SPRING };
      prev = k.to;
      return d;
    });
  if (track.loop && Math.abs(prev - track.from) > 1e-6) {
    throw new Error(`Looping track ends at ${prev} but starts at ${track.from}; a loop must return to its start.`);
  }
  return out;
}

function sum(track: Track, frame: number, fn: (t: number, cfg: SpringConfig) => number, residual: boolean) {
  let v = 0;
  for (const { at, delta, cfg } of deltas(track)) {
    if (!delta) continue;
    v += delta * fn(frame - at, cfg);
    if (track.loop) {
      // Earlier passes: their deltas sum to zero, so only the unsettled residue (p - 1) remains.
      for (let n = 1; n <= WRAPS; n++) v += delta * (fn(frame - at + n * track.loop, cfg) - (residual ? 1 : 0));
    }
  }
  return v;
}

export function value(track: Track, frame: number): number {
  return track.from + sum(track, frame, springProgress, true);
}

export function velocity(track: Track, frame: number): number {
  return sum(track, frame, springVelocity, false);
}

/** Shorthand: a track that is `from` until each key's frame, springing to each key's value. */
export function track(from: number, keys: Array<[at: number, to: number, spring?: SpringConfig]>, opts: { spring?: SpringConfig; loop?: number } = {}): Track {
  return { from, keys: keys.map(([at, to, spring]) => ({ at, to, spring })), ...opts };
}

/** A 0→1→0 visibility track: shown at `on`, hidden at `off`. Use for opacity/scale of things that enter and exit. */
export function presence(on: number, off: number, opts: { enter?: SpringConfig; exit?: SpringConfig; loop?: number } = {}): Track {
  return track(0, [[on, 1, opts.enter ?? SPRING], [off, 0, opts.exit ?? SNAP]], { loop: opts.loop });
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
