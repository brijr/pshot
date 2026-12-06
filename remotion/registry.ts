import type { BeatGrid } from "./lib/beats";
import { grid as guiDesignMode } from "./compositions/gui-design-mode/beats";

/**
 * Every pshot video composition. Pure data (no React), so the CLI can read beat grids for QA sheets.
 * Add a composition here and in Root.tsx.
 */
export const VIDEOS: Record<string, { title: string; grid: BeatGrid; backdrop?: string }> = {
  "gui-design-mode": {
    title: "Gui · Design mode: inline note → live edit → Before/After",
    grid: guiDesignMode,
  },
};
