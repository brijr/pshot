import type React from "react";
import { clamp, SPRING, type SpringConfig, springProgress } from "./spring";

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Text that swaps inside a morphing container. Each cue gets its own exit and enter window: the old
 * text is fully gone (`exit` frames, ending at exactly 0) before the new one starts (after `gap`), so
 * two strings never overlap mid-morph.
 */
export const SwapText: React.FC<{
  frame: number;
  cues: Array<{ at: number; node: React.ReactNode }>;
  exit?: number;
  gap?: number;
  enter?: SpringConfig;
  rise?: number;
  style?: React.CSSProperties;
}> = ({ frame, cues, exit = 6, gap = 2, enter = SPRING, rise = 4, style }) => (
  <span style={{ display: "inline-grid", ...style }}>
    {cues.map((c, i) => {
      const enterAt = i === 0 ? c.at : c.at + exit + gap;
      const next = cues[i + 1];
      const shown = i === 0 ? (frame >= c.at ? 1 : 0) : springProgress(frame - enterAt, enter);
      const gone = next ? easeOut(clamp((frame - next.at) / exit)) : 0;
      // Hidden cues stay in the layout (at opacity 0) so the container keeps one stable size.
      const o = clamp(shown) * (1 - gone);
      return (
        <span key={i} style={{ gridArea: "1 / 1", opacity: o, transform: `translateY(${(1 - clamp(shown)) * rise}px)` }}>
          {c.node}
        </span>
      );
    })}
  </span>
);

/**
 * How much of `text` is typed by `frame`, starting at `start`, at about `cps` characters per second
 * with a deterministic, human-ish cadence (spaces and punctuation take a little longer).
 */
export function typed(text: string, frame: number, start: number, fps: number, cps = 26): string {
  if (frame < start) return "";
  const base = fps / cps;
  let t = start;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const jitter = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1; // stable per index
    t += base * (0.75 + 0.5 * jitter) * (ch === " " ? 1.25 : /[,.]/.test(ch) ? 1.8 : 1);
    if (t > frame) return text.slice(0, i);
  }
  return text;
}

/** The frame each character of `text` appears with `typed()` (for keystroke sounds). */
export function keystrokeFrames(text: string, start: number, fps: number, cps = 26): number[] {
  const out: number[] = [];
  let f = start;
  for (let i = 0; i < text.length; i++) {
    while (typed(text, f, start, fps, cps).length <= i) f++;
    out.push(f);
  }
  return out;
}

/** Frames needed to type `text` with `typed()`. */
export function typingFrames(text: string, fps: number, cps = 26): number {
  let n = 0;
  while (typed(text, n, 0, fps, cps).length < text.length) n++;
  return n;
}
