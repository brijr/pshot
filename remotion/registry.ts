import type { BeatGrid } from "./lib/beats";
import { grid as beforeAfter } from "./compositions/before-after/beats";
import { grid as devices } from "./compositions/devices/beats";
import { grid as guiDesignMode } from "./compositions/gui-design-mode/beats";
import { grid as showcase } from "./compositions/showcase/beats";

/**
 * Built-in pshot video compositions. Pure data (no React), so the CLI can read beat grids for QA sheets.
 * For your own project's videos, run `pshot video init <name>` instead of editing this file.
 */
export const VIDEOS: Record<string, { title: string; grid: BeatGrid; backdrop?: string }> = {
  "gui-design-mode": {
    title: "Gui · Design mode: inline note → live edit → Before/After",
    grid: guiDesignMode,
  },
  "before-after": {
    title: "Template · Before/After drag-slider comparison (--prop before=… after=…)",
    grid: beforeAfter,
  },
  showcase: {
    title: "Template · Multi-screen camera tour (videos.yaml props.slides)",
    grid: showcase,
  },
  devices: {
    title: "Template · Desktop + mobile paired showcase (--prop desktop=… mobile=…)",
    grid: devices,
  },
};
