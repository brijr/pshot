import { mix } from "../../lib/spring";

/** Gui · Design mode geometry, in window px (the window is 1280 × 800). Pure data: the timeline and tests use it. */
export const WIN = { w: 1280, h: 800, bar: 40 };

/** Center of the Design mode (pointer) button in the title bar. */
export const DESIGN_BUTTON = { x: 1158, y: 20 };

export const PAGE = { left: 142, headline: { x: 142, y: 196, w: 790, h: 92 }, ctaRowY: 380, ctaRowH: 40 };

/** The CTA's box at `t` (0 = before the edit, 1 = after). */
export function ctaBox(t: number) {
  const w = mix(172, 196, t);
  const h = mix(32, 40, t);
  return { x: PAGE.left, y: PAGE.ctaRowY + (PAGE.ctaRowH - h) / 2, w, h };
}

export const PANEL = { w: 320, right: 16, bottom: 16, collapsed: 92, open: 500 };
