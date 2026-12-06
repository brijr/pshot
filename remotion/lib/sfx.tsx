import type React from "react";
import { Audio, Sequence } from "remotion";
import clickDown from "../sfx/click-down.wav";
import clickUp from "../sfx/click-up.wav";
import enter from "../sfx/enter.wav";
import key1 from "../sfx/key-1.wav";
import key2 from "../sfx/key-2.wav";
import key3 from "../sfx/key-3.wav";
import { keystrokeFrames } from "./text";

/**
 * UI sound effects (synthesized by scripts/make-sfx.ts), placed on the exact frames of the motion:
 * cursor presses/releases, each typed character, Enter. Off by default; `--sfx` turns them on.
 */
const SOUNDS = { "click-down": clickDown, "click-up": clickUp, enter, "key-1": key1, "key-2": key2, "key-3": key3 } as const;
export type Cue = { at: number; sound: keyof typeof SOUNDS; volume?: number };

export const Sfx: React.FC<{ cues: Cue[] }> = ({ cues }) => (
  <>
    {cues.map((c, i) => (
      <Sequence key={i} from={c.at} durationInFrames={12} layout="none">
        <Audio src={SOUNDS[c.sound]} volume={c.volume ?? 1} />
      </Sequence>
    ))}
  </>
);

/** A press and a release for each click (match the cursor's `hold`). */
export const clickCues = (clicks: number[], hold = 7): Cue[] =>
  clicks.flatMap((at) => [
    { at, sound: "click-down" as const },
    { at: at + hold, sound: "click-up" as const },
  ]);

/** One tap per typed character, rotating variants (spaces a little softer), in sync with `typed()`. */
export const keyCues = (text: string, start: number, fps: number, cps: number): Cue[] =>
  keystrokeFrames(text, start, fps, cps).map((at, i) => ({
    at,
    sound: (["key-1", "key-2", "key-3"] as const)[(i * 7 + 3) % 3]!,
    volume: text[i] === " " ? 0.7 : 0.85 + 0.15 * (((i * 5) % 4) / 3),
  }));
