import type { BeatGrid } from "../../lib/beats";

export const grid: BeatGrid = {
  bpm: 60,
  fps: 60,
  beats: 8,
  loop: true,
  states: [
    { beat: 0, state: "Paired desktop and mobile hero composition" },
    { beat: 1, state: "Camera pushes smoothly into the desktop view" },
    { beat: 2, state: "Hold on desktop view so UI reads cleanly" },
    { beat: 3, state: "Camera glides across to the mobile view" },
    { beat: 4, state: "Hold on mobile view" },
    { beat: 5, state: "Gentle drift down the mobile screen" },
    { beat: 6, state: "Camera pulls smoothly back to the paired hero" },
    { beat: 7, state: "Hold paired hero; ready to loop seamlessly" },
  ],
};
