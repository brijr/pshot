/**
 * The beat grid. Every cue in a pshot video is written in beats, not frames, so the cut stays on the
 * music (or the implied tempo when silent) and the 1-frame-per-beat QA sheet can show each state.
 *
 * Pure data and math only: the CLI imports this (and each composition's `beats.ts`) without React.
 */

export type BeatState = {
  /** Beat index, from 0. A beat spans [beat, beat + 1). */
  beat: number;
  /** What the viewer should see by the end of this beat. Shown on the QA sheet. */
  state: string;
};

export type BeatGrid = {
  bpm: number;
  fps: number;
  /** Total length in beats. For a loop, frame `beats * framesPerBeat` is frame 0 again. */
  beats: number;
  /** One entry per beat, in order. */
  states: BeatState[];
  loop: boolean;
};

export const framesPerBeat = (g: Pick<BeatGrid, "bpm" | "fps">) => (60 / g.bpm) * g.fps;

/** Beat (fractional ok: 2.5 = the "and" of beat 2) → frame. */
export const beatFrame = (g: Pick<BeatGrid, "bpm" | "fps">, beat: number) => Math.round(beat * framesPerBeat(g));

export const durationInFrames = (g: BeatGrid) => beatFrame(g, g.beats);

/**
 * The frame the QA sheet samples for a beat: `offset` of the way through it (0.75 by default, when a
 * cue triggered on the beat has landed but the next one hasn't started).
 */
export const sampleFrame = (g: BeatGrid, beat: number, offset = 0.75) =>
  Math.min(durationInFrames(g) - 1, Math.round((beat + offset) * framesPerBeat(g)));

export function defineGrid(g: BeatGrid): BeatGrid {
  if (g.states.length !== g.beats) throw new Error(`Beat grid lists ${g.states.length} states for ${g.beats} beats`);
  g.states.forEach((s, i) => {
    if (s.beat !== i) throw new Error(`Beat grid state ${i} is labelled beat ${s.beat}`);
  });
  if (!Number.isInteger(framesPerBeat(g))) throw new Error(`${g.bpm} BPM at ${g.fps}fps is not a whole number of frames per beat`);
  return g;
}
