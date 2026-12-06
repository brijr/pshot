import { beatFrame, durationInFrames } from "../../lib/beats";
import type { CameraScript, Framing } from "../../lib/camera";
import type { CursorScript } from "../../lib/cursor";
import { presence, SNAP, SPRING, track } from "../../lib/spring";
import { grid } from "./beats";
import { ctaBox, DESIGN_BUTTON, PAGE, PANEL, WIN } from "./layout";

/**
 * The choreography, as data: every cue is written in beats (b(n)), every track loops over L frames.
 * Pure (no React), so `remotion/lib/spring.test.ts` can prove the loop seam is exact.
 */
export const b = (beat: number) => beatFrame(grid, beat);
export const L = durationInFrames(grid);
export const loop = { loop: L };

export const NOTE = "Make it roomier, same height as GitHub";
export const REPLY = "Gave the CTA 20px side padding and a 40px height, so it matches View on GitHub.";

/* Framings, in window px */
export const WIDE: Framing = { x: 0, y: 0, w: WIN.w, h: WIN.h, pad: 0.12 };
const TOOLBAR: Framing = { x: 880, y: -60, w: 450, h: 281, pad: 0.04 };
const HERO: Framing = { x: 94, y: 168, w: 820, h: 372, pad: 0.05 };
const PANEL_SHOT: Framing = { x: 560, y: 270, w: 740, h: 530, pad: 0.03 };
const CARD: Framing = { x: 815, y: 428, w: 573, h: 358, pad: 0.04 };
const CHAT: Framing = { x: 100, y: 236, w: 1172, h: 556, pad: 0.03 };

/* Panel geometry */
export const PANEL_X = WIN.w - PANEL.right - PANEL.w;
export const PANEL_BOTTOM = WIN.h - PANEL.bottom;
/** Where the Undo button sits (measured from the beat sheet). */
export const UNDO = { x: 1210, y: 637 };

const HOME = { x: 860, y: 566 };

export const cursorScript: CursorScript = {
  home: HOME,
  loop: L,
  moves: [
    { at: b(1), x: DESIGN_BUTTON.x + 1, y: DESIGN_BUTTON.y + 2, spring: { duration: 30, bounce: 0.04 } },
    { at: b(3.5), x: 560, y: 262 },
    { at: b(5), x: 236, y: PAGE.ctaRowY + 21, spring: { duration: 22, bounce: 0.06 } },
    { at: b(16), x: UNDO.x, y: UNDO.y, spring: { duration: 34, bounce: 0.04 } },
    { at: b(19) - 4, x: HOME.x, y: HOME.y, spring: { duration: 34, bounce: 0.02 } },
  ],
  clicks: [b(3), b(6), b(17)],
};

export const cameraScript: CameraScript = {
  from: WIDE,
  loop: L,
  keys: [
    { at: b(1), to: TOOLBAR },
    { at: b(3), to: HERO },
    { at: b(10), to: PANEL_SHOT },
    { at: b(12), to: HERO, spring: { duration: 28, bounce: 0.04 } },
    { at: b(13), to: CARD },
    { at: b(16), to: CHAT },
    { at: b(18), to: WIDE },
  ],
};

export const headlineBox = PAGE.headline;
export const ctaBefore = ctaBox(0);

/* Every track loops: frame L is frame 0 again, in value and velocity. */
export const tracks = {
  tooltip: presence(b(2) - 2, b(3) + 4, loop),
  design: track(0, [[b(3) + 3, 1, SNAP], [b(10) + 4, 0, SPRING]], loop),
  outline: track(0, [[b(4) - 4, 1, SPRING], [b(10) + 4, 0, SNAP]], loop),
  picked: track(0, [[b(6) + 3, 1, SPRING], [b(10) + 4, 0, SNAP]], loop),
  popover: track(0, [[b(6) + 6, 1, SPRING], [b(10) + 2, 0, { duration: 10, bounce: 0 }]], loop),
  enterKey: track(0, [[b(10) - 4, 1, { duration: 5, bounce: 0 }], [b(10) + 3, 0, { duration: 12, bounce: 0 }]], loop),
  panel: track(0, [[b(10) + 4, 1, { duration: 30, bounce: 0.06 }], [b(18) + 8, 0, { duration: 26, bounce: 0 }]], loop),
  header: presence(b(10) + 12, b(18), { ...loop, exit: { duration: 8, bounce: 0 } }),
  you: presence(b(10) + 16, b(18), { ...loop, exit: { duration: 8, bounce: 0 } }),
  read: presence(b(10.5) + 4, b(18), { ...loop, exit: { duration: 8, bounce: 0 } }),
  readDone: track(0, [[b(11) + 4, 1, SNAP], [b(18) + 10, 0, SNAP]], loop),
  edit: presence(b(11) + 6, b(18), { ...loop, exit: { duration: 8, bounce: 0 } }),
  editDone: track(0, [[b(12) + 10, 1, SNAP], [b(18) + 10, 0, SNAP]], loop),
  reply: presence(b(13) + 4, b(18), { ...loop, exit: { duration: 8, bounce: 0 } }),
  card: presence(b(14), b(18), { ...loop, exit: { duration: 8, bounce: 0 } }),
  cta: track(0, [[b(12) + 10, 1, { duration: 22, bounce: 0.15 }], [b(17) + 4, 0, { duration: 22, bounce: 0.1 }]], loop),
  undoHover: track(0, [[b(16) + 22, 1, SNAP], [b(17) + 10, 0, SPRING]], loop),
};

