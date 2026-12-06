import type { BeatGrid } from "../../lib/beats";

export const grid: BeatGrid = {
  bpm: 60,
  fps: 60,
  beats: 8,
  loop: true,
  states: [
    { beat: 0, state: "Centered Before/After card at 50% split; cursor resting" },
    { beat: 1, state: "Cursor glides to the divider handle and grabs it" },
    { beat: 2, state: "Drag left to reveal the After state" },
    { beat: 3, state: "Hold on After so the change reads clearly" },
    { beat: 4, state: "Drag right across the frame to show Before" },
    { beat: 5, state: "Hold on Before for clear contrast" },
    { beat: 6, state: "Drag back to center (50% split) and release" },
    { beat: 7, state: "Cursor glides back to home; ready to loop" },
  ],
};
